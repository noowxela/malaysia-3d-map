// the whole country as a raised model; a click on a state grows it, drops the others and hands over to app.js
const Rg=window.REGION,N=Rg.regions,box0=document.querySelector('#over');

const D=await(await fetch('./my-data.json')).json(),cv=document.querySelector('#om'),x=cv.getContext('2d'),nav=document.querySelector('#os'),card=document.querySelector('#oc');
const LEFT=['kd','pg','pk','kl','ns'],RIGHT=['kn','tg','ph','jb'],K=.72,id=D.r.map(r=>r&&r[0]),cell=new Map(D.c.map(c=>[c[0]+'_'+c[1],c]));
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),RAMP=[[0,'#bcd092'],[60,'#a3c37c'],[300,'#74a45c'],[900,'#4f8350'],[1500,'#7f8b67'],[2700,'#cbbfa4']].map(([h,c])=>[h,hex(c)]);
const land=e=>{for(let i=1;i<RAMP.length;i++)if(e<=RAMP[i][0])return lerp(RAMP[i-1][1],RAMP[i][1],(e-RAMP[i-1][0])/(RAMP[i][0]-RAMP[i-1][0]));return RAMP.at(-1)[1]};
const css=(c,k=1)=>`rgb(${c.map(v=>Math.min(255,v*k)|0)})`,maxB=Math.max(...D.c.map(c=>c[4]));
let W,H,S,P,on=null,lift={},raf=0,geo={};
// Borneo sits closer to the peninsula than it is, or under it on a narrow window
const east=c=>c[0]*D.cs>640;
function layout(){W=innerWidth;H=innerHeight;const d=Math.min(devicePixelRatio||1,2);cv.width=W*d;cv.height=H*d;x.setTransform(d,0,0,d,0,0);
  const box=f=>{const q=D.c.filter(f);return[Math.min(...q.map(c=>c[0])),Math.max(...q.map(c=>c[0]))+1,Math.min(...q.map(c=>c[1])),Math.max(...q.map(c=>c[1]))+1]},a=box(c=>!east(c)),b=box(east),wa=a[1]-a[0],wb=b[1]-b[0],ha=(a[3]-a[2])*K,hb=(b[3]-b[2])*K;
  const top=W<700?92:84,bot=W<700?112:96;
  if(W>H*1.15){const side=W<1000?118:150,gap=RIGHT.length?Math.max(120,W*.1):0;S=Math.min((W-side-gap-24)/(wa+wb),(H-top-bot)/((a[3]-a[2])*K+6));const used=(wa+wb)*S+side+gap,x0=(W-used)/2+side,yb=top+(H-top-bot+ha*S)/2;P={a:[x0-a[0]*S,yb+a[2]*K*S],b:[x0+wa*S+gap-b[0]*S,yb+a[2]*K*S]};P.wide=true;P.L=x0-14;P.R=x0+wa*S+14}
  else{const m=W<700?92:140;S=Math.min((W-2*m)/wa,(H-top-bot-70)/(ha+hb),(W-24)/wb);const y1=top+ha*S+Math.max(0,H-top-bot-70-(ha+hb)*S)*.35,x0=(W-wa*S)/2,y2=y1+70+hb*S;P={a:[x0-a[0]*S,y1+a[2]*K*S],b:[(W-wb*S)/2-b[0]*S,y2+b[2]*K*S]};P.L=x0-6;P.R=x0+wa*S+6}
  geo={a,b,ha,hb}}
