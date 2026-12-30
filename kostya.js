// Костя на базе. Та же палитра и линии лица, что и у курьера в комиксе.
// Одежда, причёска и тело объёмные. Кости и позы остаются общими с People.
const Kostya = (() => {
  const T = THREE, V = T.Vector3, art = Comic.rider, pi = Math.PI;
  const { ink, skin, hair, stripe, badge } = art;
  // Несколько маленьких масок мимики на всю игру. Из комикса берём только
  // штрихи лица и переносим их на округлую поверхность от виска до виска.
  const masks = new Map();
  function expression(mood) {
    if (masks.has(mood)) return masks.get(mood);
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.width = canvas.height = 256;
    ctx.setTransform(2,0,0,2,96,128);
    ctx.lineJoin = ctx.lineCap = 'round';
    const group = document.createElementNS('http://www.w3.org/2000/svg','g');
    group.innerHTML = art.face(mood);
    for (const el of group.children) {
      const get = k => el.getAttribute(k);
      const path = new Path2D(get('d') || '');
      if (el.localName === 'ellipse') path.ellipse(+get('cx'),+get('cy'),+get('rx'),+get('ry'),0,0,2*pi);
      if (get('fill') !== 'none') { ctx.fillStyle = get('fill'); ctx.fill(path); }
      if (get('stroke')) { ctx.strokeStyle = get('stroke'); ctx.lineWidth = +get('stroke-width'); ctx.stroke(path); }
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    masks.set(mood,map);
    return map;
  }

  // Два прохода по одной сетке. Внешний контур рисуется с изнанки.
  const vertexShader = `
    #include <common>
    #include <skinning_pars_vertex>
    varying vec3 dye;
    varying vec2 faceUV;
    varying float facing;
    uniform float edge;
    void main() {
      vec3 objectNormal=normal;
      vec3 transformed=position;
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
      transformed+=objectNormal*edge;
      vec3 n=normalize(normalMatrix*objectNormal);
      float side=smoothstep(-.12,.03,dot(n,vec3(.69,.64,.34)));
      dye=color*mix(.56,1.,side);
      faceUV=uv;
      facing=n.z;
      #include <project_vertex>
    }`;
  const fragmentShader = `
    varying vec3 dye;
    varying vec2 faceUV;
    varying float facing;
    uniform vec3 stroke;
    uniform vec3 badge;
    uniform float edge;
    uniform sampler2D face;
    void main() {
      vec4 f=texture2D(face,faceUV);
      vec3 paint=mix(dye,f.rgb,f.a);
      // Линия у края рукава видна даже на фоне куртки того же цвета.
      if(faceUV.x < -1.) paint=mix(stroke,paint,smoothstep(.22,.38,facing));
      // Эмблема лежит на куртке и сгибается вместе с ней.
      float d=distance(faceUV,vec2(2.060,1.391));
      float aa=max(fwidth(d)*.5,.0001);
      vec3 logo=mix(badge,stroke,smoothstep(.048-aa,.048+aa,d));
      paint=mix(logo,paint,smoothstep(.063-aa,.063+aa,d));
      gl_FragColor=vec4(edge>0. ? stroke : paint,1.);
    }`;
  function material(edge) {
    return new T.ShaderMaterial({ vertexShader, fragmentShader, vertexColors:true,
      side: edge ? T.BackSide : T.FrontSide,
      uniforms: { badge:{ value:new T.Color(badge) }, edge:{ value:edge }, stroke:{ value:new T.Color(ink) }, face:{ value:expression('smile') } }
    });
  }

  const palette = new Map();
  function rgb(col) {
    if (!palette.has(col)) {
      // Компенсация тонального преобразования освещённой сцены базы.
      const c=new T.Color(col);
      if(col===skin)c.multiply(new T.Color(.94,.655,.645));
      if(col===art.top)c.multiplyScalar(.715);
      palette.set(col,c.toArray());
    }
    return palette.get(col);
  }
  function clothes(s) {
    // Только штатный комплект заменяем его цветами из комикса. При износе
    // игра передаёт уже выцветшие оттенки, их и цвета покупок сохраняем.
    const o = s.look || {};
    return {
      top:s.top === '#1f5f66' || !s.top ? art.top : s.top,
      bot:o.legs === '#262a33' || !o.legs ? art.bot : o.legs,
      shoe:o.feet === '#d5d3cc' || !o.feet ? art.shoe : o.feet,
      short:!!o.short, skin, hair, stripe
    };
  }
  function geometry(p,s) {
    const pos=[], colors=[], uv=[], indices=[], bones=[], weights=[], seams=[];
    const ids = p ? Object.fromEntries(p.sk.bones.map((b,i)=>[b.name,i])) : {};
    const fat=Math.max(0,Math.min(1,s.fat||0)), strong=s.str||0;
    const at = name => p ? p.at0(name) : new V();
    const head=at('head').add(new V(0,.103,.015));
    // Горизонтальные кольца идут снизу вверх, нулевой угол смотрит вперёд.
    function rings(n,rows,point,bone,col) {
      const start=pos.length/3;
      for(let j=0;j<rows;j++) {
        const left=pos.length/3;
        seams.push([left,left+n]);
        const joint=typeof bone==='function'?bone(j):[bone];
        const [a,b=a,k=0] = joint;
        const tint=rgb(typeof col==='function'?col(j):col);
        for(let i=0;i<=n;i++) {
          const t=2*pi*(i/n-.5), [x,y,z,u=0,v=0]=point(j,t);
          pos.push(x,y,z);
          colors.push(...tint);
          uv.push(u,v);
          if(p) { bones.push(ids[a],ids[b],0,0); weights.push(1-k,k,0,0); }
          if(!j || i===n)continue;
          const h=start+(j-1)*(n+1)+i, l=h+1;
          indices.push(h,l,h+n+1,l,l+n+1,h+n+1);
        }
      }
    }
    function oval(bone,col,o,w,h,d,n=16) {
      rings(n,11,(j,t)=>{
        const v=pi*(j/10-.5),r=Math.cos(v);
        return [o.x+w*Math.sin(t)*r,o.y+h*Math.sin(v),o.z+d*Math.cos(t)*r,col===skin ? -2 : 0,0];
      },bone,col);
    }
    // Форма лица. Подбородок и щёки меняются вместе с фигурой.
    const cheek=.018*fat;
    const profile=[
      [-.201,.001,.012,.055],[-.194,.068,.071,.047],[-.175,.118,.123,.039],
      [-.139,.158+cheek,.161,.029+cheek],[-.09,.179+cheek,.185,.021+cheek],
      [-.026,.187+cheek*.6,.192,.012],[.035,.188,.19,.008],[.081,.186,.187,.004],
      [.127,.176,.177,0],[.165,.155,.14,0],[.20,.086,.084,0],[.21,.001,.001,0]
    ];
    rings(40,profile.length,(j,t)=>{
      const [y,w,d,z]=profile[j];
      return [head.x+w*Math.sin(t),head.y+y,head.z+z+d*Math.cos(t),
        .5+t*.252,.5+y*1.52];
    },'head',skin);
    // Пробор и изгиб чёлки несимметричны, сзади волосы спускаются на затылок.
    const locks=[
      [0,.9],[.036,1],[.15,1.055],[.32,1.077],[.52,1.038],[.705,.937],
      [.85,.739],[.945,.456],[.99,.224],[1,.001]
    ];
    rings(48,locks.length,(j,t)=>{
      const [k,r]=locks[j],a=Math.abs(t);
      const hairline=.147-.019*Math.sin(t*3)-.033*Math.pow(Math.sin(t),2)
        -.154*T.MathUtils.smoothstep(a,.76,1.46)-.065*T.MathUtils.smoothstep(a,1.42,2.52);
      const y=hairline+(.287-hairline)*k;
      return [head.x+.202*Math.sin(t)*r+.032*k,head.y+y,head.z+.218*Math.cos(t)*r-.009+.034*k];
    },'head',hair);
    for (const side of [-1,1]) oval('head',skin,head.clone().add(new V(side*(.188+cheek*.7),-.033,-.006)),.047,.052,.044);
    if(p) {
      const {top,bot,shoe,short}=clothes(s);
      // Рукава и брючины следуют тем же суставам, что держат телефон,
      // заказ и инструмент. Полусферы перекрывают зазор при сгибе сустава.
      function limb(a,b,w,r,col,begin=0,end=1) {
        const base=at(a),axis=at(b).sub(base);
        const turn=new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.clone().normalize());
        const length=axis.length(), lo=begin*length, hi=end*length;
        const rows=[[lo-w,.001],[lo-.86*w,.5*w],[lo-.5*w,.866*w],[lo,w],
          [hi,r],[hi+.5*r,.866*r],[hi+.86*r,.5*r],[hi+r,.001]];
        rings(16,rows.length,(j,t)=>{
          const [y,d]=rows[j];
          const v=new V(Math.sin(t)*d,y,Math.cos(t)*d).applyQuaternion(turn).add(base);
          return [v.x,v.y,v.z,-2,0];
        },a,col);
      }
      const chest=.022*strong, belly=.11*fat;
      oval('hips',bot,new V(0,.925,.015),.201+belly*.35,.138,.127+belly*.12);
      oval('neck',skin,new V(0,1.54,.02),.085,.134,.08);
      // Ряды от нижнего края куртки до горловины. Переход на позвоночник
      // плавный, поэтому при наклоне и посадке полоса остаётся на ткани.
      const jacket=[
        [.848,.001,.025,.02],[.851,.194+belly*.46,.127+belly*.48,.02+belly*.45],
        [.864,.214+belly*.58,.146+belly*.56,.019+belly*.49],
        [.946,.224+belly*.65,.156+belly*.72,.019+belly*.6],
        [1.052,.223+belly*.71,.158+belly*.72,.022+belly*.65],
        [1.15,.22+belly*.67,.158+belly*.67,.019+belly*.6],
        [1.215,.218+belly*.62,.155+belly*.57,.017+belly*.52],
        [1.216,.218+belly*.62,.155+belly*.57,.017+belly*.52],
        [1.291,.221+belly*.48+chest,.157+belly*.44+chest,.016+belly*.4],
        [1.292,.221+belly*.48+chest,.157+belly*.44+chest,.016+belly*.4],
        [1.39,.233+belly*.24+chest,.144+belly*.24+chest,.015+belly*.2],
        [1.445,.228+chest,.125+chest,.013],[1.485,.18+chest,.1,.014],
        [1.509,.099,.085,.014],[1.51,.001,.001,.014]
      ];
      rings(32,jacket.length,(j,t)=>{
        const [y,w,d,z]=jacket[j];return [Math.sin(t)*w,y,z+Math.cos(t)*d,2+t*w,y];
      },j=>{
        const h=jacket[j][0];
        return h<1.075?['hips','spine',T.MathUtils.smoothstep(h,.88,1.075)]:
          ['spine','chest',T.MathUtils.smoothstep(h,1.075,1.283)];
      },j=>j===7||j===8 ? stripe : top);
      for(const side of ['L','R']) {
        const arm='arm'+side,fore='fore'+side,hand='hand'+side,thigh='thigh'+side,shin='shin'+side,foot='foot'+side;
        const rw=.065+.018*fat+.016*strong, lw=.091+.017*fat;
        limb(arm,fore,rw+.008,rw,top);
        limb(fore,hand,rw,.055+.006*strong,top,0,.93);
        oval(hand,skin,at(hand).lerp(at('grip'+side),.57),.069,.07,.07);
        limb(thigh,shin,lw+.012,lw-.01,bot);
        if(short) {
          limb(shin,foot,.067,.053,skin);
          limb(shin,foot,.063,.056,stripe,.77,.96);
        } else limb(shin,foot,lw-.01,.065,bot,0,.947);
        const heel=at(foot);
        const shoeRows=[
          [.005,.001,.001,.06],[.01,.08,.147,.061],[.032,.082,.149,.061],
          [.034,.082,.149,.061],[.075,.08,.135,.053],[.103,.073,.102,.018],
          [.14,.07,.075,-.002],[.142,.001,.001,0]
        ];
        rings(20,shoeRows.length,(j,t)=>{
          const [y,w,d,z]=shoeRows[j];
          return [heel.x+w*Math.sin(t),heel.y-.0735+y,heel.z+z+d*Math.cos(t)];
        },foot,j=>j<3?'#aca9b6':shoe);
      }
    }
    const geo=new T.BufferGeometry();
    const add=(name,values,n)=>geo.setAttribute(name,new T.Float32BufferAttribute(values,n));
    add('position',pos,3); add('color',colors,3); add('uv',uv,2);
    if(p) {
      geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
      add('skinWeight',weights,4);
    }
    geo.setIndex(indices);
    geo.computeVertexNormals();
    // Совмещаем нормали по краям развёртки, иначе контур разрывается на затылке.
    const normals=geo.attributes.normal, v=new V(), other=new V();
    for(const [a,b] of seams) {
      v.fromBufferAttribute(normals,a).add(other.fromBufferAttribute(normals,b)).normalize();
      normals.setXYZ(a,v.x,v.y,v.z);
      normals.setXYZ(b,v.x,v.y,v.z);
    }
    return geo;
  }

  function build(p,s,parent) {
    const geo=geometry(p,s);
    const layer=edge=>{
      const mat=material(edge);
      const model=p?new T.SkinnedMesh(geo,mat):new T.Mesh(geo,mat);
      if(p) {
        model.bind(p.sk,new T.Matrix4());
        model.frustumCulled=false;
      }
      model.castShadow=!edge;
      parent.add(model);
      return model;
    };
    const body=layer(0), rim=layer(.0125);
    function mood(action,state,t) {
      const tired=state.psy<=30;
      const name=action==='eat'?'chew':action==='rest'?'calm':action==='cat'?'joy':
        tired?'sad':action==='fix'||action==='box'?'firm':action==='talk'||action==='call'?'grin':
        state.news>0?'hope':t%4.6>4.46?'calm':'smile';
      body.material.uniforms.face.value=expression(name);
    }
    return {body,rim,mood,dispose(){body.material.dispose();rim.material.dispose();}};
  }
  function dress(p,s) {
    // Сдвигаем плечевые суставы до решения задачи для кистей. Так рукава
    // не погружаются в куртку, а предметы остаются в заданных точках.
    const gap=.023+.067*s.fat+.016*(s.str||0);
    p.B.clavL.position.x+=gap;
    p.B.clavR.position.x-=gap;
    p.B.clavL.position.z+=.033;
    p.B.clavR.position.z+=.033;
    const actor=build(p,s,p.root);
    p.parts.courier=actor.body;
    p.mood=actor.mood;
    // За сетку и скелет отвечает People.free(), за основной материал — Base.
    const free=p.free;
    p.free=()=>{actor.rim.material.dispose();free();};
    return p;
  }
  // Тот же портрет в лёгкой сцене, пока загружается интерьер.
  function preview(a,s) {
    for(const obj of a.head.children) obj.geometry.dispose();
    a.head.clear();
    const pivot=new T.Group();
    pivot.rotation.y=pi/2;
    pivot.position.set(.03,-.008,0);
    a.head.add(pivot);
    return build(null,s,pivot);
  }
  return {dress,clothes,preview};
})();
