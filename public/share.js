// Share card, framed poster and printing. src: {shot(w,h) -> canvas, ready(), x, y, code?, plain?}; plain = the picture's own background is the paper colour.
import{qr}from'./qr.js';
const $=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const INK='#14231e',SIGN='#006b4f',PAPER='#ece6d8',FONT='Overpass,"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';
const SOURCES='© OpenStreetMap contributors, Overture Maps, Google Open Buildings, ESA WorldCover, Copernicus DEM';let CREDIT=SOURCES;
const SIZES=[['a4','A4',210,297],['a3','A3',297,420],['p18','18 × 24 英寸',457.2,609.6],['sq','30 厘米方形',300,300]];
const canvas=(w,h)=>{const c=$('canvas',{width:Math.round(w),height:Math.round(h)});return[c,c.getContext('2d')]};
const blobOf=(c,type='image/png',q)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('no image')),type,q));
const deg=(v,a,b)=>`${Math.abs(v).toFixed(4)}° ${v<0?b:a}`;
function fit(g,text,weight,size,width){for(;size>8;size*=.95){g.font=`${weight} ${size}px ${FONT}`;if(g.measureText(text).width<=width)break}return size}
function drawQR(g,text,x,y,s){const m=qr(text),n=m.length,u=s/(n+4);g.fillStyle='#fff';g.fillRect(x,y,s,s);g.fillStyle=INK;m.forEach((r,j)=>r.forEach((v,i)=>{if(v)g.fillRect(x+(i+2)*u,y+(j+2)*u,u+.4,u+.4)}))}

/* the card people send: green road sign, picture, coordinates and code */
async function card(o,src){
  const W=1600,H=1840,m=64,top=300,[c,g]=canvas(W,H);g.fillStyle='#fff';g.fillRect(0,0,W,H);
  const pic=await src.shot(W-m*2,H-top-m-70);g.drawImage(pic,m,top);g.strokeStyle=INK;g.lineWidth=4;g.strokeRect(m,top,pic.width,pic.height);
  const q=o.qr&&o.link?184:0;if(q)drawQR(g,o.link,W-m-q,m-4,q);
  const room=W-m*2-(q?q+40:0),t=o.title||' ',s=fit(g,t,800,92,room-84),tw=g.measureText(t).width+84;
  g.fillStyle=SIGN;g.beginPath();g.roundRect(m,m,tw,132,20);g.fill();g.strokeStyle='#fff';g.lineWidth=5;g.beginPath();g.roundRect(m+8,m+8,tw-16,116,14);g.stroke();
  g.fillStyle='#fff';g.textBaseline='middle';g.fillText(t,m+42,m+66+s*.06);
  const sub=[o.sub,o.coord&&o.at].filter(Boolean).join('   ');fit(g,sub,600,34,room);g.fillStyle='#3f4f49';g.fillText(sub,m+4,m+176);
  fit(g,CREDIT,600,24,W-m*2);g.fillText(CREDIT,m,H-m-4);return c}

/* the printed sheet */
async function poster(o,src,long){
  const[, ,a,b]=SIZES.find(s=>s[0]===o.size),[mw,mh]=o.land?[b,a]:[a,b],k=long/Math.max(mw,mh),W=Math.round(mw*k),H=Math.round(mh*k),u=Math.min(W,H)/100,[c,g]=canvas(W,H);
  g.fillStyle=src.plain?PAPER:'#fbf8f1';g.fillRect(0,0,W,H);const m=Math.round(u*6),cap=Math.round(o.title||o.sub||o.coord?u*17:u*5);
  if(src.plain){const y=Math.round(u*3);g.drawImage(await src.shot(W,H-cap-y),0,y)}
  else{const p=await src.shot(W-m*2,H-m-cap);g.drawImage(p,m,m);g.strokeStyle=INK;g.lineWidth=Math.max(1,u*.18);g.strokeRect(m,m,p.width,p.height)}
  g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle=INK;const base=H-cap;
  if(o.title){g.letterSpacing=u*.5+'px';fit(g,o.title,800,u*6.4,W-m*2);g.fillText(o.title,W/2,base+u*8)}
  const sub=[o.sub,o.coord&&o.at].filter(Boolean).join('   ');g.letterSpacing=u*.18+'px';if(sub){fit(g,sub,600,u*2.1,W-m*2);g.fillStyle='#4b5b55';g.fillText(sub,W/2,base+u*11.6)}
  g.letterSpacing='0px';fit(g,CREDIT,600,u*1.05,W-m*2);g.fillStyle='#6b7873';g.fillText(CREDIT,W/2,H-u*1.8);return Object.assign(c,{mm:[mw,mh]})}