const at=(cx,cy,e)=>{const o=e?P.b:P.a;return[o[0]+cx*S,o[1]-cy*K*S]};
const terr=e=>Math.sqrt(e/2700)*S*4.2,col=b=>b<700?0:(.3+Math.pow(b/maxB,.8)*11)*S;
function box(X,Y,w,d,z0,z1,c,line){const y=Y;x.fillStyle=css(c,.74);x.fillRect(X,y-z1,w,z1-z0+.4);x.fillStyle=css(c);x.fillRect(X,y-z1-d,w,d+.4);if(line){x.fillStyle='rgba(20,35,30,.55)';for(const s of line){if(s==='l')x.fillRect(X-.5,y-z1-d,1,d);if(s==='t')x.fillRect(X,y-z1-d-.5,w,1)}}}
let solo=null,gone=0; // the state that is opened, and how far that has got
const pics={},img=k=>{if(!pics[k]){pics[k]=new Image();pics[k].src=`./shape/${k}.webp`}return pics[k]};
let room=null; // the part of the window where the map will be
// where the state's box will be on the map that opens: the same sum as whole() in app.js
function boxOf(k){const[bw,bh]=Rg.shapes[k],q=room||{x:0,y:0,w:W,h:H},m=q.w<700,t=m?150:120,f=m?70:40,s=Math.min((q.w-(m?20:170))/bw,(q.h-t-f)/bh);return{x:q.x+q.w/2-(m?0:35)-bw*s/2,y:q.y+q.h/2+(t-f)/2-bh*s/2,w:bw*s,h:bh*s}}
// cell -> window, on the overview (0) and on the map (1), as [xx,xy,x0,yx,yy,y0]
const there=k=>{const[,,a,b,c,d,e,f]=Rg.shapes[k],g=boxOf(k);return[a*g.w,b*g.w,g.x+c*g.w,d*g.h,e*g.h,g.y+f*g.h]},here=k=>{const o=east(D.c.find(c=>id[c[2]]===k))?P.b:P.a;return[S,0,o[0],0,-K*S,o[1]]};
function draw(){let after=null;const d=cv.width/W;x.setTransform(d,0,0,d,0,0);x.globalAlpha=1;x.clearRect(0,0,W,H);const oth=Math.max(0,1-gone*1.8);
  let sink=1,A,B;if(solo&&gone){const e=gone*gone*(3-2*gone);A=here(solo);B=there(solo);const M=A.map((v,i)=>v+(B[i]-v)*e),xx=M[0]/A[0],xy=M[1]/A[4],yx=M[3]/A[0],yy=M[4]/A[4];
    const ok=img(solo).complete&&img(solo).naturalWidth,q=Math.max(0,Math.min(1,(gone-.25)/.6));sink=ok?1-q*q*(3-2*q):1;x.setTransform(d*xx,d*yx,d*xy,d*yy,d*(M[2]-xx*A[2]-xy*A[5]),d*(M[5]-yx*A[2]-yy*A[5]));
    if(ok&&gone>.45){const z=boxOf(solo),D1=B[0]*B[4]-B[1]*B[3],i=[B[4]/D1,-B[1]/D1,-B[3]/D1,B[0]/D1],a=M[0]*i[0]+M[1]*i[2],c=M[0]*i[1]+M[1]*i[3],b=M[3]*i[0]+M[4]*i[2],e2=M[3]*i[1]+M[4]*i[3];after=()=>{x.setTransform(d*a,d*b,d*c,d*e2,d*(M[2]-a*B[2]-c*B[5]),d*(M[5]-b*B[2]-e2*B[5]));x.globalAlpha=Math.min(1,(gone-.45)/.4);x.drawImage(img(solo),z.x,z.y,z.w,z.h);x.globalAlpha=1}}}
  x.fillStyle='rgba(38,74,78,.16)';if(!gone)for(const c of D.c){if(solo&&id[c[2]]!==solo){if(!oth)continue;x.globalAlpha=oth}else x.globalAlpha=1;const[X,Y]=at(c[0],c[1],east(c));x.fillRect(X+S*.6,Y+S*1.44-K*S,S+.5,K*S+.5)}
  const th=S*1.6*sink;if(!(after&&gone>.86))for(const c of D.c){const k=id[c[2]];if(solo&&k!==solo){if(!oth)continue;x.globalAlpha=oth}else x.globalAlpha=1;const u=lift[k]||0,[X,Y]=at(c[0],c[1],east(c)),z=terr(c[3])*sink+u*S*2.6,n=cell.get((c[0]-1)+'_'+c[1]),t=cell.get(c[0]+'_'+(c[1]+1)),f=cell.get(c[0]+'_'+(c[1]-1));
    let q=land(c[3]);if(on&&k!==on)q=lerp(q,[211,226,225],.45*(lift[on]||0));const e=[];if(n&&n[2]!==c[2])e.push('l');if(t&&t[2]!==c[2])e.push('t');
    if(!f||f[2]!==c[2]&&u>0){x.fillStyle='#8a7458';x.fillRect(X,Y-z,S+.4,z-u*S*2.6+th)}
    box(X,Y,S+.4,K*S,u*S*2.6,z,q,e);const h=col(c[4])*sink;
    if(h>.3){let r=lerp([226,160,128],[158,52,46],Math.min(1,c[4]/maxB*1.6));if(on&&k!==on)r=lerp(r,[211,226,225],.45*(lift[on]||0));const g=S*.16;box(X+g,Y-g*K,S-2*g,(S-2*g)*K,z,z+h,r)}}
  x.globalAlpha=1;after?.();if(!solo){x.lineWidth=1.5;x.strokeStyle='#14231e';for(const k in tag){const g=tag[k];const[X,Y]=home(k),z=(lift[k]||0)*S*2.6;x.beginPath();x.moveTo(...g.from);x.lineTo(X,Y-z);x.stroke();x.fillStyle='#ffc800';x.beginPath();x.arc(X,Y-z,4,0,7);x.fill();x.stroke()}}}
