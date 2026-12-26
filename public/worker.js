// Decodes one 1 km cell of map data, builds its meshes, and paints ground textures.
import earcut from './earcut.js';
const cells=new Map();
const hash=(a,b=0)=>{let h=Math.imul(a|0,374761393)^Math.imul(b|0,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const pal=a=>a.map(hex);
const TILE=pal(['#c0613c','#b5532f','#cc7448','#a84b30','#bd6a49','#8f4a38','#7d5346','#9a5b45','#74706c','#8b8580','#5d6f86','#c98358']);
const WALLH=pal(['#efe7d6','#e8dcc4','#f3efe4','#e4d3b8','#dcd8cc','#efdcc0','#d9e0dc']);
const FLAT=pal(['#bfb9ad','#b3ada3','#c9c3b7','#a5a199','#b9b1a2','#aeaca7','#9ca09e']);
const METAL=pal(['#cdd2d4','#c2cace','#d6d6d1','#b9c6cf','#7f9fbd','#8fb5a5','#c7cdd0','#d8d5cc','#5f86ae','#b7694f']);
const CONDO=pal(['#efece4','#e6dfd0','#dcd6cc','#e9e2d8','#d8c9b2','#cfd4d6','#e3cdb6','#d2b9a2']);
const GLASS=pal(['#5f8bb0','#4c7a9c','#6f9db8','#3f6c8c','#5d9a98','#4f8b84','#7a93a8','#83a7bd','#4a6178','#8a8f98']);
const SHOP=pal(['#e8dfcd','#dfd3bd','#e9e5da','#d6c7b0','#cfd5d3','#e3c9b0','#c9b8a4','#dcdcd4']);
const CIVIC=pal(['#efe8d8','#e9ddc6','#f0ece2','#dfe4e2','#e8d3b8']);
const pick=(p,r)=>p[Math.min(p.length-1,r*p.length|0)];

async function decode(b64){
  const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  const b=new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const h=new Uint32Array(b.slice(0,24).buffer);let p=24;
  const lc=b.slice(p,p+=2500),shade=b.slice(p,p+=81);
  let q=p;const rd=()=>{let s=0,v=0,c;do{c=b[q++];v|=(c&127)<<s;s+=7}while(c&128);v>>>=0;return v&1?-((v+1)/2):v/2};
  const bl=[],pl=[],ln=[];let cx=0,cy=0;
  for(let i=0;i<h[0];i++){const k=rd(),z=rd()/2,m=k&16?rd()/2:0,n=rd(),a=new Float32Array(n*2);let x=cx,y=cy;
    for(let j=0;j<n;j++){x+=rd();y+=rd();a[j*2]=x/5;a[j*2+1]=y/5;if(!j){cx=x;cy=y}}bl.push({k:k&15,z,m,a})}
  q=p+h[1];
  for(let i=0;i<h[2];i++){const k=rd(),r=rd(),rs=[];for(let t=0;t<r;t++){const n=rd(),a=new Float32Array(n*2);let x=0,y=0;for(let j=0;j<n;j++){x+=rd();y+=rd();a[j*2]=x/2;a[j*2+1]=y/2}rs.push(a)}pl.push({k,rs})}
  q=p+h[1]+h[3];
  for(let i=0;i<h[4];i++){const k=rd(),n=rd(),a=new Float32Array(n*2);let x=0,y=0,x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let j=0;j<n;j++){x+=rd();y+=rd();const X=a[j*2]=x/2,Y=a[j*2+1]=y/2;x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y)}ln.push({k:k&31,br:k>>5,a,bb:[x0,y0,x1,y1]})}
  return{lc,shade,bl,pl,ln};
}

