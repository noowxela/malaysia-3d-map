// Isometric city map: WebGL2 viewer. Data are 1 km cells packed in data/c*.json.
// REGION.data names one map; REGION.regions (all.html) holds every state, and the hash (#pk, #pk-v-…) says which one is shown.
const $=s=>document.querySelector(s),R=window.REGION,cv=$('#map');
const gl=cv.getContext('webgl2',{antialias:!R.bake,alpha:false,preserveDrawingBuffer:!!R.bake,powerPreference:'high-performance'});
if(!gl){$('#fail').hidden=false;throw Error('no webgl2')}
const TH=22*Math.PI/180,cT=Math.cos(TH),sT=Math.sin(TH),K=Math.SQRT1_2; // map turned 22 degrees, seen from 45 degrees up
const mobile=matchMedia('(pointer:coarse)').matches,MAXC=R.bake?999:mobile?26:64;
const toS=(x,y,z=0)=>[x*cT-y*sT,(x*sT+y*cT)*K+z*K],toW=(a,b,z=0)=>{const v=(b-z*K)/K;return[a*cT+v*sT,-a*sT+v*cT]};
let meta,V={x:0,y:0,s:1},W=1,H=1,D=1,dirty=true,moved=0;
const get=async f=>{const r=await fetch(f);if(!r.ok)throw Error(f+' '+r.status);return r.json()};
/* projection between UTM metres and degrees */
const E2=.00669437999,A0=6378137*.9996;
function ll2xy(lat,lng){const p=lat*Math.PI/180,l=(lng-(meta.zone%100*6-183))*Math.PI/180,n=1/Math.sqrt(1-E2*Math.sin(p)**2),t=Math.tan(p)**2,c=E2/(1-E2)*Math.cos(p)**2,a=l*Math.cos(p),M=(1-E2/4-3*E2*E2/64)*p-(3*E2/8+3*E2*E2/32)*Math.sin(2*p)+15*E2*E2/256*Math.sin(4*p);
  return[A0*n*(a+(1-t+c)*a**3/6)+5e5-meta.ox,A0*(M+n*Math.tan(p)*(a*a/2+(5-t+9*c+4*c*c)*a**4/24))-meta.oy]}
function xy2ll(x,y){let lat=(y+meta.oy)/110574,lng=meta.zone%100*6-183+(x+meta.ox-5e5)/(111320*Math.cos(lat*Math.PI/180));for(let i=0;i<5;i++){const[a,b]=ll2xy(lat,lng);lat+=(y-b)/110574;lng+=(x-a)/(111320*Math.cos(lat*Math.PI/180))}return[lat,lng]}