const home=k=>{const r=D.r.find(r=>r&&r[0]===k),e=r[1]*D.cs>640,p=at(r[1],r[2],e),c=cell.get(Math.floor(r[1])+'_'+Math.floor(r[2]));return[p[0],p[1]-(c?terr(c[3])+col(c[4]):0)]};
let tag={};
function tags(){nav.replaceChildren();tag={};const put=(k,X,Y,al)=>{const a=document.createElement('a');a.href='#'+k;a.textContent=N[k].name;nav.append(a);const w=a.offsetWidth,h=a.offsetHeight;const l=Math.max(8,Math.min(W-w-8,al==='r'?X-w:al==='c'?X-w/2:X)),t=Y-h/2;a.style.translate=`${l}px ${t}px`;tag[k]={a,from:al==='r'?[l+w,Y]:al==='c'?[l+w/2,Y<home(k)[1]?t+h:t]:[l,Y]};
    a.onmouseenter=a.onfocus=()=>pick(k);a.onmouseleave=a.onblur=()=>pick(null)};
  const col=(ks,X,al)=>{const has=ks.filter(k=>id.includes(k)).sort((p,q)=>home(p)[1]-home(q)[1]),gap=W<700?42:50;let ys=has.map(k=>home(k)[1]);for(let n=0;n<60;n++)for(let i=1;i<ys.length;i++){const d=gap-(ys[i]-ys[i-1]);if(d>0){ys[i]+=d/2;ys[i-1]-=d/2}}const top=W<700?82:96;ys.forEach((y,i)=>ys[i]=Math.max(y,i?ys[i-1]+gap:top));has.forEach((k,i)=>put(k,X,ys[i],al))};
  col(LEFT,P.L,'r');col(RIGHT,P.R,'l');for(const k of['sw','sb'])if(id.includes(k)){const h=home(k);if(k==='sb')put(k,Math.min(h[0],W-90),Math.max(W<700?0:36,at(0,geo.b[3],true)[1]-34),'c');else put(k,h[0]+S*8,at(0,geo.b[2],true)[1]+34,'c')}}