class Mesh{
  constructor(){this.n=0;this.cap=8192;this.buf=new ArrayBuffer(this.cap*28);this.v();this.ix=[]}
  v(){this.f=new Float32Array(this.buf);this.b=new Uint8Array(this.buf);this.s=new Uint16Array(this.buf)}
  p(x,y,z,nx,ny,nz,k,c,sd,u,v,w,h){
    if(this.n===this.cap){const o=this.b;this.cap*=2;this.buf=new ArrayBuffer(this.cap*28);this.v();this.b.set(o)}
    const i=this.n++,f=i*7,b=i*28;this.f[f]=x;this.f[f+1]=y;this.f[f+2]=z;
    const B=this.b;B[b+12]=nx*127+128;B[b+13]=ny*127+128;B[b+14]=nz*127+128;B[b+15]=k;
    B[b+16]=c[0];B[b+17]=c[1];B[b+18]=c[2];B[b+19]=sd*255;
    const s=i*14;this.s[s+10]=Math.min(65535,u*10);this.s[s+11]=Math.min(65535,v*10);this.s[s+12]=Math.min(65535,w*10);this.s[s+13]=Math.min(65535,h*10);return i}
  tri(a,b,c){this.ix.push(a,b,c)}
  quad(a,b,c,d){this.ix.push(a,b,c,a,c,d)}
  walls(a,z0,z1,k,c,sd){const n=a.length/2;for(let i=0;i<n;i++){const j=(i+1)%n,x=a[i*2],y=a[i*2+1],X=a[j*2],Y=a[j*2+1],dx=X-x,dy=Y-y,L=Math.hypot(dx,dy);if(L<.05)continue;const nx=dy/L,ny=-dx/L,h=z1-z0;
    this.quad(this.p(x,y,z0,nx,ny,0,k,c,sd,0,0,L,h),this.p(X,Y,z0,nx,ny,0,k,c,sd,L,0,L,h),this.p(X,Y,z1,nx,ny,0,k,c,sd,L,h,L,h),this.p(x,y,z1,nx,ny,0,k,c,sd,0,h,L,h))}}
  flat(a,z,k,c,sd){const n=a.length/2,b=this.n;for(let i=0;i<n;i++)this.p(a[i*2],a[i*2+1],z,0,0,1,k,c,sd,0,0,0,0);
    if(n===4){this.quad(b,b+1,b+2,b+3);return}for(const i of earcut(a))this.ix.push(b+i)}
  face(P,k,c,sd){const[a,b,d]=P;let nx=(b[1]-a[1])*(d[2]-a[2])-(b[2]-a[2])*(d[1]-a[1]),ny=(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]),nz=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]);const l=Math.hypot(nx,ny,nz)||1;
    const i=P.map(q=>this.p(q[0],q[1],q[2],nx/l,ny/l,nz/l,k,c,sd,0,0,0,0));for(let t=1;t<i.length-1;t++)this.tri(i[0],i[t],i[t+1])}
  done(){return{v:this.buf.slice(0,this.n*28),i:new Uint32Array(this.ix),n:this.n}}
}
function obb(a){ // best rectangle over edge directions
  let best=null,n=a.length/2;for(let i=0;i<n;i++){const j=(i+1)%n,dx=a[j*2]-a[i*2],dy=a[j*2+1]-a[i*2+1],L=Math.hypot(dx,dy);if(L<1)continue;const c=dx/L,s=dy/L;let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(let k=0;k<n;k++){const u=a[k*2]*c+a[k*2+1]*s,v=-a[k*2]*s+a[k*2+1]*c;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}
    const A=(u1-u0)*(v1-v0);if(!best||A<best.A)best={A,c,s,u0,u1,v0,v1}}return best}
const area=a=>{let s=0,n=a.length;for(let i=0;i<n;i+=2){const j=(i+2)%n;s+=a[i]*a[j+1]-a[j]*a[i+1]}return s/2};
function inside(a,x,y){let r=false;for(let n=a.length,i=0,j=n-2;i<n;j=i,i+=2)if((a[i+1]>y)!==(a[j+1]>y)&&x<(a[j]-a[i])*(y-a[i+1])/(a[j+1]-a[i+1])+a[i])r=!r;return r}

