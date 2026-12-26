// 「我的位置」: asks the browser where the device is. Where a page may not ask (claude.ai), a tap on the map or pasted coordinates do the same.
// The place stays in this page: it is not stored, not sent, and not written into the address.
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e},r1=v=>Math.round(v);
export const span=m=>m<950?Math.max(10,r1(m/10)*10)+' 米':(m/1000).toFixed(m<9950?1:0)+' 公里';

/* coordinates, or a link from Google or Apple Maps -> [lat, lng] */
export function read(s){try{s=decodeURIComponent(s)}catch{}
  const d=/(\d{1,3})\s*°\s*(\d{1,2})\s*['′]\s*([\d.]+)?\s*["″]?\s*([NS])[\s,]*(\d{1,3})\s*°\s*(\d{1,2})\s*['′]\s*([\d.]+)?\s*["″]?\s*([EW])/i.exec(s),dms=(a,b,c,h)=>(+a+b/60+(c||0)/3600)*(/[sw]/i.test(h)?-1:1);
  if(d)return[dms(d[1],d[2],d[3],d[4]),dms(d[5],d[6],d[7],d[8])];
  const m=/!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/.exec(s)||/(-?\d{1,3}(?:\.\d+)?)\s*°?\s*[,，\s]\s*(-?\d{1,3}(?:\.\d+)?)/.exec(s);if(!m)return null;
  let a=+m[1],b=+m[2];if(Math.abs(a)>90&&Math.abs(b)<=90)[a,b]=[b,a];return Math.abs(a)<=85&&Math.abs(b)<=180?[a,b]:null}

/* the state a place is in, or whose coast is within 5 km */
let area;
export async function stateOf(lat,lng){
  area??=fetch('./my-area.json').then(r=>r.ok?r.json():Promise.reject(Error('my-area.json '+r.status))).then(o=>Object.entries(o).map(([k,rs])=>[k,rs.map(a=>{const q=[];let x=0,y=0;for(let i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];q.push(x/1000,y/1000)}return q})])).catch(e=>{area=null;throw e});
  let best=null,d=5;const c=Math.cos(lat*Math.PI/180)*111.3;
  for(const[k,rs]of await area)for(const q of rs){let hit=false;const n=q.length;for(let i=0,j=n-2;i<n;j=i,i+=2){const X=q[j],Y=q[j+1],x=q[i],y=q[i+1];if((y>lat)!==(Y>lat)&&lng<(X-x)*(lat-y)/(Y-y)+x)hit=!hit;
      const ax=(x-lng)*c,ay=(y-lat)*110.6,dx=(X-x)*c,dy=(Y-y)*110.6,f=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1))),e=Math.hypot(ax+f*dx,ay+f*dy);if(e<d){d=e;best=k}}if(hit)return k}
  return best}

/* the box with the question. o: {to(lat, lng, metres of error) -> text if it did not work, tap(on) for a page with a map to tap, about: a line under the box} */
let box=null;
export function close(){box?.end();box=null}
export function open(o){close();
  const say=el('p',{role:'status'}),x=el('button',{type:'button',className:'x',textContent:'×',onclick:close}),hand=el('div',{className:'hand',hidden:true}),input=el('input',{id:'coord',type:'text',autocomplete:'off',placeholder:'3.1579, 101.7118'}),go=el('button',{textContent:'标出来'}),form=el('form',{},el('label',{htmlFor:'coord',textContent:'或贴上坐标、Google 地图的长链接'}),el('span',{},input,go)),root=el('section',{id:'here'},x,say,hand);
  x.setAttribute('aria-label','关闭');input.maxLength=2000;
  if(o.tap){const b=el('button',{type:'button',className:'tap',textContent:'在地图上点出我的位置',onclick:()=>{hand.hidden=true;say.textContent='请在地图上点一下你在的地方。';o.tap(true)}});hand.append(b)}
  hand.append(form);document.body.append(root);const me=box={end(){o.tap?.(false);root.remove()}};
  const show=t=>{say.textContent=t;hand.hidden=false},to=async(...p)=>{const bad=await o.to(...p).catch(e=>(console.error(e),'没能打开，请再试一次。'));if(box!==me)return;if(bad)show(bad);else close()};
  form.onsubmit=e=>{e.preventDefault();const p=read(input.value);if(!p){say.textContent=/goo\.gl|maps\.app/.test(input.value)?'这种短链接读不出坐标。请打开它，长按你的位置，再复制坐标贴上来。':'读不出坐标。可以写成 3.1579, 101.7118';return}to(...p,0)};
  const no=t=>show(t+(o.tap?'自己标：':'贴上坐标，也可以先点你在的州，再点出位置。'));
  if(!navigator.geolocation||!isSecureContext)return no('这里读不到定位，请');
  say.textContent='正在找你的位置…';
  navigator.geolocation.getCurrentPosition(p=>{if(box===me)to(p.coords.latitude,p.coords.longitude,p.coords.accuracy)},
    e=>{if(box===me)no(e.code===1?/claude/.test(location.hostname)?'claude.ai 里的网页不能读取定位，请':'浏览器没有允许这个网页读取定位。可以在浏览器设置里打开，或者':e.code===3?'等太久，没找到位置。可以再按一次，或者':'这台设备现在给不出位置。可以再按一次，或者')},{enableHighAccuracy:true,timeout:12000,maximumAge:30000})}