/* shaders */
const L=(()=>{const v=[-.62,-.38,.82],n=Math.hypot(...v);return v.map(x=>x/n)})(); // towards the sun, in the turned frame
const COMMON=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
uniform vec2 uO;uniform vec4 uP;uniform vec4 uSh;uniform vec2 uSD;
const float cT=${cT},sT=${sT},K=${K};const vec3 L=vec3(${L.map(x=>x.toFixed(6))});
const vec3 LX=normalize(cross(vec3(0,1,0),L)),LY=cross(L,LX);
vec3 rot(vec3 p){return vec3(p.x*cT-p.y*sT,p.x*sT+p.y*cT,p.z);}
vec4 proj(vec3 r){return vec4((r.x-uP.x)*uP.z,(r.y*K+r.z*K-uP.y)*uP.w,(r.y*K-r.z*K-uP.y)*.00006,1);}
vec3 shp(vec3 r){vec3 q=r-vec3(uP.x,uP.y/K,0);return vec3((dot(q,LX)-uSh.x)*uSh.z,(dot(q,LY)-uSh.y)*uSh.w,-(dot(q,L)+uSD.y)/uSD.x);}
`;
const SHF=`uniform sampler2DShadow uS;uniform float uSon;
float shade(vec3 s,float bias){if(uSon<.5)return 1.;vec3 t=s*.5+.5;if(any(lessThan(t.xy,vec2(.002)))||any(greaterThan(t.xy,vec2(.998))))return 1.;t.z-=bias;float e=.7/float(textureSize(uS,0).x);
return(texture(uS,t+vec3(-e,-e,0))+texture(uS,t+vec3(e,-e,0))+texture(uS,t+vec3(-e,e,0))+texture(uS,t+vec3(e,e,0)))*.25;}
`;
function prog(vs,fs){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,COMMON+s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name;u[a]=gl.getUniformLocation(p,a)}return{p,u}}
const BV=`layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aU;`;
const pB=prog(BV+`out vec3 vN,vC,vS;out vec4 vU;out vec2 vW;flat out int vK;flat out float vR;
void main(){vec3 r=rot(aP+vec3(uO,0));gl_Position=proj(r);vS=shp(r);vN=rot((aN.xyz*255.-128.)/127.);vK=int(aN.w*255.+.5);vC=aC.rgb;vR=aC.a;vU=aU*.1;vW=aP.xy;}`,
`in vec3 vN,vC,vS;in vec4 vU;in vec2 vW;flat in int vK;flat in float vR;out vec4 o;`+SHF+`
float ip(float x,float d){return floor(x)*d+min(fract(x),d);}
float pulse(float x,float d,float o_){x-=o_;float w=max(fwidth(x),1e-4);return clamp((ip(x+w*.5,d)-ip(x-w*.5,d))/w,0.,1.);}
float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=vC,n=normalize(vN);float gloss=0.;
 if(n.z>.5){
  if(vK==11){vec2 d=normalize(n.xy+1e-4);float g=pulse(dot(vec2(vW.x*cT-vW.y*sT,vW.x*sT+vW.y*cT),d)*2.,.35,0.);c*=1.-.16*g;}
  else if(vK==15){c*=1.-.1*pulse(vW.x*.55+vW.y*.2,.3,0.);c*=1.+.05*step(.8,hs(floor(vW/11.)));}
  else if(vK==12){c*=.96+.08*hs(floor(vW/5.));c*=1.-.1*pulse(vW.x/9.,.03,0.);}
  else if(vK==13){float x=abs(vU.x-vU.z*.5),f=max(fwidth(vU.x),.02);c*=1.-.2*pulse(vU.y/.65,.42,0.)*smoothstep(1.45,1.3,x);c=mix(c,vec3(.33,.32,.33),(1.-smoothstep(.09,.09+f,abs(x-.72)))*min(1.,.3/f));}
 }else if(abs(n.z)<.5){
  float u=vU.x,v=vU.y,w=vU.z,h=vU.w;bool g=h>999.;if(g)h=700.;
  vec3 gls=mix(vec3(.20,.30,.38),vec3(.42,.58,.68),clamp(v/max(h,20.)*.7+.15*n.x,0.,1.));
  float seed=vR*7.;
  if(vK==1){float a=pulse(u/3.4,.38,.31)*pulse(v/3.1,.42,.32);c=mix(c,gls*.8,a*.85);}
  else if(vK==2||vK==8||vK==0&&w>0.){float bay=2.8+fract(seed)*1.6,f=3.4;float a=pulse(u/bay,.62,.19)*pulse(v/f,.46,.34);if(vR>.5)a=max(a*.5,pulse(v/f,.42,.36)*step(1.,u)*step(u,w-1.));c=mix(c,gls,a*.85);c*=1.-.1*pulse(v/f,.07,0.);if(vK==2&&v<3.6)c=mix(c,vec3(.24,.23,.23),.55*pulse(u/5.5,.8,.1));}
  else if(vK==3){float f=3.2,bay=3.1+fract(seed)*2.;float a=pulse(u/bay,.56,.22)*pulse(v/f,.5,.33);c=mix(c,gls*.85,a*.88);float col=pulse(u/(bay*3.),.16,.42);c=mix(c,vC*(vR>.5?.74:1.08),col*.8);float b=pulse(v/f,.2,.08)*pulse(u/(bay*1.5),.6,.2);c=mix(c,vec3(.95,.94,.9),b*.5);}
  else if(vK==4){float f=3.9;c=mix(vC,gls*1.12,.35);c*=.94+.12*hs(vec2(floor(u/3.),floor(v/f)+vR*50.))*clamp(1.-fwidth(u)*.4,0.,1.);c=mix(c,c*1.35+.05,pulse(v/f,.16,0.)*.7);c=mix(c,vR>.6?c*1.35+.06:c*.62,pulse(u/3.,.12,0.)*.7);c*=1.-.5*pulse(v/(f*18.),.045,.6);gloss=.12;}
  else if(vK==5){c*=1.-.08*pulse(u/1.2,.4,0.);c=mix(c,gls,.55*pulse(v/7.,.13,.7)*step(5.,v));if(v<4.5)c=mix(c,vec3(.36,.38,.4),.6*pulse(u/13.,.36,.3));}
  else if(vK==6){c=mix(c,vec3(.45,.60,.66),.65*pulse(u/4.4,.42,.3)*pulse(v/9.,.62,.16));}
  else if(vK==9){c*=1.-.09*pulse(u/7.,.03,0.);c=mix(c,gls,.5*pulse(v/9.,.18,.3)*pulse(u/24.,.7,.1));}
  else if(vK==10){float f=4.;c=mix(vec3(.36,.47,.55),vec3(.86,.90,.92),pulse(v/f,.52,0.));c=mix(c,vec3(.95),.4*pulse(u/2.2,.15,0.));gloss=.18;}
  else if(vK==14){c=mix(vec3(.80,.78,.73),vC,smoothstep(h-1.12,h-1.02,v));c*=1.-.14*pulse(u/33.,.012,0.);}
  else if(vK==17){if(u>.7&&u<w-.7&&v<h-1.1)c=vec3(.06,.07,.09);}
  if(!g&&vK<13){float e=1.2/max(fwidth(v),.02);c*=1.+.14*smoothstep(h-.9,h-.5,v);c*=mix(.78,1.,smoothstep(0.,9.,v));}
  if(w>2.)c*=1.-.16*(1.-smoothstep(0.,max(.25,fwidth(u)),min(u,w-u)));
 }
 float nl=max(dot(n,L),0.),sh=nl>0.?shade(vS,.0011):0.;
 vec3 amb=mix(vec3(.40,.44,.55),vec3(.56,.60,.68),n.z*.5+.5);
 c*=amb+vec3(1.04,.97,.84)*nl*sh*.82;c+=gloss*sh*smoothstep(.2,1.,nl);
 o=vec4(c,1);}`);
const pBs=prog(BV+`void main(){vec3 s=shp(rot(aP+vec3(uO,0)));gl_Position=vec4(s,1);}`,`void main(){}`);
const pG=prog(`layout(location=0)in vec2 aP;uniform vec4 uQ;uniform vec4 uT;out vec2 vT,vW;out vec3 vS;void main(){vec2 p=uQ.xy+aP*uQ.zw;vec3 r=rot(vec3(p+uO,0));gl_Position=proj(r);gl_Position.z=gl_Position.w;vS=shp(r);vT=uT.xy+aP*uT.zw;vW=p;}`,
`in vec2 vT,vW;in vec3 vS;uniform sampler2D uTex;out vec4 o;`+SHF+`float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=texture(uTex,vT).rgb;float f=clamp(1.-fwidth(vW.x)*.5,0.,1.);c*=1.+(hs(floor(vW*1.3))-.5)*.07*f+(hs(floor(vW/6.))-.5)*.05;c*=mix(vec3(.50,.55,.68),vec3(1.0),shade(vS,.0008));o=vec4(c,1);}`);
const TV=`layout(location=0)in vec2 aP;layout(location=1)in vec2 aX;layout(location=2)in vec4 aI;`;
const pT=prog(TV+`out vec2 vT;out float vC;flat out int vK;out vec3 vS;void main(){float r=aI.x*12.75;vec3 b=vec3(aX*1092.25+uO,0.);vec3 q=rot(b);q.z=r*1.25;vec4 p=proj(q);p.xy+=aP*r*vec2(1.12*uP.z,1.12*uP.w);p.z-=r*.35*.00006;gl_Position=p;vS=shp(q+vec3(0,0,r*.6));int k=int(aI.y*255.+.5);vT=(aP*.5+.5+vec2(k,0))*vec2(.25,1.);vC=aI.z;vK=int(aI.w*255.+.5);}`,
`in vec2 vT;in float vC;flat in int vK;in vec3 vS;uniform sampler2D uTex;out vec4 o;`+SHF+`void main(){vec4 t=texture(uTex,vT);if(t.a<.42)discard;vec3 g=vK==1?vec3(.36,.50,.32):vK==0?mix(vec3(.27,.43,.15),vec3(.42,.56,.20),vC):mix(vec3(.30,.48,.17),vec3(.52,.64,.24),vC);if(vT.x>.75)g=mix(vec3(.38,.52,.20),vec3(.50,.58,.24),vC);
vec3 c=g*t.r/max(t.a,.01)*1.75;c*=mix(vec3(.55,.6,.72),vec3(1),shade(vS,.004));o=vec4(c,1);}`);
const pTs=prog(TV+`out vec2 vQ;void main(){float r=aI.x*12.75;vec3 q=rot(vec3(aX*1092.25+uO,0.));q.z=r*1.1;vec3 s=shp(q);s.xy+=aP*r*uSh.zw;gl_Position=vec4(s,1);vQ=aP;}`,`in vec2 vQ;void main(){if(dot(vQ,vQ)>.8)discard;}`);
const pI=prog(`layout(location=0)in vec2 aP;uniform vec4 uQ;out vec2 vT;void main(){vec2 p=uQ.xy+aP*uQ.zw;gl_Position=vec4((p-uP.xy)*uP.zw,.999,1);vT=vec2(aP.x,1.-aP.y);}`,`in vec2 vT;uniform sampler2D uTex;out vec4 o;void main(){o=vec4(texture(uTex,vT).rgb,1);}`);
const pC=prog(`layout(location=0)in vec3 aP;layout(location=1)in vec4 aX;layout(location=2)in vec4 aC;out vec3 vC,vS;out float vL;void main(){vec3 p=aP*vec3(aX.w,aC.a>.5?2.5:1.85,aC.a>.5?3.1:1.45);float c=cos(aX.z),s=sin(aX.z);vec3 q=vec3(p.x*c-p.y*s+aX.x,p.x*s+p.y*c+aX.y,p.z);vec3 r=rot(q);gl_Position=proj(r);gl_Position.z-=.00008;vS=shp(r+vec3(0,0,.6));vC=aP.z>.62&&aC.a<.5?aC.rgb*1.05:aP.z>.4&&aC.a<.5?aC.rgb*.8:aC.rgb;vL=aP.z;}`,
`in vec3 vC,vS;in float vL;out vec4 o;`+SHF+`void main(){vec3 n=normalize(cross(dFdx(vS),dFdy(vS)));vec3 c=vC*(vL>.98?1.05:.72);if(vL<.12)c*=.4;c*=mix(vec3(.55,.6,.7),vec3(1),shade(vS,.002));o=vec4(c,1);}`);

/* buffers */
const buf=(d,t=gl.ARRAY_BUFFER,u=gl.STATIC_DRAW)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,u);return b};
const quad01=buf(new Float32Array([0,0,1,0,0,1,1,1])),quad11=buf(new Float32Array([-1,-1,1,-1,-1,1,1,1]));
const vaoQ=gl.createVertexArray();gl.bindVertexArray(vaoQ);gl.bindBuffer(gl.ARRAY_BUFFER,quad01);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
function tex(img,mip=true){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(mip){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(aniso)gl.texParameteri(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,4)}else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);return t}
/* tree sprites: three broad crowns and a palm */
const treeTex=(()=>{const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');let sd=7;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
  for(let k=0;k<3;k++){const X=64+k*128;x.fillStyle='#4a4a4a';for(let i=0;i<16;i++){const a=i/16*6.283;x.beginPath();x.arc(X+Math.cos(a)*38,66+Math.sin(a)*36,17+rnd()*5,0,7);x.fill()}x.beginPath();x.arc(X,66,42,0,7);x.fill();
    for(let i=0;i<46;i++){const a=rnd()*6.283,d=Math.sqrt(rnd())*42,px=X+Math.cos(a)*d-2,py=62+Math.sin(a)*d*.95,l=Math.max(0,Math.min(1,.5-(px-X)/110-(py-62)/85)),v=70+l*120+rnd()*18|0;x.fillStyle=`rgb(${v},${v},${v})`;x.beginPath();x.arc(px,py,8+rnd()*6,0,7);x.fill()}}
  x.translate(448,64);x.lineCap='round';for(let p=0;p<2;p++)for(let i=0;i<13;i++){const a=i/13*6.283+p*.24,r=p?44:56,ex=Math.cos(a)*r,ey=Math.sin(a)*r*.86+6,l=.5-ex/150-ey/130,v=(p?95:62)+l*(p?110:80)|0;x.strokeStyle=`rgb(${v},${v},${v})`;x.lineWidth=p?10:12;x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(ex*.55,ey*.55-9,ex,ey);x.stroke()}
  return tex(c)})();
const carGeo=(()=>{const v=[],box=(x0,x1,y,z0,z1)=>{const P=[[x0,-y,z0],[x1,-y,z0],[x1,y,z0],[x0,y,z0],[x0,-y,z1],[x1,-y,z1],[x1,y,z1],[x0,y,z1]];for(const q of[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]])for(const i of[0,1,2,0,2,3])v.push(...P[q[i]])};box(-.5,.5,.5,.08,.6);box(-.3,.24,.43,.6,1);return{b:buf(new Float32Array(v)),n:v.length/3}})();
const carBuf=gl.createBuffer(),vaoC=gl.createVertexArray();gl.bindVertexArray(vaoC);gl.bindBuffer(gl.ARRAY_BUFFER,carGeo.b);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,carBuf);for(const[i,o]of[[1,0],[2,16]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,o);gl.vertexAttribDivisor(i,1)}gl.bindVertexArray(null);

/* shadow map */
const SM=Math.min(mobile?2048:4096,gl.getParameter(gl.MAX_TEXTURE_SIZE));const shT=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,shT);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SM,SM);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,a,b);
const shF=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shT,0);gl.drawBuffers([gl.NONE]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
let shadow=null; // {x,y centre of the view it was made for, box, s, stamp}

/* cells */
const cells=new Map(),files=new Map(),texs=new Map();let stamp=0,LMK=[],frame=0,loading=0;
const workers=Array.from({length:mobile?2:R.bake?3:Math.min(4,Math.max(2,(navigator.hardwareConcurrency||4)-1))},()=>new Worker('./worker.js',{type:'module'}));
const wk=(i,j)=>workers[(i*3+j)%workers.length];let ep=0; // counts the states opened: late answers about an earlier one are ignored
const mine=k=>{const n=k.indexOf(':');return+k.slice(0,n)===ep&&k.slice(n+1)};
workers.forEach(w=>{w.onmessage=({data:m})=>{loading--;
  if(m.t==='cell'){const c=cells.get(mine(m.key));if(!c||c.dead){return}
    const v=c.vao=gl.createVertexArray();gl.bindVertexArray(v);c.vb=buf(m.v);[[0,3,gl.FLOAT,false,0],[1,4,gl.UNSIGNED_BYTE,true,12],[2,4,gl.UNSIGNED_BYTE,true,16],[3,4,gl.UNSIGNED_SHORT,false,20]].forEach(([i,n,t,z,o])=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,t,z,28,o)});c.ib=buf(m.i,gl.ELEMENT_ARRAY_BUFFER);c.n=m.i.length;
    const tr=a=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,quad11);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(a);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.UNSIGNED_SHORT,true,8,0);gl.vertexAttribDivisor(1,1);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,8,4);gl.vertexAttribDivisor(2,1);return{v,b,n:a.length/4}};
    c.co=tr(m.co);c.fi=tr(m.fi);gl.bindVertexArray(null);c.pick=m.pick;c.cars=m.cars;c.ready=true;stamp++;dirty=true}
  else if(m.t==='tex'){const t=texs.get(m.id);if(t){t.wait=false;if(m.b){if(t.t)gl.deleteTexture(t.t);t.t=tex(m.b);m.b.close();t.ok=true}else texs.delete(m.id);dirty=true}}
  else if(m.t==='err'){console.error(m.e);const t=texs.get(m.id);if(t)t.wait=false}}});
let trackP=null;const track=()=>meta.rail&&!R.bake?trackP??=get(R.data+'/track.json').catch(e=>{trackP=null;console.error(e);return null}):null; // railway in 3D, made by gen/track.py
const fileOf=n=>{if(!files.has(n)){const p=get(`${R.data}/c${n}.json`).then(a=>new Map(a.map(([i,j,d])=>[i+'_'+j,d])));p.catch(()=>setTimeout(()=>files.delete(n),3000));files.set(n,p)}return files.get(n)};
async function need(i,j){const key=i+'_'+j;if(cells.has(key))return;const c={i,j,key,id:ep+':'+key,x:i*1000,y:j*1000};cells.set(key,c);loading++;
  try{const[f,tr]=await Promise.all([fileOf(meta.grid[j][i]),track()]);if(c.dead){loading--;return}c.sent=true;const lm=LMK.filter(l=>l.X>=c.x&&l.X<c.x+1000&&l.Y>=c.y&&l.Y<c.y+1000&&l.p.length).map(l=>({...l,x:l.X-c.x,y:l.Y-c.y}));
    const steel=LMK.filter(l=>/Petronas/.test(l.name)).flatMap(l=>[[l.X-c.x-41,l.Y-c.y-34],[l.X-c.x+40,l.Y-c.y+34]]);
    wk(i,j).postMessage({t:'cell',key:c.id,i,j,d:f.get(key),lm,steel,tk:tr&&(tr.c[key]||[[],[],[]]),tc:tr?.k})}
  catch(e){loading--;if(c.dead)return;cells.delete(key);console.error(e);offline()}}
function drop(c){c.dead=true;cells.delete(c.key);wk(c.i,c.j).postMessage({t:'drop',key:c.id});if(c.ready){gl.deleteVertexArray(c.vao);gl.deleteBuffer(c.vb);gl.deleteBuffer(c.ib);for(const t of[c.co,c.fi]){gl.deleteVertexArray(t.v);gl.deleteBuffer(t.b)}}for(const[k,t]of texs)if(t.c===c){if(t.t)gl.deleteTexture(t.t);texs.delete(k)}}
let offT;function offline(){$('#msg').textContent='部分地图没载入，正在重试';$('#msg').hidden=false;clearTimeout(offT);offT=setTimeout(()=>{$('#msg').hidden=true;dirty=true},3500)}

/* baked overview pictures */
const pics=new Map();
function picList(){const o=[];if(!meta.pics||R.bake)return o;const b=view(0),dens=V.s*D;for(let l=meta.pics.length-1;l>=0;l--){const p=meta.pics[l];const base=l===meta.pics.length-1;if(!base&&p.s>dens*3.2)continue;if(!base&&meta.pics[l+1].s>dens*1.05)continue;
    for(const[i,j]of p.t){const w=p.px/p.s,x=p.x0+i*w,y=p.y0+j*w;if(x<b[2]&&x+w>b[0]&&y<b[3]&&y+w>b[1])o.push([l,i,j,x,y,w])}}return o}
function pic(l,i,j){const k=l+'_'+i+'_'+j;let p=pics.get(k);if(!p){p={};pics.set(k,p);const im=new Image();im.onload=()=>{if(pics.get(k)===p){p.t=tex(im);dirty=true}};im.onerror=()=>setTimeout(()=>{if(pics.get(k)===p){pics.delete(k);dirty=true}},4000);im.src=`${R.data}/o${k}.webp`}p.u=frame;return p}

const view=m=>[V.x-W/2/V.s-m,V.y-H/2/V.s-m,V.x+W/2/V.s+m,V.y+H/2/V.s+m];
function visible(){const b=view(0),lo=b[1]-260*K,cs=[[b[0],lo],[b[2],lo],[b[0],b[3]],[b[2],b[3]]].map(p=>toW(...p)),x=cs.map(p=>p[0]),y=cs.map(p=>p[1]),o=[];
  for(let i=Math.max(0,Math.floor(Math.min(...x)/1000));i<=Math.min(meta.nx-1,Math.floor(Math.max(...x)/1000));i++)for(let j=Math.max(0,Math.floor(Math.min(...y)/1000));j<=Math.min(meta.ny-1,Math.floor(Math.max(...y)/1000));j++){if(meta.grid[j][i]<0)continue;if(o.length>MAXC*4)return o; // far out: only the pictures are drawn
    
    const q=[[0,0],[1e3,0],[0,1e3],[1e3,1e3]].map(p=>toS(i*1000+p[0],j*1000+p[1])),a=q.map(p=>p[0]),c=q.map(p=>p[1]);if(Math.min(...a)>b[2]||Math.max(...a)<b[0]||Math.min(...c)>b[3]||Math.max(...c)<lo)continue;const m=toS(i*1000+500,j*1000+500);o.push({i,j,d:Math.hypot(m[0]-V.x,(m[1]-V.y))})}
  return o.sort((a,b)=>a.d-b.d)}

/* drawing */
function uni(p,sh=true){gl.useProgram(p.p);const u=p.u;if(u.uP)gl.uniform4f(u.uP,sh==='s'?shadow.x-shadow.x:0,0,2*V.s/W,2*V.s/H);}
function common(p,org){ // org: view centre that offsets are measured from
  gl.useProgram(p.p);const u=p.u;gl.uniform4f(u.uP,0,0,2*V.s/W,2*V.s/H);
  if(shadow&&u.uSh){const S=shadow,q=lightXY(S.x-org.x,S.y-org.y);gl.uniform4f(u.uSh,q[0]+S.cx,q[1]+S.cy,1/S.r,1/S.t);gl.uniform2f(u.uSD,S.d,dot([org.x-S.x,(org.y-S.y)/K,0],L))}else if(u.uSh){gl.uniform4f(u.uSh,0,0,1,1);gl.uniform2f(u.uSD,1,0)}
  if(u.uS){gl.uniform1i(u.uS,1);gl.uniform1f(u.uSon,shadow?1:0)}if(u.uTex)gl.uniform1i(u.uTex,0)}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const LX=(()=>{const c=cross([0,1,0],L),n=Math.hypot(...c);return c.map(v=>v/n)})(),LY=cross(L,LX);
const lightXY=(sx,sy)=>{const p=[sx,sy/K,0];return[dot(p,LX),dot(p,LY)]};
function off(c,org){const o=toW(org.x,org.y);return[c.x-o[0],c.y-o[1]]}
function makeShadow(list){
  const g=R.bake?1:1.3,hw=W/2/V.s*g,hh=H/2/V.s*g,low=Math.min(260,hh)*K; // include ground hidden behind tall roofs
  let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const x of[-hw,hw])for(const y of[-hh-low,hh])for(const z of[0,V.s>.5?120:60]){const p=[x,(y-z*K)/K,z],u=dot(p,LX),v=dot(p,LY);a=Math.min(a,u);b=Math.max(b,u);c=Math.min(c,v);d=Math.max(d,v)}
  shadow={x:V.x,y:V.y,cx:(a+b)/2,cy:(c+d)/2,r:(b-a)/2,t:(d-c)/2,d:Math.max(3000,(hw+hh)*2.4),s:V.s,stamp,hw,hh};
  gl.bindFramebuffer(gl.FRAMEBUFFER,shF);gl.viewport(0,0,SM,SM);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);
  common(pBs,V);for(const q of list){gl.uniform2fv(pBs.u.uO,off(q,V));gl.bindVertexArray(q.vao);gl.drawElements(gl.TRIANGLES,q.n,gl.UNSIGNED_INT,0)}
  common(pTs,V);for(const q of list){const t=fine()?q.fi:q.co;gl.uniform2fv(pTs.u.uO,off(q,V));gl.bindVertexArray(t.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,t.n)}
  gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,R.fb||null)}
const fine=()=>V.s*D>.75;
function chunks(c){ // ground pictures at the resolution this zoom needs
  const dens=V.s*D;let S=1000,px=512;if(dens>.42)px=1024;if(dens>1.05)S=500;if(dens>2.1)S=250;if(dens>4.5&&!mobile)S=125;
  const o=[],b=view(0),n=1000/S;for(let a=0;a<n;a++)for(let d=0;d<n;d++){const x=c.x+a*S,y=c.y+d*S,q=[[0,0],[S,0],[0,S],[S,S]].map(p=>toS(x+p[0],y+p[1])),X=q.map(p=>p[0]),Y=q.map(p=>p[1]);if(Math.min(...X)>b[2]||Math.max(...X)<b[0]||Math.min(...Y)>b[3]||Math.max(...Y)<b[1])continue;o.push({x:a*S,y:d*S,S,px})}return o}
let pend=0;
function groundTex(c,q){const id=`${c.id}/${q.S}/${q.px}/${q.x}/${q.y}`;let t=texs.get(id);if(!t&&(R.bake||[...texs.values()].filter(t=>t.wait).length<8)){t={wait:true,c,S:q.S,px:q.px,x:q.x,y:q.y};texs.set(id,t);loading++;wk(c.i,c.j).postMessage({t:'tex',id,key:c.id,x:q.x,y:q.y,S:q.S,px:q.px})}if(!t){dirty=true;return null}t.u=frame;return t}
const inTex=(a,q)=>a.ok&&a.x<=q.x&&a.y<=q.y&&a.x+a.S>=q.x+q.S&&a.y+a.S>=q.y+q.S;
function draw(){
  frame++;const vis=visible(),live=vis.length<=MAXC||R.bake,list=[];
  if(live)for(const q of vis){const c=cells.get(q.i+'_'+q.j);if(!c){if(loading<(R.bake?999:14))need(q.i,q.j);else dirty=true}else{c.u=frame;if(c.ready)list.push(c)}}
  if(list.length&&(!shadow||shadow.stamp!==stamp||V.s>shadow.s*1.5||V.s<shadow.s*.8||Math.abs(V.x-shadow.x)+W/2/V.s>shadow.hw+1||Math.abs(V.y-shadow.y)+H/2/V.s>shadow.hh+1||R.bake))makeShadow(list);
  gl.viewport(0,0,cv.width,cv.height);gl.clearColor(.925,.902,.847,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shT);gl.activeTexture(gl.TEXTURE0);
  gl.disable(gl.DEPTH_TEST);
  const pl=live&&list.length===vis.length&&vis.length&&!R.bake&&list.every(c=>c.painted)?[]:picList();
  if(pl.length){common(pI,V);gl.bindVertexArray(vaoQ);for(const[l,i,j,x,y,w]of pl){const p=pic(l,i,j);if(!p.t)continue;gl.bindTexture(gl.TEXTURE_2D,p.t);gl.uniform4f(pI.u.uQ,x-V.x,y-V.y,w,w);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}}
  if(live&&list.length){
    const show=[],ground=[];
    for(const c of list){let all=true,any=false;for(const q of chunks(c)){let t=groundTex(c,q),T=t&&t.ok?t:null;if(!T){all=false;for(const a of texs.values())if(a.c===c&&inTex(a,q)&&(!T||a.S<T.S||a.px>T.px))T=a}
        if(!T)continue;any=true;T.u=frame;ground.push(c,q,T)}c.painted=all||c.painted&&any;c.exact=all;if(any||all)show.push(c)}
    // Opaque buildings first: the ground shader then only runs where the ground remains visible.
    gl.enable(gl.DEPTH_TEST);
    common(pB,V);for(const c of show){gl.uniform2fv(pB.u.uO,off(c,V));gl.bindVertexArray(c.vao);gl.drawElements(gl.TRIANGLES,c.n,gl.UNSIGNED_INT,0)}
    gl.depthFunc(gl.LEQUAL);gl.depthMask(false);
    common(pG,V);gl.bindVertexArray(vaoQ);let last=null;
    for(let g=0;g<ground.length;g+=3){const c=ground[g],q=ground[g+1],T=ground[g+2];if(c!==last){gl.uniform2fv(pG.u.uO,off(c,V));last=c}
      gl.bindTexture(gl.TEXTURE_2D,T.t);gl.uniform4f(pG.u.uQ,q.x,q.y,q.S,q.S);gl.uniform4f(pG.u.uT,(q.x-T.x)/T.S,(q.y-T.y)/T.S,q.S/T.S,q.S/T.S);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
    gl.depthFunc(gl.LESS);gl.depthMask(true);
    if(V.s*D>.9&&!R.bake)drawCars(show);if(!R.bake)R.trains?.draw3();
    common(pT,V);gl.bindTexture(gl.TEXTURE_2D,treeTex);for(const c of show){const t=fine()?c.fi:c.co;gl.uniform2fv(pT.u.uO,off(c,V));gl.bindVertexArray(t.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,t.n)}
  }
  gl.bindVertexArray(null);R.state={key:R.key,vis:vis.length,ready:list.length,exact:list.filter(c=>c.exact).length,loading,live};
  if(!R.bake&&frame%30===0){if(cells.size>MAXC*1.5)for(const c of[...cells.values()].sort((a,b)=>(a.u||0)-(b.u||0)).slice(0,cells.size-MAXC*1.3|0))if(c.ready&&(c.u||0)<frame-60)drop(c);
    const cap=mobile?50:130;if(texs.size>cap)for(const[k,t]of[...texs].sort((a,b)=>(a[1].u||0)-(b[1].u||0)).slice(0,texs.size-cap))if(t.ok&&t.u<frame-20){gl.deleteTexture(t.t);texs.delete(k)}
    if(pics.size>40)for(const[k,p]of pics)if(p.t&&p.u<frame-300&&!k.startsWith(meta.pics.length-1+'_')){gl.deleteTexture(p.t);pics.delete(k)}}
}
/* traffic keeps to the left */
const CC=[[.93,.93,.92],[.93,.93,.92],[.82,.84,.86],[.2,.21,.23],[.55,.57,.6],[.75,.2,.17],[.2,.36,.62],[.9,.72,.2]],still=matchMedia('(prefers-reduced-motion:reduce)');
function carsOf(c){if(c.car)return c.car;const o=[];let sd=c.i*7919+c.j*104729+1;const r=()=>(sd=sd*48271%2147483647)/2147483647;
  for(const l of c.cars){const n=l.a.length/2,d=[0];for(let i=1;i<n;i++)d.push(d[i-1]+Math.hypot(l.a[i*2]-l.a[i*2-2],l.a[i*2+1]-l.a[i*2-1]));const L=d[n-1],m=L/[0,26,30,36,50,75,170][l.k],k=Math.floor(m+r());for(let i=0;i<k;i++){const big=r()<.07;o.push({l,d,L,p:r()*L,v:[0,24,18,14,12,10,6][l.k]*(.8+.4*r()),dir:l.k<=2||r()<.5?1:-1,o:l.k<=2?(r()*3-1|0)*3.4:l.k===3?1.9+(r()<.5?0:2.9):RL[l.k],c:big?(r()<.5?[.78,.16,.14]:[.9,.9,.88]):CC[r()*CC.length|0],big,w:big?10.5:3.9+r()*.8,s:0})}}
  return c.car=o}
const RL=[0,0,0,2.4,2.1,1.9,1.5];let carN=0,carA=new Float32Array(8*4096);
function drawCars(list){const t=still.matches?0:performance.now()/1000,O=toW(V.x,V.y),b=view(15);let n=0;
  for(const c of list){const ox=c.x-O[0],oy=c.y-O[1];for(const k of carsOf(c)){if(n>=4096)break;let p=(k.p+t*k.v)%k.L,q=k.dir>0?p:k.L-p,i=k.s;if(k.d[i]>q||k.d[i+1]<q){i=0;while(i<k.d.length-2&&k.d[i+1]<q)i++;k.s=i}
      const a=k.l.a,f=(q-k.d[i])/(k.d[i+1]-k.d[i]||1),dx=(a[i*2+2]-a[i*2])*k.dir,dy=(a[i*2+3]-a[i*2+1])*k.dir,L=Math.hypot(dx,dy)||1,x=a[i*2]+(a[i*2+2]-a[i*2])*f-dy/L*k.o,y=a[i*2+1]+(a[i*2+3]-a[i*2+1])*f+dx/L*k.o;if(x<0||y<0||x>1000||y>1000)continue;
      const s=toS(x+c.x,y+c.y);if(s[0]<b[0]||s[0]>b[2]||s[1]<b[1]||s[1]>b[3])continue;const e=Math.min(1,p/8,(k.L-p)/8);if(e<.15)continue;
      carA.set([x+ox,y+oy,Math.atan2(dy,dx),k.w*e,...k.c,k.big?1:0],n*8);n++}}
  carN=n;if(!n)return;common(pC,V);gl.bindVertexArray(vaoC);gl.bindBuffer(gl.ARRAY_BUFFER,carBuf);gl.bufferData(gl.ARRAY_BUFFER,carA.subarray(0,n*8),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,carGeo.n,n)}

R.api={kit:{gl,prog,buf,common,SHF,still},V,data:async(i,j)=>(await fileOf(meta.grid[j][i])).get(i+'_'+j),landmarks:(i,j)=>LMK.filter(l=>l.X>=i*1000&&l.X<i*1000+1000&&l.Y>=j*1000&&l.Y<j*1000+1000&&l.p.length).map(l=>({...l,x:l.X-i*1000,y:l.Y-j*1000})),wake(){dirty=true},toS,toW,ll2xy,draw,cells,setSize(w,h,d=1){W=w;H=h;D=d;cv.width=w*d;cv.height=h*d},get loading(){return loading},drop};
/* start */
function use(m){meta=R.meta=m;LMK=R.LMK=(m.landmarks||[]).map(l=>{const[X,Y]=ll2xy(l.lat,l.lng);return{...l,X,Y}})}
let onclear=()=>{};
function clear(){onclear();for(const c of[...cells.values()])drop(c);for(const p of pics.values())if(p.t)gl.deleteTexture(p.t);pics.clear();files.clear();trackP=null;shadow=null;stamp++;ep++;meta=R.meta=null}
if(R.regions)ui();else{R.ready=get(R.data+'/meta.json').then(use);if(!R.bake)R.ready.then(()=>ui()).catch(e=>{console.error(e);$('#fail').hidden=false})}

function ui(){
  // the whole region on screen, with room for the bars above and below
  const box=()=>{if(meta.box)return meta.box;let a=1e9,b=-1e9,c=1e9,d=-1e9;for(let j=0;j<meta.ny;j++)for(let i=0;i<meta.nx;i++)if(meta.grid[j][i]>=0){const[x,y]=toS(i*1000+500,j*1000+500);a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,y);d=Math.max(d,y)}return meta.box=[a-700,b+700,c-700,d+700]};
  const whole=()=>{const[a,b,c,d]=box(),t=W<700?150:120,f=W<700?70:40,s=Math.min((W-(W<700?20:170))/(b-a),(H-t-f)/(d-c));return{x:(a+b)/2+(W<700?0:35/s),y:(c+d)/2+(t-f)/2/s,s}};
  const min=()=>whole().s*.9,clampS=s=>Math.max(min(),Math.min(7,s));
  const bounds=()=>{const p=toW(V.x,V.y),x=Math.max(0,Math.min(meta.nx*1000,p[0])),y=Math.max(0,Math.min(meta.ny*1000,p[1]));[V.x,V.y]=toS(x,y)};
  const size=()=>{const was=meta&&V.s<=whole().s*1.02;W=innerWidth;H=innerHeight;D=Math.min(devicePixelRatio||1,mobile?1.75:2);cv.width=W*D;cv.height=H*D;if(was&&!busy)Object.assign(V,whole());dirty=true};addEventListener('resize',()=>busy||size());size();
  /* link to a place: #v-lat-lng-zoom, whole numbers only; one more number for the lines that are lit (1 rivers, 2 trains, 3 trails, 4 buses) */
  let lay=null,here=null,tap=false;const seen=o=>{const[a,b]=toS(o.x,o.y);return V.s>.02&&Math.abs(a-V.x)<W/2/V.s&&Math.abs(b-V.y)<H/2/V.s}; // here: my location {x, y, metres of error}
  let tell=()=>{};const write=()=>{const[a,b]=xy2ll(...toW(V.x,V.y));if(!meta||document.body.classList.contains('over'))return;const l=lay?.code,hide=here&&seen(here),w=hide||R.key&&!l&&V.s<=whole().s*1.02;history.replaceState(null,'',w?R.key?'#'+R.key:location.pathname+location.search:`#${R.key?R.key+'-':''}v-${Math.round(a*1e5)}-${Math.round(b*1e5)}-${Math.round(V.s*(R.key?1e5:1e3))}${l?'-'+l:''}`);tell()};
  let taken=null,lit=0;const read=()=>{const m=/^#(?:[a-z]{2}-)?v-(\d+)-(\d+)-(\d+)(?:-([1234]))?(?:-([246])-([012])-([01])-(\d+)-(\d+)-(\d+)-(\d+))?$/.exec(location.hash);taken=null;lit=+m?.[4]||0;lay?.set(lit);if(!m)return false;taken=m[5]?{size:m[5]*1000,view:m.slice(6).map(Number)}:null;[V.x,V.y]=toS(...ll2xy(m[1]/1e5,m[2]/1e5));V.s=clampS(m[3]/(R.key?1e5:1e3));bounds();dirty=true;return true};
  if(!R.regions){addEventListener('hashchange',()=>{if(read()&&taken)split(taken)});if(!read()){const h=meta.home;[V.x,V.y]=toS(...ll2xy(h[0],h[1]),h[3]||0);V.s=h[2]*(W<700?.62:1)}}
  onclear=()=>{here=null;tap=false};
  let anim=null,vel=null,wt,busy=false;const touch=()=>{moved=performance.now();dirty=true;clearTimeout(wt);wt=setTimeout(write,400)};
  function zoom(f,x=W/2,y=H/2){if(!meta)return;const s=clampS(V.s*f),dx=x-W/2,dy=H/2-y;V.x+=dx/V.s-dx/s;V.y+=dy/V.s-dy/s;V.s=s;bounds();touch()}
  const halt=()=>{if(!ride)return;ride=null;const b=card.querySelector('.go');if(b)b.textContent='跟着这班车'};
  function fly(x,y,s,z=0){halt();const[a,b]=toS(x,y,z),f={x:V.x,y:V.y,s:V.s},d=Math.hypot(a-V.x,b-V.y),mid=Math.min(f.s,s,Math.max(min(),Math.min(W,H)/(d*1.4||1)));vel=null;if(still.matches){V.x=a;V.y=b;V.s=s;touch();return}
    const T=900+Math.min(1400,Math.log2(1+Math.max(f.s,s)/mid)*260),t0=performance.now();anim=t=>{let u=Math.min(1,(t-t0)/T),e=u*u*(3-2*u),l=Math.log(f.s)*(1-e)+Math.log(s)*e,dip=Math.min(Math.log(f.s),Math.log(s))-Math.log(mid);V.s=Math.exp(l-dip*4*e*(1-e));const k=e;V.x=f.x+(a-f.x)*k;V.y=f.y+(b-f.y)*k;touch();if(u===1)anim=null}}
  R.fly=fly;R.write=write;let ride=null;const follow=f=>{ride=f}; // ride: the place of a train that the map goes along with
  /* pointer */
  const ps=new Map();let lastD=0,down=null;
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ps.set(e.pointerId,[e.clientX,e.clientY]);anim=vel=null;down=ps.size===1?{x:e.clientX,y:e.clientY,t:performance.now()}:null;closeList();cv.classList.add('drag')});
  cv.addEventListener('pointermove',e=>{const p=ps.get(e.pointerId);if(!p)return;const q=[e.clientX,e.clientY];
    if(ps.size===1){const dx=q[0]-p[0],dy=q[1]-p[1];if(ride&&Math.hypot(e.clientX-(down?.x??q[0]),e.clientY-(down?.y??q[1]))>6)halt();V.x-=dx/V.s;V.y+=dy/V.s;bounds();const t=performance.now();vel={x:dx,y:dy,t};touch()}
    ps.set(e.pointerId,q);if(ps.size===2){const[a,b]=[...ps.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(lastD)zoom(d/lastD,...m);if(cv.mid){V.x-=(m[0]-cv.mid[0])/V.s;V.y+=(m[1]-cv.mid[1])/V.s}lastD=d;cv.mid=m;vel=null}});
  const up=e=>{ps.delete(e.pointerId);lastD=0;cv.mid=null;if(!ps.size)cv.classList.remove('drag');if(down&&e.type==='pointerup'&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<6&&performance.now()-down.t<500){vel=null;click(e.clientX,e.clientY)}down=null;if(vel&&performance.now()-vel.t>60)vel=null};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();anim=null;zoom(Math.exp(-Math.max(-120,Math.min(120,e.deltaY*(e.deltaMode?30:1)))*(e.ctrlKey?.01:.0022)),e.clientX,e.clientY)},{passive:false});
  cv.addEventListener('dblclick',e=>zoom(1.8,e.clientX,e.clientY));
  addEventListener('keydown',e=>{if(!meta||document.body.classList.contains('over')||e.target.closest('input,select,#apart,#sheet'))return;const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(k){V.x+=k[0]*90/V.s;V.y+=k[1]*90/V.s;bounds();touch();e.preventDefault()}else if(e.key==='+'||e.key==='=')zoom(1.4);else if(e.key==='-')zoom(1/1.4);else if(e.key==='/'){e.preventDefault();$('#q').focus()}});
  $('#in').onclick=()=>zoom(1.6);$('#out').onclick=()=>zoom(1/1.6);
  const say=t=>{$('#msg').textContent=t;$('#msg').hidden=false;clearTimeout(offT);offT=setTimeout(()=>$('#msg').hidden=true,2200)};
  const split=p=>{const[x,y]=toW(V.x,V.y),w=Math.min(W,H)/V.s;import('./apart.js').then(m=>m.open(R,{x,y,size:w<1900?2000:w<4600?4000:6000,...p})).catch(e=>{console.error(e);say('没能打开，请再试一次')})};
  $('#split').onclick=()=>split();if(taken&&!R.regions)split(taken);
  /* a still of the map at any size: same ground area as on screen (the whole map if that is what is shown), waits until the detail for that size is in */
  async function shot(w,h){const lim=Math.min(mobile?2048:4096,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)),k=Math.sqrt(w*h/(innerWidth*innerHeight)),q=Math.min(1,lim/Math.max(w,h)),c=document.createElement('canvas'),all=V.s<=whole().s*1.02,was={...V};c.width=w;c.height=h;
    busy=true;try{W=w/k;H=h/k;D=k*q;if(all){const[a,b,e,f]=box();Object.assign(V,{x:(a+b)/2,y:(e+f)/2,s:Math.min(W/(b-a),H/(f-e))*.94})}cv.width=w*q|0;cv.height=h*q|0;const t0=performance.now();for(;;){draw();const s=R.state;if(loading<=0&&(!s.live||s.exact>=s.vis)&&performance.now()-t0>(s.live?0:700)||performance.now()-t0>9000)break;await new Promise(r=>setTimeout(r,60))}
      const x=c.getContext('2d');x.drawImage(cv,0,0,w,h);lay?.paint(x,k)}finally{busy=false;Object.assign(V,was);size()}return c}
  $('#share').onclick=()=>{write();const[x,y]=toW(V.x,V.y);import('./share.js').then(m=>m.open(R,{shot,ready:()=>true,x,y,code:lay?.code},'share')).catch(e=>{console.error(e);say('没能打开，请再试一次')})};
  R.api.where=(x,y)=>{const t=towns.map(o=>[o,Math.hypot(o.x-x,o.y-y)]).filter(a=>a[1]<3500).sort((a,b)=>b[0].w-a[0].w||a[1]-b[1])[0];return t?t[0].n.replace(/^(Majlis (Perbandaran|Bandaraya|Daerah)|Bandaraya) /,''):''};R.api.zoom=()=>V.s;R.api.wide=()=>V.s<=whole().s*1.3;R.api.xy2ll=xy2ll;
  /* names, search */
  const KIND={t:'城镇',s:'车站',l:'地标',b:'建筑',r:'道路',w:'水域',W:'河流',R:'轨道线',F:'渡轮',J:'码头',T:'步道',P:'山峰',B:'巴士',H:'巴士站'},ZM={t:.35,s:1.4,l:1.1,b:1.8,r:1.2,w:.5};let N=[],near=new Map(),towns=[];
  const list=$('#list'),q=$('#q');let sel=-1,hits=[];
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const names=()=>{const k=ep;N=[];near=new Map();towns=[];get(R.data+'/names.json').then(a=>{if(k!==ep)return;N=a.map(([n,k,x,y,w])=>({n,k,x,y,w,f:norm(n+' '+(R.alias[n]||''))}));for(const o of N){if(o.k==='t')towns.push(o);if('bls'.includes(o.k)){const h=(o.x/1000|0)+'_'+(o.y/1000|0);near.has(h)||near.set(h,[]);near.get(h).push(o)}}dirty=true;if(q.value)search()}).catch(()=>say('搜索资料没载入，刷新页面可以重试'))};
  function closeList(){list.hidden=true;q.setAttribute('aria-expanded','false');sel=-1}
  function search(){const s=norm(q.value.trim());if(!s){closeList();return}const ws=s.split(/\s+/),W8={l:60,t:42,s:34,b:14,r:12,w:10,W:44,R:48,F:46,J:33,T:36,P:34,B:30,H:16};
    hits=[...N.filter(o=>o.k!=='w'&&(o.k!=='s'||!'sJ'.includes(more.get(o.n)?.k||'-'))||!more.has(o.n)),...more.values()].filter(o=>ws.every(w=>o.f.includes(w))).map(o=>[o,(W8[o.k])+(o.f.startsWith(s)?40:o.f.includes(' '+s)?20:0)+(o.f.trim()===s?40:0)+Math.min(20,o.w*({t:5,W:.3}[o.k]||.06))-o.f.length*.15]).sort((a,b)=>b[1]-a[1]).slice(0,8).map(x=>x[0]);
    list.replaceChildren(...(hits.length?hits.map((o,i)=>{const b=document.createElement('button');b.type='button';b.role='option';b.id='h'+i;const n=document.createElement('span'),k=document.createElement('small');n.textContent=o.n;k.textContent=KIND[o.k];b.append(n,k);b.onclick=()=>go(o);return b}):[Object.assign(document.createElement('p'),{textContent:N.length?'找不到，换个名字试试':'搜索资料载入中'})]));list.hidden=false;q.setAttribute('aria-expanded','true');sel=-1}
  function go(o){closeList();q.value=o.n;q.blur();if(o.lay){lay.pick(...o.lay);return}const lm=LMK.find(l=>l.name===o.n);fly(o.x,o.y,lm?.zoom||ZM[o.k],lm?.look||0);pin(o)}
  let more=new Map();const learn=()=>lay?.get().then(()=>{more=new Map(lay.list().reverse().map(o=>[o.n,{...o,f:norm(o.n)}]));if(q.value&&!list.hidden)search()}).catch(()=>{});
  q.addEventListener('input',search);q.addEventListener('focus',()=>{learn();if(q.value)search()});
  q.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=list.querySelectorAll('button');if(!n.length)return;sel=(sel+(e.key==='ArrowDown'?1:-1)+n.length)%n.length;n.forEach((b,i)=>b.classList.toggle('on',i===sel));q.setAttribute('aria-activedescendant','h'+sel)}else if(e.key==='Enter'&&hits.length&&!list.hidden)go(hits[Math.max(0,sel)]);else if(e.key==='Escape'){closeList();q.blur()}});
  const chips=()=>$('#go').replaceChildren(...LMK.filter(l=>l.chip).map(l=>{const b=document.createElement('button');b.type='button';b.textContent=l.chip;b.onclick=()=>{fly(l.X,l.Y,(l.zoom||1.1)*(W<700?.7:1),l.look||0);pin({n:l.name,k:'l',x:l.X,y:l.Y})};return b}),...(R.other||[]).map(([u,n])=>{const a=document.createElement('a');a.href=u;if(/^https/.test(u)){a.target='_blank';a.rel='noopener'}a.textContent=n;return a}));
  /* card and pin */
  const card=$('#card'),mark=$('#pin');let at=null;
  const bare=()=>card.querySelector('.more')?.remove(),uncard=()=>{card.hidden=mark.hidden=true;at=ride=null;bare()};
  function info(n,t,x){at=ride=null;mark.hidden=true;bare();$('#cn').textContent=n;$('#ck').textContent=t;if(x){x.classList.add('more');card.firstElementChild.append(x)}card.hidden=false;dirty=true}
  function pin(o){ride=null;lay?.drop();bare();at=o;$('#cn').textContent=o.n||'未命名建筑';$('#ck').textContent=[KIND[o.k]||'建筑',o.h?`高约 ${Math.round(o.h)} 米`:''].filter(Boolean).join('，');card.hidden=false;mark.hidden=false;dirty=true}
  $('#cx').onclick=()=>{uncard();lay?.drop()};
  const inside=(a,x,y)=>{let r=false;for(let n=a.length,i=0,j=n-2;i<n;j=i,i+=2)if((a[i+1]>y)!==(a[j+1]>y)&&x<(a[j]-a[i])*(y-a[i+1])/(a[j+1]-a[i+1])+a[i])r=!r;return r};
  function click(px,py){if(tap&&meta){const[x,y]=toW(V.x+(px-W/2)/V.s,V.y+(H/2-py)/V.s);tap=false;import('./me.js').then(m=>{if(put(x,y,0))m.close();else say('这里在地图外面，请点地图里面')});return}if(!meta||lay?.click(px,py)||V.s*D<.5||!R.state.live)return;const a=V.x+(px-W/2)/V.s,b=V.y+(H/2-py)/V.s;
    for(let z=700;z>=0;z-=z>120?3:1.5){const[x,y]=toW(a,b,z),c=cells.get((x/1000|0)+'_'+(y/1000|0));if(!c?.pick)continue;const X=x-c.x,Y=y-c.y;
      for(const l of LMK)if(l.p.length&&z>10&&Math.hypot(l.X-x,l.Y-y)<20&&l.p.some(p=>(p[0]==='loft'?p[1].at(-1)[0]:p[0]==='dome'?p[4]+p[5]:p[6]||0)>z))return pin({n:l.name,k:'l',x:l.X,y:l.Y});
      for(const l of LMK)if(!l.p.length&&z>10&&l.look>100&&Math.hypot(l.X-x,l.Y-y)<85&&c.pick.some(o=>o.z>=z&&o.z>160&&inside(o.a,X,Y)))return pin({n:l.name,k:'l',x:l.X,y:l.Y,h:0});
      for(const o of c.pick){if(o.z<z)continue;const A=o.a;if(Math.abs(A[0]-X)>400||Math.abs(A[1]-Y)>400||!inside(A,X,Y))continue;
        let cx=0,cy=0;for(let i=0;i<A.length;i+=2){cx+=A[i]*2/A.length;cy+=A[i+1]*2/A.length}
        const cand=[];for(const i of[-1,0,1])for(const j of[-1,0,1])for(const m of near.get((c.i+i)+'_'+(c.j+j))||[]){const d=Math.hypot(m.x-c.x-cx,m.y-c.y-cy);if(inside(A,m.x-c.x,m.y-c.y)||d<12)cand.push([d-(m.k==='l'?50:0),m])}cand.sort((a,b)=>a[0]-b[0]);
        return pin({n:cand[0]?.[1].n,k:cand[0]?.[1].k||'b',h:o.z,x:cx+c.x,y:cy+c.y})}}
    $('#cx').onclick()}
  /* my location */
  const you=document.body.insertBefore(Object.assign(document.createElement('i'),{id:'you',hidden:true,innerHTML:'<s></s><b></b><span>你在这里</span>'}),card),findMe=document.createElement('button');Object.assign(findMe,{id:'me',type:'button',innerHTML:'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2v4m0 12v4M2 12h4m12 0h4" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg>我的位置'});$('#split').after(findMe);
  const within=(x,y)=>meta.grid[Math.floor(y/1000)]?.[Math.floor(x/1000)]>=0;
  function about(){const{x,y,acc}=here,near=lay?.near?.(x,y)||[],t=R.api.where(x,y),box=document.createElement('div');box.className='ln';
    if(near.length)box.append(Object.assign(document.createElement('p'),{textContent:'最近的车站（直线距离）'}),...near.map(o=>{const b=document.createElement('button'),s=document.createElement('small');b.type='button';b.append(...o.c.map(c=>{const i=document.createElement('i');i.style.background=c;return i}),o.n,s);s.textContent=me.span(o.d);b.onclick=()=>lay.pick('s',o.i);return b}));
    info('你在这里',[t?`${t} 一带`:'',acc?`误差约 ${me.span(acc)}`:''].filter(Boolean).join('，'),near.length?box:null)}
  function put(x,y,acc){if(!within(x,y))return false;here={x,y,acc};lay?.drop();about();let n=0;const full=()=>towns.length&&(!meta?.lines||lay?.near(x,y).length); // names and stations may still be on their way
    if(!full()){const t=setInterval(()=>{if(here?.x!==x||card.hidden||$('#cn').textContent!=='你在这里'||++n>60)clearInterval(t);else if(full()){clearInterval(t);about()}},250)}
    fly(x,y,clampS(Math.max(.03,Math.min(W<700?.8:1.1,Math.min(W,H)*.35/(acc||1)))));dirty=true;return true}
  let me=null,ask=()=>false; // ask: the one site around this map, which can open another state
  const locate=async()=>{me=await import('./me.js');uncard();lay?.drop();me.open({tap:v=>{tap=v;cv.style.cursor=v?'crosshair':''},to:async(lat,lng,acc)=>{if(put(...ll2xy(lat,lng),acc))return;
    if(R.regions){const k=await me.stateOf(lat,lng);if(k&&k!==R.key){R.me=[lat,lng,acc];location.hash=k;return}return k?'这个位置在地图外面。可以自己标：':'这个位置不在马来西亚。可以自己标：'}
    if(!ask([lat,lng,acc]))return'这个位置不在这张地图里。可以自己标：'}})};
  findMe.onclick=()=>locate().catch(e=>{console.error(e);say('没能打开，请再试一次')});
  /* town labels */
  const lab=$('#labels'),pool=[];let used=[];
  function labels(){const b=view(0);used=[];let n=0;const want=lay?.on||V.s>.35?0:V.s>.03?3:5;
    if(want)for(const t of towns){if(t.w<want)continue;const[a,c]=toS(t.x,t.y);if(a<b[0]||a>b[2]||c<b[1]||c>b[3])continue;const x=(a-V.x)*V.s+W/2,y=H/2-(c-V.y)*V.s,w=t.n.length*4.6+14;if(y<150&&x<(W<700?W:660)||x+w>W-6&&W<700)continue;if(used.some(u=>u[3]===t.n||Math.abs(u[0]-x)<u[2]+w&&Math.abs(u[1]-y)<30))continue;used.push([x,y,w,t.n]);const e=pool[n]||(pool[n]=lab.appendChild(document.createElement('span'))),nm=t.n.replace(/^(Majlis (Perbandaran|Bandaraya|Daerah)|Bandaraya) /,'');e.hidden=false;if(e.textContent!==nm)e.textContent=nm;e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;if(++n>=26)break}
    for(let i=n;i<pool.length;i++)pool[i].hidden=true;
    you.hidden=!here||!seen(here)&&V.s>.02;if(!you.hidden){const[a,c]=toS(here.x,here.y),r=here.acc*V.s;you.style.transform=`translate(${((a-V.x)*V.s+W/2).toFixed(1)}px,${(H/2-(c-V.y)*V.s).toFixed(1)}px)`;Object.assign(you.firstChild.style,r>14?{width:2*r+'px',height:2*r*K+'px',left:-r+'px',top:-r*K+'px'}:{width:0,height:0})}
    if(at){const[a,c]=toS(at.x,at.y,(at.h||0));mark.style.transform=`translate(${((a-V.x)*V.s+W/2).toFixed(1)}px,${(H/2-(c-V.y)*V.s).toFixed(1)}px)`}}
  const start=()=>{names();more=new Map();lay?.close();lay=null;chips();if(!meta.lines||R.bake)return;const k=ep;
    import('./lines.js').then(m=>{if(k!==ep||!meta||lay)return;const move=o=>fly(...toW(o.x,o.y),o.s);R.lay=lay=m.open({R,cv,V,size:()=>[W,H,D],top:()=>W<700?162:130,move,home:()=>move(whole()),clamp:clampS,card:info,uncard,chips,towns:()=>towns,signs:()=>used,say,wake:()=>dirty=true,changed:touch,touch:mobile,follow,following:()=>!!ride});lay.set(lit)}).catch(e=>console.error(e))};
  if(!R.regions){start(); // alone, or inside the one site (hub.js), which passes the state and the place and hears both back
    window.claude?.use?.('embed').then(em=>{if(!em)return;let said=false;const go=i=>{if(!/^[a-z]{2}$/.test(i?.key))return;R.key=i.key;R.link=R.hub||R.link;document.body.classList.add('in');history.replaceState(null,'','#'+i.key+(/^-v-[\d-]+$/.test(i.hash)?i.hash:''));
        size();anim=vel=null;if(!read())Object.assign(V,whole());dirty=true;if(taken)split(taken);tell=()=>em.emit({hash:location.hash});ask=p=>(em.emit({me:p}),true);if(Array.isArray(i.me)&&i.me.every(Number.isFinite))import('./me.js').then(m=>{me=m;put(...ll2xy(i.me[0],i.me[1]),i.me[2])||say('你的位置在这张地图外面')});
        if(!said){said=true;const t0=performance.now(),t=setInterval(()=>{if(performance.now()-t0>6000||[...pics.values()].some(p=>p.t)||R.state?.live&&R.state.exact){clearInterval(t);em.emit({ready:true})}},60)}};em.onInput(go);go(em.input())}).catch(console.error)}
  else{ // one page for all states
    const title=document.title,h1=$('h1'),pick=$('#pick');let want=null;
    async function route(){const k=/^#([a-z]{2})(?=-v-|$)/.exec(location.hash)?.[1],r=R.regions[k];want=r?k:null;if(!r){document.title=title;R.over.show();return}
      pick.value=k;document.title=r.name+'立体地图';h1.replaceChildren(r.h1[0],Object.assign(document.createElement('span'),{textContent:r.h1[1]}));
      const out=R.over.leave(k);
      try{if(R.key!==k||!meta){anim=vel=null;clear();closeList();q.value='';$('#cx').onclick();$('#go').replaceChildren();R.key=k;R.data=r.data||'./d/'+k;R.alias=r.alias;const e=ep,m=await get(R.data+'/meta.json');if(e!==ep)return;use(m);start()}
        size();anim=vel=null;if(!read())Object.assign(V,whole());dirty=true;await out;if(want!==k)return;
        for(let t=performance.now();performance.now()-t<5000&&!(R.state?.key===k&&[...pics.values()].some(p=>p.t)||R.state?.key===k&&R.state.live);)await new Promise(f=>setTimeout(f,40));
        if(want===k){R.over.hide();if(taken)split(taken);if(R.me){const p=R.me;R.me=null;me??=await import('./me.js');put(...ll2xy(p[0],p[1]),p[2])||say('你的位置在这张地图外面')}}}
      catch(e){console.error(e);if(want===k){R.key=null;location.hash='';say('这个州没载入，请再点一次')}}}
    $('#home').onclick=()=>location.hash='';pick.onchange=()=>location.hash=pick.value;import('./over.js').then(()=>{addEventListener('hashchange',route);route()}).catch(e=>{console.error(e);$('#fail').textContent='地图没载入，请刷新页面';$('#fail').hidden=false})}
  let lastCar=0;const bar=$('#bar');
  function tick(t){requestAnimationFrame(tick);if(document.hidden||busy||!meta||document.body.classList.contains('apart'))return;if(ride&&!ps.size&&!anim){const p=ride();if(p){V.x+=(p[0]-V.x)*.12;V.y+=(p[1]-V.y)*.12;dirty=true}else halt()}if(anim)anim(t);else if(vel&&!ps.size){V.x-=vel.x/V.s;V.y+=vel.y/V.s;vel.x*=.93;vel.y*=.93;bounds();touch();if(Math.hypot(vel.x,vel.y)<.3)vel=null}
    const traffic=(carN>0&&V.s*D>.9||R.trains?.shown)&&!still.matches&&t-lastCar>(mobile?45:30);if(!dirty&&!traffic){lay?.step(t);return}const moved=dirty;dirty=false;lastCar=t;draw();labels();lay?.draw();lay?.step(t,moved);bar.hidden=!(loading>0||R.state.live&&R.state.exact<R.state.vis)}
  requestAnimationFrame(tick);
}
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();$('#fail').hidden=false});