function building(M,b,ci,cj){
  const a=b.a,x=a[0],y=a[1],r=hash(x*5+ci*5000,y*5+cj*5000),r2=hash(r*1e9,7),r3=hash(r*1e9,13),A=Math.abs(area(a)),k=b.k,h=b.z;
  // neighbours share a colour: estates are built with one roof colour
  const zone=hash((x+ci*1000)/90|0,(y+cj*1000)/90|0);
  if(k===1||(k===0&&A<260&&h<11)){
    const wall=pick(WALLH,r2*.5+zone*.5),tile=pick(TILE,(zone*.8+r2*.2)%1),o=obb(a);if(!o)return;
    const W=o.u1-o.u0,D=o.v1-o.v0,mn=Math.min(W,D),rh=Math.min(3.2,mn*.27),z=Math.max(2.8,h-rh*.5);
    M.walls(a,b.m,z,1,wall,r);
    if(A/o.A>.78){const w=.35,P=(u,v,z)=>{const U=u,V=v;return[U*o.c-V*o.s,U*o.s+V*o.c,z]},u0=o.u0-w,u1=o.u1+w,v0=o.v0-w,v1=o.v1+w,hip=W/D<2.4&&D/W<2.4&&r3>.35;
      if(W>=D){const m=(v0+v1)/2,q=hip?D*.45:0,e=z+rh;M.face([P(u0,v0,z),P(u1,v0,z),P(u1-q,m,e),P(u0+q,m,e)],11,tile,r);M.face([P(u1,v1,z),P(u0,v1,z),P(u0+q,m,e),P(u1-q,m,e)],11,tile,r);const t=hip?tile:wall,K=hip?11:1;M.face([P(u1,v0,z),P(u1,v1,z),P(u1-q,m,e)],K,t,r);M.face([P(u0,v1,z),P(u0,v0,z),P(u0+q,m,e)],K,t,r)}
      else{const m=(u0+u1)/2,q=hip?W*.45:0,e=z+rh;M.face([P(u1,v0,z),P(u1,v1,z),P(m,v1-q,e),P(m,v0+q,e)],11,tile,r);M.face([P(u0,v1,z),P(u0,v0,z),P(m,v0+q,e),P(m,v1-q,e)],11,tile,r);const t=hip?tile:wall,K=hip?11:1;M.face([P(u0,v0,z),P(u1,v0,z),P(m,v0+q,e)],K,t,r);M.face([P(u1,v1,z),P(u0,v1,z),P(m,v1-q,e)],K,t,r)}
    }else{let cx=0,cy=0,n=a.length/2;for(let i=0;i<n;i++){cx+=a[i*2]/n;cy+=a[i*2+1]/n}let ok=inside(a,cx,cy);for(let i=0;ok&&i<n;i++){const j=(i+1)%n;if((a[i*2]-cx)*(a[j*2+1]-cy)-(a[j*2]-cx)*(a[i*2+1]-cy)<=0)ok=false}
      if(ok)for(let i=0;i<n;i++){const j=(i+1)%n;M.face([[a[i*2],a[i*2+1],z],[a[j*2],a[j*2+1],z],[cx,cy,z+rh]],11,tile,r)}else M.flat(a,z,11,tile,r)}
    return}
  if(k===7){const c=pick(METAL,r2);M.walls(a,Math.max(b.m,h-.7),h,9,c,r);M.flat(a,h,15,c,r);return}
  let wall,roof=pick(FLAT,r2),K=k||2,rk=12;
  if(k===5){roof=pick(METAL,zone*.4+r2*.6);wall=roof.map(v=>v*.92);rk=15}
  else if(k===3)wall=pick(CONDO,(zone+r2*.25)%1);
  else if(k===4){if(h>120||r3>.3)wall=pick(GLASS,r2);else{wall=pick(CONDO,r2);K=2}}
  else if(k===6){wall=hex('#e4dfd2');roof=pick(pal(['#4f9bb0','#cdc7b8','#5aa585','#d9b45a']),r2)}
  else if(k===8){wall=pick(CIVIC,r2);if(A<1800&&h<16&&r3>.35){roof=pick(TILE,zone);rk=11}}
  else if(k===9){wall=pick(CIVIC,r2);roof=pick(FLAT,r3)}
  else wall=pick(SHOP,(zone*.6+r2*.4));
  if(k===4&&h>230&&A<2600&&b.m===0&&b.steel){K=10;wall=hex('#ccd5da');roof=hex('#c3ccd1')}
  M.walls(a,b.m,h,K,wall,r);M.flat(a,h,rk,roof,r);
  if(rk===12&&!b.steel&&A>90){ // plant rooms, tanks and air-conditioning on flat roofs
    const o=obb(a),N=Math.min(9,1+(A/220|0)),box=(u,v,w,d,H,c)=>{const co=[[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([p,q])=>{const U=u+p*w/2,V=v+q*d/2;return[U*o.c-V*o.s,U*o.s+V*o.c]});for(let i=0;i<8;i+=2)if(!inside(a,co[i],co[i+1]))return;const f=new Float32Array(co);M.walls(f,h,h+H,9,c,r);M.flat(f,h+H,9,c,r)};
    if(h>14)box((o.u0+o.u1)/2,(o.v0+o.v1)/2,Math.min(9,(o.u1-o.u0)*.4),Math.min(7,(o.v1-o.v0)*.4),3.4,wall.map(v=>Math.min(255,v*1.04)));
    for(let i=0;i<N;i++){const p=hash(r*1e9,i*3+1),q=hash(r*1e9,i*3+2),s=1.4+2.2*hash(r*1e9,i*3+3);box(o.u0+(o.u1-o.u0)*(.1+.8*p),o.v0+(o.v1-o.v0)*(.1+.8*q),s*1.4,s,1.3,p>.7?[150,160,165]:[226,226,220])}
  }
}
function landmark(M,lm){
  const cs=Math.cos(lm.rot*Math.PI/180),sn=Math.sin(lm.rot*Math.PI/180),T=(x,y)=>[lm.x+x*cs-y*sn,lm.y+x*sn+y*cs];
  const rings=(R,K,c)=>{ // [[z,[pts]]] stacked rings
    for(let i=0;i<R.length-1;i++){const[z0,a]=R[i],[z1,b]=R[i+1],n=a.length;for(let j=0;j<n;j++){const q=(j+1)%n,A=[...a[j],z0],B=[...a[q],z0],C=[...b[q],z1],D=[...b[j],z1];
      if(K){const L=Math.hypot(B[0]-A[0],B[1]-A[1]),nx=(B[1]-A[1])/(L||1),ny=-(B[0]-A[0])/(L||1);if(L<.3){M.face([B,C,D],0,c,.5);continue}const L2=Math.hypot(C[0]-D[0],C[1]-D[1]);M.quad(M.p(...A,nx,ny,0,K,c,.5,0,z0,L,1e3),M.p(...B,nx,ny,0,K,c,.5,L,z0,L,1e3),M.p(...C,nx,ny,0,K,c,.5,L2,z1,L,1e3),M.p(...D,nx,ny,0,K,c,.5,0,z1,L,1e3))}
      else{const near=(p,q)=>Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1])<.02;near(C,D)?M.face([A,B,C],0,c,.5):near(A,B)?M.face([A,C,D],0,c,.5):M.face([A,B,C,D],0,c,.5)}}}
    const[z,t]=R[R.length-1];M.face(t.map(p=>[...p,z]),0,c,.5)};
  const circ=(x,y,r,n)=>Array.from({length:n},(_,i)=>T(x+r*Math.cos(i/n*6.28319),y+r*Math.sin(i/n*6.28319)));
  for(const p of lm.p){
    if(p[0]==='cyl'){const[,x,y,r0,r1,z0,z1,c,n]=p;rings([[z0,circ(x,y,r0,n)],[z1,circ(x,y,r1,n)]],p[9]||0,hex(c))}
    else if(p[0]==='cable'){const[,x,y,z0,X,Y,z1,wd,c]=p,A=T(x,y),B=T(X,Y),q=[[...A,z0+wd],[...A,z0-wd],[...B,z1-wd],[...B,z1+wd]];M.face(q,0,hex(c),.5);M.face(q.slice().reverse(),0,hex(c),.5)}
    else if(p[0]==='dome'){const[,x,y,r,z,h,c]=p,R=[];for(let i=0;i<=9;i++){const t=i/9*Math.PI/2;R.push([z+h*Math.sin(t),circ(x,y,Math.max(.02,r*Math.cos(t)*(i===1||i===2?1.03:1)),26)])}rings(R,0,hex(c))}
    else if(p[0]==='box'){const[,x,y,w,d,z0,z1,c]=p,f=new Float32Array([[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([a,b])=>T(x+a*w/2,y+b*d/2)));M.walls(f,z0,z1,6,hex(c),.4);M.flat(f,z1,9,hex(c),.4)}
    else if(p[0]==='loft'){const[,S,c,K]=p;rings(S.map(([z,w,d,q])=>[z,[[-w/2+q,-d/2],[w/2-q,-d/2],[w/2,-d/2+q],[w/2,d/2-q],[w/2-q,d/2],[-w/2+q,d/2],[-w/2,d/2-q],[-w/2,-d/2+q]].map(v=>T(...v))]),K,hex(c))}
    else if(p[0]==='bowl'){const[,x,y,a,b,ia,ib,h,c,seat]=p,E=(A,B)=>Array.from({length:44},(_,i)=>T(x+A*Math.cos(i/44*6.28319),y+B*Math.sin(i/44*6.28319))),o0=E(a*.93,b*.93),o1=E(a,b),i1=E(ia,ib),i0=E(ia*.86,ib*.86);
      for(let j=0;j<44;j++){const q=(j+1)%44,f=(P,z,Q,y,c)=>M.face([[...P[j],z],[...P[q],z],[...Q[q],y],[...Q[j],y]],0,hex(c),.5);f(o0,0,o1,h*.8,c);f(o1,h*.8,i1,h,c);f(i0,3,o0,h*.62,seat)}}
  }
}

