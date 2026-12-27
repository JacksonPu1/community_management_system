/* 集野 · 沉思广场。按学校官网沉思广场与工学馆照片手工搭建的风格化透视场景。
 * X 轴沿立面，Y 向上，Z 从后楼指向题字石。静止时无绘制循环。
 * 生成的三角形共用一个顶点缓冲，字迹由本机字体生成透明纹理。
 */
(() => {
  'use strict';
  const layer = document.querySelector('#terrain');
  const surface = layer.querySelector('canvas');
  const vista = document.querySelector('.campus-window');
  const topBar = document.querySelector('#top');
  const art = document.querySelector('.ticket .art');
  if (art) {
    const setJoin = () => art.parentElement.style.setProperty('--join-y',art.offsetHeight+'px');
    setJoin();
    if ('ResizeObserver' in window) new ResizeObserver(setJoin).observe(art);
    else window.addEventListener('resize',setJoin);
  }

  const vertex = `#version 300 es
    in vec3 point;
    in vec3 color;
    in vec3 data;
    uniform vec4 lens; // 焦距、地平线高度、相机高度、相机横移
    uniform vec2 size;
    out vec3 ink;
    out vec3 world;
    out vec2 uv;
    flat out int mat;
    void main(){
      world = point;
      ink = color;
      uv = data.yz;
      mat = int(data.x);
      if (mat==1){
        gl_Position=vec4(point.xy, .99998, 1.);
        return;
      }
      float d = 112.-point.z;
      // 非对称透视，让远处的工学馆成为移动视点时的视觉锚点
      float x = point.x-lens.w*point.z/112.;
      gl_Position=vec4(2.*x*lens.x/size.x,
        (1.-2.*lens.y/size.y)*d + 2.*(point.y-lens.z)*lens.x/size.y,
        1.003*d-.92, d);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec3 ink;
    in vec3 world;
    in vec2 uv;
    flat in int mat;
    uniform vec2 size;
    uniform vec4 lens;
    uniform sampler2D lettering;
    out vec4 pixel;

    float hash(vec2 p){
      vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      q += dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    float cloud(vec2 p) {
      float v=.52*noise(p);
      p = p*2.1+11.8;
      v+=.26*noise(p);
      v+=.14*noise(p*2.1);
      return v+.08*noise(p*4.4);
    }
    vec3 sky(vec2 f){
      float aspect=size.x/size.y;
      vec2 q=vec2((f.x-.5)*aspect, f.y-lens.y/size.y);
      float alt=max(0.,-q.y);
      vec3 cream=vec3(1.,.907,.749);
      vec3 col=mix(vec3(1.,.847,.707),vec3(.412,.695,.918),smoothstep(-.026,.167,alt));
      col=mix(col,vec3(.166,.414,.726),smoothstep(.12,.63,alt));
      vec2 c=vec2(q.x*3.8,alt*13.);
      c.y+=.46*sin(3.*q.x)+q.x*.65;
      float fog=cloud(c+vec2(4.2,14.));
      float mist=cloud(c*vec2(1.2,3.7)+11.);
      float edge=fog+.045*mist-.18*alt+.078*(noise(c*9.)-.5);
      col=mix(col,vec3(.995,.944,.872),.56*smoothstep(.49,.61,edge));
      col=mix(col,vec3(1.,.968,.901),.78*smoothstep(.584,.595,edge));
      col=mix(col,vec3(1.,.959,.877),.38*smoothstep(.61,.72,mist));
      vec2 toSun=q-vec2(-.268*aspect,-.102);
      col=mix(col,cream,.63*exp(-4.3*length(toSun)));
      col+=vec3(.12,.105,.062)*exp(-11.*length(toSun));
      return mix(col,vec3(1.,.99,.857),1.-smoothstep(.033,.034,length(toSun)));
    }
    vec3 lawn(vec2 p){
      float grain=noise(p*vec2(4.,33.));
      float touch=noise(p*vec2(.26,.57));
      float meadow=cloud(p*vec2(.055,.15));
      float row=floor((p.x+p.y*.14)*.18);
      float ground=.42*meadow+.45*touch+.12*grain+.10*hash(vec2(row));
      vec3 grass=mix(vec3(.262,.532,.488),vec3(.789,.848,.463),ground);
      float path=abs(p.x);
      if(path>36.8&&path<41.8){
        grass = (path<37.15 || path>41.6) ? vec3(.988,.883,.728):vec3(.775,.725,.679);
        if(fract(p.y*.7)<.02) grass *= .86;
      }
      // 林荫沿草坪斜向延伸。前景取树梢的投影，保留中轴的日光
      vec2 d=vec2(p.x-.67*p.y,p.y+.48*p.x);
      float speckle=cloud(d*vec2(.54,.75));
      float mask=smoothstep(12.,34.,path+p.y*.15-7.);
      float pool=cloud(d*vec2(.094,.3))*.66+.23*speckle+.11*touch;
      float shade=smoothstep(.69,.76,pool+mask*.31+smoothstep(81.,103.,p.y)*.17);
      shade=max(shade,.73*smoothstep(33.,45.,path+meadow*6.));
      shade=max(shade,.82*smoothstep(95.,108.,p.y+path*.42+15.*(meadow-.55)));
      shade=max(shade,1.-smoothstep(11.,24.,p.y));
      shade=max(shade,1.-smoothstep(.94,1.1,length((p-vec2(-6.45,85.4))/vec2(4.46,1.65))));
      grass=mix(grass,vec3(.098,.288,.363)+vec3(.15,.21,.089)*ground,shade);
      float flecks=hash(floor(p*vec2(8.,44.)));
      grass+=.086*(grain-.45)+.063*step(.972,flecks)+.027*step(.55,speckle);
      return grass;
    }
    void main(){
      vec2 f=vec2(gl_FragCoord.x/size.x,1.-gl_FragCoord.y/size.y);
      float paper=hash(gl_FragCoord.xy);
      vec3 col=ink;
      if(mat==1) col=sky(f);
      if(mat==2) col=lawn(world.xz);
      if(mat==3){
        vec2 tile=world.xy*vec2(2.5,5.);
        tile.x+=step(.5,fract(tile.y*.5))*.5;
        col+=.042*(hash(floor(tile))-.5)-.034*step(.90,fract(tile.y));
        // 斜射的夕阳，侧翼和挑檐在砖面投下暖色与冷色阴影
        float shadeFactor=0.;
        if(world.z<1.) {
          shadeFactor=step(7.2,world.x)*step(world.x,9.2)*step(world.y,36.-world.x);
          shadeFactor=max(shadeFactor,step(world.y,14.6-.18*world.x)*step(abs(world.x-8.),30.));
          shadeFactor=max(shadeFactor,step(26.,world.y));
        } else if(world.z<1.8) {
          shadeFactor=step(world.x,-5.87)*.46;
        } else {
          shadeFactor=step(11.,world.y)+.68*(1.-step(.44,mod(world.y+.29,3.83)));
        }
        col=mix(col,col*vec3(.73,.76,.84)+vec3(0.,.02,.065),min(shadeFactor,1.));
      }
      if(mat==4) {
        col+=.085*(noise(world.xy*vec2(12.,23.))-.5);
        col+=.12*(noise(world.xy*vec2(2.4,3.5))-.5);
        if(uv.x>=0.&&uv.x<=1.&&uv.y>=0.&&uv.y<=1.){
          float strokes=texture(lettering,uv).a;
          col=mix(col,vec3(.746,.183,.157),strokes);
        }
      }
      if(mat==5) {
        float leaf=noise(world.xy*vec2(5.,8.)+world.z*.27);
        col+=.058*step(.62,leaf)-.039*step(leaf,.38);
      }
      if(mat!=1){
        float haze=smoothstep(36.,163.,112.-world.z)*.31;
        col=mix(col,vec3(.655,.763,.891),haze);
      }
      // 两色网点与微颗粒，呼应活动卡的丝网版画
      vec2 t=gl_FragCoord.xy;
      float dotInk=sin((t.x+t.y)*1.32)*sin((t.x-t.y)*1.32);
      col+=.060*(paper-.5) + .022*dotInk*(1.-col.g);
      pixel=vec4(col,1.);
    }`;

  function campus(){
    let seed=6951;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const tau=2*Math.PI, {cos,sin}=Math;
    const tint=(c,a)=>c.map(v=>v*a);
    const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
    const rgb=h=>[h>>16,(h>>8)&255,h&255].map(v=>v/255);
    let mesh=new Float32Array(9*285000), ptr=0;
    function vert(p,c,m=0,u=0,v=0){
      if(ptr===mesh.length){
        const larger=new Float32Array(mesh.length*2);
        larger.set(mesh); mesh=larger;
      }
      mesh[ptr++]=p[0]; mesh[ptr++]=p[1]; mesh[ptr++]=p[2];
      mesh[ptr++]=c[0]; mesh[ptr++]=c[1]; mesh[ptr++]=c[2];
      mesh[ptr++]=m; mesh[ptr++]=u; mesh[ptr++]=v;
    }
    function tri(a,b,c,color,m=0){ vert(a,color,m); vert(b,color,m); vert(c,color,m); }
    function quad(a,b,c,d,color,m=0){ tri(a,b,c,color,m); tri(a,c,d,color,m); }
    function panel(x,y,z,w,h,c,m=0){
      quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],c,m);
    }
    function slab(x,y,z,w,h,d,c,m=0){
      const a=x-w/2,b=x+w/2,l=z-d;
      panel(x,y,z,w,h,c,m);
      quad([a,y,z],[a,y,l],[a,y+h,l],[a,y+h,z],tint(c,1.12));
      quad([b,y,z],[b,y,l],[b,y+h,l],[b,y+h,z],tint(c,.65));
      quad([a,y+h,z],[b,y+h,z],[b,y+h,l],[a,y+h,l],tint(c,1.23));
    }
    function disk(x,y,z,rx,ry,color,n=24){
      for(let i=0;i<n;i++){
        const a=i/n*tau,b=a+tau/n;
        tri([x,y,z],[x+rx*cos(a),y+ry*sin(a),z],[x+rx*cos(b),y+ry*sin(b),z],color);
      }
    }
    function stroke(a,b,r,s,c){
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
      const edge=(p,k)=>[p[0]-k*dy/len,p[1]+k*dx/len,p[2]];
      quad(edge(a,r),edge(b,s),edge(b,-s),edge(a,-r),c);
    }
    const snow=rgb(0xffedd0), stone=rgb(0xf6dac0), light=rgb(0xfff5d8), shade=rgb(0x9d8790),
      red=rgb(0xc35d49),coral=rgb(0xda7957),rust=rgb(0x993e37), roof=rgb(0x364867),
      ink=rgb(0x182f4b),ice=rgb(0x92b6c9),gold=rgb(0xffca70);
    panel(0,-1,0,2,2,ink,1);
    quad([-220,0,-96],[220,0,-96],[220,0,112],[-220,0,112],ink,2);

    // 工学馆后楼，两翼各九排窗格、钟楼和玻璃中庭
    function glazing(x,y,z,w,h,warm){
      panel(x+.04,y-.07,z,w+.32,h+.34,rust);
      panel(x,y,z+.03,w+.23,h+.22,stone);
      panel(x,y,z+.05,w,h,ink);
      const lit=warm && rand()<.16;
      const glass=lit ? gold : mix(ink,ice,.05+rand()*.51);
      panel(x-.035,y+.06,z+.07,w-.16,h*.68,glass);
      panel(x-.035,y+h*.77,z+.07,w-.16,h*.17,lit?light:tint(glass,1.27));
      panel(x,y,z+.09,.066,h,stone);
      panel(x,y-.12,z+.11,w+.4,.13,snow);
    }
    slab(0,0,0,70,26.7,13,red,3);
    slab(0,26.5,.23,70.4,.36,13.5,stone);
    slab(0,0,.2,104,12.5,16,red,3);
    slab(0,12.35,.38,104.3,.32,17,snow);
    for(const s of [-1,1]){
      for(let i=0;i<10;i++){
        const x=s*(8.95+i*2.64);
        for(let j=0;j<7;j++)glazing(x,1+j*3.75,.25,i===9?.68:1.53,2.13,true);
      }
      for(let i=0;i<6;i++) for(let j=0;j<3;j++)glazing(s*(36+i*2.8),1+j*3.75,.25,1.63,2.1,false);
      slab(s*10,26.9,.02,5.4,1.45,6,rust);
      slab(s*10,28.31,.22,5.5,.15,6,snow);
    }
    slab(0,0,1.5,14.7,30.5,14,red,3);
    slab(0,30.5,1,13,1.45,12,coral,3);
    slab(0,31.9,1.15,13.34,.16,12.5,stone);
    for(const s of [-1,1])for(const x of [2.35,3.25]){
      panel(s*x,26.4,1.55,.46,2.1,snow);
      panel(s*x,26.48,1.6,.23,1.91,roof);
    }
    disk(0,27.45,1.57,1.43,1.43,rust);
    disk(0,27.45,1.60,1.26,1.26,snow);
    disk(0,27.45,1.63,1.1,1.1,ink);
    for(let i=0;i<12;i++)disk(.9*cos(i*tau/12),27.45+.9*sin(i*tau/12),1.68,.072,.072,light,6);
    stroke([0,27.45,1.7],[.56,27.97,1.7],.06,.05,light);
    stroke([0,27.45,1.71],[-.54,27.65,1.71],.07,.04,light);
    for(let i=-5;i<=5;i++){
      const h=25.3-Math.abs(i)*.34;
      panel(i*1.07,0,1.85,1.08,h,ink);
      for(let j=0;j<7;j++)panel(i*1.07,j*3.46+.1,1.88,.97,Math.min(h-j*3.46-.18,3.31),mix(roof,ice,.12+.42*rand()));
      const x=i*1.07;
      panel(x,h-.32,1.96,1.08,.35,roof);
      if(i%2===0)panel(x,20.8,1.98,.39,.85,ice);
    }

    for(const s of [-1,1]){
      tri([0,25.72,2],[s*5.92,23.82,2],[s*5.92,23.18,2],roof);
      stroke([0,25.72,2.06],[s*5.92,23.82,2.06],.12,.12,snow);
      stroke([s*5.92,23.82,2.06],[s*5.92,13,2.06],.105,.105,stone);
    }

    // 前部连廊、入口山花与两侧带老虎窗的复折屋顶
    function gable(x,y,z,w,h){
      const l=[x-w/2,y,z],r=[x+w/2,y,z],t=[x,y+h,z];
      tri(l,r,t,light);
      tri([x-w*.403,y+.28,z+.05],[x+w*.403,y+.28,z+.05],[x,y+h*.81,z+.05],stone);
      stroke(l,t,.15,.15,snow);
      stroke(t,r,.15,.15,snow);
      slab(x,y-.2,z+.17,w+.32,.28,.5,snow);
    }
    function roofTier(x,z,y,w,d,u,v,h,c){
      const a=x-w/2,b=x+w/2,l=z-d,r=z-(d-v)/2;
      quad([a,y,z],[b,y,z],[x+u/2,y+h,r],[x-u/2,y+h,r],c);
      for(const s of [-1,1])quad([x+s*w/2,y,z],[x+s*w/2,y,l],[x+s*u/2,y+h,r-v],[x+s*u/2,y+h,r],tint(c,s===1?.73:1.29));
      slab(x,y-.12,z+.05,w+.15,.17,d,roof);
      for(let i=-4;i<=4;i++)stroke([x+w*i/10,y,z+.06],[x+u*i/10,y+h,r+.06],.032,.033,tint(c,1.38));
    }
    slab(0,0,8,57.5,12.1,7,coral,3);
    slab(0,0,8.15,57.6,3.78,7,shade);
    slab(0,3.6,8.27,57.7,.35,7,snow);
    slab(0,7.72,8.27,57.7,.26,7,stone);
    slab(0,11.05,8.46,58,.95,8,snow);
    roofTier(0,8.42,12,57.9,7.6,53,2.5,1.9,rgb(0x567493));
    for(let k=-5;k<=5;k++){
      const x=k*2.49;
      for(let j=0;j<3;j++)glazing(x,.72+j*3.64,8.21,1.32,2.1,true);
      if(Math.abs(k)%2===1)slab(x+1.21,3.9,8.37,.28,7.55,.3,snow);
    }
    for(const s of [-1,1]){
      const x=s*20.8;
      slab(x,0,10,12.76,12.28,10,red,3);
      for(let j=0;j<3;j++)for(let k=-2;k<=2;k++)glazing(x+k*2.28,.65+j*3.69,10.06,1.39,2.21,true);
      [3.58,7.62,11.48].forEach(y=>slab(x,y,10.4,13.1,.43,9.6,snow));
      slab(x,11.98,10.56,13.5,.47,10.3,snow);
      for(const k of [-5.76,-3.67,3.67,5.76]){
        slab(x+k,.12,10.59,.65,11.55,.64,snow);
        for(const y of [3.7,11.14])slab(x+k,y,10.76,.96,.5,.71,light);
      }
      roofTier(x,10.52,12.5,12.7,9.6,9.3,6.2,3.5,roof);
      roofTier(x,8.82,16,9.3,6.2,6.9,4.2,1.3,rgb(0x627992));
      roofTier(x,7.82,17.3,6.9,4.2,4.9,2.6,1.64,roof);
      slab(x,18.9,7.1,5,.2,2.9,ink);
      for(const k of [-2.08,0,2.08])stroke([x+k,18.9,7],[x+k,20.33,7],.11,.035,ink);
      slab(x,12.44,10.43,4.86,1.85,3,stone);
      gable(x,14.16,10.55,5.95,1.73);
      for(const k of [-1,0,1])glazing(x+k*1.22,12.61,10.6,.71,1.21,false);
    }
    slab(0,.1,9.15,11.9,11.91,1.2,rust,3);
    slab(0,4.1,9.5,10.8,1.05,.75,coral);
    for(let i=-2;i<=2;i++){
      glazing(i*1.86,1,9.21,1.54,2.64,true);
      glazing(i*1.86,5.7,9.21,1.25,4.95,true);
    }
    for(const x of [-5.7,-4.63,4.63,5.7]){
      slab(x,.45,10,.65,11.5,1,snow);
      slab(x,11.1,10.16,.96,.6,1.16,light);
    }
    slab(0,11.65,10.1,13.3,.59,2,snow);
    gable(0,12.22,10.2,17,3.95);
    for(let i=-3;i<=3;i++)panel(i*1.59,12.57,10.33,.13,2.55-.57*Math.abs(i),snow);
    for(let i=0;i<7;i++)slab(0,i*.14,13.42-i*.43,13.6-i*.36,.14,1.37,stone);

    // 两行行道树。枝梢上生长不规则叶簇，背光与朝光面采用两组版画色阶。
    const deep=rgb(0x173858), dark=rgb(0x204c61), mid=rgb(0x3b8376), leaf=rgb(0x71a773),
      bud=rgb(0xc4cd76),sun=rgb(0xffd882),wood=rgb(0x3c3f50);
    function crown(x,y,z,r,base,tips,rich){
      const sy=r*(.79+rand()*.53),n=rich?9:6;
      const phase=rand()*tau;
      const ring=(i,v)=>{
        const a=phase+i*tau/n, k=r*(.84+.26*rand())*(v?.68:1);
        return [x+k*cos(a),y+sy*((v?.5:-.21)+rand()*.39),z+k*sin(a)];
      };
      const a=[],b=[];
      for(let i=0;i<n;i++){a.push(ring(i,false));b.push(ring(i,true))}
      const head=[x-r*.24,y+sy*1.13,z], foot=[x,y-sy*.79,z];
      for(let i=0;i<n;i++){
        const j=(i+1)%n,f=.5-.42*cos(phase+(i+.5)*tau/n);
        tri(foot,a[i],a[j],tint(base,.88+.22*f),5);
        tri(a[i],a[j],b[j],mix(base,tips,f*.49),5);
        tri(b[j],b[i],a[i],mix(base,tips,f*.69),5);
        tri(b[i],b[j],head,mix(base,tips,.35+.65*f),5);
      }
      for(let i=0;i<(rich?53:12);i++){
        const t=rand()*tau,f=.67+.42*rand(),xx=x+cos(t)*r*f,yy=y+sin(t)*sy*f;
        const k=r*(.057+.15*rand()),zz=z+r*(1.04-.55*f);
        const l=.37+.34*sin(t)-.22*cos(t)+rand()*.18;
        tri([xx-k,yy,zz],[xx+k*.87,yy+.54*k,zz],[xx-.2*k,yy+1.36*k,zz],mix(base,tips,l),5);
      }
    }
    function tree(x,z,h,rich=false,warm=false){
      const y=h*.742,r=h*.258;
      const c=warm ? rgb(0x977556) : mid, hi=warm?sun:bud;
      stroke([x,0,z],[x+.3,y,z],h*.025,h*.013,wood);
      stroke([x-.12,0,z+.04],[x+.13,y,z+.04],.064,.035,shade);
      stroke([x,0,z+.08],[x,h*.125,z+.08],h*.025,h*.022,stone);
      for(let i=0;i<7;i++){
        const a=i*2.39,tx=x+cos(a)*r*(.68+rand()*.4),tz=z+sin(a)*r*.8;
        const ty=y+r*(rand()*.95-.5);
        const joint=[x+(tx-x)*.69,ty-h*.2,z+(tz-z)*.65];
        stroke([x+.1,h*(.27+rand()*.13),z],joint,h*.014,h*.008,wood);
        stroke(joint,[tx,ty,tz],h*.008,.02,wood);
        crown(tx,ty,tz,r*(.48+rand()*.37),mix(deep,c,.18*rand()),mix(c,hi,.25+.22*rand()),rich);
      }
      for(let i=0;i<(rich?17:5);i++){
        const t=i*2.38,fy=rand()*1.95-.5,k=r*(1.25-.53*fy);
        const tx=x+cos(t)*k,ty=y+r*fy,tz=z+sin(t)*k;
        const l=Math.max(0,.11+.39*fy-.23*cos(t));
        crown(tx,ty,tz,r*(.32+rand()*.29),mix(dark,c,l),mix(c,hi,l+.19),rich);
      }
      crown(x-r*.26,y+r*1.02,z,r*.72,c,hi,rich);
    }
    for(const side of [-1,1]){
      for(let j=0;j<26;j++){
        const x=36+j*4.6;
        tree(side*x,1+rand()*5,8+rand()*8);
        if(j<13)tree(side*(55+rand()*7),12+j*5,11+rand()*6);
      }
      for(let j=0;j<11;j++){
        const z=16+j*6.7;
        tree(side*(42.1+rand()*1.4),z,10.6+rand()*4.8,j>2,j===4||j===8);
        for(let k=0;k<3;k++)crown(side*42.5,.5,z+k*2.3,1.4,dark,leaf,false);
      }
      for(let j=0;j<10;j++)crown(side*(14+j*2.5),.78,15,1.64,dark,bud,false);
      tree(side*9.4,15,4.3,true);
      // 透视递减的双臂路灯、蓝色旗帜
      for(let j=0;j<6;j++){
        const x=side*37.48,z=24+j*11;
        slab(x,0,z,.125,6.1,.16,roof);
        slab(x-.04,0,z+.04,.047,6.1,.04,stone);
        for(const s of [-1,1]){
          stroke([x,5.65,z],[x+s*1.08,6.28,z],.081,.048,ink);
          disk(x+s*1.07,6.3,z,.31,.112,light,10);
        }
        if(j%2===0){
          panel(x+side*.47,3.17,z+.17,.84,1.82,rgb(0x205eaa));
          for(let i=0;i<6;i++)disk(x+side*.47+.155*cos(i*tau/6),4.38+.155*sin(i*tau/6),z+.20,.085,.085,snow,6);
          panel(x+side*.47,3.58,z+.21,.41,.07,gold);
        }
      }
    }

    // 广场题字石，正面使用斜向平面 UV，侧缘由独立岩面围合
    const outline=[[-3.94,.02],[-3.72,.65],[-2.67,1.9],[-1.81,2.04],[1.67,1.80],[3.18,1.64],[4.02,1.39],[3.42,.41],[2.82,.08],[1.24,.015]];
    const rock=(p,front)=>[-7.63+p[0],p[1],86.56-.61*p[1]-(front?0:1.14)];
    const rockVertex=(p,c)=>vert(rock(p,true),c,4,(p[0]+3.08)/5.28,(1.84-p[1])/1.45);
    for(let i=0;i<outline.length;i++){
      const a=outline[i],b=outline[(i+1)%outline.length];
      const stoneInk=tint(rgb(0xf6dbb9),.91+rand()*.11);
      if(i===5||i===6||i===7)tri(rock([2.05,.93],true),rock(a,true),rock(b,true),tint(stoneInk,.81+rand()*.11));
      else {
        rockVertex([2.05,.93],stoneInk);rockVertex(a,stoneInk);rockVertex(b,stoneInk);
      }
      quad(rock(a,true),rock(b,true),rock(b,false),rock(a,false),i<5?light:shade);
    }
    // 近景草穗与少量白色小花
    for(let i=0;i<2600;i++){
      const z=35+rand()*73,x=(rand()-.5)*(112-z)*2.2;
      if(Math.abs(x)>36.7 || (Math.abs(x+7.5)<3.85 && z>84 && z<86.8))continue;
      const size=.02+rand()*.13, tone=mix(dark,bud,rand()*.83);
      for(let j=0;j<4;j++){
        const a=x+.23*rand(), h=size*(.24+rand()*.86), r=h*(.09+rand()*.18);
        tri([a-r,0,z],[a+r,0,z],[a-h*(rand()*.86-.31),h,z],tone);
      }
    }
    for(const s of [-1,1])for(let j=0;j<19;j++){
      const x=s*(5.6+rand()*6.3),z=98+rand()*5.8;
      for(let i=0;i<24;i++){
        const a=x+rand()*1.6,h=.19+rand()*.82,b=z+rand()*1.4,off=(rand()-.57)*.74;
        const k=rand()*.7;
        tri([a-.043,0,b],[a+.052,0,b],[a+off,h,b],mix(deep,leaf,k));
        if(i%6===1){
          disk(a+off,h,b,.038,.026,gold,5);
          for(let u=0;u<5;u++)disk(a+off+.052*cos(u*tau/5),h+.04*sin(u*tau/5),b,.033,.03,light,5);
        }
      }
    }
    // 远处飞鸟
    for(const [x,y,r] of [[-55,30,1.22],[-49,33,.81],[-44,29,.7],[47,23,.72],[51,25,.52]]){
      for(const s of [-1,1]){
        stroke([x,y,-8],[x+s*r*.64,y+r*.4,-8],r*.13,r*.109,roof);
        stroke([x+s*r*.64,y+r*.4,-8],[x+s*r*1.5,y+r*.34,-8],r*.109,.002,roof);
      }
    }
    return mesh.subarray(0,ptr);
  }

  function setup(gl){
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const mesh=campus(),count=mesh.length/9;
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
    ['point','color','data'].forEach((name,i)=>{
      const slot=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot,3,gl.FLOAT,false,36,i*12);
    });
    const plaque=document.createElement('canvas');
    plaque.width=1024; plaque.height=256;
    const ctx=plaque.getContext('2d');
    ctx.font='bold 204px KaiTi, STKaiti, "Kaiti SC", serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.transform(1,-.024,-.16,1,25,16);
    Array.from('沉思广场').forEach((c,i)=>ctx.fillText(c,131+245*i,125,234));
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,plaque);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.enable(gl.DEPTH_TEST);
    const frame=gl.getUniformLocation(program,'size'),camera=gl.getUniformLocation(program,'lens');
    return (w,h,focus,horizon,y,x)=>{
      gl.viewport(0,0,w,h);
      gl.clearColor(.56,.76,.9,1);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(frame,w,h);
      gl.uniform4f(camera,focus,horizon,y,x);
      gl.drawArrays(gl.TRIANGLES,0,count);
    };
  }

  const viewer=document.createElement('dialog');
  viewer.className='campus-viewer';
  viewer.setAttribute('aria-labelledby','campus-title');
  viewer.innerHTML=`
    <div class="campus-heading">
      <div><span>东北大学秦皇岛分校</span><h2 id="campus-title">沉思广场 · 工学馆</h2></div>
      <button type="button" class="circle" aria-label="关闭全景" autofocus><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 6 12 12M6 18 18 6"/></svg></button>
    </div>
    <div class="campus-tools">
      <button type="button" aria-label="向左移动视点" data-step="-1">←</button>
      <button type="button" class="recenter">回到正面</button>
      <button type="button" aria-label="向右移动视点" data-step="1">→</button>
    </div>`;
  const controls=viewer.querySelector('.campus-tools');
  let draw, requested=0, offset=0, drag=null, lastFrame;
  const fit=()=>{
    requested=0;
    if(!draw)return;
    const width=layer.clientWidth,height=layer.clientHeight;
    if(!width||!height)return;
    const factor=Math.min(devicePixelRatio,2,Math.sqrt(3240000/(width*height)));
    const w=Math.round(width*factor),h=Math.round(height*factor);
    if(surface.width!==w)surface.width=w;
    if(surface.height!==h)surface.height=h;
    let k,base,eye;
    if(viewer.open || !vista){
      k=Math.min(w/153,h/83);
      if(w/h<1.1) k=Math.min(w/106,h/67);
      base=h*.563;
      eye=.053*h/k;
    }else{
      // 将钟楼放在导航与推荐票之间。只读取布局尺寸，不依赖页面滚动位置。
      const span=vista.offsetHeight*factor;
      k=Math.min(span/40,w/108);
      base=(topBar.offsetHeight+vista.offsetHeight)*factor-Math.min(18*factor,span*.083);
      eye=Math.min(15,(h-base)/(8*k));
    }
    const stamp=[w,h,k,base,eye,offset].join('/');
    if(stamp===lastFrame)return;
    lastFrame=stamp;
    draw(w,h,k*112,base-eye*k,eye,offset);
    surface.hidden=false;
  };
  function schedule(){
    if(!requested)requested=requestAnimationFrame(fit);
  }
  function fallback(){
    surface.hidden=true;draw=null;
    controls.hidden=true;layer.classList.add('campus-still');
  }
  function init(){
    try{
      const gl=surface.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power'});
      if(!gl){fallback();return}
      lastFrame=null;draw=setup(gl);fit();
      controls.hidden=false;layer.classList.remove('campus-still');
    }catch(e){fallback();console.warn('已使用校园静态渲染图',e.message)}
  }
  surface.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
  surface.addEventListener('webglcontextrestored',init);
  document.addEventListener('click',e=>{
    if(viewer.isConnected||!e.target.closest('[data-campus-view]'))return;
    offset=0;
    document.body.append(viewer);
    viewer.prepend(layer);
    viewer.showModal();
    fit();
  });
  viewer.querySelector('.circle').addEventListener('click',()=>viewer.close());
  viewer.addEventListener('close',()=>{
    offset=0;drag=null;
    document.body.prepend(layer);
    viewer.remove();
    fit();
  });
  function move(x){
    offset=Math.min(6,Math.max(-6,x));
    schedule();
  }
  controls.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(button)move(button.dataset.step?offset+Number(button.dataset.step)*1.5:0);
  });
  viewer.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();move(offset+(e.key==='ArrowRight'?1.5:-1.5));
    }
  });
  // 拖动画布时阻止浏览器接管甩动手势，避免紧接着的复位点击被吞掉。
  layer.addEventListener('touchstart',e=>{
    if(viewer.open&&draw&&e.touches.length===1&&e.cancelable)e.preventDefault();
  },{passive:false});
  layer.addEventListener('pointerdown',e=>{
    if(!viewer.open||!draw||!e.isPrimary)return;
    layer.setPointerCapture(e.pointerId);drag={x:e.clientX,start:offset};
  });
  layer.addEventListener('pointermove',e=>{
    if(drag&&e.isPrimary)move(drag.start+(drag.x-e.clientX)*22/layer.clientWidth);
  });
  layer.addEventListener('lostpointercapture',()=>{drag=null});
  init();
  if('ResizeObserver' in window){
    const watch=new ResizeObserver(schedule);
    [layer,topBar,vista].forEach(n=>n&&watch.observe(n));
  }else window.addEventListener('resize',schedule);
})();