/* how it would look on the wall; only for the preview and the saved picture */
function framed(p,kind){
  if(kind==='none')return p;const u=Math.min(p.width,p.height)/100,wall=kind==='wall',b=u*(kind==='oak'?5:4),s=b*2;
  const[f,h]=canvas(p.width+s,p.height+s),fw=f.width,fh=f.height;
  const wood=(x0,y0,x1,y1,pts,dark)=>{h.save();h.beginPath();pts.forEach(([x,y],i)=>i?h.lineTo(x,y):h.moveTo(x,y));h.closePath();h.clip();const l=h.createLinearGradient(x0,y0,x1,y1);const C=kind==='oak'?dark?['#b98d58','#a87b48','#8f6638']:['#d9b27a','#c99f66','#ab8049']:dark?['#2a2c2b','#1d1f1e','#101211']:['#4a4d4b','#2b2d2c','#191b1a'];C.forEach((v,i)=>l.addColorStop(i/2,v));h.fillStyle=l;h.fillRect(0,0,fw,fh);
    if(kind==='oak'){h.globalAlpha=.16;h.strokeStyle='#6b4520';h.lineWidth=u*.12;const flat=y0!==y1;for(let i=0;i<26;i++){const t=(i*37%100)/100*b,v=(i*61%100)/100*.35+.1;h.beginPath();for(let k=0;k<=40;k++){const q=k/40,w=Math.sin(q*9+i)*u*v;const z=flat?[q*fw,Math.min(y0,y1)+t+w]:[Math.min(x0,x1)+t+w,q*fh];k?h.lineTo(...z):h.moveTo(...z)}h.stroke()}}h.restore()};
  wood(0,0,0,b,[[0,0],[fw,0],[fw-b,b],[b,b]]);wood(0,fh,0,fh-b,[[0,fh],[fw,fh],[fw-b,fh-b],[b,fh-b]],1);wood(0,0,b,0,[[0,0],[b,b],[b,fh-b],[0,fh]]);wood(fw,0,fw-b,0,[[fw,0],[fw-b,b],[fw-b,fh-b],[fw,fh]],1);
  h.drawImage(p,b,b);const i=h.createLinearGradient(0,b,0,b+u*2.4);i.addColorStop(0,'#0006');i.addColorStop(1,'#0000');h.fillStyle=i;h.fillRect(b,b,p.width,u*2.4);const j=h.createLinearGradient(b,0,b+u*1.8,0);j.addColorStop(0,'#0004');j.addColorStop(1,'#0000');h.fillStyle=j;h.fillRect(b,b,u*1.8,p.height);
  const pad=u*(wall?46:12),low=u*(wall?64:14),[c,g]=canvas(fw+pad*2,fh+pad*(wall?.55:1)+low),W=c.width,H=c.height,y=pad*(wall?.55:1);
  const bg=g.createLinearGradient(0,0,W,H);(wall?['#e9e4d8','#ddd6c7']:['#f1eee7','#dfdbd1']).forEach((v,i)=>bg.addColorStop(i,v));g.fillStyle=bg;g.fillRect(0,0,W,H);
  g.save();g.shadowColor='#3a2f1c66';g.shadowBlur=u*7;g.shadowOffsetX=u*1.6;g.shadowOffsetY=u*4;g.drawImage(f,pad,y);g.restore();
  if(wall){const X=W*.12,Y=H-u*34,w=W*.76;g.save();g.shadowColor='#3a2f1c55';g.shadowBlur=u*5;g.shadowOffsetY=u;g.fillStyle='#b98d58';g.fillRect(X,Y,w,H-Y+u*9);g.restore();
    g.fillStyle='#cfa56c';g.fillRect(X-u,Y-u*1.6,w+u*2,u*2.6);g.strokeStyle='#8f6638';g.lineWidth=u*.35;for(let k=1;k<3;k++){g.beginPath();g.moveTo(X+w*k/3,Y+u);g.lineTo(X+w*k/3,H);g.stroke()}
    const by=Y-u*1.6;[[17,2.6,SIGN],[14,2.2,'#e8b45a'],[15.5,1.8,'#fbf8f1']].reduce((z,[l,t,v])=>{g.fillStyle=v;g.fillRect(X+w*.12,by-z-u*t,u*l,u*t);return z+u*t},0);
    const vx=X+w*.84,vy=by;g.strokeStyle='#5f7f4e';g.fillStyle='#6f9459';g.lineWidth=u*.45;for(const a of[-.55,-.2,.15,.5]){const ex=vx+Math.sin(a)*u*19,ey=vy-u*11-Math.cos(a)*u*17;g.beginPath();g.moveTo(vx,vy-u*10);g.quadraticCurveTo(vx+Math.sin(a)*u*5,vy-u*20,ex,ey);g.stroke();for(let k=2;k<=6;k++){const q=k/6,lx=vx+(ex-vx)*q*q+Math.sin(a)*u*5*q*(1-q),ly=vy-u*10+(ey-vy+u*10)*q;for(const z of[-1,1]){g.beginPath();g.ellipse(lx+z*u*1.2,ly-u*.6,u*1.7,u*.75,z*-.6,0,7);g.fill()}}}
    const vg=g.createLinearGradient(vx-u*5,0,vx+u*5,0);vg.addColorStop(0,'#fbf8f1');vg.addColorStop(1,'#c9bfa9');g.fillStyle=vg;g.beginPath();g.moveTo(vx-u*1.8,vy-u*11.5);g.lineTo(vx+u*1.8,vy-u*11.5);g.bezierCurveTo(vx+u*1.8,vy-u*8,vx+u*5.4,vy-u*8,vx+u*5,vy-u*3.5);g.quadraticCurveTo(vx+u*4.4,vy,vx+u*2.6,vy);g.lineTo(vx-u*2.6,vy);g.quadraticCurveTo(vx-u*4.4,vy,vx-u*5,vy-u*3.5);g.bezierCurveTo(vx-u*5.4,vy-u*8,vx-u*1.8,vy-u*8,vx-u*1.8,vy-u*11.5);g.fill()}
  return c}