/* railway tracks: [kind|walls<<2, line, metres along, left x,y, right x,y, height, then differences], decimetres; kinds: 0 on the ground, 1 deck, 2 beam of the monorail, 3 deck for buses */
function ribbon(p,f){let q=null,l=p[2];const v=[0,0,0,0,0];for(let i=3;i<p.length;i+=5){for(let k=0;k<5;k++)v[k]+=p[i+k];const w=v.map(x=>x/10);if(q){const L=Math.hypot((w[0]+w[2]-q[0]-q[2])/2,(w[1]+w[3]-q[1]-q[3])/2);f(q,w,l,L);l+=L}q=w}}
const CONC=[206,201,190],BED=[158,150,138],mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function rails(M,[P,S,E],tc){
  for(const p of P){const k=p[0]&3,wl=p[0]&4,wr=p[0]&8,col=tc[p[1]],plain=k>1?16:13,top=k===2?[222,220,212]:k===3?mix([126,128,131],col||CONC,.14):mix(k?CONC:BED,col||[140,142,146],col?k?.5:.3:.3),wall=col||[172,170,164];
    ribbon(p,(a,b,l,L)=>{if(L<.05)return;const[ax,ay,bx,by,z]=a,[cx,cy,dx,dy,y]=b,wa=Math.hypot(ax-bx,ay-by),wb=Math.hypot(cx-dx,cy-dy),h=k===1||k===3?-.25:0;
      M.quad(M.p(bx,by,z+h,0,0,1,plain,top,.5,0,l,wa,0),M.p(dx,dy,y+h,0,0,1,plain,top,.5,0,l+L,wb,0),M.p(cx,cy,y+h,0,0,1,plain,top,.5,wb,l+L,wb,0),M.p(ax,ay,z+h,0,0,1,plain,top,.5,wa,l,wa,0));
      if(!k)return;
      const side=(x,y0,X,Y,s,w)=>{const nx=(Y-y0)/L*s,ny=-(X-x)/L*s,up=w?.95:h,za=z>5?z-2.1:0,zb=y>5?y-2.1:0; // the outside, the top and the inside of a wall
        const K=k===2?16:14,c=k===2?top:wall,o=(x,y,z,v,H,u)=>M.p(x,y,z,nx,ny,0,K,c,.5,u,v,0,H);if(k===2){const lo=z-1.7,lw=y-1.7;M.quad(o(x,y0,lo,9,99,l),o(X,Y,lw,9,99,l+L),o(X,Y,y,11,99,l+L),o(x,y0,z,11,99,l));return}
        M.quad(o(x,y0,za,0,w?z+up-za:99,l),o(X,Y,zb,0,w?y+up-zb:99,l+L),o(X,Y,y+up,y+up-zb,w?y+up-zb:99,l+L),o(x,y0,z+up,z+up-za,w?z+up-za:99,l));
        if(!w)return;const ix=-nx*.35,iy=-ny*.35,t=(x,y,z)=>M.p(x,y,z,0,0,1,16,wall,.5,0,0,0,0),q=(x,y,z,v)=>M.p(x,y,z,-nx,-ny,0,16,CONC,.5,0,v,0,99);
        M.quad(t(x,y0,z+up),t(X,Y,y+up),t(X+ix,Y+iy,y+up),t(x+ix,y0+iy,z+up));M.quad(q(x+ix,y0+iy,z+h,9),q(X+ix,Y+iy,y+h,9),q(X+ix,Y+iy,y+up,10),q(x+ix,y0+iy,z+up,10))};
      side(bx,by,dx,dy,1,wr);side(ax,ay,cx,cy,-1,wl)})}
  const box=(x,y,a,w,d,z0,z1,c,K=16)=>{const s=Math.sin(a),o=Math.cos(a),f=new Float32Array([[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([p,q])=>[x+p*w/2*o-q*d/2*s,y+p*w/2*s+q*d/2*o]));M.walls(f,z0,z1,K,c,.5);M.flat(f,z1,16,c,.5)};
  for(const s of S){const[x,y,z]=s.map(v=>v/10),a=s[3]*Math.PI/180,k=s[4]; // pillars: across the track they carry a beam
    if(k>2){box(x,y,a,1,1.3,0,z-1.7,CONC);box(x,y,a,1.1,k===4?5.6:1.6,z-2.8,z-1.6,CONC)}else{box(x,y,a,1.7,k===2?2.1:1.7,0,z-2.1,CONC);box(x,y,a,2.2,k===2?5.4:3.2,z-3.3,z-2.05,CONC)}}
  for(const e of E){const[x,y,z]=e.map(v=>v/10),a=e[3]*Math.PI/180,hl=e[4]/10,hr=e[5]/10,w=hl+hr,c=Math.cos(a),s=Math.sin(a),m=(hl-hr)/2,P=(u,v)=>[x+u*c-(v+m)*s,y+u*s+(v+m)*c],q=[[0,w/2+.5],[0,-w/2-.5],[9,-w/2-.5],[9,w/2+.5]].map(p=>P(...p)),h=z+6; // the mouth of a tunnel: a dark opening in a block of concrete
    const f=new Float32Array(q.flat());M.walls(f,0,h,16,CONC,.5);M.flat(f,h,16,[176,184,150],.5);const[A,B]=[P(-.06,w/2+.5),P(-.06,-w/2-.5)],W=w+1,n=(p,z,u,v)=>M.p(...p,z,-c,-s,0,17,CONC,.5,u,v,W,h);M.quad(n(A,0,0,0),n(B,0,W,0),n(B,h,W,h),n(A,h,0,h))}
}

/* ground */
const LC=['#a5b77c','#5f8a3f','#7fa050','#93b35c','#b3bd6c','#bdb8a6','#c4b48f','#4f93b8','#7aa56b','#58805a'].map(hex);
const POLY={1:'#3f8fbd',2:'#8fbd5c',3:'#86b554',4:'#6fb050',5:null,6:'#c6c0b3',7:'#c9c6ae',8:'#7d9c48',9:'#a3bd7c',10:'#c9a97e',11:'#ecdcae',12:'#a5cf66',13:'#4fc0dc',14:'#a9a8a4',15:'#6e7175',16:'#64903f',17:'#c9c2b4',18:'#6aa9b8',19:'#7fa889',20:'#c4694a',21:'#a9c25c',22:'#5aa3b5',63:'#ece6d8'};
const RW=[0,12.5,11,10,8.5,7.5,6,4,1.6,3.2,8.5,0,2.6,3,9,50,20],RCOL=[0,'#6d6f74','#717378','#76787c','#7b7d80','#808284','#898a8a','#97958f','#cfc6b2'];
function path(c,rs){for(const a of rs){c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.closePath()}}
function line(c,a){c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1])}
let tmp=null;
const small=(w,h,f)=>{const o=new OffscreenCanvas(w,h),x=o.getContext('2d'),d=x.createImageData(w,h);for(let i=0;i<w*h;i++)f(i,d.data,i*4);x.putImageData(d,0,0);return o};
function ground(C,x0,y0,S,px){
  const o=new OffscreenCanvas(px,px),c=o.getContext('2d',{alpha:false}),s=px/S;c.setTransform(s,0,0,s,-x0*s,-y0*s);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  C.lcI??=small(50,50,(i,d,p)=>{const v=C.lc[i],t=(v>>4)/4,a=LC[v&15],b=LC[1];for(let k=0;k<3;k++)d[p+k]=a[k]*(1-t*.8)+b[k]*t*.8;d[p+3]=255});
  c.drawImage(C.lcI,0,0,1000,1000);
  c.save();c.globalAlpha=.9;const X1=x0+S,Y1=y0+S;
  for(const p of C.pl){const f=POLY[p.k];if(!f)continue;p.bb??=bb(p.rs[0]);if(p.bb[0]>X1||p.bb[2]<x0||p.bb[1]>Y1||p.bb[3]<y0||p.k===63||p.k===1&&0)continue;
    c.beginPath();path(c,p.rs);c.globalAlpha=(p.k===6||p.k===7)?.6:p.k===16||p.k===2?.7:1;c.fillStyle=f;c.fill('evenodd');
    if(p.k===1||p.k===13){c.globalAlpha=.5;c.lineWidth=p.k===13?1:2.2;c.strokeStyle=p.k===13?'#f4f1e8':'#c3c6a2';c.stroke()}
    if(p.k===4&&s>.9){c.save();c.clip('evenodd');const b=p.bb;c.globalAlpha=.16;c.fillStyle='#fff';for(let x=Math.floor(b[0]/12)*12;x<b[2];x+=12)c.fillRect(x,b[1],6,b[3]-b[1]);c.restore();c.globalAlpha=.8;c.lineWidth=.7;c.strokeStyle='#fff';c.stroke()}
    if((p.k===21)&&s>.4){c.save();c.clip('evenodd');const b=p.bb;c.globalAlpha=.35;c.fillStyle='#7f9f3f';for(let y=Math.floor(b[1]/14)*14;y<b[3];y+=14)c.fillRect(b[0],y,b[2]-b[0],4);c.restore()}}
  c.restore();
  C.shI??=small(9,9,(i,d,p)=>{const v=C.shade[i]-128;d[p]=d[p+1]=d[p+2]=v>0?255:20;d[p+3]=Math.min(120,Math.abs(v)*(v>0?.9:1.5))});
  c.drawImage(C.shI,-62.5,-62.5,1125,1125);
  c.lineCap='round';c.lineJoin='round';
  const vis=C.ln.filter(l=>l.bb[0]<X1+30&&l.bb[2]>x0-30&&l.bb[1]<Y1+30&&l.bb[3]>y0-30),dt=s>1.4;
  const W=l=>Math.max(RW[l.k],(l.k<6?1.7:l.k===6?1:.5)/s);
  const st=(l,w,col,dash)=>{line(c,l.a);c.lineWidth=w;c.strokeStyle=col;c.setLineDash(dash||[]);c.stroke()};
  for(const l of vis)if(l.k===13||l.k===14)st(l,W(l),'#4a94b8');
  for(const l of vis)if(l.k===15||l.k===16){c.lineCap='butt';st(l,W(l),l.k===15?'#63666b':'#7d8085');if(l.k===15)st(l,1.2,'#fff',[30,30]);c.lineCap='round'}
  for(const l of vis)if(l.k===12)st(l,W(l),'#c2a87c');
  for(const br of[0,1]){const v=vis.filter(l=>l.br===br&&l.k<=8).reverse();
    for(const l of v)if(l.k<8)st(l,W(l)+(br?2.4:l.k<7?2.6:1),br?'#e4dfd2':l.k<4?'#bfc09c':'#d3cdbf');
    for(const l of v)st(l,W(l),RCOL[l.k]);
    if(dt)for(const l of v){if(l.k<=3){c.lineCap='butt';st(l,W(l)*.36,'#e9e7df',[4,7]);st(l,W(l)*.36-.36,RCOL[l.k]);c.lineCap='round'}else if(l.k<=5){c.lineCap='butt';st(l,.3,'#e9e7df',l.k===4?[]:[4,5]);c.lineCap='round'}}}
  for(const l of vis)if(l.k===9&&!C.tk){c.lineCap='butt';st(l,W(l)+1.6,'#a39a8b');if(dt)st(l,2.2,'#6d5f52',[.5,1]);st(l,.9,'#5b5654')}
  for(const l of vis)if(l.k===10&&!C.tk){c.lineCap='butt';c.save();c.translate(3.5,5);c.globalAlpha=.25;st(l,8,'#000');c.restore();st(l,8.4,'#ded9cd');st(l,6,'#b9b5ab');if(dt){st(l,4.2,'#4d4f52');st(l,3.6,'#b9b5ab');st(l,.8,'#4d4f52')}}
  for(const p of C.pl)if(p.k===63){c.beginPath();path(c,p.rs);c.fillStyle=POLY[63];c.fill('evenodd')}
  return o.transferToImageBitmap();
}
const bb=a=>{let r=[1e9,1e9,-1e9,-1e9];for(let i=0;i<a.length;i+=2){r[0]=Math.min(r[0],a[i]);r[2]=Math.max(r[2],a[i]);r[1]=Math.min(r[1],a[i+1]);r[3]=Math.max(r[3],a[i+1])}return r};

