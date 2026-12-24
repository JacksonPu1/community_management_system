/* 集野 · 山野观星夜。单一 WebGL2 场景，离线运行，无引擎和外部模型依赖。 */
(() => {
  'use strict';
  const art = document.querySelector('.art');
  const ticket = document.querySelector('#ticket');
  const canvas = document.getElementById('scene');
  const toggle = document.getElementById('dim-switch');
  const reduce = window.matchMedia('(prefers-reduced-motion:reduce)');

  // 视图矩阵以票面中心为目标。宽高比较小时，星体和镜筒移近画面中轴。
  const vertex = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 position;
  layout(location = 1) in vec3 normal;
  layout(location = 2) in vec3 color;
  layout(location = 3) in float material;
  layout(location = 4) in float group;
  uniform vec3 side, up, eye;
  uniform vec2 size;
  uniform float compact;
  out vec3 pos, N, albedo;
  flat out int kind;
  void main() {
    pos=position;
    N=normal;
    albedo=color;
    kind=int(material);
    vec3 p=position;
    if(group==1.) p.x+=compact*1.04;
    if(group==2.) p.x-=compact*.47;
    // 窄平板上将彗尾抬高，避免它与星环连成一条线。
    if(material==3. && position.z>-5.6) p.y+=compact*.88;
    float depth=14.-dot(p,eye)/14.;
    float f=(14./3.)*(1.-compact*.115);
    gl_Position=vec4(f*dot(side,p)*size.y/size.x, f*dot(up,p), depth-2.,depth);
  }`;

  const fragment = `#version 300 es
  precision highp float;
  in vec3 pos, N, albedo;
  flat in int kind;
  out vec4 frag;
  uniform vec3 eye;
  uniform vec2 size;
  uniform float compact;
  float hash(vec2 p) {
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float stars(vec2 uv,float scale,float limit) {
    vec2 p=uv*scale, key=floor(p);
    float r=hash(key);
    if (r<limit) return 0.;
    vec2 d=abs(fract(p)-.16-.68*vec2(hash(key+11.2),hash(key+5.7)));
    float w = (.009+.014*hash(key+1.9))*scale*.047;
    float lum=1.-smoothstep(.0,max(w,scale*1.5/size.y),length(d));
    return lum*(.3+.68*hash(key+12.4));
  }
  vec3 sky() {
    vec2 xy=gl_FragCoord.xy/size;
    vec2 aspect=vec2(size.x/size.y,1.);
    vec2 st=(xy-.5)*aspect;
    float t=1.-smoothstep(.22,1.18,xy.y);
    vec3 c=mix(vec3(.028,.071,.205),vec3(.16,.321,.635),t);
    c=mix(c,vec3(.54,.695,.90),1.-smoothstep(.1,.59,xy.y));
    c+=vec3(.34,.20,.045)*exp(-4.1*length((st-vec2(-.34,-.22))*vec2(.68,1.3)));
    c+=vec3(.26,.154,.067)*exp(-4.85*length(st-vec2(-.56+compact*.23,.15)));
    vec2 space=st-vec2(eye.x*.055,eye.y*.045);
    c+=vec3(.89,.92,1.)*(stars(space,24.,.90)+stars(space,13.,.87))*smoothstep(.31,.75,xy.y);
    return c;
  }
  void main(){
    vec3 n=normalize(N), v=normalize(eye-pos);
    vec3 L=normalize(vec3(-.76,.86,.52));
    vec3 R=normalize(vec3(.52,.42,-.78));
    vec3 H=normalize(L+v);
    float key=max(0.,dot(n,L)), rim=max(0.,dot(n,R));
    float wrap=clamp(.52+.48*dot(n,L),0.,1.);
    float edge=pow(1.-clamp(dot(v,n),0.,1.),3.);
    vec3 c;
    if(kind==0) {
      c=sky();
    } else if(kind==1){
      // 行星有真实球面法线、色带、暖色边缘光和星环投影。
      vec3 pole=normalize(vec3(-.31,.90,.29));
      float q=dot(pole,n);
      float bands=sin(35.*q+2.)*.035+sin(q*12.)*.032+sin(78.*q)*.013;
      float warm=clamp(key*.85+wrap*.35,0.,1.);
      c=mix(vec3(.68,.374,.18),vec3(1.02,.89,.60),pow(warm,.68));
      c+=vec3(.15,.15,.17)*key*key+vec3(.4,.72,1.)*bands;
      float crossing=-q/dot(pole,L);
      float ringD=length(n+L*crossing);
      c*=1.-.21*smoothstep(.0,.05,crossing)*smoothstep(1.26,1.34,ringD)*(1.-smoothstep(1.9,2.,ringD));
      c+=edge*vec3(.24,.18,.1);
    } else if(kind==2) {
      vec3 d=pos-vec3(-4.02,.73,-2.8);
      float shadow=smoothstep(1.25,1.68,length(d-L*dot(d,L)));
      c=albedo*mix(.60,1.,dot(d,L)>0.?1.:shadow);
      c+=vec3(.015,.018,.055)*sin(62.*length(d));
    } else if(kind==3){
      c=albedo;
    } else if(kind==4){
      // 远山沿深度逐渐隐入晨昏薄雾。
      c=albedo*(.54+.46*key+.22*rim);
      float h=clamp((-pos.z-2.)/26.,0.,1.);
      c=mix(c,vec3(.61,.733,.925),h*.76);
      c+=vec3(.09,.066,.06)*smoothstep(-1.,1.,pos.y)*key;
    } else if(kind==5 || kind==6){
      c=albedo*(.46+.61*key+.21*rim)+vec3(.018,.038,.092)*wrap;
      c+=vec3(.098,.128,.22)*edge*key;
      if(kind==5){
        vec2 local=pos.xz-vec2(2.5-.47*compact,1.08);
        float shade=length(local*vec2(.66,1.16));
        c*=.54+.46*smoothstep(.16,1.3,shade);
        for(int j=0;j<3;j++){
          float angle=.56+2.094395*float(j);
          vec2 foot=vec2(1.43*cos(angle),1.34*sin(angle));
          c*=.46+.54*smoothstep(.02,.32,length(local-foot));
        }
      }
      c=mix(c,vec3(.31,.47,.95),smoothstep(2.,10.,-pos.z)*.55);
    } else if(kind==7 || kind==8) {
      // 烤漆外壳和金属压圈，冷色环境反射配一盏侧逆光。
      vec3 reflection=reflect(-v,n);
      float spec=pow(max(dot(n,H),0.),kind==8?55.:30.);
      if(kind==8) {
        c=albedo*(vec3(.74,.77,.91)*(.3+.55*wrap)+.3*key);
        c+=vec3(1.,.93,.65)*(.6*spec+.36*pow(rim,4.));
        c+=vec3(.34,.19,.09)*pow(max(0.,1.-abs(reflection.y-.6)),9.);
      } else {
        c=albedo*(vec3(.20,.30,.59)+vec3(.69,.62,.42)*wrap+vec3(.22,.21,.16)*key);
        c+=.24*spec+.34*pow(rim,5.)*vec3(.8,.87,1.);
      }
      c+=edge*vec3(.22,.28,.4);
    } else {
      vec3 axis=normalize(vec3(-.79,.475,.405));
      vec3 u=normalize(cross(vec3(0.,1.,0.),axis));
      vec3 w=cross(axis,u);
      vec3 local=pos-vec3(2.5,.54,1.08);
      vec2 uv=vec2(dot(local,u),dot(local,w))/.423;
      float radial=length(uv);
      c=mix(vec3(.014,.034,.12),vec3(.17,.34,.86),.40*smoothstep(.1,1.,radial)+.29*(1.-uv.y));
      float arc=abs(length(uv+vec2(.0,.08))-.82);
      c+=vec3(.36,.65,.95)*(1.-smoothstep(.018,.08,arc))*smoothstep(.18,.74,uv.y);
      vec2 spot=uv-vec2(-.38+eye.x*.09,.38+eye.y*.045);
      c+=vec3(.52,.8,1.)*(1.-smoothstep(.06,.16,length(spot)));
      c+=vec3(.27,.084,.32)*pow(max(0.,1.-length(uv+vec2(.18,.55))),3.);
    }
    // 夜空下的山体和松林偏冷灰。行星与望远镜的金属仍保留暖色反光。
    if(kind>=4 && kind<=6) {
      float luma=dot(c,vec3(.2126,.7152,.0722));
      c=mix(c,luma*vec3(.93,1.08,1.28),.31)+vec3(.008,.021,.024);
    }
    c+= (hash(gl_FragCoord.xy)-.5)*.016;
    frag=vec4(c,1.);
  }`;

  const PI = Math.PI, TAU = 2*PI, {cos,sin,pow,abs} = Math;
  const plus=(a,b)=>[a[0]+b[0], a[1]+b[1], a[2]+b[2]];
  const minus=(a,b)=>[a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const mul=(v,k)=>[v[0]*k,v[1]*k,v[2]*k];
  const unit=v=>mul(v,1/(Math.hypot(...v)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const move=(p,n,d)=>plus(p,mul(n,d));
  const Y=[0,1,0], Z=[0,0,1];
  const colors=new Map();
  function rgb(hex) {
    if (typeof hex!=='number') return hex;
    if (!colors.has(hex)) colors.set(hex,[(hex>>16)/255,((hex>>8)&255)/255,(hex&255)/255]);
    return colors.get(hex);
  }
  const vertices=[], indices=[];
  let group=0, seed=1371;
  const rand=()=> (seed=(seed*48271)%2147483647)/2147483647;
  function vert(p,n,color,m) {
    const id=vertices.length/11;
    vertices.push(...p,...n,...rgb(color),m,group);
    return id;
  }
  function face(p,q,r,col,kind) {
    let n=unit(cross(minus(q,p),minus(r,p)));
    if ((kind===4||kind===5) && n[1]<0) n=mul(n,-1);
    indices.push(vert(p,n,col,kind),vert(q,n,col,kind),vert(r,n,col,kind));
  }
  function strip(a,b) {
    for(let i=1;i<a.length;i++) indices.push(a[i-1],b[i-1],a[i],a[i],b[i-1],b[i]);
  }
  function ball(center,radius,color,kind=7,segments=20) {
    let prev;
    for(let j=0;j<=segments/2;j++) {
      const f=PI*j/(segments/2), ring=[];
      for(let i=0;i<=segments;i++) {
        const t=TAU*i/segments,n=[sin(f)*cos(t),cos(f),sin(f)*sin(t)];
        ring.push(vert(move(center,n,radius),n,color,kind));
      }
      if(prev) strip(prev,ring);
      prev=ring;
    }
  }
  function taper(p,q,r,s,color,kind=7,segments=32,ends=true) {
    const d=minus(q,p), axis=unit(d);
    const side=unit(cross(axis,abs(axis[1])>.93?Z:Y)), up=unit(cross(side,axis));
    const a=[], b=[], c=[], e=[], dn=mul(axis,(r-s)/Math.hypot(...d));
    for(let i=0;i<=segments;i++) {
      const t=TAU*i/segments;
      const radial=plus(mul(side,cos(t)),mul(up,sin(t)));
      const start=move(p,radial,r),end=move(q,radial,s),n=unit(plus(radial,dn));
      a.push(vert(start,n,color,kind));
      b.push(vert(end,n,color,kind));
      if (ends) {
        c.push(vert(start,mul(axis,-1),color,kind));
        e.push(vert(end,axis,color,kind));
        if (i>1) indices.push(c[0],c[i-1],c[i],e[0],e[i],e[i-1]);
      }
    }
    strip(a,b);
  }

  function skyObjects(){
    face([-200,-90,-48],[200,-90,-48],[0,200,-48],0,0);
    group=1;
    const center=[-4.02,.73,-2.8], direction=unit([.946,.326,0]);
    const perpendicular=unit(cross(direction,[-.31,.9,.29]));
    ball(center,1.52,0xffdf9a,1,96);
    function orbit(start,end,col) {
      const a=[], b=[];
      for(let i=0;i<=160;i++){
        const f=TAU*i/160;
        const radial=plus(mul(direction,cos(f)),mul(perpendicular,sin(f)));
        a.push(vert(move(center,radial,start),Y,col,2));
        b.push(vert(move(center,radial,end),Y,col,2));
      }
      strip(a,b);
    }
    orbit(1.99,2.029,0xffeec9);
    orbit(2.08,2.32,0xffe2a1);
    orbit(2.34,2.47,0xf6ba69);
    orbit(2.56,2.65,0xfff4d0);
    orbit(2.75,2.78,0xf2d9ab);
    group=0;
    function spark(x,y,s) {
      const p=[x,y,-6];
      for(let i=0;i<8;i++){
        function pt(k){
          const a=k*PI/4, r=k%2?s*.22:s;
          return plus(p,[cos(a)*r,sin(a)*r*1.34,0]);
        }
        face(p,pt(i),pt(i+1),0xfff4c9,3);
      }
    }
    for(const a of [[-10,.84,.115],[-8.83,1.42,.19],[-1.8,.59,.138],[-2.34,2.68,.075],
      [4.56,1.98,.135],[6.91,1.21,.09],[8.6,.09,.18],[1.24,2.92,.06],[-9.01,-.27,.065]])spark(...a);
    // 斜掠过山谷的短彗尾。
    const tip=[-.8,1.29,-5.4];
    face([2.45,2.93,-5.4],tip,plus(tip,[.02,-.052,0]),0xffecb3,3);
    ball(tip,.052,0xfffaf0,3,8);
  }

  function height(x,z) {
    const raw=-2.15+.23*cos(.55*x-1.5)+.13*sin(x*.91+z*1.58)+.075*sin(x*1.9+z*.23)+.07*z+.08*Math.max(0,abs(x)-5);
    const slope=Math.max(0,Math.min(1,Math.hypot(x-2.15,z-1.08)-1.95));
    return -1.97+(raw+1.97)*slope;
  }

  function landscape() {
    // 用不同深度的棱面山脊构成远中近三层。雪线沿山峰变化。
    function ridge(z,x0,peaks,width,col,snow) {
      let back,prevTop;
      for(let i=0;i<peaks.length;i++) {
        const h=peaks[i],x=x0+i*width;
        const peak=[x,h,z+rand()*1.75];
        const down=[x+width*(rand()-.5),-6,z+3.5+rand()];
        const base=move(peak,minus(down,peak),.13+rand()*.09);
        if (prevTop) {
          const left=back[0],mid=back[1];
          const dp=move(peak,minus(prevTop,peak),.3+rand()*.4);
          const knee=plus(dp,[rand()*width*.4,-.23-rand()*.3,.68]);
          const snowColor=snow && Math.max(h,prevTop[1])>-.4 ? 0xc5d5ff : col;
          face(prevTop,knee,peak,snowColor,4);
          face(peak,knee,base,snow&&h>-.8?0xa6bdf5:col,4);
          face(prevTop,mid,knee,snow&&prevTop[1]>-.8?0xdeebff:col,4);
          face(knee,mid,left,col,4);
          face(knee,left,down,col,4);
          face(knee,down,base,col,4);
        }
        back=[down,base];prevTop=peak;
      }
    }
    ridge(-19,-29,[-1.2,.1,-.4,-.9,-.1,-1.1,-2.4,-1.4,-1.86,-.8,-1.25,-2,-.6,-2,-2.8,-1.9,-2.3,-.6,.52,-.94,-.15,-1,1.2,-.8,-1.7,-1.2],2.3,0x617ee2,true);
    ridge(-11,-21,[-1,-1.7,-.34,-1.08,-.74,-1.3,-1.9,-1.13,-1.7,-2.4,-1.9,-1.5,-.55,-1.36,-.93,-2.,-1.39,-1.69,-.96,.64,-.33,.32,-.9,-1,-1],1.64,0x445ec7,true);
    ridge(-6,-16,[-1,.22,-.75,-1.36,-1.06,-1.43,-2.01,-1.66,-2.25,-1.49,-1.13,-1.83,-2.25,-2.3,-1.8,-1.96,-1.69,-1.78,-1.16,-.76,-1.06,-.21,-.53,.38,-1.6],1.38,0x233d9b,false);
    let old;
    const tint=[0x253a89,0x1a337d,0x2b4499,0x2b4cb7,0x1a317c];
    for(let z=-4;z<=5;z+=.5) {
      const edge=[];
      for(let k=0;k<=42;k++){
        const x=k*.65-13.5+(rand()-.5)*.25;
        const w=z+rand()*.13;
        const p=[x,height(x,w),w];edge.push(p);
        if (k && old){
          const color=tint[Math.max(0,Math.min(4,Math.floor((z+4)*.56)))];
          face(edge[k-1],old[k-1],p,color,5);
          face(old[k],p,old[k-1],color,5);
        }
      }
      old=edge;
    }
    function pine(x,z,h,c) {
      const p=[x,height(x,z)-.07,z], at=t=>move(p,Y,h*t);
      taper(at(-.1),at(.78),h*.033,h*.017,0x102867,6,6);
      for (let i=0;i<3;i++) {
        taper(at(.12+i*.216),at(.598+i*.20),(.193-i*.028)*h,h*.002,c,6,9);
      }
    }
    for(let i=0;i<75;i++){
      const x=-12+i*.34,z=-3.8+rand()*1.13;
      pine(x,z,.28+rand()*.85,0x2348a6);
    }
    for (const [x,z,h] of [[-8,-1,3.7],[-7.47,0,2.55],[-6.91,-.62,1.77],[-5.95,-1,1.35],[-4.73,-1,.82],[-2.88,-1.2,.72],[7.95,-.9,3.9],[7.1,-1.1,2.96],[6.44,-.96,2.04],[6,-1,1.45],[5.43,-1.2,1.1],[4.86,-.68,.72]]) {
      pine(x,z,h,0x17358d);
    }
    for(const [x,z,h] of [[-7.73,2.72,3.8],[-6.43,2.6,2.5],[-5.9,2.79,1.68],[-5.21,2.34,1.19],[-4.28,2.65,.79],[-3.83,2.95,.63],[6.24,3,2.47],[5.72,2.85,1.52],[5.09,3.12,1.13],[4.76,3.07,.86],[6.79,2.82,3.23]]){
      pine(x,z,h,0x0e2055);
    }
    for(let i=0;i<92;i++){
      const x=(rand()-.5)*15,z=rand()*2.3-.7;
      if(abs(x-2.55)<1.65)continue;
      const d=.018+rand()*.045;
      ball([x,height(x,z)+.03,z],d,rand()>.72?0xffcc70:0x4e73cc,6,6);
    }
  }

  function telescope(){
    group=2;
    const cream=0xfff3d2,blue=0x1847aa,navy=0x101f4e,gold=0xf5ae41;
    const mount=[2.5,.01,1.08], barrel=[2.5,.54,1.08];
    const shaft=unit([-.79,.475,.405]);
    const upper=unit(cross(shaft,cross(Y,shaft)));
    const near=unit(cross(upper,shaft));
    const at=d=>move(barrel,shaft,d);
    function tube(a,b,r,c,m=7,n=32) { taper(a,b,r,r,c,m,n); }
    // 三脚架、支撑杆、橡胶脚与铜制锁扣
    const axle=move(mount,Y,-.32);
    for(let i=0;i<3;i++) {
      const f=.56+TAU*i/3;
      const foot=plus(axle,[1.43*cos(f),0,1.34*sin(f)]);
      foot[1]=height(foot[0],foot[2])+.005;
      const leg=t=>move(axle,minus(foot,axle),t);
      tube(leg(.03),leg(.995),.063,navy);
      taper(leg(.065),leg(.65),.114,.083,cream,7,18);
      tube(leg(.08),leg(.19),.119,blue);
      tube(leg(.58),leg(.665),.102,gold,8);
      tube(leg(.66),leg(.696),.094,navy);
      tube(move(axle,Y,-.85),leg(.52),.032,blue);
      tube(leg(.93),leg(1.03),.097,navy);
    }
    const tower=(a,b,r,c,m=7)=>tube(move(mount,Y,a),move(mount,Y,b),r,c,m,44);
    tower(-.51,-.31,.32,blue);
    tower(-.35,-.29,.34,gold,8);
    tower(-.29,.14,.19,navy);
    tower(-.23,-.12,.247,cream);
    tube(move(mount,Z,-.38),move(mount,Z,.48),.298,navy);
    tube(move(mount,Z,.47),move(mount,Z,.56),.23,blue);
    tube(move(mount,Z,.56),move(mount,Z,.6),.158,gold,8);
    tube(move(mount,Z,.6),move(mount,Z,.63),.076,navy);
    const handle=plus(mount,[.92,-.68,.09]);
    tube(mount,handle,.043,gold,8);
    tube(move(handle,[1,-.74,0],-.14),move(handle,[1,-.74,0],.23),.075,navy);
    // 铸造镜身、两级遮光罩、寻星镜和独立眼罩。
    const section=(a,b,r,c,m=7)=>tube(at(a),at(b),r,c,m,56);
    taper(at(-1.15),at(1.18),.335,.52,cream,7,64);
    section(-1.245,-1.095,.366,blue);
    section(-1.266,-1.215,.343,gold,8);
    taper(at(-1.37),at(-1.264),.21,.33,navy,7,42);
    section(-1.66,-1.35,.171,gold,8);
    section(-1.92,-1.59,.209,navy);
    section(-1.97,-1.91,.235,blue);
    section(-.24,.15,.468,navy);
    section(-.26,-.19,.476,gold,8);
    section(.13,.21,.476,gold,8);
    section(-.12,.04,.477,blue);
    section(.93,1.09,.525,navy);
    section(1.035,1.15,.55,gold,8);
    section(1.135,1.72,.59,blue);
    section(1.66,1.73,.595,gold,8);
    section(1.71,1.785,.605,navy);
    section(1.783,1.8,.54,gold,8);
    section(1.794,1.812,.491,navy);
    section(1.81,1.819,.438,0x123b9a,9);
    // 球冠形物镜，曲面反射会随着视角变化。
    let last;
    for(let k=0;k<=16;k++){
      const ring=[];
      for(let j=0;j<=52;j++){
        const a=TAU*j/52, r=.423*k/16;
        const offset=plus(mul(near,r*cos(a)),mul(upper,r*sin(a)));
        const normal=unit(plus(offset,mul(shaft,Math.sqrt(.83-r*r))));
        ring.push(vert(plus(at(1.821+Math.sqrt(.83-r*r)-Math.sqrt(.83-.423*.423)),offset),normal,0,9));
      }
      if(last)strip(last,ring);
      last=ring;
    }
    const top=d=>move(at(d),upper,.585);
    tube(at(-.58),top(-.58),.058,navy);
    tube(top(-1.04),top(-.17),.10,cream);
    tube(top(-.27),top(-.075),.135,blue);
    tube(top(-.13),top(-.075),.14,gold,8);
    tube(top(-1.08),top(-.88),.126,navy);
    for(const d of [-.85,-.71,-.57]){
      const loc=move(at(d),near,.38);
      ball(loc,.035,gold,8,8);
    }
    group=0;
  }

  function prepare(gl) {
    function shader(type,text) {
      const s=gl.createShader(type);
      gl.shaderSource(s,text);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    const program=gl.createProgram();
    for(const [type,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=shader(type,text);
      gl.attachShader(program,s);gl.deleteShader(s);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    [3,3,3,1,1].forEach((length,i)=>{
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,length,gl.FLOAT,false,44,[0,12,24,36,40][i]);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW);
    const vars={};
    for(const name of ['eye','up','side','size','compact']) vars[name]=gl.getUniformLocation(program,name);
    function draw(x,y){
      const dpr=Math.min(1.7,devicePixelRatio,1540/art.clientWidth);
      const width=Math.max(1,Math.round(art.clientWidth*dpr)),height=Math.max(1,Math.round(art.clientHeight*dpr));
      if (width!==canvas.width || height!==canvas.height) {
        canvas.width=width;canvas.height=height;
        gl.viewport(0,0,width,height);
      }
      const yaw=.078*x,pitch=.093+.035*y;
      const z=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)];
      const side=unit(cross(Y,z)),up=cross(z,side);
      gl.uniform3fv(vars.eye,mul(z,14));
      gl.uniform3fv(vars.side,side);
      gl.uniform3fv(vars.up,up);
      gl.uniform2f(vars.size,width,height);
      gl.uniform1f(vars.compact,Math.max(0,Math.min(1,(2.34-width/height)*1.25)));
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
    }
    return draw;
  }

  let draw, gl, supported=false, enabled=true, onscreen=true, active=true, attempted=false;
  let tx=0,ty=0,x=0,y=0,frame=0,lastTime=0;
  const isStar=()=>ticket.dataset.scene==='observing' && !ticket.hidden;
  const visible=()=>onscreen && active && !document.hidden && isStar() && supported && enabled;
  function stop() {
    cancelAnimationFrame(frame);frame=0;lastTime=0;
  }
  function step(time) {
    frame=0;
    if(!visible())return;
    const weight=1-Math.exp(-Math.min(48,lastTime ? time-lastTime : 17)/104);
    lastTime=time;
    x+=(tx-x)*weight;y+=(ty-y)*weight;
    if(Math.abs(tx-x)+Math.abs(ty-y)<.001){
      x=tx;y=ty;lastTime=0;
    }else frame=requestAnimationFrame(step);
    draw(x,y);
  }
  function orbit(mx,my){
    if(reduce.matches||!visible())return;
    tx=Math.min(1,Math.max(-1,mx));ty=Math.min(1,Math.max(-1,my));
    if(!frame)frame=requestAnimationFrame(step);
  }
  function redraw() {
    stop();
    if(visible()) {
      draw(x,y);
      if(x!==tx||y!==ty) orbit(tx,ty);
    }
  }
  function refresh() {
    // 从另一张票返回或从详情链接直接进入时，按需创建第二个画布的绘图上下文。
    if(!attempted && isStar()) init();
    const showing=supported && isStar();
    toggle.hidden=!showing;
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.title=enabled?'切换到平面版画':'切换到 3D 场景';
    canvas.hidden=!(showing&&enabled);
    art.classList.toggle('model',showing&&enabled);
    x=y=tx=ty=0;
    redraw();
  }
  function init(){
    attempted=true;
    try {
      gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:false});
      if(!gl)return;
      if(!vertices.length) {skyObjects();landscape();telescope();}
      draw=prepare(gl);supported=true;
    } catch(err) {
      supported=false;
      console.warn('立体预览不可用，保留版画。',err);
    }
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();supported=false;refresh()});
  canvas.addEventListener('webglcontextrestored',()=>{attempted=false;refresh()});
  new MutationObserver(refresh).observe(ticket,{attributes:true,attributeFilter:['data-scene','hidden']});
  new ResizeObserver(redraw).observe(art);
  new IntersectionObserver(([e])=>{onscreen=e.isIntersecting;redraw()}).observe(art);
  document.addEventListener('visibilitychange',redraw);
  window.addEventListener('blur',()=>{active=false;stop()});
  window.addEventListener('focus',()=>{active=true;redraw()});
  reduce.addEventListener('change',refresh);
  toggle.addEventListener('click',()=>{enabled=!enabled;refresh()});
  let lastTap=1, contact=null;
  art.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||e.target.closest('button')||!visible())return;
    const box=art.getBoundingClientRect();
    orbit(2*(e.clientX-box.left)/box.width-1,1-2*(e.clientY-box.top)/box.height);
  });
  art.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch') orbit(0,0)});
  art.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.pointerType!=='touch')return;
    contact=!e.target.closest('button') && visible() ? [e.clientX,e.clientY] : null;
  });
  art.addEventListener('pointercancel',()=>{contact=null});
  art.addEventListener('pointerup',e=>{
    if(!e.isPrimary || e.pointerType!=='touch' || !contact)return;
    const [sx,sy]=contact;
    contact=null;
    if(Math.hypot(e.clientX-sx,e.clientY-sy)>10)return;
    lastTap=-lastTap;orbit(lastTap*.85,.4);
  });
  refresh();
})();