/* one page, one picture */
async function pdf(c){
  const jpg=new Uint8Array(await(await blobOf(c,'image/jpeg',.93)).arrayBuffer()),[w,h]=c.mm.map(v=>+(v/25.4*72).toFixed(2)),en=new TextEncoder(),parts=[],at=[];let n=0;
  const put=x=>{const b=typeof x==='string'?en.encode(x):x;parts.push(b);n+=b.length},obj=(i,...x)=>{at[i]=n;put(`${i} 0 obj\n`);x.forEach(put);put('\nendobj\n')},s=`q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
  put('%PDF-1.4\n');obj(1,'<</Type/Catalog/Pages 2 0 R>>');obj(2,'<</Type/Pages/Kids[3 0 R]/Count 1>>');obj(3,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>`);obj(4,`<</Length ${s.length}>>stream\n${s}\nendstream`);
  obj(5,`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>stream\n`,jpg,'\nendstream');
  const x=n;put(`xref\n0 6\n0000000000 65535 f \n${[1,2,3,4,5].map(i=>String(at[i]).padStart(10,'0')+' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);return new Blob(parts,{type:'application/pdf'})}

let isOpen=false;
export function open(R,src,tab='share'){CREDIT=SOURCES+(src.code===4?', Prasarana via data.gov.my (CC BY 4.0)':'');
  if(isOpen)return;isOpen=true;const last=document.activeElement,hosted=!!window.claude?.use,dl=hosted?window.claude.use('downloads').catch(()=>null):null;
  const[lat,lng]=R.api.xy2ll(src.x,src.y),h1=document.querySelector('h1'),region=h1.querySelector('span')?.textContent||'',home=h1.firstChild.textContent.trim(),near=R.api.where(src.x,src.y);
  const wide=R.api.wide?.(),hash=`#${R.key?R.key+'-':''}v-${Math.round(lat*1e5)}-${Math.round(lng*1e5)}-${Math.round(R.api.zoom()*(R.key?1e5:1e3))}${src.code?'-'+src.code:''}`,link=(R.link||location.href.split('#')[0])+hash;
  const o={title:wide?(home==='Kuala Lumpur'?'Kuala Lumpur and Selangor':region):near||home,sub:[wide?'':home==='Kuala Lumpur'?near===home||!near?'':'Kuala Lumpur and Selangor':region,'Malaysia'].filter(v=>v&&v!==near).join(', '),at:`${deg(lat,'N','S')}, ${deg(lng,'E','W')}`,coord:true,qr:!!R.link,link,frame:'black',size:'a3',land:false};
  const say=(t,bad)=>{msg.textContent=t;msg.classList.toggle('bad',!!bad)},btn=(t,f,c='')=>$('button',{type:'button',textContent:t,className:c,onclick:f});
  const seg=(label,items,get,set)=>{const g=$('div',{className:'seg'},...items.map(([v,n])=>{const b=btn(n,()=>{set(v);mark();redo()});b.dataset.v=v;return b}));g.setAttribute('role','group');g.setAttribute('aria-label',label);const mark=()=>[...g.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===String(get())));mark();return $('div',{className:'f'},$('span',{textContent:label}),g)};
  const check=(t,k)=>$('label',{className:'c'},$('input',{type:'checkbox',checked:o[k],onchange(){o[k]=this.checked;redo()}}),t);
  let wait;const title=$('input',{type:'text',value:o.title,maxLength:40,oninput(){o.title=this.value.trim();clearTimeout(wait);wait=setTimeout(redo,350)}});
  const view=$('div',{className:'view'}),msg=$('p',{className:'say'}),opts=$('div',{className:'opts'}),url=$('input',{type:'text',readOnly:true,value:link,ariaLabel:'链接',onfocus(){this.select()}});msg.setAttribute('role','status');
  const tabs=$('div',{className:'tabs'});tabs.setAttribute('role','tablist');for(const[v,n]of[['share','分享'],['print','相框和打印']]){const b=btn(n,()=>pick(v));b.setAttribute('role','tab');b.dataset.v=v;tabs.append(b)}
  const box=$('dialog',{id:'sheet',ariaLabel:'分享和打印'},$('div',{className:'head'},tabs,btn('×',()=>box.close(),'x')),$('div',{className:'body'},view,opts));box.querySelector('.x').ariaLabel='关闭';
  box.addEventListener('close',()=>{isOpen=false;job++;box.remove();R.api.wake();last?.focus?.()});box.addEventListener('click',e=>{if(e.target===box)box.close()});

  /* previews keep the expensive picture and only redo what changed */
  let job=0,memo=new Map(),chain=Promise.resolve();
  const cached=()=>({...src,shot:(w,h)=>{const k=w+'x'+h;if(!memo.has(k))memo.set(k,src.shot(w,h));return memo.get(k)}});
  const make=async()=>tab==='share'?card(o,cached()):framed(await poster(o,cached(),1500),o.frame);
  function redo(){const id=++job;view.classList.add('wait');chain=chain.then(async()=>{if(id!==job)return;try{for(let i=0;!src.ready()&&i<150;i++)await new Promise(r=>setTimeout(r,100));await document.fonts.ready;const c=await make();if(id!==job)return;c.setAttribute('role','img');c.setAttribute('aria-label',tab==='share'?'分享卡片预览':'海报预览');view.replaceChildren(c);box.dataset.done=id}catch(e){console.error(e);if(id===job)say('没能做出预览，请关掉再试一次',true)}finally{if(id===job)view.classList.remove('wait')}});return chain}
  const name=ext=>`${(o.title||home).replace(/[\\/:*?"<>|]+/g,' ').trim()||'map'}.${ext}`;
  async function save(blob,file){
    if(!hosted){const a=$('a',{href:URL.createObjectURL(blob),download:file});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);say('已存到「下载」：'+file);return}
    const d=await dl;if(!d){say('这里不能存文件，请用电脑浏览器打开这个页面',true);return}
    try{await d.save({filename:file,data:blob});say('已保存：'+file)}catch(e){say(e.code==='declined'?'没有保存':'没能保存，请再试一次',e.code!=='declined')}}
  const work=(t,f)=>async e=>{const b=e.currentTarget;if(box.querySelector('[data-busy]'))return;b.dataset.busy=1;say(t);try{await chain;await f()}catch(x){console.error(x);say('没能完成，请再试一次',true)}finally{delete b.dataset.busy}};
  const image=()=>tab==='share'?card(o,cached()):o.frame==='none'?poster(o,src,3600):poster(o,src,2400).then(p=>framed(p,o.frame));
  const sheet=()=>poster(o,src,o.size==='p18'?4096:3600);
  async function print(){const u=URL.createObjectURL(await blobOf(await sheet(),'image/jpeg',.95)),[w,h]=(([, ,a,b])=>o.land?[b,a]:[a,b])(SIZES.find(s=>s[0]===o.size)),im=$('img',{id:'paper',alt:'',src:u}),st=$('style',{textContent:`@page{size:${w}mm ${h}mm;margin:0}@media print{html,body{height:auto!important;overflow:visible!important;background:none!important}body>*{display:none!important}body>#paper{display:block!important;visibility:visible!important;width:${w}mm;height:${h-.5}mm}}#paper{display:none}`});
    await im.decode();document.body.append(st,im);const end=()=>{im.remove();st.remove();URL.revokeObjectURL(u)};addEventListener('afterprint',end,{once:true});say('打印窗口已打开，纸张请选 '+SIZES.find(s=>s[0]===o.size)[1]);window.print()}
  const canShare=!hosted&&navigator.canShare?.({files:[new File([''],'a.png',{type:'image/png'})]});
  function pick(v){
    tab=v;memo.clear();say('');[...tabs.children].forEach(b=>b.setAttribute('aria-selected',b.dataset.v===v));box.dataset.tab=v;
    const common=[$('label',{className:'f'},$('span',{textContent:'标题'}),title)];
    if(v==='share')opts.replaceChildren(...common,$('div',{className:'f'},check('显示坐标','coord'),...(R.link?[check('显示二维码','qr')]:[])),
      $('div',{className:'acts'},btn('存成图片',work('正在做图片',async()=>save(await blobOf(await image()),name('png'))),'main'),btn('复制图片',work('正在做图片',async()=>{try{await navigator.clipboard.write([new ClipboardItem({'image/png':image().then(c=>blobOf(c))})]);say('图片已复制，可以直接贴到聊天里')}catch(e){console.warn(e);say('这个浏览器不让复制图片，请用「存成图片」',true)}})),
        ...(canShare?[btn('发给别人',work('正在做图片',async()=>{const f=new File([await blobOf(await image())],name('png'),{type:'image/png'});try{await navigator.share({files:[f],title:o.title,text:link});say('')}catch(e){say(e.name==='AbortError'?'':'这里不能直接发，请用「存成图片」',e.name!=='AbortError')}}))]:[])),
      $('div',{className:'f'},$('span',{textContent:'链接'}),$('div',{className:'link'},url,btn('复制',async()=>{try{await navigator.clipboard.writeText(link);say('链接已复制，打开会回到现在这个画面')}catch{url.focus();say('没能自动复制，链接已选好，请手动复制',true)}}))),
      ...(R.link?[$('p',{className:'tip',textContent:'这张地图默认只有你能打开。要让别人也能打开链接，先在 Claude 里把页面的分享权限打开。'})]:[]),msg);
    else opts.replaceChildren(...common,seg('相框',[['none','不加框'],['black','黑框'],['oak','橡木框'],['wall','挂在墙上']],()=>o.frame,v=>o.frame=v),seg('纸张',SIZES.map(s=>[s[0],s[1]]),()=>o.size,v=>o.size=v),seg('方向',[['false','直的'],['true','横的']],()=>o.land,v=>o.land=v==='true'),$('div',{className:'f'},check('显示坐标','coord')),
      $('div',{className:'acts'},...(hosted?[]:[btn('打印',work('正在准备打印',print),'main')]),btn('存成 PDF',work('正在做 PDF',async()=>save(await pdf(await sheet()),name('pdf'))),hosted?'main':''),btn('存成图片',work('正在做图片',async()=>save(await blobOf(await image()),name('png'))))),
      $('p',{className:'tip',textContent:hosted?'要打印，先存成 PDF，再打开它来打印。相框只出现在预览和图片里，PDF 只有画面。':'打印和 PDF 只有画面，相框只出现在预览和图片里。'}),msg);
    redo()}
  document.body.append(box);box.showModal();pick(tab);box.redo=redo;box.make={pdf:async()=>pdf(await sheet()),image,card:()=>card(o,cached())};
}