function trees(C,ci,cj){
  const N=500,o=new OffscreenCanvas(N,N),c=o.getContext('2d',{willReadFrequently:true});c.setTransform(.5,0,0,.5,0,0);c.fillStyle='#000';c.fillRect(0,0,1000,1000);
  // red: blocked, green: planted rows of palms, blue: extra trees
  for(const p of C.pl){const k=p.k;c.fillStyle=k===8?'#0f0':k===16?'#00f':k===2||k===3||k===9?'#008':[1,4,6,10,11,12,13,14,15,17,18,20,21,22,63].includes(k)?'#f00':null;if(!c.fillStyle||![8,16,2,3,9,1,4,6,10,11,12,13,14,15,17,18,20,21,22,63].includes(k))continue;c.beginPath();path(c,p.rs);c.fill('evenodd')}
  c.strokeStyle=c.fillStyle='#f00';c.lineJoin='round';for(const l of C.ln){if(l.k===8)continue;line(c,l.a);c.lineWidth=RW[l.k]+4;c.stroke()}
  for(const w of[5,24]){c.beginPath();for(const p of C.tk?.[0]||[])if((w>5)===!(p[0]&3))ribbon(p,(a,b)=>{c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(b[2],b[3]);c.lineTo(a[2],a[3]);c.closePath()});c.lineWidth=w;c.fill();c.stroke()} // tracks on the ground keep a clear strip, so that the trains can be seen
  c.lineWidth=4;for(const b of C.bl){c.beginPath();path(c,[b.a]);c.fill();c.stroke()}
  const d=c.getImageData(0,0,N,N).data,co=[],fi=[],step=7.5,n=Math.floor(1000/step);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const a=hash(i+ci*n,j+cj*n),e=hash(j+cj*n+9e5,i+ci*n);let x=(i+.5+(a-.5)*.8)*step,y=(j+.5+(e-.5)*.8)*step;let p=((y/2|0)*N+(x/2|0))*4;if(d[p]>90)continue;
    const v=C.lc[Math.min(49,y/20|0)*50+Math.min(49,x/20|0)],t=v>>4,k=v&15,s=hash(a*1e9,3);let ty=0,r;
    if(d[p+1]>90){x=(i+(j&1?.75:.25))*step;y=(j+.5)*step;ty=3;r=4.1;if(k===5&&s>.5)continue}
    else{let pr=t>=3?.86:t*.2;if(d[p+2]>200)pr=Math.max(pr,.85);else if(d[p+2]>90)pr=Math.max(pr,.13);if(!pr)pr=k===5?.035:k===2?.2:k===8?.02:k===9?.8:k===4||k===3?.03:0;if(k===7)continue;if(s>pr)continue;r=(t>=3?4.2:3)+2.6*e;ty=a*1e4%3|0;if(k===5&&t<2&&e>.8){ty=3;r=3.4}}
    const g=[Math.min(65535,x*60),Math.min(65535,y*60),r*20|(ty<<8),s/((t>=3)?.86:1)%1*255|((k===9?1:t>=3?0:2)<<8)];
    fi.push(...g);if(!(i&1)&&!(j&1)){g[2]=Math.min(255,r*34)|(ty<<8);co.push(...g)}}
  return{co:new Uint16Array(co),fi:new Uint16Array(fi)};
}
/* one square of the city taken apart: a clear picture for each layer, and the buildings as a mesh */
const ZONE={5:'#e8c27a',6:'#a98bb8',7:'#e08a66',10:'#c9a97e',14:'#c4c4bf',11:'#ecdcae'},GREEN={2:'#86bd55',3:'#79b34c',4:'#5fae48',8:'#7d9c48',9:'#9dba78',12:'#9ccf5c',16:'#4f8a3a',19:'#6b9f7c',21:'#b3cc62'},ROAD=[0,'#e2a400','#d98324','#cc6440','#5b7fa6','#6d8296','#8b9aa3','#a9b3b8','#c2b8a5'];
async function apart(m){
  const{x0,y0,S,ppk}=m,px=S*ppk/1000,s=ppk/1000,cv=()=>new OffscreenCanvas(px,px),O=['water','green','zone','road','build'].map(cv),X=O.map(o=>o.getContext('2d')),M=new Mesh();let count=0,high=0;
  for(const q of m.cells){const C=await decode(q.d),ox=q.i*1000-x0,oy=q.j*1000-y0;
    for(const c of X){c.save();c.setTransform(1,0,0,1,0,0);c.beginPath();c.rect(Math.round(ox*s),Math.round(oy*s),ppk,ppk);c.clip();c.setTransform(s,0,0,s,Math.round(ox*s),Math.round(oy*s));c.lineCap=c.lineJoin='round';c.imageSmoothingQuality='high'}
    const[w,g,z,r,b]=X,fill=(c,p,f,a=1)=>{c.beginPath();path(c,p.rs);c.globalAlpha=a;c.fillStyle=f;c.fill('evenodd')},st=(c,l,wd,f)=>{line(c,l.a);c.lineWidth=wd;c.strokeStyle=f;c.stroke()};
    g.globalAlpha=1;g.drawImage(small(50,50,(i,d,p)=>{const v=C.lc[i],t=(v>>4)/4,k=v&15,a=Math.max(t,k===2?.55:k===3?.3:k===4?.45:k===9?.95:k===8?.4:0),f=k===9?[70,120,96]:t>.4?[84,140,62]:[150,184,90];d[p]=f[0];d[p+1]=f[1];d[p+2]=f[2];d[p+3]=a*235}),0,0,1000,1000);
    for(const p of C.pl){if(GREEN[p.k])fill(g,p,GREEN[p.k],p.k===16?.6:.9);if(ZONE[p.k])fill(z,p,ZONE[p.k],p.k===5?.75:.9);if(p.k===1||p.k===13||p.k===18||p.k===22)fill(w,p,p.k===1?'#4a9cc9':'#6db7cf')}
    g.globalCompositeOperation='destination-out';for(const p of C.pl)if(p.k===1)fill(g,p,'#000');g.globalCompositeOperation='source-over';
    const t=trees(C,q.i,q.j).co;g.globalAlpha=.5;for(const f of['#356b28','#4f8f38']){g.fillStyle=f;g.beginPath();for(let i=f==='#356b28'?0:4;i<t.length;i+=8){const x=t[i]/60,y=t[i+1]/60,e=(t[i+2]&255)/22;g.moveTo(x+e,y);g.arc(x,y,e,0,6.3)}g.fill()}
    w.globalAlpha=1;for(const l of C.ln)if(l.k===13||l.k===14)st(w,l,Math.max(RW[l.k],1.4/s),'#4a9cc9');
    r.globalAlpha=1;for(const br of[0,1])for(let k=16;k>0;k--)for(const l of C.ln){if(l.k!==k||l.br!==br||k===13||k===14||k===12)continue;
      if(k<9)st(r,l,Math.max(RW[k]*(k<4?1.7:1.2),(k<4?3.4:k===4?2.4:k<7?1.5:1)/s),ROAD[k]);else if(k===15||k===16)st(r,l,RW[k],'#8c9298');else{st(r,l,Math.max(5,2.4/s),'#3a3f45');r.setLineDash([12,12]);r.lineCap='butt';st(r,l,Math.max(2.4,1/s),'#fff');r.setLineDash([]);r.lineCap='round'}}
    b.fillStyle='#24324a';b.globalAlpha=.3;b.beginPath();const bl=C.bl.filter(e=>{const x=e.a[0]+ox,y=e.a[1]+oy;return x>=4&&y>=4&&x<S-4&&y<S-4});
    for(const e of bl)if(!e.m)for(let i=0,n=Math.min(8,1+Math.ceil(e.z/8));i<=n;i++){const d=e.z*.62*i/n;for(let k=0;k<e.a.length;k+=2)b[k?'lineTo':'moveTo'](e.a[k]+d,e.a[k+1]+d*.55);b.closePath()}b.fill();
    const from=M.n;for(const e of bl){count++;high=Math.max(high,e.z);if(m.fancy)building(M,e,q.i,q.j);else{const h1=hash(e.a[0]*5+q.i*5000,e.a[1]*5+q.j*5000),zn=hash((e.a[0]+q.i*1000)/90|0,(e.a[1]+q.j*1000)/90|0),low=e.k===1||e.k===0;const wall=pick(low?WALLH:e.k===4?GLASS:e.k===5?METAL:CONDO,h1),roof=low?pick(TILE,zn*.8+h1*.2):e.k===5?wall:pick(FLAT,h1);M.walls(e.a,e.m,e.z,low?1:e.k,wall,h1);M.flat(e.a,e.z,12,roof,h1)}}
    for(const l of q.lm)if(l.x+ox>0&&l.y+oy>0&&l.x+ox<S&&l.y+oy<S)landmark(M,l);
    for(let i=from;i<M.n;i++){M.f[i*7]+=ox;M.f[i*7+1]+=oy}
    for(const c of X)c.restore();postMessage({t:'step'})}
  const g=M.done(),im=O.map(o=>o.transferToImageBitmap());postMessage({t:'apart',v:g.v,i:g.i,im,count,high},[g.v,g.i.buffer,...im]);
}
self.onmessage=async({data:m})=>{
  try{
    if(m.t==='apart')return await apart(m);
    if(m.t==='cell'){const C=await decode(m.d),M=new Mesh();C.tk=m.tk;cells.set(m.key,C);
      for(const b of C.bl){if(m.steel&&m.steel.some(s=>Math.hypot(b.a[0]-s[0],b.a[1]-s[1])<45)&&b.z>150)b.steel=1;if(b.z>90&&b.a.length<40&&Math.abs(area(b.a))<100&&m.lm.some(l=>/Blue Mosque/.test(l.name)&&Math.hypot(l.x-b.a[0],l.y-b.a[1])<130))continue;building(M,b,m.i,m.j)}
      for(const l of m.lm)landmark(M,l);if(m.tk)rails(M,m.tk,m.tc);
      const g=M.done(),t=trees(C,m.i,m.j),pick=C.bl.map(b=>({a:b.a,z:b.z,k:b.k}));
      const cars=C.ln.filter(l=>l.k<=6&&l.a.length>2).map(l=>({k:l.k,a:l.a}));
      postMessage({t:'cell',key:m.key,v:g.v,i:g.i,co:t.co,fi:t.fi,pick,cars},[g.v,g.i.buffer,t.co.buffer,t.fi.buffer]);C.bl=null}
    else if(m.t==='tex'){const C=cells.get(m.key);if(!C)return postMessage({t:'tex',id:m.id,key:m.key});const b=ground(C,m.x,m.y,m.S,m.px);postMessage({t:'tex',id:m.id,key:m.key,b},[b])}
    else if(m.t==='drop')cells.delete(m.key);
  }catch(e){postMessage({t:'err',key:m.key,id:m.id,e:String(e&&e.stack||e)})}
};
