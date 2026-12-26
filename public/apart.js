// "Taken apart" view: one square of the city, lifted into layers you can turn, spread and switch off.
const $=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const NAMES=['地形','水','绿地','用地','道路','建筑'],DOT=['#a08f78','#4a9cc9','#5c9a44','#e8b45a','#e2a400','#c0613c'];
const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
const ease=u=>u<.5?4*u*u*u:1-(2-2*u)**3/2,mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let busy=null;
export function open(R,start){
  if(busy)return;const touch=matchMedia('(pointer:coarse)').matches,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cv=$('canvas',{tabIndex:0,ariaLabel:'拆开的地图，拖动可以转动，滚轮或双指可以缩放'}),tags=$('div',{className:'tags'}),note=$('p',{className:'note'}),back=$('button',{type:'button',className:'back',textContent:'回到地图'});
  const chips=NAMES.map((n,i)=>{const b=$('button',{type:'button'},$('i'),n);b.firstChild.style.background=DOT[i];b.setAttribute('aria-pressed','true');b.onclick=()=>{on[i]=!on[i];b.setAttribute('aria-pressed',on[i]);dirty=true};return b});
  const seg=(label,items,pick)=>{const g=$('div',{className:'seg'});g.setAttribute('role','group');g.setAttribute('aria-label',label);const set=v=>[...g.children].forEach((b,i)=>b.setAttribute('aria-pressed',items[i][0]===v));for(const[v,n]of items)g.append($('button',{type:'button',textContent:n,onclick(){set(v);pick(v)}}));g.set=set;return g};
  const gap=$('input',{type:'range',min:0,max:100,value:60,ariaLabel:'层与层的距离'});
  const mode=seg('排法',[[0,'叠起来'],[1,'铺开']],v=>{to.flat=v;to.pitch=v?1.12:.5;to.zoom=v?(innerWidth<innerHeight?.9:.98):1;to.px=to.py=0;if(v)to.yaw=0;else to.yaw=-.62;gap.disabled=!!v;go()});
  const form=seg('底板',[[0,'方形'],[1,'柔边'],[2,'圆形']],v=>{shape=v;to.rd=v?1:0;go(350)});
  const size=seg('范围',[[2000,'2 公里'],[4000,'4 公里'],[6000,'6 公里']],v=>load(v));
  const root=$('section',{id:'apart',ariaLabel:'拆开看'},cv,tags,back,note,$('div',{className:'dock'},$('div',{className:'chips'},...chips),$('div',{className:'row'},mode,form,$('label',{},'层距',gap),size)),$('div',{className:'top'},$('button',{type:'button',textContent:'分享',onclick:()=>sheet('share')}),$('button',{type:'button',textContent:'相框和打印',onclick:()=>sheet('print')})));
  document.body.append(root);document.body.classList.add('apart');busy=root;
  const gl=cv.getContext('webgl2',{antialias:true,alpha:false});if(!gl){close();return}
  const on=NAMES.map(()=>true),cur={sep:0,flat:0,yaw:0,pitch:1.45,zoom:1.25,px:0,py:0,rd:0},to={sep:.6,flat:0,yaw:-.62,pitch:.5,zoom:1,px:0,py:0,rd:0};
  let S=start.size,X0=0,Y0=0,dirty=true,scene=null,W=1,H=1,D=1,run=true,worker=null,job=0,Hmax=0,Hmin=0,anim=null,GAP=.2,shape=0,mid0=.085,tight=1;
  const labels=NAMES.map((n,i)=>{const e=$('span',{textContent:n});tags.append(e);return e});
  const prog=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,'#version 300 es\nprecision highp float;precision highp int;\n'+s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.linkProgram(p);const u=n=>gl.getUniformLocation(p,n);return{p,u:new Proxy({},{get:(o,n)=>o[n]??=u(n)})}};
  const MASK=`uniform int K;float cut(vec2 t,out float e){vec2 p=t-.5;float r=length(p)*2.;e=0.;if(K==1){float a=atan(p.y,p.x);return 1.-smoothstep(.60,.97,r+.035*sin(a*3.+1.)+.025*sin(a*5.+.4));}
   if(K==2){e=1.-smoothstep(1.,2.,(1.-r)/fwidth(r));return r>1.?0.:1.;}vec2 q=min(t,1.-t)/fwidth(t);e=1.-smoothstep(1.,2.,min(q.x,q.y));return 1.;}`;
  // plates: unit squares centred on the origin
  const pP=prog(`layout(location=0)in vec2 a;uniform mat4 M;uniform vec3 O;out vec2 t;void main(){t=a;gl_Position=M*vec4(vec3(a-.5,0)+O,1);}`,
   `in vec2 t;uniform sampler2D T;uniform float P,A;${MASK}out vec4 o;void main(){vec4 c=texture(T,t);float b,m=cut(t,b);if(m<=0.)discard;vec4 p=vec4(1.,.995,.98,1)*P;c=c+p*(1.-c.a);c=mix(c,vec4(.42,.46,.44,1)*.75,b);o=c*A*m;}`);
  const pT=prog(`layout(location=0)in vec3 a;layout(location=1)in vec3 n;uniform mat4 M;uniform vec3 O;uniform float Z,S,B;out vec3 N;out float h;out vec2 t;flat out float k;void main(){h=a.z;N=vec3(n.xy*Z,n.z);t=a.xy;gl_Position=M*vec4(vec3(a.xy-.5,(a.z<-800.?-S*.012:a.z-B)/S*Z)+O,1);k=0.;}`,
   `in vec3 N;in float h;in vec2 t;uniform float A;uniform sampler2D T;${MASK}out vec4 o;void main(){float g=max(h,0.),b,m=cut(t,b);if(N.z>=0.&&m<=0.)discard;vec3 c=mix(vec3(.99,.975,.94),vec3(.80,.74,.60),smoothstep(0.,250.,g));c=mix(c,vec3(.66,.58,.48),smoothstep(250.,900.,g));c=mix(c,vec3(.93,.93,.92),smoothstep(2200.,3600.,g));c=mix(vec3(.80,.87,.90),c,smoothstep(.0,.9,h));
   if(N.z<0.){o=vec4(vec3(.62,.55,.46),1)*A;return;}
   vec3 n=normalize(N);c*=.62+.5*max(dot(n,normalize(vec3(-.5,.55,.75))),0.);float w=max(fwidth(g),1e-4),st=w>4.?100.:w>.3?50.:20.;float l=abs(fract(g/st-.5)-.5)*st/w;c=mix(vec3(.50,.38,.26),c,mix(1.,smoothstep(.3,1.3,l),step(1.,g)*.55));c=mix(c,vec3(.42,.46,.44),.75*b);o=vec4(c,1)*A*m;}`);
  const pB=prog(`layout(location=0)in vec3 a;layout(location=1)in vec4 n;layout(location=2)in vec4 c;layout(location=3)in vec4 u;uniform mat4 M;uniform vec3 O;uniform float Z,S;out vec3 C,N;out vec2 U,t;flat out int k;void main(){C=c.rgb;t=a.xy/S;N=(n.xyz*255.-128.)/127.;k=int(n.w*255.+.5);U=u.xy*.1;gl_Position=M*vec4(a.xy/S-.5+O.xy,a.z/S*Z+O.z,1);}`,
   `in vec3 C,N;in vec2 U,t;flat in int k;${MASK}out vec4 o;void main(){float b,m=cut(t,b);if(m<.02)discard;vec3 n=normalize(N),c=C;if(abs(n.z)<.5&&k!=11&&k!=0){float f=k==1?3.1:3.5,v=U.y/f,w=fwidth(v);float s=smoothstep(.30,.36,abs(fract(v)-.5));c*=mix(1.,mix(.72,1.05,s),clamp(1.-w*1.6,0.,1.));}
   float d=max(dot(n,normalize(vec3(-.62,-.38,.82))),0.);c*=vec3(.50,.53,.62)+vec3(.62,.58,.48)*d;o=vec4(c,1)*m;}`);
  const quad=gl.createVertexArray();gl.bindVertexArray(quad);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const mesh=(v,ix,at)=>{const a=gl.createVertexArray(),b=[gl.createBuffer(),gl.createBuffer()];gl.bindVertexArray(a);gl.bindBuffer(gl.ARRAY_BUFFER,b[0]);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);at();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b[1]);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);gl.bindVertexArray(null);return{a,b,n:ix.length}};
  const free=s=>{if(!s)return;for(const m of[s.ground,s.city])if(m){gl.deleteVertexArray(m.a);m.b.forEach(b=>gl.deleteBuffer(b))}s.tex.forEach(t=>gl.deleteTexture(t))};
  const tex=im=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);for(const w of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE);const x=gl.getExtension('EXT_texture_filter_anisotropic');if(x)gl.texParameteri(gl.TEXTURE_2D,x.TEXTURE_MAX_ANISOTROPY_EXT,8);im.close?.();return t};

  /* heights: tiles of 256 steps in half metres */
  async function heights(){
    const m=R.meta,d=m.dem;if(!d)return null;const st=d.step,T=st*256,tile=new Map(),want=[],pack={};
    for(const[i,j]of d.t)if(i*T<X0+S&&i*T+T>X0&&j*T<Y0+S&&j*T+T>Y0)want.push([i,j]);
    await Promise.all(want.map(async([i,j])=>{const s=(await(pack[(i>>2)+'_'+(j>>2)]??=fetch(`${R.data}/h${i>>2}_${j>>2}.json`).then(r=>r.json())))[i+'_'+j],b=new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),n=257*257,o=new Float32Array(n);
      for(let y=0,p=0;y<257;y++){let v=0;for(let x=0;x<257;x++,p++){v+=(b[p]|b[p+n]<<8)<<16>>16;o[p]=v/2}}tile.set(i+'_'+j,o)}));
    const at=(x,y)=>{const i=Math.floor(x/256),j=Math.floor(y/256),t=tile.get(i+'_'+j);return t?t[(y-j*256)*257+x-i*256]:0};
    const w=[t=>((-t+2)*t-1)*t/2,t=>((3*t-5)*t*t+2)/2,t=>((-3*t+4)*t+1)*t/2,t=>(t-1)*t*t/2]; // smooth curve through the samples
    return(x,y)=>{const u=x/st,v=y/st,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;let s=0;for(let q=0;q<4;q++){let r=0;for(let p=0;p<4;p++)r+=w[p](a)*at(i+p-1,j+q-1);s+=w[q](b)*r}return Math.max(0,s)}}
  function groundMesh(f){
    const n=touch?160:256,v=new Float32Array(((n+1)**2+(n+1)*8+514)*6),ix=[],hs=new Float32Array((n+1)**2);let p=0,top=0,low=1e9;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const h=f?f(X0+i/n*S,Y0+j/n*S):0;hs[j*(n+1)+i]=h;top=Math.max(top,h);low=Math.min(low,h)}
    const g=(i,j)=>hs[clamp(j,0,n)*(n+1)+clamp(i,0,n)],e=S/n,put=(...a)=>{v.set(a,p*6);return p++};
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)put(i/n,j/n,g(i,j),(g(i-1,j)-g(i+1,j))/(2*e),(g(i,j-1)-g(i,j+1))/(2*e),1);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;ix.push(a,a+1,a+n+2,a,a+n+2,a+n+1)}
    const at=[ix.length];
    for(const[ax,c]of[[0,0],[0,n],[1,0],[1,n]])for(let k=0;k<=n;k++){const i=ax?c:k,j=ax?k:c,q=put(i/n,j/n,g(i,j)-.001,0,0,-1);const r=put(i/n,j/n,-900,0,0,-1);if(k)ix.push(q-2,q,r,q-2,r,r-2)}
    at.push(ix.length);for(let k=0;k<=256;k++){const x=.5+.5*Math.cos(k/128*Math.PI),y=.5+.5*Math.sin(k/128*Math.PI),q=put(x,y,(f?f(X0+x*S,Y0+y*S):0)-.001,0,0,-1),r=put(x,y,-900,0,0,-1);if(k)ix.push(q-2,q,r,q-2,r,r-2)}at.push(ix.length);
    Hmax=top;Hmin=low;return Object.assign(mesh(v,new Uint32Array(ix),()=>{for(const i of[0,1]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)}}),{at})}
  async function load(sz){
    const id=++job;S=sz;size.set(S);const ppk=(touch?1024:2048)/(S/1000)|0,snap=1000/ppk;X0=Math.round((start.x-S/2)/snap)*snap;Y0=Math.round((start.y-S/2)/snap)*snap;note.textContent='正在拆开这一带的地图';note.hidden=false;
    try{const m=R.meta,cells=[],hp=heights();for(let i=Math.floor(X0/1000);i*1000<X0+S;i++)for(let j=Math.floor(Y0/1000);j*1000<Y0+S;j++)if(m.grid[j]?.[i]>=0)cells.push(R.api.data(i,j).then(d=>({i,j,d,lm:R.api.landmarks(i,j)})));
      const list=await Promise.all(cells),h=await hp.catch(()=>null);if(id!==job||!run)return;worker?.terminate();worker=new Worker('./worker.js',{type:'module'});let n=0;
      worker.onmessage=({data:r})=>{if(id!==job||!run)return;if(r.t==='step'){note.textContent=`正在拆开这一带的地图 ${Math.round(++n/list.length*100)}%`;return}if(r.t==='err'){console.error(r.e);fail();return}
        free(scene);scene={tex:r.im.map(tex),ground:groundMesh(h),city:mesh(new Uint8Array(r.v),r.i,()=>{[[0,3,gl.FLOAT,false,0],[1,4,gl.UNSIGNED_BYTE,true,12],[2,4,gl.UNSIGNED_BYTE,true,16],[3,4,gl.UNSIGNED_SHORT,false,20]].forEach(([i,n,t,z,o])=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,t,z,28,o)})})};
        worker.terminate();worker=null;root.dataset.ready=S;note.textContent=`${r.count.toLocaleString('en')} 栋建筑，地面海拔 ${Math.round(Hmin)} 到 ${Math.round(Hmax)} 米`;setTimeout(()=>{if(id===job&&scene)note.hidden=true},5000);cur.sep=0;go(1500)};
      worker.postMessage({t:'apart',x0:X0,y0:Y0,S,ppk,cells:list,fancy:S<=2000})}
    catch(e){console.error(e);if(id===job)fail()}}
  const fail=()=>{note.textContent='这一带没载入，请再选一次范围';note.hidden=false};
  function go(T=800){const f={...cur},t0=performance.now();if(still)T=1;anim=t=>{const u=clamp((t-t0)/T,0,1),e=ease(u);for(const k in cur)cur[k]=mix(f[k],to[k],e);if(u===1)anim=null}}
  const stop=()=>{anim=null;Object.assign(to,cur)};
  gap.oninput=()=>{stop();to.sep=cur.sep=gap.value/100;dirty=true};

  /* drawing */
  function place(i){const relief=Math.min(.6,(Hmax-Hmin)/S),z=i?cur.sep*(relief*1.1+GAP*(i-.35)*1.5)+i*.0012:0,c=i%3-1,r=i<3?.5:-.5;return[mix(0,c*1.1,cur.flat),mix(0,r*1.16,cur.flat),z*(1-cur.flat)]}
  function matrix(){const st=1-cur.flat,mid=st*cur.sep*(Math.min(.6,(Hmax-Hmin)/S)*1.1+GAP*4.65*1.5)*.5,asp=W/H,f=3.2,cp=Math.cos(cur.pitch),sp=Math.sin(cur.pitch),cy=Math.cos(cur.yaw),sy=Math.sin(cur.yaw);
    const need=mix(1.62,3.5,cur.flat),dist=f*Math.max(need/2/asp*1.02,mix(.5+mid*.97,1.35,cur.flat)*(asp<1?1.05:1.1))*mix(1,.9,cur.rd*(1-cur.flat))*tight/cur.zoom;
    const V=new Float32Array([cy,sy*sp,-sy*cp,0, -sy,cy*sp,-cy*cp,0, 0,cp,sp,0, cur.px*dist/f,cur.py*dist/f-mid*cp+mid0*dist/f*2,-dist-mid*sp,1]),n=Math.max(.05,dist-3),q=dist+4;
    return mul(new Float32Array([f/asp,0,0,0, 0,f,0,0, 0,0,(q+n)/(n-q),-1, 0,0,2*q*n/(n-q),0]),V)}
  function draw(){
    D=Math.min(devicePixelRatio||1,touch?1.75:2);const w=innerWidth,h=innerHeight;if(cv.width!==(w*D|0)||cv.height!==(h*D|0)||W!==w){W=w;H=h;cv.width=w*D;cv.height=h*D}
    mid0=W<700?.08:.085;const at=paint();if(!at)return;
    labels.forEach((e,i)=>{const p=at[i];e.style.opacity=p?1:0;if(p)e.style.transform=`translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(${cur.flat>.5?'-50%':'0'},-50%)`})}
  function paint(){
    gl.viewport(0,0,cv.width,cv.height);gl.clearColor(.925,.902,.847,1);gl.depthMask(true);gl.clear(16640);if(!scene)return null;const M=matrix(),flat=cur.flat;
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    const lift=clamp(cur.sep*2.5,0,1);
    for(let i=0;i<6;i++){if(!on[i])continue;const O=place(i);
      if(i===0){gl.useProgram(pT.p);gl.uniformMatrix4fv(pT.u.M,false,M);gl.uniform3fv(pT.u.O,O);gl.uniform1f(pT.u.Z,Math.max(lift,flat));gl.uniform1f(pT.u.S,S);gl.uniform1f(pT.u.B,Hmin);gl.uniform1f(pT.u.A,1);gl.bindVertexArray(scene.ground.a);const a=scene.ground.at;gl.uniform1i(pT.u.K,shape);gl.drawElements(gl.TRIANGLES,a[0],gl.UNSIGNED_INT,0);if(shape!==1){const j=shape?1:0;gl.drawElements(gl.TRIANGLES,a[j+1]-a[j],gl.UNSIGNED_INT,a[j]*4)}continue}
      gl.depthMask(false);gl.useProgram(pP.p);gl.uniformMatrix4fv(pP.u.M,false,M);gl.uniform3fv(pP.u.O,O);gl.uniform1f(pP.u.P,mix(.34*lift,.92,flat));gl.uniform1f(pP.u.A,1);gl.uniform1i(pP.u.K,shape);gl.bindTexture(gl.TEXTURE_2D,scene.tex[i-1]);gl.bindVertexArray(quad);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.depthMask(true);
      if(i===5){gl.useProgram(pB.p);gl.uniformMatrix4fv(pB.u.M,false,M);gl.uniform3fv(pB.u.O,O);gl.uniform1f(pB.u.Z,1);gl.uniform1f(pB.u.S,S);gl.uniform1i(pB.u.K,shape);gl.bindVertexArray(scene.city.a);gl.drawElements(gl.TRIANGLES,scene.city.n,gl.UNSIGNED_INT,0)}}
    gl.bindVertexArray(null);
    // names hang on the right-hand edge of each plate
    const at=(x,y,z)=>{const v=[0,1,2,3].map(r=>M[r]*x+M[4+r]*y+M[8+r]*z+M[12+r]);return[(v[0]/v[3]*.5+.5)*W,(.5-v[1]/v[3]*.5)*H]};
    const rim=shape?Array.from({length:48},(_,k)=>[Math.cos(k/24*Math.PI),Math.sin(k/24*Math.PI)].map(v=>v*(shape===1?.43:.5))):[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
    return NAMES.map((n,i)=>{if(!on[i]||flat<=.5&&cur.sep<=.12)return null;const O=place(i),c=rim.map(p=>at(O[0]+p[0],O[1]+p[1],O[2]));if(flat>.5)return[at(O[0],O[1],O[2])[0],Math.max(...c.map(q=>q[1]))+16*H/innerHeight];const p=c.reduce((a,b)=>b[0]>a[0]?b:a);return[Math.min(p[0]+10,W-62),p[1]]})}
  // a still of this view at any size, names included
  async function shot(w,h){
    const lim=Math.min(touch?2048:4096,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)),k=Math.min(1,lim/Math.max(w,h)),c=$('canvas',{width:w,height:h}),g=c.getContext('2d');
    if(anim){anim(1e15);dirty=true}W=w;H=h;cv.width=w*k|0;cv.height=h*k|0;mid0=0;tight=cur.flat>.5?1:shape?.85:.93;const at=paint();tight=1;g.drawImage(cv,0,0,w,h);W=0;dirty=true;
    const u=Math.min(w,h)/100;g.font=`700 ${u*2.1}px Overpass,"PingFang SC","Microsoft YaHei",sans-serif`;g.textBaseline='middle';
    at?.forEach((p,i)=>{if(!p)return;const t=g.measureText(NAMES[i]).width,x=cur.flat>.5?p[0]-t/2:Math.min(p[0]+u,w-t-u*2),y=p[1];g.fillStyle=DOT[i];g.beginPath();g.arc(x-u*1.2,y,u*.6,0,7);g.fill();g.fillStyle='#14231e';g.fillText(NAMES[i],x,y+u*.1)});return c}
  const code=()=>[S/1000,shape,to.flat,Math.round(((cur.yaw*57.29578)%360+360)%360),Math.round(cur.pitch*100),Math.round(to.sep*100),parseInt(on.map(Number).join(''),2)].join('-');
  const sheet=tab=>import('./share.js').then(m=>m.open(R,{shot,ready:()=>!!scene,x:start.x,y:start.y,code:code(),plain:true},tab)).catch(e=>{console.error(e);note.textContent='没能打开，请再试一次';note.hidden=false});
  function tick(t){if(!run)return;requestAnimationFrame(tick);if(anim){anim(t);dirty=true}if(dirty||W!==innerWidth||H!==innerHeight){dirty=false;draw()}}
  requestAnimationFrame(tick);

  /* pointer: drag turns, two fingers or right button moves, wheel zooms */
  const ps=new Map();let last=null;
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ps.set(e.pointerId,[e.clientX,e.clientY]);stop();last=null});
  cv.addEventListener('pointermove',e=>{const p=ps.get(e.pointerId);if(!p)return;const q=[e.clientX,e.clientY],dx=q[0]-p[0],dy=q[1]-p[1];ps.set(e.pointerId,q);
    const move=(a,b)=>{cur.px=clamp(cur.px+a/H*2,-2.5,2.5);cur.py=clamp(cur.py-b/H*2,-2.5,2.5)};
    if(ps.size===1){if(e.buttons&2||e.shiftKey)move(dx,dy);else{cur.yaw+=dx*.006;cur.pitch=clamp(cur.pitch+dy*.005,.16,1.5)}}
    else if(ps.size===2){const[a,b]=[...ps.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(last){cur.zoom=clamp(cur.zoom*d/last.d,.4,9);move(m[0]-last.m[0],m[1]-last.m[1])}last={d,m}}
    Object.assign(to,cur);dirty=true});
  const up=e=>{ps.delete(e.pointerId);last=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();stop();cur.zoom=to.zoom=clamp(cur.zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode?30:1),-120,120)*(e.ctrlKey?.01:.002)),.4,9);dirty=true},{passive:false});
  const key=e=>{if(document.querySelector('#sheet'))return;if(e.key==='Escape'){close();return}const k={ArrowLeft:['yaw',-.12],ArrowRight:['yaw',.12],ArrowUp:['pitch',.08],ArrowDown:['pitch',-.08]}[e.key];if(k&&e.target!==gap){stop();cur[k[0]]+=k[1];cur.pitch=clamp(cur.pitch,.16,1.5);Object.assign(to,cur);dirty=true;e.preventDefault()}};
  addEventListener('keydown',key,true);
  function close(){run=false;job++;worker?.terminate();removeEventListener('keydown',key,true);free(scene);gl?.getExtension('WEBGL_lose_context')?.loseContext();root.remove();document.body.classList.remove('apart');busy=null;R.api.wake();document.querySelector('#split')?.focus()}
  back.onclick=close;root.api={cur,to,on,go,shot,code};mode.set(0);form.set(0);
  if(start.view){const[f,fl,yaw,pitch,sep,mask]=start.view;shape=f;form.set(f);mode.set(fl);gap.disabled=!!fl;gap.value=sep;Object.assign(to,{rd:f?1:0,flat:fl,yaw:yaw>180?(yaw-360)/57.29578:yaw/57.29578,pitch:clamp(pitch/100,.16,1.5),sep:sep/100});chips.forEach((b,i)=>{on[i]=!!(mask>>5-i&1);b.setAttribute('aria-pressed',on[i])})}
  load(S);cv.focus();
}
