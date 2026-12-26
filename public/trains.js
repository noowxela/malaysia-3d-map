// Trains on their tracks: in each direction one every few minutes, as often as the timetable says. They are not where the real trains are now.
// Ways and stops come from ways.json (gen/track.py). Far away a train is a small bar over the map, close by it stands in 3D on the deck; underground it stays a bar.
const HOW=[ // line starts with, cars, metres per car, top speed (m/s), seconds at a stop, minutes between trains (when the timetable has none)
  ['KTM ETS',6,24,39,60],['KTM Tumpat',4,20,22,60],['KTM Ekspres',9,20,22,90],['KTM Shuttle',4,20,17,60],['ECRL',6,25,44,120],['Penang Hill',2,10,9,45],['Sabah',2,20,14,60],['LRT Kelana',4,17,22,25],['LRT Shah',3,20,22,25],['LRT',6,18,20,25],['MRT',4,22,26,30],['KTM',6,23,33,45],['KL Mono',4,11,16,25],['KLIA',4,17,40,60,10],['BRT',1,13,14,25]];
const ACC=.9,NEAR=.6,INK='#14231e';

/* app: as in lines.js; ways: [[line, 1 for the way back, metres of each stop, its station (-1: the edge of the map, passed at full speed), x,y,height,... in decimetres]]; it: the lines; st: the stations */
export function open(app,ways,it,st){
  const{R,V,cv}=app,{toS,toW,kit}=R.api,{gl,prog,buf,common,SHF,still}=kit,rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);
  const W=ways.map(([k,back,ch,s,p],i)=>{const n=p.length/3,q=new Float64Array(n*3),m=new Float64Array(n),o=it[k],[,cars,car,v,wait,gap]=HOW.find(h=>o.n.startsWith(h[0])),v3=[0,0,0],bb=[1e9,1e9,-1e9,-1e9];
    for(let j=0;j<n;j++){for(let a=0;a<3;a++){v3[a]+=p[j*3+a];q[j*3+a]=v3[a]/10}if(j)m[j]=m[j-1]+Math.hypot(q[j*3]-q[j*3-3],q[j*3+1]-q[j*3-2]);const[a,b]=toS(q[j*3],q[j*3+1]);bb[0]=Math.min(bb[0],a);bb[1]=Math.min(bb[1],b);bb[2]=Math.max(bb[2],a);bb[3]=Math.max(bb[3],b)}
    const A=s[0]<0,B=s.at(-1)<0,far=v*v/ACC/2;ch=ch.map((d,j)=>s[j]<0?j?d+far:d-far:d); // trains come from outside and leave the map
    const T=[];let t=0;ch.forEach((d,j)=>{const a=t;if(s[j]>=0)t+=wait;T.push([a,t]);if(j<ch.length-1)t+=run(ch[j+1]-d,v)}); // [arrives, leaves] at each stop
    const H=(o.h||o.t?.[0]?.[2]||gap||10)*60,num=Math.max(1,Math.ceil(t/H)),ends=o.e||o.n.replace(/^(KTM|ECRL) /,'').split(' – ');
    return{i,k,back,ch,s,q,m,bb,v,T,A,B,L:m.at(-1),all:t,H,num,ph:(i*7919%97)/97*H,cars,car,len:cars*car,c:o.c,rgb:rgb(o.c),mono:o.n.startsWith('KL Mono'),to:st[s.at(-1)]?.n??ends[back?0:1]}}).filter(w=>w.ch.length>1);
  function run(L,v){const d=v*v/ACC;return L>=d?2*v/ACC+(L-d)/v:2*Math.sqrt(L/ACC)}
  function went(L,v,t){const all=run(L,v),d=v*v/ACC,top=L>=d?v:Math.sqrt(L*ACC),ta=top/ACC;return t<ta?ACC*t*t/2:t>all-ta?L-ACC*(all-t)**2/2:ACC*ta*ta/2+(t-ta)*top}
  const clock=()=>still.matches?1e6:Date.now()/1000;
  function train(w,j,t=clock()){const P=w.num*w.H,x=((t+w.ph+j*w.H)%P+P)%P;if(x>=w.all)return null;let a=0,b=w.T.length-1;while(a<b){const m=a+b+1>>1;w.T[m][0]<=x?a=m:b=m-1}
    const stop=x<w.T[a][1],d=stop?w.ch[a]:w.ch[a]+went(w.ch[a+1]-w.ch[a],w.v,x-w.T[a][1]);return{w,j,d,stop,next:stop?a:a+1}}
  const out=({w,d},e=0)=>w.A&&d<-e||w.B&&d>w.L+e,keep=(w,d)=>w.A&&d<0?0:w.B&&d>w.L?w.L:d;
  const at=(w,d,o=[0,0,0])=>{const m=w.m,q=w.q;let a=0,b=m.length-1;while(b-a>1){const i=a+b>>1;m[i]>d?b=i:a=i}const f=(d-m[a])/(m[b]-m[a]||1);for(let i=0;i<3;i++)o[i]=q[a*3+i]+(q[b*3+i]-q[a*3+i])*f;return o};
  function seen(m){const[w,h]=app.size(),b=[V.x-w/2/V.s-m,V.y-h/2/V.s-m,V.x+w/2/V.s+m,V.y+h/2/V.s+m],o=[],t=clock(),p=[0,0,0];
    for(const w of W)if(w.bb[0]<b[2]&&w.bb[2]>b[0]&&w.bb[1]<b[3]&&w.bb[3]>b[1])for(let j=0;j<w.num;j++){const r=train(w,j,t);if(!r||out(r,w.len/2))continue;at(w,keep(w,r.d),p);const s=toS(p[0],p[1]);if(s[0]<b[0]||s[0]>b[2]||s[1]<b[1]||s[1]>b[3])continue;r.z=p[2];r.s=toS(...p);o.push(r)}
    return o}

  /* close by: cars in 3D */
  const P=prog(`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 iA;layout(location=3)in vec4 iB;layout(location=4)in vec4 iC;out vec3 vP,vN,vL,vS,vC;out float vZ;flat out vec2 vE;
void main(){vec2 e=vec2(mod(iB.z,2.),floor(iB.z*.5));vec3 p=vec3(aP.x*iB.x,aP.yz);if((aP.x>0.?e.x:e.y)>.5&&abs(aP.x)>.4)p.x-=sign(aP.x)*1.7*smoothstep(1.1,3.5,p.z);vP=p;vE=e;vC=iC.rgb;vL=aN;
 vec3 q=vec3(p.x,p.y*iB.w,p.z*iB.w+p.x*iB.y+iC.a);float c=cos(iA.w),d=sin(iA.w);vec3 w=vec3(q.x*c-q.y*d+iA.x,q.x*d+q.y*c+iA.y,q.z+iA.z),r=rot(w);vZ=w.z;gl_Position=proj(r);vS=shp(r+vec3(0,0,.4));vN=rot(vec3(aN.x*c-aN.y*d,aN.x*d+aN.y*c,aN.z));}`,
`in vec3 vP,vN,vL,vS,vC;in float vZ;flat in vec2 vE;out vec4 o;`+SHF+`
float band(float v,float a,float b){float f=max(fwidth(v),.02);return smoothstep(a-f,a+f,v)*(1.-smoothstep(b-f,b+f,v));}
void main(){if(vZ<.05)discard;float x=vP.x,y=abs(vP.y),z=vP.z,fx=clamp(1.3-fwidth(x)*1.2,0.,1.);vec3 body=vec3(.95,.96,.97),glass=vec3(.10,.13,.17),c=body;
 if(abs(vL.x)>.5){bool front=vL.x>0.;if((front?vE.x:vE.y)>.5){c=mix(vC,glass,band(z,1.5,3.05)*(1.-smoothstep(1.1,1.25,y)));if(z<1.05&&z>.7&&y>.75&&y<1.2)c=front?vec3(1.,.95,.75):vec3(.85,.1,.08);}else c=vec3(.2,.21,.23);}
 else if(vL.z>.9){c=vec3(.86,.88,.89);c*=1.-.22*(1.-smoothstep(.7,.8,y))*step(.42,fract(x/6.4))*fx-.08*(1.-fx);}
 else if(vL.z>.3)c=vC;
 else{float w=band(z,1.62,2.62);c=mix(c,vC,band(z,.62,1.2));float d=fract(x/5.6+.5),win=mix(.8,step(.09,abs(fract(x/1.4)-.5)*.9+.05),fx);c=mix(c,glass,w*win*.92);c*=1.-.35*fx*(1.-smoothstep(.0,.02,abs(d-.5)-.115))*smoothstep(.0,.02,abs(d-.5)-.095)*band(z,.5,2.8);}
 vec3 n=normalize(vN);float nl=max(dot(n,L),0.),sh=nl>0.?shade(vS,.002):0.;c*=mix(vec3(.42,.46,.56),vec3(.58,.62,.70),n.z*.5+.5)+vec3(1.04,.97,.84)*nl*sh*.8;o=vec4(c,1);}`);
  const geo=(()=>{const s=[[1.38,.3],[1.42,1.3],[1.4,2.75],[1,3.5],[-1,3.5],[-1.4,2.75],[-1.42,1.3],[-1.38,.3]],v=[],put=(x,p,n)=>v.push(x,...p,...n);
    for(let i=0;i<7;i++){const a=s[i],b=s[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[0,(b[1]-a[1])/L,(a[0]-b[0])/L];for(const[x,p]of[[-.5,a],[.5,a],[.5,b],[-.5,a],[.5,b],[-.5,b]])put(x,p,n)}
    for(const x of[-.5,.5])for(let i=1;i<7;i++)for(const p of[s[0],s[i],s[i+1]])put(x,p,[x*2,0,0]);return{b:buf(new Float32Array(v)),n:v.length/6}})();
  const ib=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,geo.b);for(const[i,o]of[[0,0],[1,12]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,o)}
  gl.bindBuffer(gl.ARRAY_BUFFER,ib);for(let i=0;i<3;i++){gl.enableVertexAttribArray(i+2);gl.vertexAttribPointer(i+2,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(i+2,1)}gl.bindVertexArray(null);
  const A=new Float32Array(12*600);let shown=0;
  function draw3(){shown=0;if(V.s<NEAR||!app.calm())return 0;const O=toW(V.x,V.y),up=Math.max(1,Math.min(1.9,1.5/V.s)),a=[0,0,0],b=[0,0,0];let n=0;
    for(const r of seen(90)){const w=r.w;for(let i=0;i<w.cars&&n<600;i++){const d=r.d+w.len/2-(i+.5)*w.car;if(out({w,d}))continue;at(w,d-w.car*.34,a);at(w,d+w.car*.34,b);if(a[2]<-2&&b[2]<-2)continue;const h=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
        A.set([(a[0]+b[0])/2-O[0],(a[1]+b[1])/2-O[1],(a[2]+b[2])/2,Math.atan2(b[1]-a[1],b[0]-a[0]),w.car-.5,Math.max(-.2,Math.min(.2,(b[2]-a[2])/h)),(i===0?1:0)+(i===w.cars-1?2:0),up,...w.rgb,w.mono?-.9:0],n*12);n++}shown++}
    if(!n)return 0;common(P,V);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.bufferData(gl.ARRAY_BUFFER,A.subarray(0,n*12),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,geo.n,n);return n}

  /* far away, and underground: bars on a canvas of their own */
  const c=Object.assign(document.createElement('canvas'),{id:'trains'}),g=c.getContext('2d');c.setAttribute('aria-hidden','true');app.under.after(c);let last=0,full=false;
  function draw2(now,force){const s=V.s,[w,h,D]=app.size(),on=app.calm()&&s>.02;if(!on){if(full){g.clearRect(0,0,c.width,c.height);full=false}return}
    if(!force&&(still.matches||now-last<Math.max(33,Math.min(250,22/s))))return;last=now;if(c.width!==cv.width||c.height!==cv.height){c.width=cv.width;c.height=cv.height}else{g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height)}
    full=false;g.setTransform(D,0,0,D,0,0);g.lineCap=g.lineJoin='round';const wd=Math.max(4,Math.min(7,3+s*9)),X=p=>[(p[0]-V.x)*s+w/2,h/2-(p[1]-V.y)*s],p=[0,0,0];
    for(const r of seen(80)){if(s>=NEAR&&r.z>-1)continue;const t=r.w,q=[];for(let i=0;i<=t.cars;i++)q.push(X(toS(...at(t,keep(t,r.d+t.len/2-i*t.car),p).map((v,i)=>i===2?Math.max(0,v):v))));
      const a=q[0],b=q.at(-1),L=Math.hypot(a[0]-b[0],a[1]-b[1]);if(L<9){const m=X(r.s),u=X(toS(...at(t,r.d+30,p))),v=X(toS(...at(t,r.d-30,p))),e=Math.hypot(u[0]-v[0],u[1]-v[1])||1,x=(u[0]-v[0])/e*4.5,y=(u[1]-v[1])/e*4.5;q.length=0;q.push([m[0]+x,m[1]+y],[m[0]-x,m[1]-y])}
      g.globalAlpha=r.z<-1&&s>.12?.8:1;const l=new Path2D;q.forEach(v=>l.lineTo(...v));for(const[f,k]of[[INK,wd+2.2],['#fff',wd],[t.c,Math.max(1.4,wd*.36)]]){g.strokeStyle=f;g.lineWidth=k;g.stroke(l)}full=true}}
  const hit=(x,y,m)=>{if(!app.calm()||V.s<=.02)return null;const[w,h]=app.size(),s=V.s,p=[0,0,0];let best=null,d=m;for(const r of seen(80))for(let i=0;i<=r.w.cars;i++){const q=toS(...at(r.w,keep(r.w,r.d+r.w.len/2-i*r.w.car),p).map((v,i)=>i===2?Math.max(0,v)+(s<NEAR?0:2):v)),e=Math.hypot((q[0]-V.x)*s+w/2-x,h/2-(q[1]-V.y)*s-y);if(e<d){d=e;best=r}}return best};
  return{draw3,draw2,hit,train,out,all:()=>W.flatMap(w=>Array.from({length:w.num},(_,j)=>train(w,j)).filter(r=>r&&!out(r))),where:r=>{const p=at(r.w,r.d);return toS(p[0],p[1],Math.max(0,p[2]))},get shown(){return V.s<NEAR||!app.calm()?0:shown},stop:r=>st[r.w.s[r.next]]?.n,close(){c.remove();gl.deleteVertexArray(vao);gl.deleteBuffer(ib);gl.deleteBuffer(geo.b);gl.deleteProgram(P.p)}}}
