// Rivers, train lines and trails lit up over the map, one kind at a time.
// The train lines, stations and airports are always on the map (rail.json, made by gen/rail.py); 交通 lights them up.
// Data of the switches: lines.json and shade.webp, made by gen/lines.py. Only a map whose meta.json says lines:true has them.
// Buses are a second view under the trains (bus.json, made by gen/bus.py, loaded when it is opened); where there are no trains 交通 opens them at once.
// Lines with f are ferries: dashed, with a jetty at each end.
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const INK='#14231e',BLUE='#1574b0',RED='#c93a12',FONT='Overpass,"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';
const icon=d=>`<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TAB={w:['河流',icon('<path d="M3 7c3-3 6 3 9 0s6-3 9 0M3 12.5c3-3 6 3 9 0s6-3 9 0M3 18c3-3 6 3 9 0s6-3 9 0"/>')],
  r:['交通',icon('<rect x="5" y="3" width="14" height="13" rx="3"/><path d="M5 10h14M9 13h.01M15 13h.01M8 16l-3 5M16 16l3 5"/>')],
  t:['步道',icon('<path d="m2.5 19 6.5-12 4 7 2.5-4 6 9z"/>')]},CODE=' wrtb',BUS=['#008716','#006CFF'];
const side=n=>n.replace(/ \((Opp|Utara|Selatan|Barat|Timur)\)$/,''),num=v=>v.toLocaleString('en'),km=v=>(v<10?v:Math.round(v))+' 公里';
const TOL=[0,8,30,110]; // metres that may be lost at each level; far views use fewer points
const grow=(o,b)=>{o[0]=Math.min(o[0],b[0]);o[1]=Math.min(o[1],b[1]);o[2]=Math.max(o[2],b[2]);o[3]=Math.max(o[3],b[3]);return o},none=()=>[1e9,1e9,-1e9,-1e9],meet=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];

/* app: {R, cv, V, size() -> [W,H,D], fly, fit scale, card, uncard, chips, towns, signs() -> [[x,y,half width]], say, wake, changed} */
export function open(app){
  const data={},{R,cv,V}=app,{toS}=R.api,c=el('canvas',{id:'lines'}),g=c.getContext('2d'),go=document.querySelector('#go');
  let load=null,loadB=null,loadR=null,on=null,sel=null,probe=null,rev=0,was='';
  cv.after(c);c.hidden=true;c.setAttribute('aria-hidden','true');
  const bar=el('div',{id:'lay'}),bt={};bar.setAttribute('role','group');bar.setAttribute('aria-label','图层');
  for(const k of'wrt'){const b=bt[k]=el('button',{type:'button',innerHTML:TAB[k][1]+TAB[k][0],onclick:()=>set(on===k||k==='r'&&on==='b'?null:k,true)});b.setAttribute('aria-pressed','false');bar.append(b)}
  document.querySelector('#split').before(bar);

  /* lines as points in the plane of the screen, in metres, y up */
  function line(p,i){const n=p.length/2,q=new Float64Array(n*2),m=new Float64Array(n),bb=none();let x=0,y=0;for(let j=0;j<n;j++){x+=p[j*2];y+=p[j*2+1];const[a,b]=toS(x,y);q[j*2]=a;q[j*2+1]=b;if(j)m[j]=m[j-1]+Math.hypot(a-q[j*2-2],b-q[j*2-1]);grow(bb,[a,b,a,b])}return{i,q,m,len:m[n-1],bb,k:[],d:[]}}
  function line3(p,i){const n=p.length/3,o=[];let x=0,y=0,z=0,a=0,b=0;for(let j=0;j<n;j++){x+=p[j*3];y+=p[j*3+1];z+=p[j*3+2];const v=z*Math.SQRT1_2,k=R.api.toW(0,v),X=x+k[0],Y=y+k[1];o.push(X-a,Y-b);a=X;b=Y}return line(o,i)} // lifted: the place on the ground that looks the same
  function pts(l,z){if(l.k[z])return l.k[z];const q=l.q,n=q.length/2,use=new Uint8Array(n).fill(z&&n>2?0:1);
    if(z&&n>2){use[0]=use[n-1]=1;const st=[[0,n-1]];while(st.length){const[a,b]=st.pop(),x=q[a*2],y=q[a*2+1],dx=q[b*2]-x,dy=q[b*2+1]-y,L=dx*dx+dy*dy;let w=TOL[z]**2,j=0;for(let i=a+1;i<b;i++){const u=q[i*2]-x,v=q[i*2+1]-y,f=L?Math.max(0,Math.min(1,(u*dx+v*dy)/L)):0,e=(u-f*dx)**2+(v-f*dy)**2;if(e>w){w=e;j=i}}if(j){use[j]=1;st.push([a,j],[j,b])}}}
    return l.k[z]=[...use.keys()].filter(i=>use[i])}
  const path=(l,z)=>l.d[z]??=pts(l,z).reduce((p,i)=>(p.lineTo(l.q[i*2],l.q[i*2+1]),p),new Path2D);
  const at=(l,d)=>{let a=0,b=l.m.length-1;while(b-a>1){const m=a+b>>1;l.m[m]>d?b=m:a=m}const f=(d-l.m[a])/(l.m[b]-l.m[a]||1);return[l.q[a*2]+(l.q[b*2]-l.q[a*2])*f,l.q[a*2+1]+(l.q[b*2+1]-l.q[a*2+1])*f]};
  /* lines side by side: how far to the left at distance d (in line widths), easing from one place to the next, and the direction to the left there */
  const ease=(l,d)=>{const T=Math.min(260,l.len/2),f=x=>{const u=Math.max(0,1-x/T);return u*u*(3-2*u)};return l.off+(l.a-l.off)*f(d)+(l.b-l.off)*f(l.len-d)};
  const left=(l,d)=>{const p=at(l,Math.max(0,d-30)),q=at(l,Math.min(l.len,d+30)),x=q[0]-p[0],y=q[1]-p[1],L=Math.hypot(x,y)||1;return[-y/L,x/L]};
  const aside=(l,z,u)=>{const p=new Path2D,T=Math.min(260,l.len/2),ds=pts(l,z).map(i=>l.m[i]);if(l.a!==l.off||l.b!==l.off)for(let i=1;i<=6;i++)ds.push(T*i/6,l.len-T*i/6);for(const d of ds.sort((a,b)=>a-b)){const q=at(l,d),n=left(l,d),o=ease(l,d)*u;p.lineTo(q[0]+n[0]*o,q[1]+n[1]*o)}return p};
  const set3=(o,ls)=>{o.ls=ls;o.bb=ls.reduce((b,l)=>grow(b,l.bb),none());return o},group=(ls,w)=>({ls,w,all:[]});
  function prepR(d){const deep=d.lines.some(l=>l.p[0].length>2),it=d.lines.map(({p,...o},i)=>set3(o,p.map(([off,q,u])=>Object.assign(deep?line3(q,i):line(q,i),{off,a:off,b:off,u:!!u}))));
      for(const o of it)o.ls.forEach((l,i)=>{const n=o.ls[i+1];if(n&&Math.hypot(l.q.at(-2)-n.q[0],l.q.at(-1)-n.q[1])<30)l.b=n.a=(l.off+n.off)/2});
      const at_=d.st.map(([,x,y])=>[x,y]),gaps=at_.map(([x,y],i)=>at_.reduce((m,q,j)=>i===j?m:Math.min(m,Math.hypot(q[0]-x,q[1]-y)),1e9)).sort((a,b)=>a-b),few=at_.length>1?Math.max(.16,Math.min(1,1700/gaps[gaps.length>>1])):1; // few: names of stations show earlier where they are far apart
      const near=(o,p)=>{let w=1e9,h;for(const l of o.ls)for(let i=1;i<l.m.length;i++){const x=l.q[i*2-2],y=l.q[i*2-1],dx=l.q[i*2]-x,dy=l.q[i*2+1]-y,f=Math.max(0,Math.min(1,((p[0]-x)*dx+(p[1]-y)*dy)/(dx*dx+dy*dy||1))),e=Math.hypot(p[0]-x-f*dx,p[1]-y-f*dy);if(e<w){w=e;h=[l,l.m[i-1]+(l.m[i]-l.m[i-1])*f]}}return h};const main=it.some(o=>o.core)?it.filter(o=>o.core):it;return{deep,few,air:(d.air||[]).map(([s,n,x,y,k])=>({s,n,k,p:toS(x,y)})),it,top:it.map((_,i)=>i),st:d.st.map(([n,x,y,l,c,e,b,h])=>{const p=toS(x,y,h||0),v=[0,0];for(const i of l){const h=near(it[i],p);if(!h)continue;const u=left(...h),o=ease(...h)/l.length;v[0]+=u[0]*o;v[1]+=u[1]*o}return{n,l,c,e,p,v,w:[x,y],bus:b||[],jetty:l.every(i=>it[i].f)}}),core:main.length?main.reduce((b,o)=>grow(b,o.bb),none()):null}}
  function prep(d){const D={shade:d.shade};
    const items=(a,f,ls)=>{const by=a.map(()=>[]);for(const l of ls)if(l.i>=0)by[l.i].push(l);return a.map((x,i)=>set3(f(x),by[i]))};
    {const ls=d.w.l.map(([i,p])=>line(p,i)),it=items(d.w.n,([n,k])=>({n,km:k}),ls),cls=[[100,4.2],[40,3.2],[15,2.4],[5,1.7],[0,1.2],[-1,.9]],of=l=>l.i<0?5:cls.findIndex(k=>it[l.i].km>=k[0]);
      D.w={it,top:it.slice(0,14).map((_,i)=>i),g:cls.map((k,j)=>group(ls.filter(l=>of(l)===j),k[1])).filter(u=>u.ls.length).reverse(),lakes:d.w.lakes.map(([n,x,y,a])=>({n,a,p:toS(x,y)}))}}
    {const ls=d.t.l.map(([i,p])=>line(p,i)),it=items(d.t.n,([n,k,lo,hi,ok,pr])=>({n,km:k,lo,hi,ok,pr:pr.length?pr:null}),ls);D.t={it,top:d.t.top,named:group(ls.filter(l=>l.i>=0),2.1),rest:group(ls.filter(l=>l.i<0&&l.len>600),.9),bits:group(ls.filter(l=>l.i<0&&l.len<=600),.9),pk:d.t.peaks.map(([n,x,y,h,about])=>({n,h,about,p:toS(x,y)}))}}
    if(d.b)D.b={it:d.b.map(([n,name,trunk,k])=>({n,s:n,name,trunk,c:BUS[trunk],km:k,ls:[],bb:none()}))};
    return D}
  /* buses: routes, stops, and one line for each road with buses, thicker where more of them pass */
  function prepB(d){const B=data.b,num=o=>parseInt(o.n.replace(/\D+/,''))||9999;
    B.it.forEach((o,i)=>{const[,,,,wk,we,stops,ls,f,q,cut]=d.r[i];Object.assign(o,{t:[wk,we],stops,f,cut:!!cut,at:q.reduce((a,_,j)=>(j%2||a.push(toS(q[j],q[j+1])),a),[]),change:data.r.st.map((s,j)=>s.bus.includes(i)?j:-1).filter(j=>j>=0)});set3(o,ls.map(p=>line(p,i)))});
    B.st=d.s.map(([n,x,y,code])=>({n,code,p:toS(x,y),r:[]}));B.it.forEach((o,i)=>{for(const j of new Set(o.stops.flat()))B.st[j].r.push(i)});for(const o of B.st)o.r.sort((a,b)=>B.it[b].trunk-B.it[a].trunk||num(B.it[a])-num(B.it[b]));
    const gap=(a,b)=>Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1]);
    for(const[i,o]of B.it.entries()){const q=o.stops[0].map(j=>B.st[j]),n=q.length,a=q[0],cut=d.r[i][10];o.ends=[];if(!n)continue;let e=n-1;if(o.stops.length<2&&gap(a,q[e])<800){e=n>>1;for(let j=Math.ceil(n*.38);j<n*.62;j++)if(gap(a,q[j])>gap(a,q[e]))e=j}o.ends=[...new Set([o.stops[0][0],o.stops[0][e]])];
      if(cut)o.ends=cut;
      const at=new Map(o.change.map(j=>{const s=data.r.st[j];let m=q.findIndex(t=>gap(t,s)<260);if(m<0)m=n;return[j,m]}));o.change.sort((a,b)=>at.get(a)-at.get(b))}
    const by=[];for(const[k,p]of d.net)(by[k]??=[]).push(line(p,-1));const w=[1,1.5,2.2,3.1,4.2,5.4];B.g=by.map((ls,k)=>ls&&Object.assign(group(ls,w[k>>1]),{c:BUS[k%2],k})).filter(Boolean).sort((a,b)=>(a.k>>1)-(b.k>>1)||a.k-b.k);
    B.order=B.it.map((_,i)=>i).sort((a,b)=>B.it[b].f-B.it[a].f);B.top=B.order.slice(0,16);B.day=d.day;B.at=d.at||'';B.two=B.it.some(o=>!o.trunk);
    const q=i=>B.st.map(o=>o.p[i]).sort((a,b)=>a-b),mid=(a,f)=>a[Math.round((a.length-1)*f)],X=q(0),Y=q(1);B.core=B.two?data.r.core:[mid(X,.06),mid(Y,.06),mid(X,.94),mid(Y,.94)];B.ok=true}
  const json=f=>fetch(R.data+'/'+f).then(r=>r.ok?r.json():Promise.reject(Error(f+' '+r.status)));
  const getR=()=>loadR??=json('rail.json').then(d=>{data.r=prepR(d);c.hidden=false;rev++;app.wake()}).catch(e=>{loadR=null;throw e});
  const get=()=>load??=Promise.all([json('lines.json'),new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>no(Error('shade.webp'));i.src=R.data+'/shade.webp'}),getR()])
    .then(([d,im])=>Object.assign(data,prep(d),{im})).catch(e=>{load=null;throw e});
  const getB=()=>loadB??=get().then(()=>json('bus.json')).then(prepB).catch(e=>{loadB=null;throw e});
  const ready=k=>k==='b'?data.b?.ok:!!data.w;

  /* switching */
  async function set(k,user){if(k==='r'&&R.meta.bus){if(!data.r)await getR().catch(()=>{});if(data.r&&!data.r.it.length)k='b'}if(k===on&&(k===null||ready(k)))return;on=k;sel=probe=null;app.uncard();for(const q in bt)bt[q].setAttribute('aria-pressed',q===k||q==='r'&&k==='b');for(const b of go.querySelectorAll('.seg button'))b.setAttribute('aria-pressed',b.dataset.k===k);
    if(!k){c.hidden=!data.r;app.chips()}else{if(!ready(k)){bar.classList.add('wait');try{await(k==='b'?getB():get())}catch(e){console.error(e);if(on===k){set(null);app.say('资料没载入，请再按一次')}return}finally{bar.classList.remove('wait')}if(on!==k)return}
      c.hidden=false;chips();if(user){look();if(k==='b')app.card('巴士',`${data.b.it.length} 条路线。${data.b.two?'蓝色是干线，绿色是接驳车站的支线。':data.b.at?`公开资料里只有 ${data.b.at} 一带的巴士。`:''}线越粗，巴士越多。点一条路或一个站，看有哪些巴士。`)}}
    rev++;app.wake();app.changed()}
  let first=true;function look(){ // go where there is something to see: the whole network when a layer is opened for the first time and little of it is in view
    const[W,H]=app.size(),s=V.s,b=[V.x-W/2/s,V.y-H/2/s,V.x+W/2/s,V.y+H/2/s];
    if(on==='r'||on==='b'){const c=on==='b'?data.b.core:data.r.core||data.b.core,f=fit(c),n=data[on].st.filter(o=>o.p[0]>b[0]&&o.p[0]<b[2]&&o.p[1]>b[1]&&o.p[1]<b[3]).length,part=Math.max(0,Math.min(b[2],c[2])-Math.max(b[0],c[0]))*Math.max(0,Math.min(b[3],c[3])-Math.max(b[1],c[1]))/((c[2]-c[0])*(c[3]-c[1])||1);
      if(s<f.s*.8||n<(first?3:1)||s<.05&&part<.85)app.move(f);first=false}
    else if(!data[on].it.some(o=>o.ls.some(l=>meet(l.bb,b)))){const c=[1e9,1e9,-1e9,-1e9];for(const o of data[on].it)for(const{bb:q}of o.ls){c[0]=Math.min(c[0],q[0]);c[1]=Math.min(c[1],q[1]);c[2]=Math.max(c[2],q[2]);c[3]=Math.max(c[3],q[3])}app.move(fit(c))}}
  function fit(bb,big){const[W,H]=app.size(),m=W<700,q=big?document.querySelector('#card').getBoundingClientRect():0,t=m?170:140,b=m?big?H-q.top+28:150:110,l=m?14:big?q.right+34:40,r=m?72:150,s=app.clamp(Math.min(.9,(W-l-r)/(bb[2]-bb[0]||1),(H-t-b)/(bb[3]-bb[1]||1)));return{x:(bb[0]+bb[2])/2-(l-r)/2/s,y:(bb[1]+bb[3])/2+(t-b)/2/s,s}}
  const seg=()=>{const s=el('div',{className:'seg'},...[['r','轨道'],['b','巴士']].map(([k,t])=>{const b=el('button',{type:'button',textContent:t,onclick:()=>set(k,true)});b.dataset.k=k;b.setAttribute('aria-pressed',on===k);return b}));s.setAttribute('role','group');s.setAttribute('aria-label','轨道或巴士');return s};
  let here='',late=0; // the buses offered at the top are those that run where the map is
  const nearby=()=>{if(on!=='b'||sel||!data.b.ok)return;const[W,H]=app.size(),s=V.s,b=[V.x-W/2/s,V.y-H/2/s,V.x+W/2/s,V.y+H/2/s],n=new Set;for(const o of data.b.st)if(o.p[0]>b[0]&&o.p[0]<b[2]&&o.p[1]>b[1]&&o.p[1]<b[3])for(const i of o.r)n.add(i);data.b.top=data.b.order.filter(i=>n.has(i)).slice(0,16);if(data.b.top.join()!==here)chips()};
  function chips(){const top=data[on].top;if(on==='b')here=top.join();go.replaceChildren(...(data.b&&data.r.it.length&&(on==='r'||on==='b')?[seg()]:[]),...top.map(i=>{const o=data[on].it[i],b=el('button',{type:'button',className:'it',onclick:()=>sel?.k===on&&sel.i===i?pick(null):pick(on,i)},...(o.c?[el('i')]:[]),o.n,...(o.c?[]:[el('small',{textContent:km(o.km)})]));if(on==='b')b.title=o.name;if(o.c)b.firstChild.style.background=o.c;b.dataset.i=i;b.setAttribute('aria-pressed','false');return b}));go.scrollLeft=0}
  const mark=()=>{for(const b of go.querySelectorAll('.it'))b.setAttribute('aria-pressed',sel?.k===on&&+b.dataset.i===sel.i)};
  const every=(a,b)=>{const h=v=>Math.round(v/30)/2,far=b>=90,A=far&&a>=60?h(a):a,B=far?h(b):b;return A===B?`约每 ${B} ${far?'小时':'分钟'}一班`:`每 ${A}${far&&a<60?' 分钟':''} 到 ${B} ${far?'小时':'分钟'}一班`};
  const HOME={s:'r',p:'t',h:'b',x:'b'},times=t=>{const box=el('div',{className:'tm'});['平日','周末'].forEach((d,i)=>{const v=t[i];box.append(el('span',{textContent:d}),el('span',{},...(v?[el('i',{textContent:v[0]===v[1]?`${v[0]}，只有一班`:`${v[0]} 到 ${v[1]}${v[3]?'，':''}`}),...(v[3]?[el('i',{textContent:every(v[2],v[3])})]:[])]:['没有班次'])))});return box};
  const hour=t=>+t.split(':')[0],some=l=>l.length>6?`${l[0]} 到 ${hour(l.at(-1))<5&&hour(l.at(-1))>0?'次日 ':''}${l.at(-1)}，${l.length}\u00a0班`:l.join('、'),rows=o=>{const box=el('div',{className:'tm to'});for(const[to,a,b]of o.d)box.append(el('span',{textContent:to}),el('span',{},...(b?[a,b].map((l,i)=>el('i',{textContent:(i?'周末 ':'平日 ')+(l.length?some(l):'没有班次')})):[el('i',{textContent:some(a)})])));return box};
  const more=o=>o.t||o.d||o.x?el('div',{},...(o.at?[el('p',{className:'ch',textContent:`在 ${o.at} 的班次`})]:o.d?[el('p',{className:'ch',textContent:'班次'})]:[]),...(o.t?[times(o.t)]:[]),...(o.d?[rows(o)]:[]),...(o.x?[el('p',{className:'ch',textContent:o.x})]:[])):null;
  const pills=l=>el('div',{className:'bs'},...l.map(i=>{const o=data.b.it[i],b=el('button',{type:'button',textContent:o.n,title:o.name,onclick:()=>pick('b',i)});b.style.background=o.c;return b}));
  async function pick(k,i,still){ // k: w r t b a line, s a station, p a peak, h a bus stop, x the buses on a road (i: [routes, place])
    const v=HOME[k]||k,calm=k==='s'&&!on;if(calm){await get().catch(()=>{});if(on)return}else if(k&&(on!==v||!ready(v))&&!(k==='s'&&on==='b'))await set(v);if(k&&!calm&&(on!==v&&on!=='b'||!ready(v)))return;
    sel=k?{k,i}:null;probe=null;rev++;mark();app.wake();if(!k){app.uncard();nearby();return}
    if(k==='s'){const o=data.r.st[i];app.card(o.n,[o.jetty?'码头':'车站',o.c.split(' ').join('、')].filter(Boolean).join('，'),el('div',{className:'ln'},...o.l.map(j=>{const t=data.r.it[j],b=el('button',{type:'button',onclick:()=>pick('r',j)},el('i'),t.n);b.firstChild.style.background=t.c;return b}),...(o.bus.length&&data.b?[el('p',{textContent:'附近的巴士'}),pills(o.bus)]:[])));if(!still)app.move({x:o.p[0],y:o.p[1],s:.35});return}
    if(k==='h'){const o=data.b.st[i];app.card(o.n,`巴士站${o.code?` ${o.code}`:''}，停 ${o.r.length} 条巴士`,pills(o.r));if(!still)app.move({x:o.p[0],y:o.p[1],s:.5});return}
    if(k==='x'){app.card(`这条路有 ${i[0].length} 条巴士`,'点一个号码看路线',pills(i[0]));return}
    if(k==='b'){const o=data.b.it[i],n=new Set(o.stops.flat()).size,c=[...new Set(o.change.map(j=>data.r.st[j].n))];app.card(`${o.n}　${o.name}`,`${data.b.two?o.trunk?'巴士干线':'巴士支线':'巴士'}，${o.stops.length>1?'单程':'来回'}约 ${km(o.km)}，${o.cut?`这张地图里有 ${n} 个站`:`${n} 个站`}`,el('div',{},times(o.t),...(c.length?[el('p',{className:'ch',textContent:`可以换轨道的站：${c.slice(0,8).join('、')}${c.length>8?`，共 ${c.length} 个`:''}`})]:[])));if(!still)app.move(fit(o.bb,true));return}
    if(k==='p'){const o=data.t.pk[i];app.card(o.n,`山峰，海拔${o.about?'约':''} ${num(o.h)} 米`);if(!still)app.move({x:o.p[0],y:o.p[1],s:.08});return}
    const o=data[k].it[i];app.card(o.n,k==='w'?`河流，在这张地图里约 ${km(o.km)}`:k==='r'?o.f?`渡轮，航程约 ${km(o.km)}`:o.all?`${o.st} 个站，全长约 ${km(o.km)}`:`这张地图里有 ${o.st} 个站`:`步道，约 ${km(o.km)}，海拔约 ${o.lo===o.hi?o.lo:`${num(o.lo)} 到 ${num(o.hi)}`} 米`,o.pr?profile(o):k==='r'?more(o):null);
    if(!still)app.move(fit(o.bb,!!(o.pr||o.t||o.d||o.x)))}

  /* how a trail climbs: height along the way, and the same spot on the map */
  function profile(o){const[len,h,xy]=o.pr,W=app.size()[0]<700?210:300,ten=v=>num(Math.round(v/10)*10),H=58,T=16,lo=Math.min(...h),hi=Math.max(...h),span=Math.max(hi-lo,60),n=h.length-1,X=i=>2+i/n*(W-4),Y=v=>H-1-(v-lo)/span*(H-T-3),top=h.indexOf(hi);
    const d=h.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(''),end=X(top)<60?'start':X(top)>W-60?'end':'middle',say=t=>out.textContent=t,rest='在图上左右滑，看走到哪里有多高';
    const box=el('div',{className:'prof',innerHTML:`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="沿路的高低：从 ${h[0]} 米开始，最高 ${hi} 米，到终点 ${h[n]} 米"><path d="${d}L${W-2} ${H}L2 ${H}Z" fill="${RED}" fill-opacity=".14"/><path d="${d}" fill="none" stroke="${RED}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M0 ${H-.5}H${W}" stroke="#aab5b0"/><text x="${X(top)}" y="${Y(hi)-5}" text-anchor="${end}">${ten(hi)} 米</text><g hidden><path d="M0 ${T-6}V${H}" stroke="${INK}"/><circle r="4.5" fill="${RED}" stroke="#fff" stroke-width="2"/></g></svg>`}),out=el('p',{textContent:rest});box.append(out);
    const svg=box.firstChild,cur=svg.querySelector('g');cur.style.display='none';let x=0,y=0;const way=h.map((_,i)=>{x+=xy[i*2];y+=xy[i*2+1];return toS(x,y)});
    const move=e=>{const r=svg.getBoundingClientRect(),i=Math.max(0,Math.min(n,Math.round(((e.clientX-r.left)/r.width*W-2)/(W-4)*n)));cur.style.display='';cur.setAttribute('transform',`translate(${X(i)} 0)`);cur.lastChild.setAttribute('cy',Y(h[i]));say(`${(len*i/n).toFixed(1)} 公里处，海拔约 ${ten(h[i])} 米`);probe=way[i];rev++;app.wake()};
    svg.addEventListener('pointerdown',e=>{svg.setPointerCapture(e.pointerId);move(e)});svg.addEventListener('pointermove',move);svg.addEventListener('pointerleave',e=>{if(e.pointerType==='touch')return;cur.style.display='none';say(rest);probe=null;rev++;app.wake()});return box}

  /* drawing; k: canvas pixels for one CSS pixel, ui: on the page, where the bars take room */
  const wide=new Map(),size=(g,t,f)=>{const k=f+t;if(!wide.has(k)){g.font=f;wide.set(k,g.measureText(t).width)}return wide.get(k)};
  const PLANE=new Path2D('M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z');
  function plane(g,o,x,y,f,tw){g.beginPath();g.roundRect(x-tw/2,y-13,tw,26,6);g.fillStyle='#ffc800';g.fill();g.lineWidth=2;g.strokeStyle=INK;g.stroke();g.fillStyle=INK;g.save();g.translate(x-tw/2+6,y-9);g.scale(.75,.75);g.fill(PLANE);g.restore();g.font=f;g.textAlign='left';g.textBaseline='middle';g.fillText(o.s,x-tw/2+27,y+1)}
  function paint(g,k,ui){const calm=!(on&&ready(on)),on_=calm?'r':on;if(calm&&!data.r)return;const[W,H]=app.size(),s=V.s,b=[V.x-W/2/s,V.y-H/2/s,V.x+W/2/s,V.y+H/2/s],z=TOL.reduce((a,t,i)=>t*s<.5?i:a,0),near=Math.max(0,Math.min(1,Math.log2(s/.05)/4));
    const css=()=>g.setTransform(k,0,0,k,0,0),world=()=>g.setTransform(k*s,0,0,-k*s,k*(W/2-V.x*s),k*(H/2+V.y*s)),X=p=>(p[0]-V.x)*s+W/2,Y=p=>H/2-(p[1]-V.y)*s;
    const stroke=(u,w,col,a=1)=>{g.lineWidth=w/s;g.strokeStyle=col;g.globalAlpha=a;if(z>1)g.stroke(u.all[z]??=u.ls.reduce((p,l)=>(p.addPath(path(l,z)),p),new Path2D));else for(const l of u.ls)if(meet(l.bb,b))g.stroke(path(l,z))};
    g.save();css();g.lineJoin=g.lineCap='round';if(!calm){g.fillStyle='#f3efe5';g.globalAlpha={w:.6,r:.7,t:.42,b:.7}[on_]*(1-near*.6)*(on_==='r'&&data.r.deep?1-Math.max(0,Math.min(1,(s-.34)/.3))*.6:1);g.fillRect(0,0,W,H)}
    if(on_==='w'||on_==='t'){const[t,,h]=data.shade,[a,q]=toS(1,0),[e,f]=toS(0,1);g.globalAlpha=(on_==='t'?1:.6)*(1-near*.7);g.setTransform(k*s*a*t,-k*s*q*t,-k*s*e*t,k*s*f*t,k*(s*((h-.5)*t*e-.5*t*a-V.x)+W/2),k*(H/2-s*((h-.5)*t*f-.5*t*q-V.y)));g.drawImage(data.im,0,0)}
    world();const names=[],zf=Math.min(2.3,Math.max(.85,(s/.006)**.3)),one=sel&&'wrtb'.includes(sel.k)?data[on_].it[sel.i]:null,dim=one?.28:1;
    if(on_==='w'){for(const u of data.w.g)stroke(u,u.w*zf+2,'#fff',.6*dim);for(const u of data.w.g)stroke(u,u.w*zf,BLUE,dim*.92);
      if(one){stroke(set3({all:[]},one.ls),4.2*zf+5,'#fff');stroke(set3({all:[]},one.ls),4.2*zf,'#0b5f9c')}}
    if(on_==='t'){g.setLineDash(z<2?[5/s,3.5/s]:[]);for(const u of[data.t.rest,...(s>.03?[data.t.bits]:[])])stroke(u,z<2?1.5:.9,RED,(z<2?.75:.5)*dim);g.setLineDash([]);stroke(data.t.named,2.1*zf+2.2,'#fff',.85*dim);stroke(data.t.named,2.1*zf,RED,dim);
      if(one){stroke(set3({all:[]},one.ls),3.4*zf+4,'#fff');stroke(set3({all:[]},one.ls),3.4*zf,RED)}}
    const w=Math.min(calm?5:7,Math.max(2.4,2.4*(s/.006)**.36));
    if(on_==='r'){const u=(w+.8)/s,all=data.r.it.flatMap(o=>o.ls.filter(l=>meet(l.bb,b)).map(l=>[o,l,l.off||l.a||l.b?aside(l,z,u):path(l,z)]));
      const deep=data.r.deep,gone=deep?Math.max(0,Math.min(1,(s-.34)/.3)):0,over=calm?1-gone:1-gone*.86,dash=deep&&s>.1,base=calm?deep?1:1-near*.3:dim;
      for(const[a,col]of[[2.6,'#fff'],[1,'#14231e55'],[0,'']])for(const[o,l,p]of all){const under=dash&&l.u;if(o===one||under&&a===1)continue;const v=base*(under?1-gone*.25:over);if(v<.01)continue;g.globalAlpha=v;g.lineWidth=(o.f?w*.62+a*.7:w+a)/s;g.strokeStyle=col||o.c;const cut=under&&!a||o.f&&a!==1;if(o.f&&a===1)continue;if(cut){g.lineCap='butt';g.setLineDash(o.f?[8/s,5/s]:[10/s,6/s])}g.stroke(p);if(cut){g.lineCap='round';g.setLineDash([])}}
      g.globalAlpha=1;if(one)for(const[a,col]of[[5,'#fff'],[1.4,INK],[0,one.c]])for(const[o,,p]of all)if(o===one){g.lineWidth=(w*1.35+a)/s;g.strokeStyle=col;if(o.f&&!a){g.lineCap='butt';g.setLineDash([12/s,6/s])}g.stroke(p);g.lineCap='round';g.setLineDash([])}}
    if(on_==='b'){for(const o of data.r.it){if(o.f)continue;for(const[a,col]of[[2,'#fff'],[0,'#7b8783']]){g.lineWidth=(w*.45+a)/s;g.strokeStyle=col;g.globalAlpha=.8*dim;for(const l of o.ls)if(meet(l.bb,b))g.stroke(path(l,z))}}
      const d=one?.2:1;for(const u of data.b.g)stroke(u,u.w*zf+1.8,'#fff',.75*d);for(const u of data.b.g)stroke(u,u.w*zf,u.c,d);
      g.globalAlpha=1;if(one)for(const[a,col]of[[5,'#fff'],[1.4,INK],[0,one.c]]){g.lineWidth=(3.6*zf+a)/s;g.strokeStyle=col;for(const l of one.ls)if(meet(l.bb,b))g.stroke(path(l,z))}}
    css();g.globalAlpha=1;

    /* names: the important ones first, each only where there is room */
    const taken=[],room=(x,y,tw,h,a=0,keep=true)=>{const n=Math.max(1,Math.ceil(tw/h)),o=[];for(let i=0;i<n;i++){const t=(i+.5)/n-.5;o.push([x+Math.cos(a)*t*tw,y+Math.sin(a)*t*tw,h*.62])}
      if(o.some(p=>p[0]<6||p[0]>W-6||p[1]<8||p[1]>H-8||ui&&(p[1]<app.top()||p[0]>W-(W<700?64:140)&&p[1]>H-400)||taken.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<q[2]+p[2])))return false;if(keep)taken.push(...o);return true};
    if(calm&&ui)for(const[x,y,h]of app.signs())for(let i=-h+8;i<=h-8;i+=12)taken.push([x+i,y,15]);
    const text=(t,x,y,f,col,a=0,al='center',halo=3.6)=>{g.save();g.translate(x,y);g.rotate(a);g.font=f;g.textAlign=al;g.textBaseline='middle';g.lineWidth=halo;g.strokeStyle='#fffffff0';g.strokeText(t,0,0);g.fillStyle=col;g.fillText(t,0,0);g.restore()};
    const along=(o,f,h,col,only)=>{const tw=size(g,o.n,f),st=2**(Math.floor(Math.log2(s)*2)/2);let n=0;for(const l of [...o.ls].sort((a,b)=>b.len-a.len)){if(l.len*s<tw*1.08||!meet(l.bb,b))continue;const m=Math.max(1,Math.floor(l.len*st/560));
        spot:for(let i=0;i<m;i++)for(const d of[0,.16,-.16,.32,-.32]){const c=(i+.5+d)/m*l.len;let p,q,dx,dy,r=tw/2/s,far=0,mid=0;for(let j=0;j<7;j++,r*=1.18){if(c-r<0||c+r>l.len)break;p=at(l,c-r);q=at(l,c+r);dx=(q[0]-p[0])*s;dy=-(q[1]-p[1])*s;if(Math.hypot(dx,dy)>=tw*.95){far=1;break}}if(!far)continue;
          const L=Math.hypot(dx,dy);far=0;for(let j=1;j<14;j++){const e=at(l,c-r+2*r*j/14),v=((e[0]-p[0])*s*-dy+-(e[1]-p[1])*s*dx)/L;far=Math.max(far,Math.abs(v));mid+=v/13}if(far>h*1.5)continue;const x=(X(p)+X(q))/2-dy/L*mid,y=(Y(p)+Y(q))/2+dx/L*mid;let a=Math.atan2(dy,dx);if(a>Math.PI/2)a-=Math.PI;if(a<-Math.PI/2)a+=Math.PI;if(!room(x,y,tw+10,h,a))continue;names.push([o.n,x,y,f,col,a]);n++;break spot}
        if(only&&n)return n}return n};
    const F=(n,w=600,i='')=>`${i}${w} ${n}px ${FONT}`,dot=(p,m=0)=>p[0]>b[0]-m&&p[0]<b[2]+m&&p[1]>b[1]-m&&p[1]<b[3]+m;
    if(on_==='w'){if(one)along(one,F(17,800,'italic '),17,'#0b4d80');const n=s<.012?26:s<.05?70:1e3;data.w.it.slice(0,n).forEach((o,i)=>{if(o!==one&&!one)along(o,F(i<4?16:i<16?14:13,600,'italic '),i<4?16:14,'#0e5b8d',s<.03)});
      for(const o of data.w.lakes)if(dot(o.p)&&Math.sqrt(o.a)*1000*s>26&&!one){const f=F(13,600,'italic '),tw=size(g,o.n,f);if(room(X(o.p),Y(o.p),tw+8,14))names.push([o.n,X(o.p),Y(o.p),f,'#0e5b8d',0])}}
    if(on_==='t'){const tri=(x,y,r)=>{g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r*.95,y+r*.7);g.lineTo(x-r*.95,y+r*.7);g.closePath();g.lineWidth=3;g.strokeStyle='#fff';g.stroke();g.fillStyle='#3b2c1e';g.fill()};
      if(one)along(one,F(15,800),16,'#8f2508',true)||names.push([one.n,X([(one.bb[0]+one.bb[2])/2]),Y([0,one.bb[3]])-14,F(15,800),'#8f2508',0]);
      data.t.pk.forEach((o,i)=>{const hot=sel?.k==='p'&&sel.i===i;if(!dot(o.p)||one&&s<.02)return;const x=X(o.p),y=Y(o.p),f=F(13),t=`${o.n} ${num(o.h)} m`,tw=size(g,t,f);if(s<.012&&o.h<700&&!hot)return;if(room(x,y,14,12)){tri(x,y,hot?8:5.5);if(hot){g.lineWidth=3;g.strokeStyle='#ffc800';g.beginPath();g.arc(x,y,14,0,7);g.stroke()}if(room(x+16+tw/2,y,tw,14))names.push([t,x+13,y,f,'#3b2c1e',0,'left']);else if(room(x,y+18,tw,14))names.push([t,x,y+18,f,'#3b2c1e',0])}});
      if(!one)for(const o of data.t.it)if(o.ok&&meet(o.bb,b)&&(o.bb[2]-o.bb[0]+o.bb[3]-o.bb[1])*s>70)along(o,F(13),14,'#8f2508',true)}
    if(on_==='r'||on_==='b')for(const o of data.r.air){if(!o.k&&s<.012||s>.7||!dot(o.p))continue;const f=F(14,800),tw=size(g,o.s,f)+34,x=X(o.p),y=Y(o.p);for(const d of[0,-26,26,-52,52])if(room(x,y+d,tw+4,24)){names.push([{air:1,...o},x,y+d,f,tw]);break}}
    if(on_==='r'){const big=o=>o.l.length>1,only=one?data.r.it.indexOf(one):-1,few=calm?Math.sqrt(data.r.few):data.r.few,st=data.r.st.map((o,i)=>[o,i]).filter(([o])=>dot(o.p,20/s)),r=w*.5+1.7;
      for(const[o]of st)o.q=[o.p[0]+o.v[0]*(w+.8)/s,o.p[1]+o.v[1]*(w+.8)/s];
      if(s>(calm?.02:.011)*few||one)for(const[o,i]of st){const x=X(o.q),y=Y(o.q),mine=only<0||o.l.includes(only),q=big(o)?r+1.6:r;if(!mine&&one)continue;taken.push([x,y,q]);g.beginPath();g.arc(x,y,q,0,7);g.fillStyle='#fff';g.fill();g.lineWidth=big(o)?2.4:1.8;g.strokeStyle=INK;g.stroke();if(sel?.k==='s'&&sel.i===i){g.beginPath();g.arc(x,y,q+6,0,7);g.lineWidth=4;g.strokeStyle='#ffc800';g.stroke();g.lineWidth=1.4;g.strokeStyle=INK;g.beginPath();g.arc(x,y,q+8.6,0,7);g.stroke()}}
      const tag=o=>{const f=F(13),tw=size(g,o.s,f)+14;for(const l of o.ls)for(const e of[0,1]){const p=at(l,e?l.len:0),q=at(l,e?l.len-900:900);if(!dot(p)||l.len<2e3)continue;const dx=(p[0]-q[0]),dy=-(p[1]-q[1]),L=Math.hypot(dx,dy)||1,x=X(p)+dx/L*(tw/2+r+9),y=Y(p)+dy/L*(r+17);if(room(x,y,tw+4,20)){names.push([o,x,y,f,tw]);return}}
        for(const l of [...o.ls].sort((a,b)=>b.len-a.len).slice(0,1))for(let i=0;i<30;i++){const p=at(l,l.len*(.5+(i%2?1:-1)*Math.ceil(i/2)/31));if(!dot(p))continue;const x=X(p),y=Y(p);if(!room(x,y,tw+8,20))continue;names.push([o,x,y,f,tw]);return}};
      /* close by: the name of the line beside its track, again and again along the way */
      const sign=(o,i)=>{const f=F(13),tw=size(g,o.s,f)+14,gap=980/2**(Math.round(Math.log2(s)*2)/2);for(const l of o.ls)if(meet(l.bb,b))for(let c=gap*(i*.37%1);c<l.len+gap;c+=gap)spot:for(const m of[0,.2,-.2,.4,-.4]){const d=c+m*gap;if(d<0||d>l.len)continue;const p=at(l,d);if(!dot(p))continue;const v=left(l,d),e=Math.abs(v[0])*tw/2+Math.abs(v[1])*10+7+6*s;for(const t of v[1]<0?[-1,1]:[1,-1]){const x=X(p)+v[0]*t*e,y=Y(p)-v[1]*t*e;if(names.some(q=>q[0].s===o.s&&Math.hypot(q[1]-x,q[2]-y)<460))continue;if(room(x,y,tw+8,20)){names.push([o,x,y,f,tw]);break spot}}}};
      const label=(o,i)=>{const hot=sel?.k==='s'&&sel.i===i,f=F((hot?15:big(o)?14:13)+near*2.5|0,hot||big(o)||near>.5?800:600),tw=size(g,o.n,f),x=X(o.q??=o.p),y=Y(o.q),q=r+(big(o)?8:6);for(const[cx,cy,al,ax]of[[x+q+tw/2,y,'left',x+q],[x-q-tw/2,y,'right',x-q],[x,y-q-6,'center',x],[x,y+q+7,'center',x]])if(room(cx,cy,tw,14)){names.push([o.n,ax,cy,f,INK,0,al]);return}};
      if(sel?.k==='s')label(data.r.st[sel.i],sel.i);if(!one&&s>(calm?.003:.008)){if(s>.5&&data.r.deep)data.r.it.forEach(sign);else if(!(calm&&s>.5))data.r.it.forEach(tag)}
      if(s>(calm?.026:.013)*few||one)for(const[o,i]of st)if((big(o)||o.e)&&(only<0||o.l.includes(only))&&!(sel?.k==='s'&&sel.i===i))label(o,i);if(s>(calm?.06:.024)*few||one)for(const[o,i]of st)if(!big(o)&&!o.e&&(only<0||o.l.includes(only))&&!(sel?.k==='s'&&sel.i===i))label(o,i)}
    if(on_==='b'){const B=data.b,ring=(x,y,r,w,f='#fff')=>{g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=f;g.fill();g.lineWidth=w;g.strokeStyle=INK;g.stroke()},hot=(x,y,r)=>{g.beginPath();g.arc(x,y,r+5,0,7);g.lineWidth=4;g.strokeStyle='#ffc800';g.stroke();g.lineWidth=1.4;g.strokeStyle=INK;g.beginPath();g.arc(x,y,r+7.6,0,7);g.stroke()};
      const label=(t,x,y,q,f,col=INK)=>{const tw=size(g,t,f);for(const[cx,cy,al,ax]of[[x+q+tw/2,y,'left',x+q],[x-q-tw/2,y,'right',x-q],[x,y-q-6,'center',x],[x,y+q+7,'center',x]])if(room(cx,cy,tw,14)){names.push([t,ax,cy,f,col,0,al]);return true}return false};
      const badge=(o,p)=>{const f=F(13,800),tw=size(g,o.s,f)+12,x=X(p),y=Y(p);if(!dot(p)||!room(x,y,tw+4,20))return false;names.push([o,x,y,f,tw]);return true};
      /* stops of the route, or all of them close by */
      const show=one?new Set(one.stops.flat()):null,r=Math.min(5,2.2+near*3),ends=one?.ends??[];
      const st=[];if(one?s>.018:s>.07)for(const j of show??B.st.keys()){const o=B.st[j];if(dot(o.p,20/s))st.push(j)}
      if(sel?.k==='h'&&!st.includes(sel.i))st.push(sel.i);
      for(const j of st){const o=B.st[j],x=X(o.p),y=Y(o.p);if(ends.includes(j))continue;ring(x,y,r,1.5);if(sel?.k==='h'&&sel.i===j)hot(x,y,r);if(s>.2&&!one)taken.push([x,y,r])}
      /* stations: where to change */
      const big=o=>o.l.length>1||o.e,join=one?new Set(one.change):null,sta=s>.011?data.r.st.filter((o,i)=>dot(o.p)&&(!join||join.has(i))):[],sq=join?r+1.5:r*.8+.6;
      for(const o of sta){const x=X(o.p),y=Y(o.p);g.beginPath();g.rect(x-sq,y-sq,sq*2,sq*2);g.fillStyle='#fff';g.fill();g.lineWidth=2;g.strokeStyle=join?INK:'#4b5b55';g.stroke();taken.push([x,y,sq])}
      if(sel?.k==='s'){const o=data.r.st[sel.i];hot(X(o.p),Y(o.p),sq+1)}
      if(sel?.k==='x'){const x=X(sel.i[1]),y=Y(sel.i[1]);hot(x,y,4);taken.push([x,y,12])}
      for(const j of ends){const p=B.st[j].p;if(!dot(p))continue;ring(X(p),Y(p),r+3,2.6,one.c);taken.push([X(p),Y(p),r+4])}
      for(const j of ends)if(dot(B.st[j].p))label(side(B.st[j].n),X(B.st[j].p),Y(B.st[j].p),r+10,F(15,800));
      if(sel?.k==='h'){const o=B.st[sel.i];label(o.n,X(o.p),Y(o.p),r+14,F(15,800))}
      for(const o of sta)if(join||s>(big(o)?.02:.045)||sel?.k==='s'&&data.r.st[sel.i]===o)label(o.n,X(o.p),Y(o.p),sq+6,F(13,join?800:600),join?INK:'#3b4a44');
      /* numbers on the roads */
      const seen=o=>{const v=[];for(const l of o.ls)for(let j=0;j<l.m.length;j+=2)if(dot([l.q[j*2],l.q[j*2+1]],-30/s))v.push([l.q[j*2],l.q[j*2+1]]);return v.length>1?[.5,.3,.7,.15,.85].map(q=>v[v.length*q|0]):[]};
      if(one){const put=[];for(const p of[...one.at,...seen(one)])if(put.length<3&&put.every(q=>Math.hypot(p[0]-q[0],p[1]-q[1])*s>220)&&badge(one,p))put.push(p);for(const j of st)if(!ends.includes(j))taken.push([X(B.st[j].p),Y(B.st[j].p),r])}
      else{const max=s<.012?14:s<.03?34:60;let n=0;for(const i of B.order){if(n>=max)break;const o=B.it[i];if(!meet(o.bb,b)||sel?.k==='h'&&!B.st[sel.i].r.includes(i))continue;if(o.at.some(p=>badge(o,p))){n++;continue}if(s>.05&&seen(o).some(p=>badge(o,p)))n++}}
      if(s>(one?.05:.28)&&(!sel||one||sel.k!=='x')){const had=new Map(ends.map(j=>[side(B.st[j].n),B.st[j].p]));for(const j of st){if(ends.includes(j)||sel?.k==='h'&&sel.i===j)continue;const o=B.st[j],t=side(o.n),q=had.get(t);if(q&&Math.hypot(q[0]-o.p[0],q[1]-o.p[1])*s<150)continue;if(label(t,X(o.p),Y(o.p),r+6,F(12+near|0,600)))had.set(t,o.p)}}}
    if(s<.35&&!calm){const want=s>.12?3:5,f=F(12);let n=0;for(const t of app.towns()){if(t.w<want)continue;const p=toS(t.x,t.y);if(!dot(p))continue;const m=t.n.replace(/^(Majlis (Perbandaran|Bandaraya|Daerah)|Bandaraya) /,'');if(names.some(a=>a[0]===m))continue;if(room(X(p),Y(p),size(g,m,f)+6,14)){names.push([m,X(p),Y(p),f,'#5a6762',0]);if(++n>18)break}}}
    for(const a of names)if(typeof a[0]==='string')text(...a);else if(a[0].air)plane(g,...a);else{const[o,x,y,f,tw]=a,dark=/^#(ff|f0|8c|27|e08)/.test(o.c);g.beginPath();g.roundRect(x-tw/2,y-10,tw,20,5);g.fillStyle=o.c;g.fill();g.lineWidth=1.6;g.strokeStyle='#fff';g.stroke();g.font=f;g.textAlign='center';g.textBaseline='middle';g.fillStyle=dark?INK:'#fff';g.fillText(o.s,x,y+1)}
    if(probe){const x=X(probe),y=Y(probe);g.beginPath();g.arc(x,y,8,0,7);g.fillStyle=RED;g.fill();g.lineWidth=3;g.strokeStyle='#fff';g.stroke()}
    g.restore()}
  let trains=null,loadT=null;const calm=()=>!on||on==='r';
  const getT=()=>loadT??=Promise.all([import('./trains.js'),json('ways.json'),getR()]).then(([m,w])=>{if(!c.isConnected)return;trains=R.trains=m.open({...app,calm,under:c},w,data.r.it,data.r.st);app.wake()}).catch(e=>{console.error(e);setTimeout(()=>loadT=null,5000)});
  /* each frame, also when the map stands still */
  function step(t,moved){if(!trains){if(R.meta?.rail&&data.r&&V.s>.02)getT();return}trains.draw2(t,moved);if(aboard)told()}
  function draw(){if(c.hidden)return;const[W,H,D]=app.size(),k=[V.x,V.y,V.s,W,H,D,rev].join();if(k===was)return;was=k;if(on==='b'&&!sel){clearTimeout(late);late=setTimeout(nearby,260)}if(c.width!==cv.width||c.height!==cv.height){c.width=cv.width;c.height=cv.height}else{g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height)}paint(g,D,true)}

  /* what is under the finger */
  function find(px,py,r){const calm=!on;if(calm?!data.r:!ready(on))return null;const[W,H]=app.size(),s=V.s,p=[V.x+(px-W/2)/s,V.y+(H/2-py)/s],R=r/s,z=TOL.reduce((a,t,i)=>t*s<1?i:a,0);let hit=null,d=R;
    const spot=(a,k,f)=>a.forEach((o,i)=>{const e=Math.hypot(o.p[0]-p[0],o.p[1]-p[1]);if(e<d&&f(o)){d=e;hit=[k,i]}});if(on==='r'&&s>.011*data.r.few||calm&&s>.02*Math.sqrt(data.r.few))spot(data.r.st,'s',()=>true);if(on==='t')spot(data.t.pk,'p',o=>s>.012||o.h>=700);if(hit)return hit;
    if(on==='b'){const B=data.b,one=sel?.k==='b'?B.it[sel.i]:null;if(one?s>.018:s>.07)spot(B.st,'h',one?o=>o.r.includes(sel.i):()=>true);if(!hit&&s>.011)spot(data.r.st,'s',o=>!one||o.bus.includes(sel.i));if(hit)return hit}
    if(calm&&s>.2)return null;const all=[],k_=on||'r';
    data[k_].it.forEach((o,i)=>{for(const l of o.ls){const b=l.bb;if(p[0]<b[0]-R||p[0]>b[2]+R||p[1]<b[1]-R||p[1]>b[3]+R)continue;const q=l.q,k=pts(l,z);for(let j=1;j<k.length;j++){const x=q[k[j-1]*2],y=q[k[j-1]*2+1],dx=q[k[j]*2]-x,dy=q[k[j]*2+1]-y,f=Math.max(0,Math.min(1,((p[0]-x)*dx+(p[1]-y)*dy)/(dx*dx+dy*dy||1))),e=Math.hypot(p[0]-x-f*dx,p[1]-y-f*dy);if(e<R&&all.at(-1)!==i)all.push(i);if(e<d){d=e;hit=[k_,i]}}}});if(on==='b'&&all.length>1){const B=data.b;return['x',[all.sort((a,b)=>B.it[b].trunk-B.it[a].trunk||B.it[b].f-B.it[a].f),p]]}return hit}
  /* the card of a train: where it goes and which stop comes next, kept up to date; the map can go along with it */
  let aboard=null;
  function told(){const{w,j,box}=aboard;if(!box.isConnected){aboard=null;return}const n=trains.train(w,j),s=n&&trains.stop(n),t=!n||trains.out(n)?w.B?'这班车已经开出这张地图':`${w.to} 到了，这班车走完了`:`往 ${w.to}，${s?(n.stop?'停在 ':'下一站 ')+s:'正开往这张地图外面'}`;if(t===aboard.t)return;document.querySelector('#ck').textContent=aboard.t=t;const b=box.querySelector('.go');if(b)b.style.display=!n||trains.out(n)?'none':''}
  const ride=r=>{const box=el('div',{className:'ln'}),b=el('button',{type:'button',className:'go',textContent:'跟着这班车'}),{w,j}=r;b.onclick=()=>{if(app.following()){app.follow(null);b.textContent='跟着这班车'}else{const n=trains.train(w,j);if(n&&V.s<1.2){const[x,y]=trains.where(n);app.move({x,y,s:1.7})}app.follow(()=>{const n=trains?.train(w,j);return n&&!trains.out(n)&&trains.where(n)});b.textContent='停下来'}};
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)box.append(b);box.append(el('p',{textContent:'照时间表的间隔模拟，不是实时位置'}));app.card(data.r.it[w.k].n,'',box);aboard={w,j,box};told()};
  const click=(x,y)=>{const t=trains?.hit(x,y,app.touch?18:11),h=find(x,y,app.touch?18:11);if(t&&!(h&&h[0]==='s')){if(sel)pick(null);ride(t);return true}if(h){pick(...h,true);return true}if(sel){pick(null);return!!on}return false};
  let wait=0;const over=e=>{if(e.pointerType!=='mouse'||e.buttons||wait||!on&&!data.r)return;wait=requestAnimationFrame(()=>{wait=0;cv.style.cursor=find(e.clientX,e.clientY,9)||trains?.hit(e.clientX,e.clientY,9)?'pointer':''})};cv.addEventListener('pointermove',over);

  getR().catch(()=>setTimeout(()=>getR().catch(console.error),4000));
  /* the stations around a place: at most 3, none further than 12 km */
  const near=(x,y)=>(data.r?.st||[]).map((o,i)=>({i,n:o.n,j:o.jetty,c:o.l.map(j=>data.r.it[j].c),d:Math.hypot(o.w[0]-x,o.w[1]-y)})).filter(o=>o.d<12e3&&!o.j).sort((a,b)=>a.d-b.d).slice(0,3);
  return{draw,step,paint,click,near,st:n=>data.r.st.findIndex(o=>o.n===n),get on(){return on},get code(){return on?CODE.indexOf(on):''},set:n=>set(n?CODE[n]:null),drop(){if(sel){sel=probe=null;rev++;mark();app.wake()}},
    get,list:()=>data.w?[...(data.b?data.b.it.map((o,i)=>({n:o.n+' '+o.name,k:'B',lay:['b',i],w:o.km/9})):[]),...(on==='r'||on==='b'?data.r.st.map((o,i)=>({n:o.n,k:o.jetty?'J':'s',lay:['s',i],w:300+o.l.length*40})):[]),...(on==='b'&&data.b.ok?data.b.st.map((o,i)=>({n:o.n,k:'H',lay:['h',i],w:o.r.length/9})):[]),...[...'wrt'].flatMap(k=>data[k].it.map((o,i)=>({n:o.n,k:o.f&&k==='r'?'F':k.toUpperCase(),lay:[k,i],w:o.km}))),...data.t.pk.map((o,i)=>({n:o.n,k:'P',lay:['p',i],w:o.h/100}))]:[],pick,ready:getB,
    close(){clearTimeout(late);on=null;trains?.close();R.trains=trains=null;bar.remove();c.remove();cv.removeEventListener('pointermove',over);cv.style.cursor=''}}}
