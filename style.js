// Обработка кадра: мягкое затенение в углах, свечение и цвет. 8: город сверху, 9: крупный план, 10: готовая комната с живыми людьми.
const Style = (() => {
  const T = THREE; let gray = 0, rt, half, quad, qs, qc, u, mAO, mOut, samples = 4, ao = 1;
  const HEAD = `varying vec2 vUv; uniform sampler2D tC,tD,tA; uniform vec2 px,hx; uniform float near,far,unit,wpx,ao,gray; uniform int mode;
  float Z(vec2 p){float d=texture2D(tD,p).x;return near*far/(far-d*(far-near));}
  float h(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}`;
  // затенение и свечение считаются в половинном размере: это вчетверо меньше работы
  const AO = HEAD + `
  void main(){vec2 p=vUv,g=mod(floor(gl_FragCoord.xy),4.);float z0=Z(p),occ=0.,rot=fract((g.x+g.y*4.)*.618034)*3.1416,a0;
    if(mode>8){float R=wpx/z0;
      for(int i=0;i<8;i++){float f=(float(i)+.5)/8.,a=rot+float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*mix(.02,.4,f)*R*px;float a1=z0-Z(p+o),a2=z0-Z(p-o);float ok=step(abs(a1),.5)*step(abs(a2),.5);occ+=ok*smoothstep(.006,.16,(a1+a2)*.5);}
      a0=z0>45.?1.:clamp(1.-occ/8.*1.15,.35,1.);if(mode==10&&texture2D(tC,p).a<.5)a0=1.; // комната уже посчитана с тенями
    }else{
      for(int i=0;i<6;i++){float f=(float(i)+.5)/6.,a=rot+float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*mix(.12,1.7,f*f)*wpx*px;float a1=clamp(z0-Z(p+o),-1.4,1.4),a2=clamp(z0-Z(p-o),-1.4,1.4);occ+=smoothstep(.03,.75,(a1+a2)*.5);}
      a0=clamp(1.-.78*occ/6.*1.7,.3,1.);}
    vec3 b=vec3(0.);float lim=mode>8?1.2:1.1;for(int i=0;i<8;i++){float f=float(i),a=f*2.4+rot,r=(2.+f*2.)*unit;b+=max(texture2D(tC,p+vec2(cos(a),sin(a))*r*px).rgb-lim,0.);}
    gl_FragColor=vec4(b/8.,a0);}`;
  const OUT = HEAD + `
  vec3 tone(vec3 x){x*=.78;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);return pow(clamp(x,0.,1.),vec3(1./2.2));}
  void main(){vec2 p=vUv;vec4 s=vec4(0.,0.,0.,1.);
    if(ao>.5){float z0=Z(p),e=mode>8?.02+z0*.004:.12,w=0.;s=vec4(0.);for(int i=0;i<4;i++){vec2 q=p+vec2(i==0||i==2?-1.:1.,i<2?-1.:1.)*hx;float k=e/(e+abs(Z(q)-z0));s+=texture2D(tA,q)*k;w+=k;}s/=max(w,1e-4);}
    vec3 l=texture2D(tC,p).rgb,b=min(s.rgb,vec3(1.5)),c;
    if(mode>8){c=tone((l*mix(vec3(s.a),vec3(1.),vec3(.12,.04,.02))+b*.25)*1.25);c=mix(c,c*c*(3.-2.*c),.18);c+=(h(gl_FragCoord.xy+3.)-.5)*.014;}
    else{c=tone((l*mix(vec3(s.a),vec3(1.),vec3(.06,.02,.0))+b*.22)*1.12);
      float g=dot(c,vec3(.3,.59,.11));c=mix(c*vec3(.95,.99,1.06),c*vec3(1.04,1.,.95),smoothstep(.1,.7,g));c=mix(c,c*c*(3.-2.*c),.22);c+=(h(gl_FragCoord.xy+3.)-.5)*.018;}
    c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),gray);
    c=mix(c,vec3(.118,.055,.196),.34*clamp((length(p-.5)*1.41421-.58)/.42,0.,1.)); // лёгкая виньетка
    gl_FragColor=vec4(c,1.);}`;
  function init() {
    u = { tC: { value: null }, tD: { value: null }, tA: { value: null }, px: { value: new T.Vector2() }, hx: { value: new T.Vector2() }, near: { value: 1 }, far: { value: 1 }, unit: { value: 1 }, wpx: { value: 20 }, ao: { value: 1 }, gray: { value: 0 }, mode: { value: 8 } };
    const mat = fs => new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });
    mAO = mat(AO); mOut = mat(OUT); qs = new T.Scene(); qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad = new T.Mesh(new T.PlaneGeometry(2, 2), mOut); quad.frustumCulled = false; qs.add(quad);
  }
  const sz = new T.Vector2();
  return {
    set(s, a) { samples = s; ao = a; }, gray(k) { gray = k; },
    render(ren, scene, cam, mode, viewH) {
      if (!u) init(); ren.getDrawingBufferSize(sz);
      if (!rt || rt.width != sz.x || rt.height != sz.y || rt.samples != samples) {
        rt?.depthTexture.dispose(); rt?.dispose(); half?.dispose(); rt = new T.WebGLRenderTarget(sz.x, sz.y, { type: T.HalfFloatType, samples, depthTexture: new T.DepthTexture(sz.x, sz.y, T.UnsignedIntType) });
        half = new T.WebGLRenderTarget(Math.ceil(sz.x / 2), Math.ceil(sz.y / 2), { type: T.HalfFloatType, depthBuffer: false });
      }
      ren.setRenderTarget(rt); ren.render(scene, cam);
      u.tC.value = rt.texture; u.tD.value = rt.depthTexture; u.tA.value = null; u.px.value.set(1 / sz.x, 1 / sz.y); u.hx.value.set(1 / half.width, 1 / half.height); u.near.value = cam.near; u.far.value = cam.far; u.unit.value = sz.y / innerHeight; u.mode.value = mode; u.wpx.value = sz.y / viewH; u.ao.value = ao; u.gray.value = gray;
      if (ao) { quad.material = mAO; ren.setRenderTarget(half); ren.render(qs, qc); u.tA.value = half.texture; }
      quad.material = mOut; ren.setRenderTarget(null); ren.render(qs, qc);
    }
  };
})();
