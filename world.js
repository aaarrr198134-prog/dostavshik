// Город: геометрия, темы, дома, препятствия, машины, пешеходы, курьер.
// Весь квартал собирается в одну сетку с цветами вершин, поэтому рисуется быстро и на телефоне.
const World = (() => {
  const T = THREE;

  // Размеры карты
  const SEG = 30, BLOCK = 22;            // длина квартала вместе с перекрёстком и без него
  const STREETS = [-10, 0, 10];          // оси трёх улиц
  const ROAD = 4.2, GAP = 5.6;           // ширина асфальта и просвет между домами
  const LANES = { pedNear: 22.8, carNear: 24.9, carFar: 27.1, pedFar: 29.2 };

  // ---------- случайные числа ----------
  function rng(seed) {
    let a = (seed * 2654435761) >>> 0;
    const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.range = (a, b) => a + (b - a) * f();
    f.int = (a, b) => Math.floor(f.range(a, b + 1));
    f.pick = arr => arr[Math.floor(f() * arr.length)];
    f.chance = p => f() < p;
    return f;
  }

  // ---------- заготовки форм ----------
  const flat = g => { const n = g.index ? g.toNonIndexed() : g; return { p: n.attributes.position.array, n: n.attributes.normal.array }; };
  const custom = tris => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(tris.flat(2), 3)); g.computeVertexNormals(); return flat(g); };
  const S = {};
  S.box = flat(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0));
  S.cyl = flat(new T.CylinderGeometry(.5, .5, 1, 12).translate(0, .5, 0));
  S.disc = flat(new T.CylinderGeometry(.5, .5, 1, 28).translate(0, .5, 0));
  S.cone = flat(new T.ConeGeometry(.5, 1, 9).translate(0, .5, 0));
  S.ball = flat(new T.SphereGeometry(.5, 12, 8));
  S.leaf = flat(new T.IcosahedronGeometry(.5, 1));
  S.cap = flat(new T.CapsuleGeometry(.5, .6, 5, 12).scale(1, 1 / 1.6, 1).translate(0, .5, 0));
  S.ring = flat(new T.TorusGeometry(.42, .08, 6, 20));
  const LO = new Map([[S.ball, flat(new T.SphereGeometry(.5, 8, 5))], [S.leaf, flat(new T.IcosahedronGeometry(.5, 0))], [S.cyl, flat(new T.CylinderGeometry(.5, .5, 1, 8).translate(0, .5, 0))]]); // простые формы для мелочей, которые сверху занимают несколько точек
  { // двускатная крыша, конёк вдоль z
    const a = [-.5, 0, .5], b = [.5, 0, .5], c = [0, 1, .5], d = [-.5, 0, -.5], e = [.5, 0, -.5], f = [0, 1, -.5];
    S.gable = custom([[a, b, c], [e, d, f], [b, e, f], [b, f, c], [d, a, c], [d, c, f]]);
    // вальмовая крыша
    const c2 = [0, 1, .22], f2 = [0, 1, -.22];
    S.hip = custom([[a, b, c2], [e, d, f2], [b, e, f2], [b, f2, c2], [d, a, c2], [d, c2, f2]]);
    // клин: поднимается в сторону -z
    const w1 = [-.5, 0, .5], w2 = [.5, 0, .5], w3 = [.5, 0, -.5], w4 = [-.5, 0, -.5], w5 = [.5, 1, -.5], w6 = [-.5, 1, -.5];
    S.wedge = custom([[w1, w2, w5], [w1, w5, w6], [w2, w3, w5], [w4, w1, w6], [w3, w4, w6], [w3, w6, w5]]);
  }
  const rcache = {};
  function rbox(w, h, d, r = .3, bev = .08, lo) { // коробка со скруглёнными углами
    const k = [w, h, d, r, bev].map(v => v.toFixed(2)).join() + (lo ? 'l' : '');
    if (rcache[k]) return rcache[k];
    const s = new T.Shape(), x = w / 2 - bev, y = d / 2 - bev; r = Math.min(r, x, y);
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
    s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
    s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(.01, h - bev * 2), bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: lo ? 1 : 2, curveSegments: lo ? 2 : 4 });
    g.translate(0, 0, bev).rotateX(-Math.PI / 2);
    return rcache[k] = flat(g);
  }

  // ---------- сборщик ----------
  const colCache = {};
  const col = c => colCache[c] || (colCache[c] = new T.Color(c));
  const q1 = new T.Quaternion(), e1 = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3(), n3 = new T.Matrix3();
  // Вид материала на каждую вершину. Узор считает шейдер.
  const K = { plain: 0, asphalt: 1, paving: 2, tile: 3, grass: 4, plaster: 5, leaf: 6, gravel: 7, glass: 8, wood: 9, water: 10, paint: 11, car: 12, snow: 14, lit: 20, lamp: 22, legL: 30, legR: 31 }; // lit: окно, которое вечером загорается (дробная часть задаёт, когда), lamp: фонарь или фара
  let kinds = {}; // цвет -> материал для текущей темы
  class Builder {
    constructor(obj) { this.parts = []; this.base = new T.Matrix4(); this.k = 1; this.obj = obj; this.kind = null; }
    at(x = 0, y = 0, z = 0, ry = 0, sc = 1) { this.base.compose(v1.set(x, y, z), q1.setFromEuler(e1.set(0, ry, 0)), v2.set(sc, sc, sc)); return this; }
    add(s, c, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, kind) {
      if (this.lo && LO.has(s) && Math.max(sx, sz) < (s == S.leaf ? .4 : .62)) s = LO.get(s);
      const m = new T.Matrix4().compose(v1.set(x, y, z), q1.setFromEuler(e1.set(rx, ry, rz, 'YXZ')), v2.set(sx, sy, sz)).premultiply(this.base);
      this.parts.push([s, m, col(c), this.k, kind ?? this.kind ?? (this.obj ? 0 : kinds[c] ?? 0)]); return this;
    }
    box(c, x, y, z, w, h, d, ry = 0) { return this.add(S.box, c, x, y, z, w, h, d, 0, ry); }
    rbox(c, x, y, z, w, h, d, r, bev, ry = 0) { return this.add(rbox(w, h, d, r, bev, this.lo), c, x, y, z, 1, 1, 1, 0, ry); }
    get size() { return this.parts.length; }
    // собирает сетку; job строит её частями, чтобы не было рывков
    job(done) {
      const list = this.parts; this.parts = []; let total = 0; for (const p of list) total += p[0].p.length / 3;
      const bp = new Float32Array(total * 3), bn = new Float32Array(total * 3), bc = new Float32Array(total * 3), bk = new Float32Array(total); let o = 0, at = 0;
      return until => {
        while (at < list.length) {
          const [s, m, C, k, kind] = list[at++];
          n3.getNormalMatrix(m); const e = m.elements, N = n3.elements, P = s.p, Q = s.n, A = s.a, R = C.r * k, G = C.g * k, B = C.b * k;
          for (let i = 0; i < P.length; i += 3, o++) {
            const a = P[i], b = P[i + 1], d = P[i + 2], u = Q[i], v = Q[i + 1], w = Q[i + 2], t = o * 3;
            bp[t] = e[0] * a + e[4] * b + e[8] * d + e[12]; bp[t + 1] = e[1] * a + e[5] * b + e[9] * d + e[13]; bp[t + 2] = e[2] * a + e[6] * b + e[10] * d + e[14];
            const nx = N[0] * u + N[3] * v + N[6] * w, ny = N[1] * u + N[4] * v + N[7] * w, nz = N[2] * u + N[5] * v + N[8] * w, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
            bn[t] = nx * l; bn[t + 1] = ny * l; bn[t + 2] = nz * l; const q = A ? A[i / 3] : 1; bc[t] = R * q; bc[t + 1] = G * q; bc[t + 2] = B * q; bk[o] = kind;
          }
          if (until && (at & 31) == 0 && performance.now() > until) return false;
        }
        const g = new T.BufferGeometry(), set = (n, a, w) => g.setAttribute(n, new T.BufferAttribute(a, w));
        set('position', bp, 3); set('normal', bn, 3); set('color', bc, 3); set('kind', bk, 1); g.computeBoundingSphere(); done(g); return true;
      };
    }
    geo() { let g; this.job(x => g = x)(0); return g; }
  }

  // ---------- материалы ----------
  // Узор и рельеф строятся на шуме. Он посчитан один раз и лежит в текстуре: так видеокарте в разы легче.
  const noiseTex = (() => { const n = 512, d = new Uint8Array(n * n), r = rng(77); for (let i = 0; i < d.length; i++) d[i] = r() * 256; const t = new T.DataTexture(d, n, n, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
  // тень: 9 выборок с плавными весами вместо 16
  const SH = 'shadowmap_pars_fragment', sa = T.ShaderChunk[SH].indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), sb = T.ShaderChunk[SH].indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', sa);
  if (sa > 0 && sb > sa) T.ShaderChunk[SH] = T.ShaderChunk[SH].slice(0, sa) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 sp=shadowCoord.xy*shadowMapSize,sn=floor(sp),sg=sp-sn-.5,sc=(sn+.5)/shadowMapSize,st=1./shadowMapSize;float sz=shadowCoord.z;
      vec3 wx=vec3(.5*(.5-sg.x)*(.5-sg.x),.75-sg.x*sg.x,.5*(.5+sg.x)*(.5+sg.x)),wy=vec3(.5*(.5-sg.y)*(.5-sg.y),.75-sg.y*sg.y,.5*(.5+sg.y)*(.5+sg.y));
      #define SR(Y) dot(wx,vec3(texture2DCompare(shadowMap,sc+vec2(-st.x,Y),sz),texture2DCompare(shadowMap,sc+vec2(0.,Y),sz),texture2DCompare(shadowMap,sc+vec2(st.x,Y),sz)))
      shadow=wy.x*SR(-st.y)+wy.y*SR(0.)+wy.z*SR(st.y);
    ` + T.ShaderChunk[SH].slice(sb);
  const uTime = { value: 0 }, uWet = { value: 0 }, uLamp = { value: 0 }; // uWet: насколько мокро после дождя, uLamp: насколько стемнело и горят огни
  const matWorld = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 });
  matWorld.onBeforeCompile = s => {
    s.uniforms.tN = { value: noiseTex }; s.uniforms.uTime = uTime; s.uniforms.uWet = uWet; s.uniforms.uLamp = uLamp;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind;uniform float uTime;varying float vK;varying vec3 vWp,vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=kind;vWp=(modelMatrix*vec4(position,1.)).xyz;if(kind>5.5&&kind<6.5)transformed.xz+=(sin(uTime*1.4+vWp.x*.7+vWp.z*.5)*.6+sin(uTime*3.1+vWp.x*2.+vWp.y)*.25)*.045*clamp(vWp.y,0.,3.);if(kind>29.5){float a_=sin((modelMatrix[3].x+modelMatrix[3].z)*4.2)*.62*(kind>30.5?-1.:1.),y_=transformed.y-.72;transformed.xy=vec2(transformed.x*cos(a_)-y_*sin(a_),transformed.x*sin(a_)+y_*cos(a_)+.72);}vWn=mat3(modelMatrix)*normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vK;varying vec3 vWp,vWn;uniform float uTime,uWet,uLamp;uniform sampler2D tN;
      float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(tN,(i+f+.5)/512.).r;}
      float fb(vec2 p){return vn(p)*.5+vn(p*2.13+7.)*.3+vn(p*4.7+3.)*.2;}
      // rgb: множитель цвета, a: высота рельефа; ro: шероховатость
      vec4 surf(int k,vec3 w,vec3 n,inout float ro){
        vec2 q=w.xz;vec3 m=vec3(1.);float H=0.;float big=fb(q*.22);
        if(k==1){float sp=vn(q*11.)*.55+vn(q*23.)*.45;m*=.80+.24*sp+.26*(big-.5);
          float cr=smoothstep(.018,.0,abs(fb(q*.8+5.)-.5))*smoothstep(.55,.72,vn(q*.21+20.));m*=1.-.2*cr;
          vec2 c=floor(q/vec2(3.1,4.3));float pa=step(.86,h21(c+4.));m*=1.-.16*pa;m*=1.-.24*smoothstep(.66,.8,fb(q*.5+31.));H=sp*.02*(1.-uWet);float pd=smoothstep(.5,.62,fb(q*.33+50.))*uWet;m*=1.-.38*uWet-.22*pd;ro=mix(.86-.12*pa,.34,uWet);ro=mix(ro,.05,pd);}
        else if(k==2){vec2 g=q/vec2(.62,.62);g.x+=.5*mod(floor(g.y),2.);vec2 f=abs(fract(g)-.5);float jt=smoothstep(.43,.485,max(f.x,f.y));
          m*=.88+.2*h21(floor(g))+.24*(big-.5)+.08*(vn(q*13.)-.5);m*=1.-.34*jt;m*=1.-.2*smoothstep(.6,.8,fb(q*.7+11.));H=-jt*.04;m*=1.-.3*uWet;ro=mix(.88,.38,uWet);}
        else if(k==3){vec2 d=length(n.xz)>.05?normalize(n.xz):vec2(1.,0.);float al=dot(q,d),ac=dot(q,vec2(-d.y,d.x));
          vec2 g=vec2(ac/.36,al/.52);float row=floor(g.y);g.x+=.5*mod(row,2.);vec2 id=floor(g),f=fract(g);float bar=sqrt(max(0.,1.-pow(f.x*2.-1.,2.)));
          m*=.72+.34*h21(id)+.2*bar;m*=mix(vec3(1.),vec3(.78,.80,.72),smoothstep(.5,.78,fb(q*.55+3.)));m*=1.-.38*smoothstep(.86,1.,f.y);m*=1.-.25*smoothstep(.35,.0,bar);H=bar*.075+f.y*.045;m*=1.-.25*uWet;ro=mix(.82,.42,uWet);}
        else if(k==4){float b=vn(q*9.)*.5+vn(q*19.)*.5;m*=.62+.5*b+.42*(big-.5);m=mix(m,m*vec3(1.25,1.08,.72),smoothstep(.5,.75,fb(q*.6+17.))*.6);H=b*.07;ro=.95;}
        else if(k==5){float al=dot(q,vec2(abs(n.z),abs(n.x)));vec2 u=vec2(al,w.y);m*=.93+.1*vn(u*7.)+.16*(fb(u*.6)-.5);
          m*=1.-.2*smoothstep(.45,.8,vn(vec2(al*3.2,w.y*.35)));m*=mix(.66,1.,smoothstep(0.,.9,w.y+.3*vn(u*2.)));H=vn(u*9.)*.012;ro=.93;}
        else if(k==6){m*=.72+.5*vn(q*3.1+w.y*2.)+.25*(big-.5);ro=.8;}
        else if(k==7){float b=vn(q*12.)*.5+vn(q*25.)*.5;m*=.78+.26*b+.35*(big-.5);m*=1.-.22*smoothstep(.46,.49,abs(fract(q.y/1.7)-.5));m*=1.-.28*smoothstep(.55,.75,fb(q*.7+9.));H=b*.02;ro=.92;}
        else if(k==8){ro=.12;m*=.9+.25*vn(q*.8+w.y);}
        else if(k==9){float f=fract(q.y*2.2);m*=.8+.25*h21(vec2(floor(q.y*2.2),1.))+.12*vn(q*vec2(3.,22.));m*=1.-.4*smoothstep(.9,1.,f);ro=.75;}
        else if(k==10){float a=vn(q*3.+uTime*.7)+vn(q*5.3-uTime*.9);H=a*.05;m*=.85+.15*a;ro=.06;}
        else if(k==11){float a=smoothstep(.42,.68,fb(q*2.6)*.6+vn(q*9.)*.4);m*=mix(1.,.62,a);ro=.7;}
        else if(k==12){ro=.24;}
        else if(k==14){float b=fb(q*1.1);m*=.90+.13*b;m=mix(m,m*vec3(.86,.89,.96),smoothstep(.5,.8,big));H=b*.14+vn(q*8.)*.015;ro=.72;}
        return vec4(m,H);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      int kd=vK>21.5?0:vK>19.5?8:int(vK+.5);float ro_=.88;
      if(vK>21.5&&vK<29.){totalEmissiveRadiance+=vColor*uLamp*1.9;diffuseColor.rgb*=1.-.6*uLamp;}else if(vK>19.5&&vK<21.5){float o_=smoothstep(0.,.18,uLamp-(vK-20.)*.75);totalEmissiveRadiance+=vColor*o_*1.12;diffuseColor.rgb=mix(vec3(.054,.098,.144),vec3(.02),o_);}vec4 sf=surf(kd,vWp,normalize(vWn),ro_);diffuseColor.rgb*=sf.rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=ro_;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(sf.a!=0.){vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition);vec3 R1=cross(sy,normal),R2=cross(normal,sx);float dt=dot(sx,R1);
        vec3 gr=sign(dt)*(dFdx(sf.a)*R1+dFdy(sf.a)*R2);normal=normalize(abs(dt)*normal+clamp(gr,-abs(dt)*.9,abs(dt)*.9));}`)
      .replace('#include <lights_fragment_maps>', T.ShaderChunk.lights_fragment_maps.replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'if(material.roughness>.6)radiance+=iblIrradiance*RECIPROCAL_PI;else radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);')); // матовым поверхностям точное отражение неба не нужно
  };
  const matObj = matWorld;
  const matGlow = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const matPool = new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, map: radial() });
  function radial() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,196,110,.75)'); r.addColorStop(.5, 'rgba(255,170,80,.25)'); r.addColorStop(1, 'rgba(255,160,60,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }

  // ---------- темы ----------
  const THEMES = {
    old: {
      name: 'Старый город', walls: ['#d9c7a6', '#cfa97c', '#e0d3b8', '#c08d68', '#d6bb97', '#b9a88e'], roofs: ['#a3644c', '#8f5540', '#aa7259', '#80503f', '#9c6350'], flats: ['#8f8a80', '#7d7a74'],
      gable: .8, road: '#5a5a5e', cross: '#525256', walk: '#a89f91', curb: '#c2bcb0', ground: '#97907f', stone: '#b5aa98', stoneD: '#8a8071', leaf: ['#4d6b2c', '#5f7f36', '#3f5c28', '#6e8a3c'], grass: '#647c39'
    },
    sunset: {
      name: 'Новый район', walls: ['#d8cfc6', '#c9a48f', '#8fa3a4', '#c7bcae', '#a97964', '#b6bcbc'], roofs: ['#4d6468', '#8f5a45', '#4a525a', '#7b6a5a'], flats: ['#8d8884', '#77787a', '#96897e'],
      gable: .25, road: '#58565a', cross: '#504e53', walk: '#a3978d', curb: '#bdb1a6', ground: '#8f8478', stone: '#ada094', stoneD: '#83786d', leaf: ['#4c6632', '#6b7a34', '#a07832', '#3f5a30'], grass: '#667338'
    },
    winter: {
      name: 'Зимний квартал', walls: ['#c39a5c', '#a8604e', '#7489a0', '#cbbb9d', '#85957f', '#a57e82'], roofs: ['#e9eef4', '#dfe6ee', '#f0f4f8'], flats: ['#e3e9f0', '#ebf0f5'],
      gable: .7, road: '#6c7078', cross: '#63676f', walk: '#cfd6de', curb: '#b7bdc6', ground: '#dbe2ea', stone: '#bac1ca', stoneD: '#8b929d', leaf: ['#2b4a3a', '#34553f', '#244033'], grass: '#e4eaf1', snow: 1
    },
    night: {
      name: 'Ночной центр', walls: ['#8f867c', '#9b7f6c', '#7c8590', '#a3988a', '#86766e'], roofs: ['#5d5552', '#6e4a3e', '#4a525c', '#6b5a50'], flats: ['#62626a', '#585a62'],
      gable: .45, road: '#47484f', cross: '#404148', walk: '#77747a', curb: '#8f8c90', ground: '#67656a', stone: '#85828a', stoneD: '#605e66', leaf: ['#36502f', '#425f36', '#2c4429'], grass: '#46592f'
    }
  };
  // Времена года: тот же район, но другая листва, трава и земля. Без приставки лето. litter: опавшие листья или лепестки, fall: что летит в воздухе [цвет, сколько, размер]
  const WT = THEMES.winter, SEASONS = {
    a: { leaf: ['#c07a24', '#cf9a2a', '#9a5a26', '#b04a22', '#8f7f2e'], grass: '#827a42', litter: ['#c8782a', '#d9a02f', '#a8431f'], fall: ['#d08a2c', 90, .42] },
    s: { leaf: ['#8fb046', '#eec3d0', '#7d9f3e', '#a5bd55', '#e9b2c4'], grass: '#7c9f45', litter: ['#f0c4d2', '#f7dde5'], fall: ['#f6cfdb', 60, .32] },
    w: { roofs: WT.roofs, flats: WT.flats, road: WT.road, cross: WT.cross, walk: WT.walk, curb: WT.curb, ground: WT.ground, stone: WT.stone, stoneD: WT.stoneD, leaf: WT.leaf, grass: WT.grass, snow: 1, frost: ['#d3dfea', '#c2d0df', '#e6edf5'] }
  };
  for (const d of ['old', 'sunset', 'night']) for (const [k, x] of Object.entries(SEASONS)) THEMES[d + '-' + k] = { ...THEMES[d], ...x };
  // ---------- время суток ----------
  // c: доля смены, 0 это 9:00, 1 это 21:00. Солнце идёт с востока (слева) на запад, к вечеру садится, после заката светит луна.
  const DAY = [ // время, цвет и сила солнца, направление, небо сверху, у горизонта, отсвет от земли, сила неба, огни
    [0, '#ffd9a6', 4.3, [-1.2, .82, .34], '#86b0e2', '#f6e6d2', '#8c8578', 1.02, 0], [.12, '#ffe6c4', 4.5, [-.82, 1, .34], '#86b0de', '#e8ecee', '#8c8578', .97, 0], [.3, '#fff3df', 4.7, [-.2, 1.2, .42], '#74a6e0', '#e2ebf2', '#8c8578', .97, 0],
    [.5, '#ffecca', 4.7, [.5, 1.05, .36], '#7dabdf', '#ebeae4', '#8c8578', 1, 0], [.66, '#ffca8c', 5, [1.02, .8, .26], '#869fd8', '#f4dcc0', '#8f8074', 1.15, 0], [.77, '#ffa868', 4.6, [1.4, .62, .2], '#7a8cc8', '#fbc6a0', '#83766e', 1.25, .12],
    [.84, '#ff9468', 1.6, [1.5, .52, .16], '#6474b2', '#dda59c', '#6c6470', 1.32, .62], [.875, '#c99aa8', .25, [1.5, .5, .16], '#5464a0', '#ab8ea4', '#5c5868', 1.32, .95], [.876, '#a9bdf0', .25, [-.55, 1, .35], '#5464a0', '#ab8ea4', '#5c5868', 1.32, .95],
    [.94, '#a9bdf0', 1.7, [-.55, 1, .35], '#4e5e98', '#8890b8', '#524f62', 1.25, 1], [1, '#a9bdf0', 2, [-.55, 1, .35], '#485890', '#7e86ae', '#4e4c5e', 1.22, 1]
  ];
  const mixC = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k);
  function light(c, snow) {
    let i = 0; while (i < DAY.length - 2 && DAY[i + 1][0] <= c) i++; const A = DAY[i], B = DAY[i + 1], k = Math.max(0, Math.min(1, (c - A[0]) / (B[0] - A[0]))), m = (a, b) => a + (b - a) * k;
    const l = { sun: mixC(A[1], B[1], k), int: m(A[2], B[2]), dir: A[3].map((v, j) => m(v, B[3][j])), top: mixC(A[4], B[4], k), hor: mixC(A[5], B[5], k), gr: mixC(A[6], B[6], k), env: m(A[7], B[7]), lamp: m(A[8], B[8]) };
    if (snow) { l.int *= .74; l.env *= .9; l.gr.lerp(l.hor, .55); } return l; // снег сам отражает много света
  }

  function setKinds(th) { // какой цвет каким материалом покрыт
    kinds = { '#4d7391': K.glass, '#42586a': K.glass, '#2d5fa8': K.glass, '#8fc3de': K.glass, '#3b5570': K.glass, '#3f7f94': K.water, '#7fb0bd': K.water, '#bfe0f5': K.water, '#f7efdf': K.paint, '#f4ead6': K.paint, '#fbf5e8': K.paint, '#b98a5e': K.wood, '#a8703f': K.wood, '#8a5a34': K.wood, '#d99c6a': K.wood, '#c98f55': K.wood, '#b5654a': K.tile, '#e9e2d6': K.plaster, '#7a5638': K.wood };
    const set = (c, k) => { for (const x of [].concat(c)) kinds[x] = k; };
    set(th.walls, K.plaster); set([th.stone, th.stoneD, th.curb], K.plaster); set(th.leaf, K.leaf); if (th.frost) set(th.frost, K.leaf); if (th.litter) set(th.litter, K.leaf); set(th.flats, th.snow ? K.snow : K.gravel); set(th.roofs, th.snow ? K.snow : K.tile);
    set([th.ground, th.walk], th.snow ? K.snow : K.paving); set(th.stone, K.paving); set(th.grass, th.snow ? K.snow : K.grass); set([th.road, th.cross], K.asphalt); if (th.snow) set(['#fff', '#f4f8ff'], K.snow);
  }

  // ---------- предметы ----------
  const CARC = ['#a3221c', '#d9dadb', '#24476e', '#3c4a44', '#8c8f93', '#1f2126', '#b9b2a2', '#6b1f25'];
  const W = '#12161c', TY = '#17171a';
  function loft(sec, e = 3.4, N = 20) { // гладкое тело по сечениям [x, полуширина, низ, верх]
    const v = [], ix = [];
    for (const [x, w, a, b] of sec) for (let i = 0; i < N; i++) { const t = i / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); v.push(x, (a + b) / 2 + (b - a) / 2 * Math.sign(s) * Math.abs(s) ** (2 / e), w * Math.sign(c) * Math.abs(c) ** (2 / e)); }
    for (let k = 0; k < sec.length - 1; k++) for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + (i + 1) % N, c = a + N, d = b + N; ix.push(a, c, b, b, c, d); }
    for (const k of [0, sec.length - 1]) { const m = v.length / 3, [x, , a, b] = sec[k]; v.push(x, (a + b) / 2, 0); for (let i = 0; i < N; i++) { const p = k * N + i, q = k * N + (i + 1) % N; k ? ix.push(m, q, p) : ix.push(m, p, q); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return flat(g);
  }
  const CAR = {
    body: loft([[-2.04, .68, .36, .72], [-1.97, .84, .27, .86], [-1.5, .92, .22, .93], [-.6, .95, .2, .95], [.6, .95, .2, .93], [1.2, .93, .22, .87], [1.75, .87, .25, .77], [2, .7, .33, .64]]),
    glass: loft([[-1.66, .62, .8, .93], [-1.05, .74, .8, 1.32], [-.4, .77, .8, 1.43], [.25, .76, .8, 1.38], [1.12, .66, .8, .89]]),
    roof: loft([[-1.12, .58, 1.2, 1.31], [-.9, .66, 1.26, 1.4], [-.35, .69, 1.3, 1.465], [.15, .66, 1.26, 1.42], [.34, .58, 1.2, 1.34]])
  };
  const wheels = (b, xs, z, r = .62) => { for (const x of xs) for (const s of [-1, 1]) { b.add(S.cyl, TY, x, r / 2, s * z - s * .12, r, .26, r, s * Math.PI / 2); b.add(S.cyl, '#9a9da3', x, r / 2, s * z + s * .1, r * .6, .06, r * .6, s * Math.PI / 2); } };
  function car(b, c, taxi) { // перед смотрит в +x
    wheels(b, [-1.25, 1.27], .8);
    b.kind = K.car; b.add(CAR.body, c, 0, 0, 0); b.add(CAR.roof, c, 0, 0, 0); b.kind = K.glass; b.add(CAR.glass, W, 0, 0, 0); b.kind = K.car;
    for (const s of [-1, 1]) {
      b.kind = K.lamp; b.add(S.ball, '#f5f3e6', 1.78, .6, s * .62, .42, .16, .34); b.add(S.ball, '#8e1216', -1.95, .7, s * .64, .22, .18, .38); b.kind = K.car; b.add(S.ball, c, .72, .98, s * 1.0, .24, .17, .24);
      b.box('#0d0f12', .1, .925, s * .74, .03, .03, .3); b.add(S.box, c, .86, .92, s * .69, .84, .05, .06, 0, 0, -.62); b.add(S.box, c, -.38, .98, s * .775, .09, .4, .03, -s * .12);
    }
    b.box('#15171a', 1.99, .42, 0, .05, .14, .9); b.box('#e8e6df', -2.04, .5, 0, .03, .12, .5); b.box('#2a2d31', 1.16, .845, 0, .06, .05, 1.2);
    if (taxi) { b.rbox('#f0eee6', -.35, 1.45, 0, .26, .18, .7, .07, .03); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.box(i % 2 ? '#111' : '#eee', -.95 + i * .2, .62, s * .945, .2, .12, .03); }
    b.kind = null;
  }
  function van(b, c) {
    wheels(b, [-1.6, 1.6], .92, .7); b.kind = K.car;
    b.rbox('#d9d8d2', -.55, .3, 0, 3.9, 1.6, 2.05, .2, .08);
    b.rbox(c, 1.85, .3, 0, 1.35, 1.0, 1.98, .4, .1);
    b.kind = K.glass; b.rbox(W, 1.55, 1.18, 0, .9, .42, 1.75, .2, .1); b.kind = K.car;
    for (let i = 0; i < 6; i++) b.box('#c9c8c2', -2.2 + i * .66, 1.88, 0, .07, .05, 1.8); for (const s of [-1, 1]) { b.kind = K.lamp; b.add(S.ball, '#f5f3e6', 2.46, .75, s * .7, .16, .2, .34); b.box('#8e1216', -2.5, .7, s * .85, .05, .4, .14); } b.kind = null;
  }
  function bus(b, c) {
    wheels(b, [-2.4, 2.3], .98, .84); b.kind = K.car;
    b.rbox(c, 0, .3, 0, 7.4, 1.75, 2.15, .4, .12);
    b.rbox('#cfd0cd', -.2, 2.0, 0, 6.6, .12, 1.7, .3, .04);
    b.rbox(c, -1.6, 2.08, 0, 1.5, .25, 1.1, .2, .06); b.rbox('#cfd6dd', 1.5, 2.08, 0, 1, .16, .9, .15, .04);
    b.rbox(W, 3.35, 1.1, 0, .72, .85, 1.95, .25, .1);
    for (let i = 0; i < 6; i++) for (const z of [-1.08, 1.08]) b.box(W, -2.9 + i, 1.15, z, .75, .6, .05, 0); b.kind = null;
  }
  function scooter(b, c) {
    for (const x of [-.75, .8]) b.add(S.cyl, TY, x, .3, -.09, .6, .18, .6, Math.PI / 2); b.kind = K.car;
    b.rbox(c, -.4, .4, 0, 1.2, .45, .55, .2, .08); b.rbox(c, .62, .35, 0, .3, .9, .6, .12, .06);
    b.box('#333', .55, 1.2, 0, .1, .1, 1);
    b.kind = 0; b.add(S.cap, '#2c3442', -.25, .8, 0, .5, .95, .8); for (const s of [-1, 1]) { b.add(S.cap, '#2c3442', -.15, 1.42, s * .38, .2, .72, .2, 0, 0, -1.75); b.add(S.cap, '#23262e', -.2, .8, s * .24, .26, .75, .26, 0, 0, -1.5); } b.kind = K.car; b.add(S.ball, c, -.1, 1.88, 0, .5, .5, .5); b.kind = null;
  }
  const VEH = {
    car: { make: car, hl: 2, hw: .95, dmg: 26 }, taxi: { make: b => car(b, '#ffc928', 1), hl: 2, hw: .95, dmg: 26 },
    van: { make: van, hl: 2.5, hw: 1.05, dmg: 32 }, bus: { make: bus, hl: 3.7, hw: 1.1, dmg: 38 }, scooter: { make: scooter, hl: 1.1, hw: .45, dmg: 16 }
  };
  const gcache = {};
  const cached = (k, fn) => gcache[k] || (gcache[k] = (() => { const b = new Builder(1); fn(b); return b.geo(); })());
  function mesh(g, m = matObj, cast = true) { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; }
  function vehicle(type, r) { const c = r.pick(CARC); return mesh(cached('v' + type + c, b => VEH[type].make(b, c))); }

  const SKIN = ['#f0c09a', '#d99a6c', '#8f5a3c', '#f5cfae'], CLO = ['#9c3a34', '#3d5f86', '#b08a3a', '#4d6b52', '#6d5570', '#cfc9bc', '#b57a80', '#2b3a52', '#3a3b40'], HAIR = ['#3b2a22', '#6a4526', '#d8a24a', '#22222a', '#b9b9c0'];
  // Прохожий одной сеткой: походку считает шейдер, поэтому людей может быть много
  function walker(r, winter, stand) {
    const c = r.pick(CLO), h = r.pick(HAIR), sk = r.pick(SKIN), kind = r.pick([0, 1, 2, 3, 3, 0]), p = r.pick(['#39415f', '#6b5b4a', '#2f3b46', '#7b3f58']), cap = r.pick(CLO), bag = r.pick(CLO);
    return mesh(cached(['wk', c, h, sk, kind, p, cap, bag, !!winter, !!stand].join(), b => {
      b.add(S.cap, c, 0, .62, 0, .46, 1.0, .78); for (const q of [-1, 1]) { b.add(S.cap, c, .02, .72, q * .43, .2, .82, .2, q * -.1); b.add(S.ball, sk, .05, .7, q * .47, .15, .17, .15); }
      b.add(S.cap, sk, 0, 1.5, 0, .2, .3, .2); b.add(S.ball, sk, .04, 1.8, 0, .4, .46, .38); b.add(S.ball, winter ? cap : h, -.03, 1.86, 0, .45, .42, .43);
      if (kind == 1) b.rbox('#fff7e8', .1, .35, .72, .4, .5, .3, .06, .03); if (kind == 2) { b.add(S.cyl, '#cbb486', 0, 1.98, 0, 1, .04, 1); b.add(S.cyl, '#b99c66', 0, 2.0, 0, .5, .18, .5); } if (kind == 3) b.rbox(bag, -.42, .85, 0, .34, .7, .6, .12, .06);
      for (const q of [-1, 1]) { b.kind = stand ? null : q > 0 ? K.legL : K.legR; b.add(S.cap, p, 0, .02, q * .2, .24, .8, .25); b.box('#2c2430', .08, 0, q * .2, .4, .14, .26); }
    }));
  }
  // Остановка: павильон у стены, скамейка, знак и разметка. s: сторона дороги, -1 ближняя, 1 дальняя
  function busStop(c, x, s) {
    const { b } = c, z = -26 - s * 4.02, f = s; b.kind = K.car; // f: куда смотрит открытая сторона
    for (const q of [-1.3, 1.3]) { b.box('#3a4550', x + q, 0, z - f * .32, .09, 1.95, .09); b.box('#3a4550', x + q, 0, z + f * .3, .07, 1.95, .07); }
    b.kind = K.glass; b.box('#7fa3b5', x, .35, z - f * .36, 2.55, 1.3, .05); b.kind = K.car; b.rbox('#2f7d6b', x, 1.95, z + f * .02, 2.95, .1, 1.02, .1, .03); b.box('#e8b90f', x, 1.97, z + f * .51, 2.6, .1, .04); b.kind = K.wood; b.box('#a8703f', x - .25, .42, z - f * .12, 1.7, .07, .36); b.kind = null; for (const q of [-.95, .45]) b.box('#3a4550', x + q, 0, z - f * .12, .07, .42, .3);
    b.box('#d9d8d2', x + 1.05, .45, z - f * .3, .5, 1.05, .04); b.box('#b3403a', x + 1.05, .8, z - f * .27, .4, .5, .02); b.add(S.cyl, '#8b929b', x - 1.95, 0, z + f * .62, .07, 2.3, .07); b.rbox('#f2c414', x - 1.95, 1.95, z + f * .62, .62, .5, .06, .06, .02); b.box('#1c2530', x - 1.95, 2.08, z + f * .62, .4, .24, .1); b.box('#fff3d0', x, 1.9, z, 1.9, .04, .12);
    for (let i = 0; i < 7; i++) b.add(S.box, '#e6b91a', x - 3 + i, .03, -26 - s * 2.16, .95, .02, .1, 0, i % 2 ? .5 : -.5); // жёлтый зигзаг на асфальте
  }
  function person(r, winter) { // смотрит в +x
    const g = new T.Group(), c = r.pick(CLO), h = r.pick(HAIR), sk = r.pick(SKIN), kind = r.int(0, 4), p = r.pick(['#39415f', '#6b5b4a', '#2f3b46', '#7b3f58']);
    const body = mesh(cached(['p', c, h, sk, kind, !!winter].join(), b => {
      b.add(S.cap, c, 0, .62, 0, .46, 1.0, .78);
      for (const q of [-1, 1]) { b.add(S.cap, c, .02, .72, q * .43, .2, .82, .2, q * -.1); b.add(S.ball, sk, .05, .7, q * .47, .15, .17, .15); }
      b.add(S.cap, sk, 0, 1.5, 0, .2, .3, .2); b.add(S.ball, sk, .04, 1.8, 0, .4, .46, .38); b.add(S.ball, winter ? r.pick(CLO) : h, -.03, 1.86, 0, .45, .42, .43);
      if (kind == 1) b.rbox('#fff7e8', .1, .35, .72, .4, .5, .3, .06, .03);
      if (kind == 2) { b.add(S.cyl, '#cbb486', 0, 1.98, 0, 1, .04, 1); b.add(S.cyl, '#b99c66', 0, 2.0, 0, .5, .18, .5); }
      if (kind == 3) b.rbox(r.pick(CLO), -.42, .85, 0, .34, .7, .6, .12, .06);
      if (kind == 4) { b.rbox('#3b4763', .95, .45, 0, .95, .45, .6, .2, .08); b.add(S.ball, '#2a334a', .7, .95, 0, .6, .5, .62); b.box('#444', .5, .9, 0, .1, .08, .7); }
    }));
    const lg = cached('leg' + p, b => { b.add(S.cap, p, 0, -.7, 0, .24, .8, .25); b.box('#2c2430', .08, -.72, 0, .4, .14, .26); });
    const l = mesh(lg), q = mesh(lg); l.position.set(0, .72, .2); q.position.set(0, .72, -.2); g.add(body, l, q); g.userData = { l, q };
    return g;
  }

  // Крона из сотен листьев-пластинок с нормалями наружу. Света сверху больше, поэтому низ темнее.
  function crown(seed, n, blobs, big = 1) {
    const r = rng(seed), p = [], nn = [], a = [];
    for (let i = 0; i < n; i++) {
      const B = blobs[i % blobs.length], z = r.range(-.45, 1), t = r() * 6.283, q = Math.sqrt(1 - z * z), d = [q * Math.cos(t), z, q * Math.sin(t)], R = B[3] * r.range(.72, 1.06), c = [B[0] + d[0] * R, B[1] + d[1] * R * .85, B[2] + d[2] * R];
      const nv = new T.Vector3(...d).add(new T.Vector3(r() - .5, r() * .7, r() - .5)).normalize(), u = new T.Vector3(r() - .5, r() - .5, r() - .5).cross(nv).normalize(), w = nv.clone().cross(u), s = r.range(.10, .19) * big, pt = (x, y) => [c[0] + (u.x * x + w.x * y) * s, c[1] + (u.y * x + w.y * y) * s, c[2] + (u.z * x + w.z * y) * s];
      const A = pt(-1, -.5), b = pt(.2, -.9), C = pt(1, .5), D = pt(-.2, .9), k = (.55 + .45 * clamp01(z * .7 + .45)) * r.range(.78, 1.18);
      p.push(...A, ...b, ...C, ...A, ...C, ...D); for (let q = 0; q < 6; q++) { nn.push(...d.map((v, i) => v * .75 + [nv.x, nv.y, nv.z][i] * .45)); a.push(k); }
    }
    return { p: new Float32Array(p), n: new Float32Array(nn), a: new Float32Array(a) };
  }
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const crowns = (n, big) => [1, 2, 3].map(i => { const r = rng(i * 17); const bl = [[0, 0, 0, .8]]; for (let k = 0; k < 5; k++) { const t = k * 1.257 + r(); bl.push([Math.cos(t) * .52, r.range(-.15, .35), Math.sin(t) * .52, r.range(.42, .6)]); } return crown(i, n, bl, big); }), CROWNS = crowns(330, 1), CROWNS_LO = crowns(190, 1.32);
  const FIR = (() => { const r = rng(9), p = [], n = [], a = []; for (let k = 0; k < 8; k++) for (let i = 0; i < 15; i++) { const t = i / 15 * 6.283 + k + r() * .3, y = .35 + k * .3, R = (1.15 - k * .135) * r.range(.85, 1.1), w = .13 + .1 * R, c = Math.cos(t), s = Math.sin(t); p.push(0, y + .42, 0, c * R - s * w, y, s * R + c * w, c * R + s * w, y, s * R - c * w); for (let q = 0; q < 3; q++) { n.push(c * .5, .8, s * .5); a.push(q ? 1.1 : .55); } } return { p: new Float32Array(p), n: new Float32Array(n), a: new Float32Array(a) }; })();
  function tree(b, th, r, x, z, s = 1, y = 0) {
    b.add(S.cyl, '#7a5638', x, y, z, .2 * s, 1.7 * s, .2 * s);
    if (th.snow && !(th.frost && r.chance(.7))) { const a = r() * 6; b.add(FIR, r.pick(th.leaf), x, y, z, s * 1.1, s * 1.1, s * 1.1, 0, a); b.add(FIR, '#f4f8ff', x, y + .1 * s, z, s * .82, s * 1.1, s * .82, 0, a + .25); return; }
    const k = r.range(1.05, 1.35) * s, lf = th.frost || th.leaf, c = r.pick(lf); b.add(S.leaf, th.frost ? lf[1] : th.litter ? c : lf[2], x, y + 2 * s, z, k * 1.25, k * 1.05, k * 1.25, 0, 0, 0); if (th.litter) for (let i = 0; i < 7; i++) b.box(r.pick(th.litter), x + r.range(-1.2, 1.2) * s, y + .02, z + r.range(-1.2, 1.2) * s, .2, .03, .14); b.add(r.pick(b.lo ? CROWNS_LO : CROWNS), c, x, y + 2.3 * s, z, k, k, k, 0, r() * 6.28);
  }
  function lamp(c, x, z, side) {
    const { b, pools } = c;
    b.add(S.cyl, '#3c4157', x, 0, z, .16, 3, .16); b.box('#3c4157', x + side * .45, 2.95, z, 1, .1, .12);
    b.add(S.ball, '#ffe9bd', x + side * .9, 2.9, z, .42, .3, .42, 0, 0, 0, K.lamp); pools.push([x + side * 1.2, z, 6.5]);
  }
  function umbrella(b, r, x, z, c) { b.add(S.cyl, '#8a6a4a', x, 0, z, .1, 1.7, .1); for (let i = 0; i < 1; i++) b.add(S.cone, c, x, 1.5, z, 1.9, .55, 1.9, 0, r()); b.add(S.cone, '#fff', x, 1.78, z, 1.0, .3, 1.0, 0, r()); }
  function flowers(b, r, x, z, w, d, y = 0) {
    b.rbox('#a97750', x, y, z, w, .32, d, .08, .03); b.box('#3f5a2c', x, y + .3, z, w - .14, .12, d - .14);
    const n = Math.round(w * d * 9); for (let i = 0; i < n; i++) b.add(S.leaf, r.pick(['#b8455c', '#c9a03a', '#ddd8cc', '#b9652f', '#80579a']), x + r.range(-.5, .5) * (w - .25), y + .48, z + r.range(-.5, .5) * (d - .25), .24, .2, .24);
  }
  function awning(c, x, z, len, side, color) { // навес над витриной вдоль улицы; side: куда смотрит улица
    const { b } = c, n = Math.max(3, Math.round(len / .5)), w = len / n;
    for (let i = 0; i < n; i++) b.add(S.box, i % 2 ? '#cfc8ba' : color, x + side * .5, 1.45, z - len / 2 + w * (i + .5), 1.15, .1, w, 0, 0, -side * .38);
    b.add(S.box, '#ffd98a', x + side * .03, .35, z, .08, .9, len * .8, 0, 0, 0, K.lit + .1); c.pools.push([x + side * .9, z, 3.4, len * 1.1]);
  }

  function windows(c, x, z, w, d, h) { // окна на южной и боковых стенах
    const { b, r } = c, rows = Math.max(1, Math.floor(h / 1.35));
    const one = (X, Y, Z, sx, sz) => {
      const lit = r.chance(.66);
      b.box('#cfc8ba', X, Y - .08, Z, sx > sz ? sx + .18 : sx * .8, .96, sx > sz ? sz * .8 : sz + .18);
      lit ? b.add(S.box, r.pick(['#ffd27a', '#ffc25e', '#ffe3a6']), X, Y, Z, sx, .8, sz, 0, 0, 0, K.lit + r() * .9) : b.box('#42586a', X, Y, Z, sx, .8, sz);
    };
    for (let k = 0; k < rows; k++) {
      const y = .4 + k * 1.3; if (y + .8 > h) break;
      const nx = Math.max(1, Math.floor(w / 1.25)); for (let i = 0; i < nx; i++) one(x - w / 2 + w * (i + .5) / nx, y, z + d / 2, .62, .1);
      if (k || !c.shop) { const nz = Math.max(1, Math.floor(d / 1.5)); for (let i = 0; i < nz; i++) for (const s of [-1, 1]) one(x + s * w / 2, y, z - d / 2 + d * (i + .5) / nz, .1, .62); }
    }
  }
  function house(c, x, z, w, d, opt = {}) {
    const { b, th, r } = c, h = opt.h || r.range(2.7, 4.3), wall = opt.wall || r.pick(th.walls), gable = opt.gable ?? r.chance(th.gable);
    b.box(wall, x, 0, z, w, h, d); b.box(th.stoneD, x, 0, z, w + .14, .3, d + .14);
    c.shop = opt.shop; windows(c, x, z, w, d, h);
    if (gable) {
      const roof = r.pick(th.roofs), rh = Math.min(w, d) * .36, along = d >= w, hip = r.chance(.4), L = along ? d : w, Q = along ? w : d;
      b.box('#b9b0a0', x, h, z, w + .3, .14, d + .3);
      b.add(hip ? S.hip : S.gable, roof, x, h + .13, z, Q + .55, rh, L + .5, 0, along ? 0 : Math.PI / 2);
      if (!hip) b.rbox(th.snow ? '#fff' : roof, x, h + rh + .05, z, along ? .3 : L + .5, .16, along ? L + .5 : .3, .06, .03);
      const cx = x + r.range(-.22, .22) * w, cz = z + r.range(-.3, .3) * d; b.box('#b5654a', cx, h + rh * .3, cz, .55, rh * .7 + .7, .55); b.box('#a89c8c', cx, h + rh + .95, cz, .7, .14, .7); b.box('#30283a', cx, h + rh + 1.07, cz, .36, .04, .36);
      if (th.snow) b.box('#fff', cx, h + rh + 1.09, cz + .2, .7, .1, .3);
      else if (along && w > 3.5 && r.chance(.6)) { const s = r.pick([-1, 1]); b.box('#8fc3de', x + s * w * .27, h + rh * .42, z - d * .2, .7, .5, .8); }
    } else {
      const f = r.pick(th.flats); b.box(f, x, h, z, w, .08, d);
      for (const s of [-1, 1]) { b.box(wall, x + s * (w / 2 - .1), h, z, .3, .5, d + .1); b.box(wall, x, h, z + s * (d / 2 - .1), w + .1, .5, .3); b.box('#cfc8ba', x + s * (w / 2 - .1), h + .48, z, .38, .08, d + .16); b.box('#cfc8ba', x, h + .48, z + s * (d / 2 - .1), w + .16, .08, .38); }
      const y = h + .08, k = r.int(0, 3);
      if (k == 0) { // сад на крыше
        b.box(th.snow ? '#fff' : th.grass, x, y, z - d * .12, w - 1.1, .12, d * .5); b.at(0, 0, 0); tree(b, th, r, x - w * .15, z - d * .2, .55, y); tree(b, th, r, x + w * .2, z - d * .02, .42, y);
        b.box('#b98a5e', x, y, z + d * .3, w - 1.1, .06, d * .2); b.add(S.cone, '#ff7a59', x, y + .9, z + d * .3, 1.4, .4, 1.4); b.add(S.cyl, '#fff', x, y, z + d * .3, .08, 1.1, .08);
      } else if (k == 1) { // солнечные панели
        const n = Math.max(1, Math.floor((d - 1.4) / 1.3)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { b.add(S.box, '#2d5fa8', x + s * w * .2, y + .25, z - d / 2 + 1.2 + i * 1.3, w * .34, .07, .9, .35); b.add(S.box, '#9cc4f0', x + s * w * .2, y + .3, z - d / 2 + 1.2 + i * 1.3, w * .34, .05, .06, .35); }
      } else if (k == 2) { // кондиционеры и бак
        for (let i = 0; i < 3; i++) { const X = x + r.range(-.28, .28) * w, Z = z - d * .3 + i * d * .3; b.rbox('#e6e9ee', X, y, Z, 1, .6, .8, .08, .04); b.add(S.cyl, '#4b5263', X, y + .6, Z, .6, .04, .6); b.box('#aab2c0', X, y + .63, Z, .55, .03, .08); }
        b.add(S.cyl, '#b0774f', x + w * .22, y + .3, z - d * .02, 1.1, 1.1, 1.1); b.add(S.cone, '#8a4f3a', x + w * .22, y + 1.4, z - d * .02, 1.35, .5, 1.35);
      } else { // бельё на верёвках
        b.box('#d99c6a', x, y, z, w - 1.2, .05, d - 1.4);
        for (let j = 0; j < 2; j++) { const Z = z - d * .2 + j * d * .35; b.box('#fff', x, y + 1.05, Z, w - 1.3, .03, .03); for (let i = 0; i < 4; i++) b.add(S.box, r.pick(CLO), x - w * .28 + i * w * .19, y + .5, Z, w * .14, .56, .05, .35); }
      }
    }
    return h;
  }
  function park(c, x, z, w, d) {
    const { b, th, r } = c;
    b.rbox(th.curb, x, 0, z, w, .14, d, .5, .04); b.rbox(th.grass, x, .06, z, w - .3, .14, d - .3, .4, .04);
    b.box(th.walk, x, .19, z, .9, .04, d - .4); b.add(S.disc, th.walk, x, .19, z, 3.6, .05, 3.6);
    b.add(S.disc, '#e9e2d6', x, .2, z, 2.6, .4, 2.6); b.add(S.disc, th.snow ? '#bfe0f5' : '#3f7f94', x, .5, z, 2.2, .12, 2.2); b.add(S.disc, '#e9e2d6', x, .5, z, .7, .8, .7); b.add(S.disc, '#7fb0bd', x, 1.25, z, .55, .08, .55);
    const n = Math.floor(d / 3.2); for (let i = 0; i < n; i++) { const Z = z - d / 2 + (i + .5) * d / n; if (Math.abs(Z - z) < 2.2) continue; for (const s of [-1, 1]) if (r.chance(.8)) tree(b, th, r, x + s * w * .3, Z, r.range(.65, .85)); }
    for (const s of [-1, 1]) { b.box('#a8703f', x + .9, .5, z + s * 3, .5, .1, 1.5); b.box('#8a5a34', x + 1.15, .55, z + s * 3, .1, .5, 1.5); }
  }
  function market(c, x, z, w, d) {
    const { b, th, r } = c; b.box(th.walk, x, 0, z, w, .1, d);
    const n = Math.floor(d / 2.7); for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const X = x + s * w * .25, Z = z - d / 2 + (i + .5) * d / n, k = r.pick(['#97403a', '#3f6f68', '#a87c3c', '#40597e']);
      b.box('#b98a5e', X + s * .35, .1, Z, .8, .7, 1.7);
      for (let q = 0; q < 6; q++) b.add(S.leaf, r.pick(['#ff5a4e', '#ffb02e', '#7ccf4a', '#c0392b', '#ffe066']), X + s * .4 + r.range(-.2, .2), .9, Z - .65 + q * .26, .3, .28, .3);
      for (let q = 0; q < 5; q++) b.add(S.box, q % 2 ? '#d6d0c2' : k, X - s * .1, 1.75, Z - .88 + q * .44, 1.35, .08, .44, 0, 0, -s * .25);
      for (const e of [-.9, .9]) b.box('#8a6a4a', X + s * .5, 0, Z + e, .08, 1.7, .08);
    }
  }
  function parked(b, x, z, r) { b.at(x, 0, z, Math.PI / 2 * r.pick([1, -1])); car(b, r.pick(CARC)); b.at(); }

  // ---------- препятствия ----------
  const HILL = { a: 3, b: 9, c: 13, d: 19, h: 1.7 }, STAIR = { a: 5, b: 9, c: 13, d: 17, h: 1.7 };
  function heightAt(kind, u) { // высота дороги
    const P = kind == 'hill' ? HILL : kind == 'stairs' ? STAIR : null; if (!P || u <= P.a || u >= P.d) return 0;
    let t = u < P.b ? (u - P.a) / (P.b - P.a) : u > P.c ? (P.d - u) / (P.d - P.c) : 1;
    if (kind == 'stairs') t = Math.min(1, Math.ceil(t * 7) / 7);
    return t * P.h;
  }
  function hill(c, X) {
    const { b, th } = c, P = HILL, L = P.b - P.a, a = Math.atan2(P.h, L), len = Math.hypot(P.h, L);
    b.add(S.wedge, th.stoneD, X, 0, -(P.a + P.b) / 2, GAP, P.h, L); b.box(th.stoneD, X, 0, -(P.b + P.c) / 2, GAP, P.h, P.c - P.b); b.add(S.wedge, th.stoneD, X, 0, -(P.c + P.d) / 2, GAP, P.h, L, 0, Math.PI);
    const slab = (col, dx, w, y, dir, mid, l, k = 1) => { b.k = k; b.add(S.box, col, X + dx, P.h / 2 + y, -mid, w, .06, l, dir * a); b.k = 1; };
    slab(th.road, 0, ROAD, 0, 1, (P.a + P.b) / 2, len, 1.3); slab(th.road, 0, ROAD, 0, -1, (P.c + P.d) / 2, len, .82);
    b.k = 1.15; b.box(th.road, X, P.h, -(P.b + P.c) / 2, ROAD, .05, P.c - P.b); b.k = 1;
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { // шевроны подъёма
      const t = (i + .7) / 3.4, u = P.a + L * t, y = P.h * t + .08; b.add(S.box, '#d8c88e', X + s * .52, y, -u, 1.3, .05, .34, a, s * -.6);
      const u2 = P.d - L * t; b.add(S.box, '#c9ccd2', X + s * .52, y, -u2, 1.3, .05, .34, -a, s * -.6);
    }
    for (const s of [-1, 1]) { // зелёные края
      const x = X + s * (GAP / 2 - .3); b.box(th.snow ? '#fff' : th.grass, x, P.h, -(P.b + P.c) / 2, .6, .25, P.c - P.b);
      b.add(S.box, th.snow ? '#fff' : th.grass, x, P.h / 2, -(P.a + P.b) / 2, .6, .22, len, a); b.add(S.box, th.snow ? '#fff' : th.grass, x, P.h / 2, -(P.c + P.d) / 2, .6, .22, len, -a);
      for (let i = 0; i < 3; i++) b.add(S.leaf, th.leaf[i % th.leaf.length], x, P.h + .35, -(P.b + .6 + i * 1.4), .7, .7, .7, 0, i);
    }
  }
  function stairs(c, X) {
    const { b, th } = c, P = STAIR, n = 7, L = P.b - P.a, d = L / n;
    for (let i = 0; i < n; i++) for (const s of [0, 1]) {
      const y = P.h * (i + 1) / n, u = s ? P.d - (i + .5) * d : P.a + (i + .5) * d; b.k = i % 2 ? 1 : .88;
      b.box(th.stone, X, 0, -u, GAP - .1, y, d); b.k = 1; b.box('#cfc8ba', X, y, -(u + (s ? d * .36 : -d * .36)), GAP - .5, .04, .13);
    }
    b.box(th.stone, X, 0, -(P.b + P.c) / 2, GAP - .1, P.h, P.c - P.b);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { b.k = .85; b.box(th.stone, X - 1.5 + i, P.h, -(P.b + .5 + j), 1, .03, 1); b.k = 1; }
    for (const s of [-1, 1]) {
      const x = X + s * (GAP / 2 - .32), a = Math.atan2(P.h, L), len = Math.hypot(P.h, L) + .2;
      b.add(S.box, '#5b2f2b', x, P.h / 2 + .95, -(P.a + P.b) / 2, .14, .14, len, a); b.add(S.box, '#5b2f2b', x, P.h / 2 + .95, -(P.c + P.d) / 2, .14, .14, len, -a); b.box('#5b2f2b', x, P.h + .88, -(P.b + P.c) / 2, .14, .14, 4.1);
      for (const [u, y] of [[P.a + .3, 0], [P.b, P.h], [P.c, P.h], [P.d - .3, 0]]) b.box('#fff', x, y, -u, .18, 1.1, .18);
      flowers(b, c.r, X + s * 1.95, -(P.b + 2), .7, 2.4, P.h);
    }
  }
  function hole(c, X, u) {
    const { b, r } = c;
    b.add(S.disc, '#4a4553', X, 0, -u, 2.5, .07, 2.5); b.add(S.disc, '#b9b4ab', X, .02, -u, 2.0, .09, 2.0); b.add(S.disc, '#55505e', X, .05, -u, 1.7, .08, 1.7); b.add(S.disc, '#0b0810', X, .08, -u - .05, 1.52, .07, 1.5);
    b.add(S.disc, '#8d8a94', X - 1.15, .08, -u + 1.35, 1.45, .14, 1.45); b.add(S.ring, '#65626e', X - 1.15, .22, -u + 1.35, 1.3, 1.3, .8, Math.PI / 2); b.box('#65626e', X - 1.15, .2, -u + 1.35, .9, .05, .14); b.box('#65626e', X - 1.15, .2, -u + 1.35, .14, .05, .9);
    for (const [x, z] of [[-1.35, -1.1], [-1.55, .1], [-.05, 1.75]]) { b.rbox('#a8431c', X + x, .02, -u + z, .62, .08, .62, .1, .02); b.add(S.cone, '#d1511f', X + x, .08, -u + z, .5, 1, .5); b.add(S.cone, '#fff', X + x, .42, -u + z, .36, .4, .36); b.add(S.cone, '#d1511f', X + x, .58, -u + z, .27, .5, .27); }
  }
  const WORKS = { a: 6, b: 16 };
  function works(c, X) { // раскопанная улица: проход только пешком по тротуару
    const { b, th, r } = c, L = WORKS.b - WORKS.a, m = -(WORKS.a + WORKS.b) / 2;
    b.kind = K.gravel; b.box('#6b5138', X - .4, .02, m, 3.3, .1, L - 1.2); b.box('#3f2f22', X - .5, .06, m - .6, 1.5, .1, L - 3.4);
    for (let i = 0; i < 9; i++) b.add(S.leaf, i % 2 ? '#7a5d40' : '#6a4f36', X + .7 + r.range(-.3, .3), -.1, m + 2.6 - i * .5, r.range(.8, 1.3), r.range(.7, 1.2), r.range(.8, 1.2), 0, r() * 6); b.kind = null;
    b.add(S.cyl, '#5d6b75', X - .5, .3, m + 1.8, .5, 5, .5, -Math.PI / 2);
    for (const u of [WORKS.a, WORKS.b]) { for (let i = 0; i < 8; i++) b.box(i % 2 ? '#d8d4c8' : '#b3241d', X - 1.9 + i * .43, .62, -u, .43, .34, .1); for (const s of [-1.6, 1.3]) b.box('#3a3d42', X + s, 0, -u, .1, .95, .5); for (const s of [-1.6, 1.3]) b.add(S.ball, '#ffa62b', X + s, .98, -u, .26, .26, .26, 0, 0, 0, K.lamp); }
    // каток
    b.at(X - .55, 0, m - 2.6); b.kind = K.car; b.rbox('#d39a1e', 0, .45, .1, 1.35, .75, 1.7, .2, .08); b.rbox('#d39a1e', 0, 1.9, .3, 1.35, .12, 1.3, .15, .04); b.kind = null; for (const x of [-.6, .6]) for (const z of [-.25, .85]) b.box('#24262b', x, 1.1, z, .08, .85, .08); b.add(S.cyl, '#8b8e92', .75, .5, -1.1, 1, 1.5, 1, 0, 0, Math.PI / 2); b.add(S.cyl, '#1d1d20', .7, .5, 1.05, 1, 1.4, 1, 0, 0, Math.PI / 2); b.at();
    for (let i = 0; i < 5; i++) { const z = -(WORKS.a + 1 + i * 2); b.add(S.cone, '#d1511f', X + 1.42, .08, z, .42, .85, .42); b.add(S.cone, '#ddd', X + 1.42, .36, z, .3, .34, .3); b.add(S.cone, '#d1511f', X + 1.42, .5, z, .23, .42, .23); }
  }
  function puddle(c, X, u) { // лужа, а зимой лёд
    const { b, th, r } = c; for (let i = 0; i < 5; i++) { b.kind = th.snow ? K.car : K.water; b.add(S.disc, th.snow ? '#a9c9dc' : '#8199a6', X + r.range(-.55, .55), .055 + i * .004, -u + r.range(-.9, .9), r.range(1.5, 2.5), .04, r.range(1.5, 2.4)); } b.kind = null;
  }
  function sign(text, w = 4, bg = '#ffd21f', fg = '#241d3d') {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(10, 10, 492, 108);
    g.fillStyle = fg; g.font = '800 78px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 70, 460);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(w, w / 4), new T.MeshBasicMaterial({ map: t })); m.rotation.x = -.95; return m;
  }

  // ---------- квартал ----------
  // plan: { feats:[{kind,u}|null ×3], start, finish:street, noTraffic }
  function chunk(i, plan, theme, halfW, level, seed, lazy) { // lazy: сетка достраивается вызовами job
    const th = THEMES[theme], r = rng(seed * 977 + i * 131 + 7), b = new Builder(), grp = new T.Group(); b.lo = !plan.fine;
    const c = { b, th, r, pools: [] }; setKinds(th);
    const X1 = Math.max(24, halfW + 6);
    // земля и дороги
    b.box(th.ground, 0, -.3, -SEG / 2, X1 * 2, .3, SEG);
    b.box(th.cross, 0, -.02, -26, X1 * 2, .05, 4.9);
    for (let x = -X1; x < X1; x += 2.4) b.box('#f7efdf', x, .03, -26, 1.2, .02, .13);
    for (const s of [-1, 1]) { b.box(th.walk, 0, -.02, -26 + s * 3.25, X1 * 2, .06, 1.6); b.box(th.curb, 0, 0, -26 + s * 2.5, X1 * 2, .07, .14); }
    STREETS.forEach((X, k) => {
      b.box(th.walk, X, -.02, -BLOCK / 2, GAP, .08, BLOCK);
      b.box(th.road, X, 0, -BLOCK / 2, ROAD, .08, BLOCK); b.box(th.road, X, 0, -26, ROAD, .07, 8);
      for (const s of [-1, 1]) { b.box(th.curb, X + s * (ROAD / 2 + .06), 0, -BLOCK / 2, .14, .13, BLOCK); for (let u = .8; u < BLOCK; u += 1.5) { b.k = .88; b.box(th.walk, X + s * 2.47, .05, -u, .62, .02, .06); b.k = 1; } }
      const f = plan.feats[k];
      if (!f || f.kind == 'puddle') for (let u = 1.5; u < BLOCK - 1; u += 3.2) b.box('#f4ead6', X, .075, -u, .14, .02, 1.5);
      for (const u of [22.75, 29.25]) for (let q = 0; q < 6; q++) b.box('#fbf5e8', X - 1.75 + q * .7, .065, -u, .38, .02, 1.35);
      if (f) { if (f.kind == 'hill') hill(c, X); if (f.kind == 'stairs') stairs(c, X); if (f.kind == 'hole') hole(c, X, f.u); if (f.kind == 'works') works(c, X); if (f.kind == 'puddle') puddle(c, X, f.u); }
    });
    // внутренние кварталы
    for (const X of [-5, 5]) {
      const w = 10 - GAP, k = r();
      if (k < .16) park(c, X, -BLOCK / 2, w, BLOCK - .6);
      else if (k < .27) market(c, X, -BLOCK / 2, w, BLOCK - .8);
      else {
        const n = r.pick([2, 2, 3]), gap = r.pick([.5, 2.4]), L = (BLOCK - .8 - gap * (n - 1)) / n;
        for (let q = 0; q < n; q++) {
          const z = -(.4 + L / 2 + q * (L + gap)), shop = r.chance(.65); house(c, X, z, w, L, { shop });
          if (shop) { const cc = r.pick(['#8e3a34', '#3c6a62', '#a67c3a', '#3d5578', '#7a4a5c']); for (const s of [-1, 1]) if (r.chance(.75) && plan.feats[(X < 0 ? 0 : 1) + (s > 0 ? 1 : 0)]?.kind != 'works') awning(c, X + s * w / 2, z, Math.min(L - 1, 4.5), s, cc); }
          if (gap > 1 && q < n - 1) { const Z = z - L / 2 - gap / 2; b.box(th.grass, X, 0, Z, w, .1, gap); tree(b, th, r, X - .9, Z, .75); tree(b, th, r, X + 1.1, Z, .6); }
        }
      }
    }
    // наружные кварталы
    for (const s of [-1, 1]) {
      let x = 10 + GAP / 2, row = 0;
      while (x < X1) {
        const w = row ? r.range(5.5, 8) : r.range(5, 7);
        if (r.chance(row ? .28 : .16)) park(c, s * (x + w / 2), -BLOCK / 2, w, BLOCK - .6);
        else {
          const n = r.pick([2, 3]), L = (BLOCK - .8 - (n - 1) * .8) / n;
          for (let q = 0; q < n; q++) { const z = -(.4 + L / 2 + q * (L + .8)), shop = !row && r.chance(.6); house(c, s * (x + w / 2), z, w, L, { shop, h: r.range(3, 5) }); if (shop && plan.feats[s < 0 ? 0 : 2]?.kind != 'works') awning(c, s * x, z, Math.min(L - 1, 4), -s, r.pick(['#8e3a34', '#3c6a62', '#a67c3a', '#3d5578'])); }
        }
        x += w; if (x > X1) break;
        const lane = 4.6; b.box(th.road, s * (x + lane / 2), 0, -BLOCK / 2, lane - 1.2, .06, BLOCK);
        if (r.chance(.7)) parked(b, s * (x + 1.7), -r.range(4, 9), r); if (r.chance(.6)) parked(b, s * (x + 2.9), -r.range(13, 18), r);
        for (let u = 2; u < BLOCK; u += 6) tree(b, th, r, s * (x + .1), -u, .6);
        x += lane; row++;
      }
    }
    // фонари, деревья и мелочи вдоль тротуаров
    STREETS.forEach((X, k) => {
      const f = plan.feats[k], busy = f && (f.kind == 'hill' || f.kind == 'stairs' || f.kind == 'works');
      for (const s of [-1, 1]) {
        lamp(c, X + s * 2.5, -(s > 0 ? 1.2 : 20.8), -s);
        if (!busy) { if (r.chance(.5)) flowers(b, r, X + s * 2.5, -r.range(4, 9), .55, 1.6); if (r.chance(.35)) { b.add(S.cyl, '#3f8f6a', X + s * 2.48, 0, -r.range(12, 17), .5, .8, .5); } }
      }
    });
    if (plan.start) { // магазин на старте
      const s = sign('ПРОДУКТЫ', 5); s.position.set(5, 6.5, -4); grp.add(s); awning(c, 2.8, -7, 6, -1, '#ffb400');
      for (let i = 0; i < 5; i++) { b.rbox('#c98f55', 2.25, 0, -4.4 - i * 1.1, .7, .45, .8, .06, .03); for (let q = 0; q < 5; q++) b.add(S.leaf, ['#ff5a4e', '#ffb02e', '#7ccf4a', '#ffe066', '#a855c7'][i], 2.25 + r.range(-.2, .2), .5, -4.4 - i * 1.1 + r.range(-.25, .25), .28, .26, .28); }
    }
    // остановки: где они есть, решаем до сборки сетки, людей на них ставим потом
    const stops = []; if (!plan.noTraffic && !plan.start) for (const u of [LANES.carNear, LANES.carFar]) if (r.chance(.55)) { const q = { u, x: r.pick([-5, 5]), s: u == LANES.carNear ? -1 : 1, wait: [] }; stops.push(q); busStop(c, q.x, q.s); }
    let job = null; const own = grp.userData.own = [];
    own.push(...grp.children.map(o => o.geometry));
    job = b.job(G => { grp.add(mesh(G, matWorld)); own.push(G); }); if (!lazy) { job(0); job = null; }
    if (c.pools.length) { const p = new T.Mesh(poolsGeo(c.pools), matPool); p.renderOrder = 2; grp.add(p); own.push(p.geometry); } // пятна света под фонарями одной сеткой
    grp.position.z = -i * SEG;

    // движение на поперечной улице
    const lanes = [];
    if (!plan.noTraffic) {
      const span = X1 + 8, dir = r.pick([1, -1]);
      const mk = (u, d, ped) => {
        const L = { u, dir: d, ped, span, list: [] }; if (!ped) { const q = stops.find(q => q.u == u); if (q) L.stop = q.x; }
        let x = -span + r.range(0, 8); const dens = Math.max(.74, 1 - level * .033);
        while (x < span - (ped ? 2 : 7)) {
          const type = ped ? 'ped' : r.pick(['car', 'car', 'taxi', 'van', 'bus', 'scooter', 'scooter']), o = ped ? walker(r, th.snow) : vehicle(type, r), v = ped ? { hl: .4, hw: .4, dmg: 9 } : VEH[type];
          const dir = ped ? r.pick([1, -1]) : d, V = ped ? r.pick([[1.2, 2], [1.4, 2.2], [2, 2.9], [3.2, 4.2]]) : { car: [4.4, 7.2], taxi: [5.4, 7.8], van: [4, 6], bus: [3.4, 4.8], scooter: [5.4, 8.8] }[type];
          const v0 = r.range(...V) + (ped ? 0 : level * .14), du = ped ? dir * .3 + r.range(-.28, .28) : type == 'scooter' ? r.range(-.45, .45) : r.range(-.12, .12);
          const m = { x: x + v.hl, o, type, ...v, dir, v0, v1: v0, v: v0, k: r.range(.8, 1.15), du, gap: r.range(1.1, 3.6), mood: r.range(0, 5), hold: 0, kerb: -1, ph: r() * 6 };
          o.rotation.y = dir > 0 ? 0 : Math.PI; o.position.set(m.x, .06, -u - du); grp.add(o); L.list.push(m);
          if (!ped) { const p = new T.Mesh(poolGeo, matPool); p.scale.set(5, 3, 3); p.position.set(v.hl + 1.6, .12, 0); p.renderOrder = 2; o.add(p); }
          x += v.hl * 2 + (ped ? (r.chance(.3) ? r.range(.8, 3) : r.range(8, 26)) : r.chance(.35) ? r.range(3, 9) : r.range(16, 46)) * dens; // то кучкой, то с большим просветом
        }
        if (L.stop !== undefined && !L.list.some(m => m.type == 'bus')) { const q = L.list.reduce((a, m) => a && Math.abs(a.x) > Math.abs(m.x) ? a : m, null); if (q) { grp.remove(q.o); const o = vehicle('bus', r); q.o = o; q.type = 'bus'; Object.assign(q, { hl: VEH.bus.hl, hw: VEH.bus.hw, dmg: VEH.bus.dmg }); q.v0 = q.v1 = r.range(3.6, 4.8); o.rotation.y = d > 0 ? 0 : Math.PI; o.position.set(q.x, .06, -u - q.du); grp.add(o); } }
        lanes.push(L);
      };
      for (const q of stops) { const s = q.s;
        for (let k = r.int(1, 3); k--;) { const o = walker(r, th.snow, 1), x = q.x - .9 + k * .75, z = -26 - s * 3.75; o.position.set(x, .06, z); o.rotation.y = s * Math.PI / 2 * -1 + r.range(-.4, .4); grp.add(o); q.wait.push({ o, x, z, ry: o.rotation.y, t: 0 }); } }
      const n = level < 1 ? 1 : 2; // в первых заказах машин меньше
      const has = u => stops.some(q => q.u == u), near = n > 1 || has(LANES.carNear) || r.chance(.5); if (near) mk(LANES.carNear, dir, 0); // где есть остановка, там ходит автобус
      if (!near || has(LANES.carFar) || n > 1 && r.chance(.45 + level * .08)) mk(LANES.carFar, -dir, 0);
      if (r.chance(.75)) mk(r.chance(.5) ? LANES.pedNear : LANES.pedFar, r.pick([1, -1]), 1);
    }
    return { i, grp, lanes, stops, plan, job };
  }
  const poolGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  function poolsGeo(list) {
    const p = [], uv = [], ix = []; list.forEach(([x, z, w, l = w], i) => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { p.push(x + a * w / 2, .16 + i % 3 * .004, z + b * l / 2); uv.push((a + 1) / 2, (b + 1) / 2); } const q = i * 4; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
  }
  function lamps(k) { uLamp.value = k; matPool.visible = k > .02; matPool.opacity = k * .85; } // огни города: 0 днём, 1 ночью

  // ---------- курьер ----------
  const HB8 = S.ball, up2 = Math.PI / 2;
  // старый самокат без мотора: дощатая дека, руль на стойке, потёртая краска
  function kickScooter(b, c) {
    const bar = (z1, y1, z2, y2, t, col) => b.add(S.box, col, 0, y1, z1, t, Math.hypot(z2 - z1, y2 - y1), t, Math.atan2(z2 - z1, y2 - y1));
    b.rbox(c, 0, .27, .12, .42, .07, 1.9, .08, .02); bar(-.8, .3, -1.18, .52, .12, c); bar(-1.24, .27, -1.18, .6, .13, '#8d8a84'); bar(-1.19, .56, -1.08, 1.72, .1, c); bar(-1.1, 1.42, -1.085, 1.6, .13, '#8d8a84');
    b.box('#c9ccd0', 0, 1.7, -1.08, 1.12, .08, .08); for (const s of [-1, 1]) b.add(S.cap, '#9c3b33', s * .6, 1.74, -1.08, .13, .32, .13, 0, 0, s * up2);
    b.add(S.box, c, 0, .53, 1.34, .22, .04, .44); b.box('#fff6cf', 0, 1.18, -1.21, .17, .17, .12); b.box('#ff3b3b', 0, .44, 1.57, .18, .12, .05); for (const [x, y, z] of [[.03, .8, -1.225], [-.02, 1.1, -1.2]]) b.box('#7a4326', x, y, z, .07, .13, .02);
    b.kind = K.wood; b.rbox('#7a5636', 0, .335, .14, .38, .035, 1.7, .05, .01); b.kind = null; b.add(HB8, '#c9c5b8', .3, 1.79, -1.1, .15, .13, .15);
  }
  // P: цвета и вид. Без P это Костя, его одежду перекрашивает wear()
  function courier(P) {
    const C = { top: '#1f5f66', head: '#e4e4e0', legs: '#262a33', shin: '#252a33', feet: '#d5d3cc', bag: '#e0ab12', skin: '#d9a57e', id: '', ...P }, own = k => k + C.id;
    const root = new T.Group(), bike = new T.Group(), man = new T.Group(); root.add(bike, man);
    const wheelG = cached('wheel', b => { b.add(S.ring, '#1d1b26', 0, 0, 0, 1.35, 1.35, 1.1, 0, Math.PI / 2); b.add(S.ring, '#dfe3ea', 0, 0, 0, 1.12, 1.12, .5, 0, Math.PI / 2); for (let i = 0; i < 4; i++) b.add(S.box, '#c9ced8', 0, -.5, 0, .04, 1, .04).k = 1; b.add(S.box, '#c9ced8', 0, 0, -.5, .04, .04, 1); });
    const w1 = mesh(wheelG), w2 = mesh(wheelG); w1.position.set(0, .62, -1.1); w2.position.set(0, .62, 1.05); bike.add(w1, w2);
    // vehicle: 'bike' крутит педали, 'kick' толкается ногой, 'stand' стоит на электросамокате, 'seat' сидит на мопеде, 'foot' идёт пешком
    let frame, way = 'bike'; const paint = (c, type = 'city') => { way = { old: 'kick', es: 'stand', moped: 'seat', foot: 'foot' }[type] || 'bike'; bike.visible = way != 'foot'; const low = way == 'kick' || way == 'stand';
      const fat = type == 'mtb' ? 1.75 : type == 'road' ? .7 : type == 'moped' ? 2.6 : 1; if (low) { w1.scale.set(.8, .4, .4); w2.scale.copy(w1.scale); w1.position.set(0, .27, -1.24); w2.position.set(0, .27, 1.3); } else if (way == 'seat') { w1.scale.set(fat, .62, .62); w2.scale.copy(w1.scale); w1.position.set(0, .4, -1.15); w2.position.set(0, .4, .95); } else { w1.scale.set(fat, 1, 1); w2.scale.copy(w1.scale); w1.position.set(0, .62, -1.1); w2.position.set(0, .62, 1.05); }
      const G = cached('frame' + c + type + (way == 'seat' ? C.bag : ''), b => { b.kind = K.car;
        if (way == 'kick') return kickScooter(b, c); const tube = (z1, y1, z2, y2, t = .13) => { const L = Math.hypot(z2 - z1, y2 - y1); b.add(S.box, c, 0, y1, z1, t, L, t, Math.atan2(z2 - z1, y2 - y1)); };
        if (way == 'stand') { b.rbox('#1d2026', 0, .24, .1, .44, .13, 2.0, .1, .03); b.rbox(c, 0, .37, .1, .36, .02, 1.7, .06, .01); tube(-1.24, .3, -1.02, 1.75, .13); b.box('#1d2026', 0, 1.74, -1.03, 1.1, .08, .08); b.box('#4fd0ff', 0, 1.83, -1.03, .16, .03, .12); b.add(S.box, c, 0, .53, 1.34, .22, .04, .44); b.kind = K.lamp; b.box('#fff6cf', 0, 1.2, -1.2, .17, .17, .1); b.box('#ff3b3b', 0, .44, 1.57, .18, .12, .05); b.kind = null; return; }
        if (way == 'seat') { // мопед с коробом
          b.rbox(c, 0, .42, .62, .56, .55, 1.25, .2, .08); b.rbox('#2a2c33', 0, .3, -.22, .5, .12, .75, .08, .03); b.rbox(c, 0, .4, -.8, .6, .95, .26, .12, .06); tube(-1.15, .4, -.78, 1.45, .14); b.box('#23252b', 0, 1.42, -.76, 1.15, .09, .09); b.rbox('#23252b', 0, .95, .42, .42, .14, .95, .14, .05);
          b.rbox(C.bag, 0, 1.1, 1.18, 1.0, .85, .82, .08, .04); b.box('#241d3d', 0, 1.8, 1.18, 1.02, .05, .84); b.box('#fff', 0, 1.35, 1.6, .5, .32, .02); b.kind = K.lamp; b.add(S.ball, '#fff6cf', 0, 1.1, -.95, .26, .24, .14); b.box('#ff3b3b', 0, .75, 1.27, .3, .12, .06); b.kind = null; return;
        }
        tube(1.05, .62, .15, .55); tube(.15, .55, .35, 1.3); tube(.15, .55, -.75, 1.2); tube(.35, 1.2, -.75, 1.25); tube(1.05, .62, .35, 1.15); tube(-1.1, .62, -.72, 1.45);
        b.box('#2a2735', 0, 1.42, -.78, 1.25, .1, .1); for (const s of [-1, 1]) b.add(S.cap, '#9c3b33', s * .72, 1.47, -.78, .13, .3, .13, 0, 0, s * Math.PI / 2);
        b.rbox('#2a2735', 0, 1.3, .42, .36, .14, .6, .12, .04); b.box('#fff6cf', 0, 1.25, -.95, .22, .2, .14); b.box('#ff3b3b', 0, .95, 1.12, .2, .14, .1); b.box(c, 0, 1.24, 1.05, .22, .05, .9); b.kind = null;
        if (type == 'cargo') { b.rbox('#6b4a2c', 0, .75, -1.35, 1.15, .75, .95, .1, .04); for (let i = 0; i < 7; i++) b.add(S.ball, ['#a8322a', '#c98a2b', '#5f8038'][i % 3], -.36 + i % 4 * .24, 1.42, -1.55 + (i >> 2) * .38, .3, .28, .3); }
        if (type == 'oldbike') { b.kind = K.wood; b.rbox('#6a4a30', 0, 1.3, -1.12, .6, .42, .5, .08, .03); b.kind = null; for (const z of [-1.1, 1.05]) b.add(S.box, '#5b4636', 0, 1.3, z, .2, .04, .75); b.add(HB8, '#c9c5b8', 0, 1.16, -.98, .24, .24, .18); b.add(S.cap, '#8d8a84', .16, .62, .3, .05, 1.2, .05, up2); }
        if (type == 'e') { b.rbox('#15171b', 0, .72, -.28, .26, .3, .95, .08, .04); b.box('#4fd0ff', 0, .98, -.28, .1, .06, .5); b.add(S.cyl, '#24272d', .12, .62, 1.05, .5, .24, .5, 0, 0, Math.PI / 2); }
        if (type == 'road') for (const s of [-1, 1]) b.add(S.box, '#15171b', s * .5, 1.12, -.98, .09, .34, .3);
        if (type == 'mtb') { b.rbox('#1b1d21', 0, 1.36, -1.12, .24, .05, .7, .08, .02); b.rbox('#1b1d21', 0, 1.36, 1.1, .24, .05, .8, .08, .02); }
      });
      if (frame) frame.geometry = G; else bike.add(frame = mesh(G));
    };
    paint(P?.paint || '#ff4f6d', P?.type);
    const bagless = P?.type == 'moped', body = mesh(cached(own('cbody') + bagless, b => {
      b.add(S.cap, C.top, 0, -.08, 0, .78, 1.12, .48); b.add(S.ball, C.top, 0, .8, 0, .96, .34, .42); if (!C.ninja) b.box('#c9d1cf', 0, .3, -.235, .5, .07, .03);
      b.add(S.cap, C.skin, 0, .9, -.04, .22, .34, .22); b.add(S.ball, C.skin, 0, 1.2, -.1, .38, .46, .42);
      if (C.ninja) { // чёрный капюшон, маска и красная повязка с хвостами
        b.add(S.ball, C.head, 0, 1.22, -.02, .5, .56, .54); b.add(S.ball, C.head, 0, 1.08, -.14, .42, .28, .42); b.add(S.cap, C.head, 0, .82, -.02, .32, .4, .32); b.box(C.skin, 0, 1.22, -.3, .3, .1, .06); for (const q of [-.08, .08]) b.box('#111', q, 1.24, -.335, .06, .05, .02);
        b.add(S.cyl, '#d0202a', 0, 1.33, -.02, .54, .1, .57); for (const q of [-1, 1]) b.add(S.box, '#d0202a', q * .12, 1.3, .3, .1, .04, .55, -.35, q * .35); b.add(S.box, '#d0202a', 0, .18, 0, .82, .1, .52);
        b.add(S.cyl, '#1a1b20', .34, .55, .3, .07, 1.5, .07, 0, 0, .62); b.add(S.cyl, '#d0202a', -.42, 1.55, .3, .09, .32, .09, 0, 0, .62);
      } else { b.kind = K.car; b.add(S.ball, C.head, 0, 1.3, -.03, .52, .42, .68); for (const x of [-.13, 0, .13]) b.add(S.ball, '#1a1b20', x, 1.44, -.03, .06, .16, .5); b.kind = null; b.box('#15161a', 0, 1.24, -.34, .4, .06, .14); }
      if (!bagless) { b.rbox(C.bag, 0, -.08, .68, 1.12, 1.2, .82, .1, .06); b.rbox('#241d3d', 0, 1.1, .68, .5, .06, .16, .05, .02); if (C.ninja) { for (const q of [0, Math.PI / 4]) { b.add(S.box, '#d0202a', 0, .5, 1.1, .5, .1, .02, 0, 0, q); b.add(S.box, '#d0202a', 0, .5, 1.1, .5, .1, .02, 0, 0, q + Math.PI / 2); } b.add(S.box, '#d0202a', 0, 1.14, .68, .9, .03, .12, 0, .78); b.add(S.box, '#d0202a', 0, 1.14, .68, .9, .03, .12, 0, -.78); } else b.box('#fff', 0, .55, 1.09, .62, .4, .02); b.box('#241d3d', 0, 1.12, .92, 1.0, .02, .07); b.box('#241d3d', 0, 1.12, .42, 1.0, .02, .07); }
    }));
    man.add(body);
    // перекраска одежды: исходный цвет детали -> цвет вещи
    const tint = (m, map) => { const g = m.geometry.attributes.color, o = m.userData.base || (m.userData.base = g.array.slice()), a = o.slice(), L = Object.entries(map).map(([k, v]) => [new T.Color(k), new T.Color(v)]); for (let i = 0; i < a.length; i += 3) for (const [B, N] of L) if (Math.abs(o[i] - B.r) + Math.abs(o[i + 1] - B.g) + Math.abs(o[i + 2] - B.b) < .004) { a[i] = N.r; a[i + 1] = N.g; a[i + 2] = N.b; break; } g.array.set(a); g.needsUpdate = true; };
    const wear = w => { const m = { '#1f5f66': w.top, '#e4e4e0': w.head, '#262a33': w.legs, '#252a33': w.short ? '#d9a57e' : w.legs, '#d5d3cc': w.feet }; for (const q of [body, a1, a2, l1, l2]) tint(q, m); vis.visible = w.kit.head == 'h1' || w.kit.head == 'h3'; fin.visible = w.kit.head == 'h2'; };
    const arm = cached(own('arm') + (P?.type == 'foot' ? 'w' : ''), b => { b.add(S.cap, C.top, 0, .02, .06, .21, .68, .21, -Math.PI / 2); if (P?.type == 'foot') { b.add(S.cap, C.top, 0, .02, -.42, .19, .26, .19, -Math.PI / 2 + .4); b.add(S.cap, C.skin, 0, .1, -.56, .15, .42, .15, -Math.PI / 2 + .4); b.add(S.ball, '#1b1c20', 0, .29, -.97, .17, .16, .22); return; } b.add(S.cap, C.ninja ? C.top : C.skin, 0, 0, -.5, .15, .5, .15, -Math.PI / 2); b.add(S.ball, '#1b1c20', 0, 0, -1.0, .2, .18, .22); });
    const a1 = mesh(arm), a2 = mesh(P ? arm : arm.clone()); a1.position.set(.48, .82, -.05); a2.position.set(-.48, .82, -.05); body.add(a1, a2);
    const vis = mesh(cached('visor', b => { b.rbox('#15161a', 0, 1.24, -.36, .46, .05, .26, .08, .02); b.add(S.ball, '#fff3c4', 0, 1.4, -.36, .14, .12, .1, 0, 0, 0, K.lamp); })), fin = mesh(cached('hfin', b => b.add(S.ball, '#15161a', 0, 1.31, .2, .32, .3, .6))); vis.visible = fin.visible = false; body.add(vis, fin);
    const leg = cached(own('cleg'), b => { b.add(S.cap, C.legs, 0, -.42, 0, .28, .52, .3); b.add(S.cap, C.shin, 0, -.76, 0, .24, .5, .26); b.rbox(C.feet, 0, -.88, -.08, .2, .15, .48, .08, .04); });
    const l1 = mesh(leg), l2 = mesh(P ? leg : leg.clone()); l1.position.set(.24, 1.35, .3); l2.position.set(-.24, 1.35, .3); man.add(l1, l2);
    // звёздочки над головой после падения
    const stars = new T.Group(); for (let i = 0; i < 3; i++) { const q = mesh(cached('star', b => { b.add(S.box, '#ffd21f', 0, -.12, 0, .1, .24, .06, 0, 0, 0, K.lamp); for (const a of [1.05, -1.05]) b.add(S.box, '#ffd21f', -Math.sin(a) * -.12, -Math.cos(a) * .12, 0, .1, .24, .06, 0, 0, a, K.lamp); }), matObj, false); q.position.set(Math.cos(i * 2.09) * .42, 0, Math.sin(i * 2.09) * .42); stars.add(q); } stars.visible = false; root.add(stars);
    let ph = 0, carry = 0, stride = 0, fall = null; const E = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, L = (a, b, k) => a + (b - a) * k;
    // падение по времени k от 0 до 1: полёт, лежит, встаёт, поднимает транспорт, садится
    function crash(dt) {
      const f = fall; f.t += dt; const k = Math.min(1, f.t / f.T), s = f.side, fly = E(0, .2, k), up = E(.42, .58, k), lift = E(.62, .8, k), on = E(.84, 1, k), foot = way == 'foot', flip = f.kind == 'flip', bend = E(.58, .66, k) * (1 - E(.72, .84, k)), hang = foot ? -1.64 : -.15;
      const far = flip ? 1.9 : f.kind == 'shove' ? .7 : 1.15, side = flip ? .1 : f.kind == 'shove' ? 1.5 : .85, arc = Math.sin(Math.min(1, k / .2) * Math.PI) * (flip ? 1.15 : .7);
      // транспорт валится набок и скользит, потом его поднимают
      const down = fly * (1 - lift), nose = flip ? Math.sin(Math.min(1, k / .18) * Math.PI) * .9 : 0; bike.position.set(s * .25 * down, .12 * down, -.35 * down); bike.rotation.set(-nose, s * .5 * down, s * 1.38 * down, 'YXZ');
      if (k < .2) w1.rotation.x = w2.rotation.x -= dt * 9; else if (k < .5) w1.rotation.x -= dt * 6 * (1 - k * 2);
      // курьер летит, падает на асфальт, встаёт и подходит к рулю
      const walk = E(.58, .66, k), px = L(s * side * fly, s * .78, walk) * (1 - on), pz = L(-far * fly, -.35, walk) * (1 - on), lie = fly * (1 - up);
      man.position.set(px, .3 * lie + arc, pz); man.rotation.set(-(flip ? L(0, 1.5 + (1 - fly) * 0, fly) + (k < .2 ? Math.sin(fly * Math.PI) * 1.8 : 0) : 1.42 * fly) * (1 - up) - .75 * bend, s * L(.9 * fly, -1.25, walk) * (1 - on), (f.kind == 'shove' && k < .2 ? s * fly * 5.2 * (1 - fly) : 0));
      const rideY = way == 'kick' || way == 'stand' ? 1.27 : 1.35, sh = Math.sin(f.t * 16) * .22 * (E(.24, .3, k) - E(.5, .58, k)); body.position.set(0, L(rideY, .87, fly * (1 - on)), L(.35, 0, fly * (1 - on))); body.rotation.set(L(-.45, -.55 * bend, fly) * 1, sh, 0);
      const st = Math.sin(f.t * 11) * (E(.56, .6, k) - E(.66, .7, k)) * .6; l1.position.set(.24, L(rideY, .87, fly * (1 - on)), L(.3, 0, fly * (1 - on))); l2.position.set(-.24, l1.position.y, l1.position.z); l1.rotation.set(.35 * lie + st + .5 * on * (way == 'bike' ? 1 : 0), 0, .28 * lie); l2.rotation.set(-.3 * lie - st + .5 * on * (way == 'bike' ? 1 : 0), 0, -.28 * lie);
      a1.rotation.set(L(hang, 1.5, lie) + bend * (foot ? 0 : -.5), 0, lie * .9); a2.rotation.set(L(hang, 1.3, lie) + bend * (foot ? 0 : -.5), 0, -lie * .9); if (foot) bike.visible = false;
      stars.visible = k > .22 && k < .6; if (stars.visible) { stars.rotation.y = f.t * 5; stars.position.set(px * L(1, 1, up) - 0, L(.95, 2.75, up), pz - 1.45 * (1 - up)); }
      if (k >= 1) { fall = null; stars.visible = false; man.position.set(0, 0, 0); man.rotation.set(0, 0, 0); a1.rotation.set(hang, 0, 0); a2.rotation.set(hang, 0, 0); l1.rotation.set(0, 0, 0); l2.rotation.set(0, 0, 0); body.rotation.set(0, 0, 0); bike.rotation.set(0, 0, 0); }
    }
    root.userData = {
      paint, wear, shape(f, m = 0) { man.scale.x = 1 + .42 * f + .1 * m; body.scale.z = 1 + .2 * f; for (const a of [a1, a2]) { a.scale.set(1 + .45 * m, 1 + .45 * m, 1); a.position.x = Math.sign(a.position.x) * (.48 + .05 * m); } }, // f: полнота, m: сила, от неё шире плечи и руки
      fall(kind, side = 1, T0 = 1.9) { fall = { kind, side: side < 0 ? -1 : 1, t: 0, T: T0 }; }, get down() { return fall ? fall.t / fall.T : 0; }, reset() { if (fall) { fall.t = 99; crash(0); } },
      pose(dt, speed, carrying, lean, t, act) { // act: 'fix' чинит на обочине, число от -1 до 1: замах плечом
        if (fall) { root.rotation.z = 0; crash(dt); return; }
        const foot = way == 'foot', low = way == 'kick' || way == 'stand'; if (foot) carrying = true;
        ph += dt * (foot ? speed * 3.1 : carrying ? 9 : Math.min(12, 2 + speed * .85)) * (speed > .2 ? 1 : 0);
        carry += ((carrying ? 1 : 0) - carry) * Math.min(1, dt * 9); if (foot) { carry = 1; stride += (Math.min(1, speed / 1.2) - stride) * Math.min(1, dt * 8); } const step = foot ? Math.sin(ph) * stride : 0; // stride: на месте руки и ноги опущены
        w1.rotation.x = w2.rotation.x -= carrying ? 0 : speed * dt / (low ? .26 : way == 'seat' ? .4 : .62);
        bike.position.set(.72 * carry, .95 * carry, .1 * carry); bike.rotation.set(0, 0, -.55 * carry); man.position.set(0, 0, 0); man.rotation.set(0, 0, 0); body.rotation.y = 0;
        root.rotation.z = lean * (1 - carry);
        const up = carry; body.position.set(0, 1.35 - .5 * up + Math.abs(Math.sin(ph)) * .06 * (up || .3), .35 - .3 * up); body.rotation.x = -.55 * (1 - up);
        for (const [l, s] of [[l1, 1], [l2, -1]]) { l.position.y = 1.35 - .5 * up; l.position.z = .3 - .25 * up; l.rotation.set(foot ? step * .62 * s : up > .5 ? Math.sin(ph) * .7 * s : .55 + Math.sin(ph) * .42 * s, 0, 0); }
        a1.rotation.set(up > .5 ? .9 : -.15, 0, 0); a2.rotation.set(up > .5 ? -.9 + Math.sin(ph) * .4 : -.15, 0, 0);
        if (foot) { a1.rotation.set(-1.64 - step * .4, -.09, 0); a2.rotation.set(-1.64 + step * .4, .09, 0); body.rotation.y = step * .07; body.position.y = 1.35 - .5 + Math.abs(Math.cos(ph)) * .05 * stride; } // руки висят вдоль тела и качаются навстречу ногам
        if (way == 'seat' && up <= .5) { // сидит на мопеде, ноги на подножке
          body.position.set(0, 1.1, .32); body.rotation.x = -.16; for (const [l, s] of [[l1, 1], [l2, -1]]) { l.position.set(.2 * s, 1.12, .2); l.rotation.set(1.12, 0, .1 * s); } a1.rotation.x = a2.rotation.x = -.32;
        } else if (low && up <= .5) { // стоит на деке, на простом самокате отталкивается ногой
          const q = 1 - up, p = ph * .62, push = way == 'kick' && speed > .4 ? 1 : 0, c = Math.cos(p), lo = Math.max(0, Math.sin(p)) * push; // lo: нога у земли
          body.position.set(0, 1.27 - .4 * up - lo * .07, .1); body.rotation.x = -(.2 + lo * .12) * q; a1.rotation.x = a2.rotation.x = -.1 * q + lo * .1;
          l1.position.set(.12, 1.26 - .4 * up, .12); l1.rotation.x = .06; l2.position.set(way == 'kick' ? -.3 : -.12, 1.26 - .4 * up - lo * .22, way == 'kick' ? .14 : .42); l2.rotation.set(way == 'kick' ? push ? c * .95 - .1 : -.1 : .04, 0, way == 'kick' ? -.32 * q : 0);
        } else { l1.position.x = .24; l2.position.x = -.24; }
        if (act == 'fix') { // транспорт вверх колёсами, Костя на колене с ключом
          root.rotation.z = 0; bike.position.set(0, low ? 1.75 : 1.5, 0); bike.rotation.set(0, 0, Math.PI); w1.rotation.x -= dt * 7; man.position.set(-1.05, 0, -.5); man.rotation.set(0, -1.35, 0); body.position.set(0, .62, .05); body.rotation.set(-.42, Math.sin(t * 2) * .12, 0); l1.position.set(.24, .72, 0); l1.rotation.set(1.35, 0, 0); l2.position.set(-.24, .72, 0); l2.rotation.set(-1.15, 0, 0); a1.rotation.set(.1 + Math.sin(t * 9) * .4, 0, 0); a2.rotation.set(.35, 0, 0);
        } else if (act) { body.rotation.y = act * .5; root.rotation.z = lean - act * .28; (act > 0 ? a1 : a2).rotation.set(.2, 0, act * 1.25); } // замах в сторону act
      }
    };
    return root;
  }
  // ---------- живность: всё смотрит в +x ----------
  function beast(kind, r) {
    const g = new T.Group(), cat = kind == 'cat', c = cat ? '#141317' : r.pick(['#8a5a32', '#c9a06a', '#3a2d26', '#d8d2c4', '#6b4a30']), s = cat ? .74 : 1, d = cat ? '#0d0c10' : '#2a211c';
    const body = mesh(cached('b' + kind + c, b => {
      b.add(S.cap, c, -.52, .62, 0, .42, 1.08, .4, 0, 0, -Math.PI / 2); b.add(S.ball, c, .4, .68, 0, .5, .52, .46);
      b.add(S.ball, c, .72, .92, 0, .44, .4, .38); b.add(S.ball, cat ? c : d, .95, .86, 0, cat ? .16 : .32, .18, .2);
      for (const z of [-1, 1]) { b.add(cat ? S.cone : S.ball, cat ? c : d, .62, cat ? 1.05 : 1.0, z * .15, cat ? .14 : .2, cat ? .24 : .3, .12); if (cat) b.add(S.ball, '#d8e04a', .9, .96, z * .1, .07, .08, .07); }
      b.add(S.cyl, '#a3221c', .52, .62, 0, .4, .1, .38, 0, 0, -.7);
    })), tail = mesh(cached('t' + kind + c, b => b.add(S.cap, c, 0, 0, 0, cat ? .11 : .14, cat ? .95 : .65, cat ? .11 : .14))); tail.position.set(-.62, .72, 0); tail.rotation.z = cat ? .5 : .8;
    const lg = cached('l' + kind + c, b => b.add(S.cap, c, 0, -.55, 0, .13, .62, .13)), L = [[.34, .13], [.34, -.13], [-.42, .13], [-.42, -.13]].map(([x, z]) => { const m = mesh(lg); m.position.set(x, .57, z); g.add(m); return m; });
    g.add(body, tail); g.scale.setScalar(s * 1.25);
    g.userData.pose = (ph, run) => { L.forEach((m, i) => m.rotation.z = Math.sin(ph + (i > 1 ? 2.4 : 0) + i % 2 * .5) * .9 * run); body.position.y = Math.abs(Math.sin(ph)) * .1 * run; body.rotation.z = Math.sin(ph) * .08 * run; tail.rotation.y = Math.sin(ph * 1.3) * .6; };
    return g;
  }
  const ball = () => mesh(cached('ball', b => { b.add(S.ball, '#e9e6dc', 0, 0, 0, .56, .56, .56); for (const [x, y, z] of [[0, .24, 0], [.2, .05, .13], [-.2, .05, .13], [0, .05, -.24], [.14, -.18, -.1], [-.14, -.18, -.1]]) b.add(S.ball, '#23252b', x, y, z, .17, .17, .17); }));
  function bird() { const g = new T.Group(), b = mesh(cached('bird', b => { b.add(S.cap, '#8d929b', 0, 0, .5, .34, 1, .3, -Math.PI / 2); b.add(S.ball, '#5b626e', 0, .06, -.62, .28, .28, .32); b.add(S.cone, '#c98a2b', 0, .04, -.75, .08, .2, .08, -Math.PI / 2); b.box('#5b626e', 0, 0, .62, .34, .04, .4); })), wg = cached('wing', b => { const P = [[0, -.2], [.55, -.34], [1.3, .3], [.62, .14], [0, .26]], y = .03, up = []; for (let i = 1; i < 4; i++) { const [a, c, d] = [P[0], P[i], P[i + 1]].map(p => [p[0], y, p[1]]), k = v => [v[0], -y, v[2]]; up.push([a, d, c], [k(a), k(c), k(d)]); } b.add(custom(up), '#8f959f', 0, 0, 0); b.add(S.box, '#4a505b', 1.0, .035, .12, .5, .02, .12, 0, -.75); }), l = mesh(wg), r = mesh(wg); r.rotation.y = Math.PI; g.add(b, l, r); g.userData.flap = t => { l.rotation.z = Math.sin(t) * .6; r.rotation.z = Math.sin(t) * .6; }; return g; }

  return { BIKE_COL: { old: '#4f7480', city: '#b3262e', road: '#e6e6e2' }, K, flat, loft, sign, uTime, uWet, light, lamps, WORKS, T, SEG, BLOCK, STREETS, LANES, HILL, STAIR, THEMES, rng, chunk, heightAt, beast, ball, bird, courier, person, walker, mesh, Builder, S, matWorld, matObj, matGlow, matPool, poolGeo };
})();
