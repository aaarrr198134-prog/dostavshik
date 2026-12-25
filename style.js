// Стили картинки: обработка готового кадра шейдером. 0 игрушечный, 1 комикс, 2 акварель, 3 неон, 4 пиксели, 5 пастель, 6 тушь, 7 плакат.
const Style = (() => {
  const T = THREE; let rt, quad, qs, qc, u;
  const FS = `
  varying vec2 vUv; uniform sampler2D tC,tD; uniform vec2 px; uniform float near,far,unit,wpx; uniform int mode;
  vec3 tone(vec3 x){x*=.78;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);return pow(clamp(x,0.,1.),vec3(1./2.2));}
  vec3 C(vec2 p){return tone(texture2D(tC,p).rgb);}
  float Z(vec2 p){float d=texture2D(tD,p).x;return near*far/(far-d*(far-near));}
  float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
  vec3 sat(vec3 c,float k){return mix(vec3(L(c)),c,k);}
  float h(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){return n(p)*.5+n(p*2.1)*.3+n(p*4.3)*.2;}
  float dEdge(vec2 p,float w){vec2 o=px*w;float c=Z(p);float e=abs(Z(p+vec2(o.x,0.))+Z(p-vec2(o.x,0.))-2.*c)+abs(Z(p+vec2(0.,o.y))+Z(p-vec2(0.,o.y))-2.*c);return smoothstep(.22,.6,e);}
  float cEdge(vec2 p,float w){vec2 o=px*w;vec3 a=C(p+vec2(o.x,0.))-C(p-vec2(o.x,0.)),b=C(p+vec2(0.,o.y))-C(p-vec2(0.,o.y));return length(a)+length(b);}
  vec3 kuw(vec2 p,float r){vec3 best=vec3(0.);float mv=1e9;
    for(int q=0;q<4;q++){vec2 s=vec2(q==0||q==2?-1.:1.,q<2?-1.:1.);vec3 m=vec3(0.),v=vec3(0.);
      for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec3 c=C(p+s*vec2(float(i),float(j))*px*r/3.);m+=c;v+=c*c;}
      m/=16.;v=abs(v/16.-m*m);float t=v.r+v.g+v.b;if(t<mv){mv=t;best=m;}}return best;}
  void main(){vec2 p=vUv;vec3 c;vec2 sp=gl_FragCoord.xy/unit;
    if(mode==1){
      c=sat(C(p),1.22);float l=L(c);float q=floor(l*5.+.5)/5.;c*=mix(1.,q/max(l,.05),.75);c=clamp((c-.5)*1.12+.55,0.,1.);
      vec2 g=mat2(.707,-.707,.707,.707)*sp/4.6;float dt=length(fract(g)-.5);float sh=smoothstep(.55,.2,l);c=mix(c,c*vec3(.55,.45,.7),sh*smoothstep(.06+.42*sh,.0+.36*sh,dt));
      float e=max(dEdge(p,1.5*unit),smoothstep(.42,.75,cEdge(p,1.*unit)));c=mix(c,vec3(.09,.05,.14),e);
    }else if(mode==2){
      vec2 w=(vec2(fbm(sp*.035),fbm(sp*.035+40.))-.5)*4.*unit*px+(vec2(n(sp*.18),n(sp*.18+9.))-.5)*1.3*unit*px;p+=w;
      c=kuw(p,4.5*unit);c=sat(c,1.4);c=mix(c,vec3(1.,.975,.93),.2);c=pow(c,vec3(.86));
      float pig=fbm(sp*.022+3.);c=mix(c,vec3(1.,.98,.94),smoothstep(.5,.85,pig)*.3);c*=1.-.06*smoothstep(.5,.2,pig);
      float e=dEdge(p,1.2*unit)*.42+smoothstep(.25,.7,cEdge(p,1.3*unit))*.3;c=mix(c,c*vec3(.42,.36,.46),e);
      float gr=n(sp*.9)*.5+n(sp*.45)*.5;c*=.93+.13*gr;
      vec2 b=min(vUv,1.-vUv)/px/unit;float m=min(b.x,b.y)+(fbm(sp*.05)-.5)*26.;c=mix(vec3(.985,.965,.925),c,smoothstep(3.,15.,m));
    }else if(mode==3){
      vec3 b=C(p);c=b*b*vec3(.5,.3,.75)*.75+vec3(.022,.008,.06);vec3 glow=vec3(0.);
      for(int i=0;i<30;i++){float f=float(i),r=(1.+f*.42)*unit,a=f*2.39996;vec2 q=p+vec2(cos(a),sin(a))*r*px;float e=dEdge(q,1.*unit);vec3 k=C(q);float mx=max(k.r,max(k.g,k.b)),mn=min(k.r,min(k.g,k.b));vec3 hue=mix(mix(vec3(1.,.12,.62),vec3(.1,.85,1.),smoothstep(.0,1.,sin(q.x*7.+q.y*5.)*.5+.5)),(k-mn)/max(mx-mn,.02),smoothstep(.25,.5,mx-mn));glow+=hue*(e+smoothstep(.72,.95,mx)*(mx-mn)*1.2)/(1.+f*.33);}
      vec3 k=b;float mx=max(k.r,max(k.g,k.b)),mn=min(k.r,min(k.g,k.b));c+=glow*.17;c+=dEdge(p,1.*unit)*vec3(.75,.7,.9)*.55;c+=smoothstep(.4,.65,mx-mn)*k*.45;
      c=1.-exp(-c*1.5);
    }else if(mode==4){ // пиксель-арт
      vec2 cell=px*3.*unit,id=floor(p/cell);p=(id+.5)*cell;vec2 o=cell*.27;
      c=(C(p+o)+C(p-o)+C(p+vec2(o.x,-o.y))+C(p+vec2(-o.x,o.y)))*.25;c=sat(c,1.3);c=clamp((c-.5)*1.1+.54,0.,1.);
      vec2 b=mod(id,2.);float th=(b.x+b.y*2.-3.*b.x*b.y+.5)/4.-.5;c=floor(c*7.+.5+th*.55)/7.;
      float zc=Z(p),mz=max(max(Z(p+vec2(cell.x,0.)),Z(p-vec2(cell.x,0.))),max(Z(p+vec2(0.,cell.y)),Z(p-vec2(0.,cell.y))));c=mix(c,c*vec3(.3,.24,.42),step(.45,mz-zc));
    }else if(mode==5){ // пастель
      c=kuw(p,2.2*unit);float l=L(c);vec3 k=sat(c,.95);c=mix(vec3(.42,.38,.70),vec3(.99,.93,.90),smoothstep(.05,1.,l));c=mix(c,c*(k/max(l,.12))*.95,.66);
      c=mix(c,vec3(1.,.93,.95),.08);vec3 g=vec3(0.);for(int i=0;i<14;i++){float f=float(i),a=f*2.4,r=(3.+f*1.6)*unit;g+=max(C(p+vec2(cos(a),sin(a))*r*px)-.62,0.);}c+=g/14.*.14;c=mix(c,vec3(1.),dEdge(p,1.*unit)*.55);
    }else if(mode==6){ // тушь и один цвет
      c=C(p);float l=L(c);vec3 paper=vec3(.965,.95,.915)-(n(sp*.8)-.5)*.035,ink=vec3(.10,.095,.13);
      float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),s=(mx-mn)/max(mx,.01);
      vec2 wb=vec2(n(sp*.07),n(sp*.07+7.))*1.6;float h1=abs(fract((sp.x+sp.y+wb.x*2.)/5.)-.5)*2.,h2=abs(fract((sp.x-sp.y+wb.y*2.)/5.)-.5)*2.;
      float t=smoothstep(.62,.12,l);float i1=smoothstep(1.-t*.75,1.-t*.75+.22,h1)*step(.08,t),i2=smoothstep(1.-(t-.45)*1.1,1.-(t-.45)*1.1+.22,h2)*step(.48,t);
      vec3 b=mix(paper,paper*.86,smoothstep(.75,.35,l));b=mix(b,ink,max(i1,i2)*.8);
      float yel=smoothstep(.62,.78,s)*smoothstep(.6,.72,c.g/max(c.r,.01))*step(c.g,c.r*1.05)*smoothstep(.5,.7,mx);b=mix(b,vec3(1.,.80,.08)*(.55+.55*l),yel);
      float e=max(dEdge(p+(vec2(n(sp*.12),n(sp*.12+5.))-.5)*1.8*unit*px,1.1*unit),smoothstep(.3,.6,cEdge(p,1.*unit))*.85);c=mix(b,ink,e);
    }else if(mode==7){ // ретро-плакат
      vec3 k=sat(kuw(p,3.*unit),1.25);k+=(h(floor(sp))-.5)*.10;vec3 P[9];
      P[0]=vec3(.07,.16,.27);P[1]=vec3(.17,.33,.42);P[2]=vec3(.30,.56,.55);P[3]=vec3(.80,.27,.17);P[4]=vec3(.93,.50,.20);P[5]=vec3(.96,.74,.28);P[6]=vec3(.97,.90,.74);P[7]=vec3(.48,.62,.30);P[8]=vec3(.56,.58,.56);
      float bd=1e9;for(int i=0;i<9;i++){vec3 d=k-P[i];float dl=L(k)-L(P[i]);float q=dot(d,d)+dl*dl*1.5;if(q<bd){bd=q;c=P[i];}}
      c*=.95+.09*n(sp*.6);c=mix(c,vec3(.97,.90,.74),step(.985,h(floor(sp)+3.))*.35);
    }else if(mode==9){ // крупный план для сюжетных сцен
      float z0=Z(p),occ=0.,rot=h(floor(gl_FragCoord.xy))*3.1416,R=wpx/z0;
      for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,a=rot+float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*mix(.02,.4,f)*R*px;float a1=z0-Z(p+o),a2=z0-Z(p-o);float ok=step(abs(a1),.5)*step(abs(a2),.5);occ+=ok*smoothstep(.006,.16,(a1+a2)*.5);}
      float ao=z0>45.?1.:clamp(1.-occ/12.*1.15,.35,1.);
      vec3 l=texture2D(tC,p).rgb*mix(vec3(ao),vec3(1.),vec3(.12,.04,.02)),b=vec3(0.);for(int i=0;i<10;i++){float f=float(i),a=f*2.4+rot,r=(2.+f*2.)*unit;b+=max(texture2D(tC,p+vec2(cos(a),sin(a))*r*px).rgb-1.2,0.);}
      c=tone((l+min(b/10.,vec3(1.5))*.25)*1.25);c=mix(c,c*c*(3.-2.*c),.18);c+=(h(gl_FragCoord.xy+3.)-.5)*.014;
    }else{ // реализм: затенение в углах, мягкое свечение, лёгкая резкость
      float z0=Z(p),occ=0.,rot=h(floor(gl_FragCoord.xy))*3.1416;
      for(int i=0;i<10;i++){float f=(float(i)+.5)/10.,a=rot+float(i)*2.39996;vec2 o=vec2(cos(a),sin(a))*mix(.12,1.7,f*f)*wpx*px;float a1=clamp(z0-Z(p+o),-1.4,1.4),a2=clamp(z0-Z(p-o),-1.4,1.4);occ+=smoothstep(.03,.75,(a1+a2)*.5);}
      float ao=1.-.78*occ/10.*1.7;ao=clamp(ao,.3,1.);
      vec3 l=texture2D(tC,p).rgb,b=vec3(0.);for(int i=0;i<10;i++){float f=float(i),a=f*2.4+rot,r=(2.+f*1.5)*unit;b+=max(texture2D(tC,p+vec2(cos(a),sin(a))*r*px).rgb-1.1,0.);}
      l=l*mix(vec3(ao),vec3(1.),vec3(.06,.02,.0))+min(b/10.,vec3(1.5))*.22;c=tone(l*1.12);
      float g=L(c);c=mix(c*vec3(.95,.99,1.06),c*vec3(1.04,1.,.95),smoothstep(.1,.7,g));c=mix(c,c*c*(3.-2.*c),.22);c+=(h(gl_FragCoord.xy+3.)-.5)*.018;}
    gl_FragColor=vec4(c,1.);}`;
  function init() {
    u = { tC: { value: null }, tD: { value: null }, px: { value: new T.Vector2() }, near: { value: 1 }, far: { value: 1 }, unit: { value: 1 }, wpx: { value: 20 }, mode: { value: 0 } };
    qs = new T.Scene(); qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FS, depthTest: false, depthWrite: false, toneMapped: false })); quad.frustumCulled = false; qs.add(quad);
  }
  const sz = new T.Vector2();
  return { render(ren, scene, cam, mode, viewH) {
    if (!mode) return ren.render(scene, cam); if (!u) init(); ren.getDrawingBufferSize(sz);
    if (!rt || rt.width != sz.x || rt.height != sz.y) { rt?.dispose(); rt = new T.WebGLRenderTarget(sz.x, sz.y, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(sz.x, sz.y, T.UnsignedIntType) }); }
    ren.setRenderTarget(rt); ren.render(scene, cam); ren.setRenderTarget(null);
    u.tC.value = rt.texture; u.tD.value = rt.depthTexture; u.px.value.set(1 / sz.x, 1 / sz.y); u.near.value = cam.near; u.far.value = cam.far; u.unit.value = ren.getPixelRatio(); u.mode.value = mode; u.wpx.value = sz.y / viewH; ren.render(qs, qc);
  } };
})();