const fmt=n=>n>=1e4?(n/1e4).toFixed(n>=1e6?0:1).replace(/\.0$/,'')+' 万':String(n);
function info(){const r=on&&D.r.find(r=>r&&r[0]===on),all=D.r.filter(Boolean).reduce((s,r)=>s+r[3],0),b=document.createElement('b');b.textContent=on?N[on].name:'全国 '+fmt(all)+'栋建筑';card.replaceChildren(b,on?`${fmt(r[3])}栋建筑。${N[on].about}`:'红色柱子越高，那一带的建筑越多。')}
const still=matchMedia('(prefers-reduced-motion:reduce)');
function pick(k){if(k===on||solo)return;on=k;for(const q in tag)tag[q].a.classList.toggle('on',q===k);cv.style.cursor=k?'pointer':'';info();cancelAnimationFrame(raf);const go=()=>{let more=false;for(const q of id)if(q){const to=q===on?1:0,v=lift[q]||0,n=still.matches?to:v+(to-v)*.3;lift[q]=Math.abs(n-to)<.02?to:n;if(lift[q]!==to)more=true}draw();if(more)raf=requestAnimationFrame(go)};go()}
const hit=e=>{for(const g of[0,1]){const o=g?P.b:P.a,cx=(e.clientX-o[0])/S;for(let dy=-4;dy<3;dy++){const cy=Math.floor((o[1]-e.clientY)/(K*S))+dy,c=cell.get(Math.floor(cx)+'_'+cy);if(c&&east(c)===!!g){const y=o[1]-cy*K*S-terr(c[3]);if(e.clientY<=y+S&&e.clientY>=y-K*S-1-col(c[4]))return id[c[2]]}}}return null};
cv.onpointermove=e=>e.pointerType==='mouse'&&pick(hit(e));cv.onpointerleave=()=>pick(null);
cv.onclick=e=>{const k=hit(e);if(!k)return pick(null);location.hash=k};
const all=()=>{if(box0.hidden)return;layout();tags();info();draw();if(gone===1)glow(solo)};addEventListener('resize',all);all();document.fonts?.ready.then(all);

// 「我的位置」: opens the state you are in, at your place
const mine=Object.assign(document.createElement('button'),{id:'me0',type:'button',innerHTML:'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2v4m0 12v4M2 12h4m12 0h4" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg>我的位置',
  onclick:()=>import('./me.js').then(m=>m.open({to:async(lat,lng,acc)=>{const k=await m.stateOf(lat,lng);if(!k)return'这个位置不在马来西亚。请贴上别的坐标，或先点你在的州。';Rg.me=[lat,lng,acc];location.hash=k}})).catch(console.error)});box0.append(mine);

// while the map loads: a light that passes over the shape
const light=document.createElement('div');light.id='light';light.hidden=true;light.append(document.createElement('i'));box0.append(light);
function glow(k){if(!k||solo!==k||!body.contains('over'))return light.hidden=true;const p=img(k);if(!p.complete)p.onload=()=>{if(solo===k){draw();glow(k)}};const g=boxOf(k);Object.assign(light.style,{left:g.x+'px',top:g.y+'px',width:g.w+'px',height:g.h+'px',maskImage:`url(${p.src})`,webkitMaskImage:`url(${p.src})`});light.hidden=false}
setTimeout(()=>id.forEach(k=>k&&img(k)),1500);
let raf2=0;const body=document.body.classList;
Rg.over={
  leave(k,q){room=q||null;if(box0.hidden||!body.contains('over'))return Promise.resolve();cancelAnimationFrame(raf);cancelAnimationFrame(raf2);img(k);if(solo!==k)gone=0;solo=k;on=k;for(const q of id)if(q)lift[q]=0;body.add('leaving');
    const from=gone===1?0:gone;return new Promise(done=>{if(still.matches){gone=1;draw();glow(k);return done()}const t0=performance.now();setTimeout(done,1150);const go=t=>{if(solo!==k)return;gone=Math.min(1,from+Math.max(0,(t-t0)/1000));draw();if(gone<1)raf2=requestAnimationFrame(go);else glow(k)};raf2=requestAnimationFrame(go)})},
  hide(){if(box0.hidden)return;body.remove('over','leaving');box0.classList.add('off');setTimeout(()=>{if(!body.contains('over'))box0.hidden=true},still.matches?0:350)},
  show(){glow(null);cancelAnimationFrame(raf);cancelAnimationFrame(raf2);const k=solo,first=box0.hidden;box0.hidden=false;body.add('over');
    const rest=()=>{solo=null;gone=0;on=null;lift={};body.remove('leaving');all()};
    if(!k||still.matches){rest();void box0.offsetWidth;return box0.classList.remove('off')}
    body.add('leaving');if(first)gone=1;layout();tags();draw();void box0.offsetWidth;box0.classList.remove('off'); // back: the same way in reverse
    const from=gone,t0=performance.now()+(first?300:0),go=t=>{if(solo!==k||!body.contains('leaving'))return;gone=Math.max(0,from-Math.max(0,t-t0)/800);if(gone>0){draw();raf2=requestAnimationFrame(go)}else rest()};raf2=requestAnimationFrame(go)}};
