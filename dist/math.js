import {keyPath} from './keys.js'
import * as T from './three.js'
const pi=Math.PI, V=(...x)=>new T.Vector3(...x), U=(x,y)=>new T.Vector2(x,y)
export const phi=(1+Math.sqrt(5))/2
export const deg=x=>x*180/pi
// All lengths in mm. k increases from apex to perimeter.
export function layerLength(n,m,k,D,H,twist=0,cut=.5,gain=1){
 const prev=D/2*gain*Math.sin((k-1)*Math.PI*cut/m),r=D/2*gain*Math.sin(k*Math.PI*cut/m)
 return Math.hypot(r*Math.cos(Math.PI/n+twist)-prev,r*Math.sin(Math.PI/n+twist),H/m)
}
export function sizes(n,ratio,m=n/2){
 const types=[]
 for(let k=1;k<=m;k++){
  types.push({name:'A'+k,f:layerLength(n,m,k,1,ratio),q:2*n*(k===1?1:2)})
  types.push({name:'B'+k,f:Math.sin(pi/n)*Math.sin(k*pi/(2*m)),q:n*(k===m?1:2)})
 }
 return types
}
// For complete sticks reserve the two end envelopes and round blanks UP to 0.1 mm.
// Triangle mode has no extra projection beyond the envelope of the outer face.
export function used(item,D){
 return item.extra==null?item.f*D:Math.ceil((item.f*D+item.extra-1e-8)*10)/10
}
export function plan(types,D,L,K,trim=0,order=null,seed=[]){
 const avail=L-2*trim
 const bins=seed.map(b=>({items:b.items.slice(),free:avail-b.items.reduce((v,x)=>v+used(x,D),0)-K*(b.items.length-1),sum:0}))
 if(bins.some(b=>b.free< -1e-6))return null
 const ranked=(a,b)=>{
  const delta=used(b,D)-used(a,D)
  if(!order)return delta
  if((a.type==='Zome')!==(b.type==='Zome'))return a.type==='Zome'?-1:1
  if(a.type==='Zome')return delta
  if(a.type!==b.type&&(order==='frames'||order==='grid'))return (order==='frames')===(a.type==='Marco')?-1:1
  return order==='short'?-delta:delta
 }
 for(let item of types.slice().sort(ranked)){
  for(let j=0;j<item.q;j++){
   let best=Infinity,b=null
   for(let box of bins){
    if(order&&b?.items[0]?.type==='Zome'&&box.items[0].type!=='Zome')break
    let r=box.free-K-used(item,D)
    if(r>=-1e-6&&r<best){best=r;b=box}
   }
   if(!b){if(used(item,D)>avail+1e-6)return null
    b={free:avail,items:[],sum:0};bins.push(b)}
   b.free-=used(item,D)+(b.items.length?K:0);b.sum+=item.f;b.items.push(item)
  }
 }
 let wood=0,kerf=0,tail=0,limit=Infinity,short=0
 for(let b of bins){
  limit=Math.min(limit,D+Math.max(0,b.free)/b.sum)
  let gap=Math.max(0,b.free),last=Math.min(gap,K)
  b.loss=K*(b.items.length-1)+last;b.rest=gap-last
  if(b.rest>1e-6&&b.rest<300)short++
  kerf+=b.loss;tail+=b.rest;wood+=b.items.reduce((x,v)=>x+used(v,D),0)
 }
 return {bins,wood,kerf,tail,limit,short,eff:wood/(L*bins.length)}
}
// For each accepted packing pattern, tighten diameter to its first binding board.
export function fit(types,D,L,K,trim,minimum){
 let best=null,lo=Math.max(minimum,D*.9,3000),hi=Math.min(30000,D*1.1)
 function consider(d){
  let p=plan(types,d,L,K,trim);if(!p)return
  if(!best||p.eff>best.eff+1e-9||Math.abs(p.eff-best.eff)<1e-9&&p.short<best.short)best={...p,D:d}
  return p
 }
 if(lo>hi)return null
 if(D>=lo)consider(D)
 for(let i=0;i<=100;i++){
  let p=consider(lo+(hi-lo)*i/100)
  if(p){let d=Math.min(hi,p.limit);consider(d);if(types[0].extra!=null)consider(Math.max(lo,d-0.1/Math.min(...types.map(v=>v.f))))}
 }
 return best
}
export function layout(n,D,ratio,m=n/2,cut=.5,gain=1,top=0){
 let r=D/2,h=D*ratio,a=pi/n,panels=[],edges=new Map(),points=[]
 for(let k=0;k<=m;k++){
  points[k]=Array.from({length:n},(_,i)=>{let angle=(2*i+k)*a,R=r*gain*Math.sin(k*pi*cut/m)
   return {id:k?k*n+i:0,v:V(R*Math.cos(angle),h*(1-k/m),R*Math.sin(angle))}})
 }
 function face(k,side,p,q,u){
  let x=q.v.clone().sub(p.v).normalize(),mid=q.v.clone().lerp(p.v,.5),y=u.v.clone().sub(mid).normalize(),z=x.clone().cross(y).normalize()
  if(z.dot(mid)<0){x.negate();z.negate();[p,q]=[q,p]}
  let f={k,side,id:panels.length+1,b:p.v.distanceTo(q.v),h:u.v.distanceTo(mid),frame:new T.Matrix4().makeBasis(x,y,z).setPosition(mid),z,bevel:[0,0,0],pts:[p,q,u]}
  panels.push(f)
  f.pts.forEach((v,i)=>{
   const w=f.pts[(i+1)%3],id=[v.id,w.id].sort((a,b)=>a-b).join(':')
   if(edges.has(id)){let [g,j]=edges.get(id);let angle=z.angleTo(g.z)/2
    let concave=z.dot(g.pts[(j+2)%3].v.clone().sub(v.v))>1e-6
    f.bevel[i]=g.bevel[j]=angle<1e-7?0:(concave?-1:1)*angle}
   else edges.set(id,[f,i])
  })
 }
 for(let k=top||1;k<=m;k++)for(let i=0;i<n;i++){
  let j=(i+1)%n
  if(k>top)face(k,'↑',points[k][i],points[k][j],points[k-1][j])
  if(k<m)face(k,'↓',points[k][i],points[k][j],points[k+1][i])
 }
 return panels
}
// Shared corner boundary, displaced only at its outside tip on the rear face.
// The two sides of each dovetail are generated from exactly the same polyline.
function corner(v,next,prev,cut1,cut2,W,lobes){
 let a=next.clone().sub(v).normalize(),b=prev.clone().sub(v).normalize()
 let axis=a.clone().add(b).normalize(),perp=U(-axis.y,axis.x)
 let half=Math.acos(Math.min(1,a.dot(b)))/2,s=Math.sin(half),c=Math.cos(half),L=W/s
 let pt=(x,y=0)=>v.clone().addScaledVector(axis,x).addScaledVector(perp,y)
 let joint=(j,k)=>pt((j+k)/(2*s),(j-k)/(2*c))
 let tip=joint(Math.max(cut1,0),Math.max(cut2,0)),outer=joint(Math.max(-cut1,0),Math.max(-cut2,0))
 // The same signed profile is used in reverse on the other rail.
 // Keep the key beyond the rear bevel and inside BOTH stock sections.
 const line=[v],options=typeof lobes==='object'?lobes:{neck:13,depth:10,flare:.32,radius:4}
 let key=null
 if(lobes){
  const offset=Math.max(.20*L,tip.clone().sub(v).dot(axis)+1,outer.clone().sub(v).dot(axis)+1)
  const run=L-offset
  if(run>options.neck){
   key=keyPath(run,options)
   line.push(...key.line.slice(1,-1).map(p=>pt(offset+p.x,p.y)))
  }
 }
 line.push(pt(L))
 return {line,tip,outer,angle:half*2,key}
}
function solid(front,rear,Tk){
 let len=front.length,arr=[]
 function face(points,z,flip){
  for(let tri of T.ShapeUtils.triangulateShape(points.slice(),[])){
   if(flip)tri.reverse()
   for(let i of tri)arr.push(points[i].x,points[i].y,z)
  }
 }
 face(front,0,false);face(rear,-Tk,true)
 for(let i=0;i<len;i++){
  let j=(i+1)%len,a=front[i],b=front[j],c=rear[i],d=rear[j]
  arr.push(a.x,a.y,0,c.x,c.y,-Tk,d.x,d.y,-Tk,a.x,a.y,0,d.x,d.y,-Tk,b.x,b.y,0)
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.computeVertexNormals()
 let vol=0
 for(let i=0;i<arr.length;i+=9)vol+=V().fromArray(arr,i).dot(V().fromArray(arr,i+3).cross(V().fromArray(arr,i+6)))/6
 return {g,vol,arr}
}
export function panel(f,Tk,detail=true,W=89){
 let P=[U(-f.b/2,0),U(f.b/2,0),U(0,f.h)],cut=f.bevel.map(b=>Tk*Math.tan(b))
 let corners=P.map((v,i)=>corner(v,P[(i+1)%3],P[(i+2)%3],cut[i],cut[(i+2)%3],W,detail))
 let rails=P.map((v,i)=>{
  let j=(i+1)%3,start=corners[i],end=corners[j]
  let front=[v,...end.line,...start.line.slice(1).reverse()]
  let rear=front.slice();front[0]=start.outer;front[1]=end.outer;rear[0]=start.tip;rear[1]=end.tip
  let x=P[j].clone().sub(v),len=x.length();x.normalize()
  let y=U(-x.y,x.x),flat=arr=>arr.map(p=>{let a=p.clone().sub(v);return [a.dot(x),a.dot(y)]})
  return {...solid(front,rear,Tk),front,rear,flat:flat(front),back:flat(rear),len,x,y,v,bevel:f.bevel[i],a:start.angle,b:end.angle,name:i?'A'+(f.k+(f.side==='↓'?1:0)):'B'+f.k}
 })
 return {rails,corners,rin:f.b*f.h/(f.b+2*rails[1].len)}
}
// Each interior ring lies between two staggered rings. In a radial frame,
// +/-x are tangential, y goes up and z points away from the axis.
export function node4(n,D,ratio,k,thick,depth=10,neck=12){
 const a=pi/n,m=n/2,R=D/2,dz=D*ratio/m,rad=i=>R*Math.sin(i*a)
 if(k<2||k>=m)throw Error('Nivel sin cuatro diagonales')
 const ray=(dk,sign)=>V(sign*rad(k+dk)*Math.sin(a),-dk*dz,rad(k+dk)*Math.cos(a)-rad(k))
 const arms=[ray(-1,1),ray(-1,-1),ray(1,-1),ray(1,1)]
 const N=arms[0].clone().sub(arms[1]).cross(arms[0].clone().sub(arms[3])).normalize(),X=V(1,0,0),Y=N.clone().cross(X)
 const axes=arms.map(p=>U(p.dot(X),p.dot(Y)).normalize()),slope=arms.map(p=>p.dot(N)/Math.hypot(p.dot(X),p.dot(Y)))
 const half=89/2,ht=thick*Math.hypot(1,slope[0]),length=arms[0].length()
 const seams=axes.map((u,i)=>{
  const j=(i+1)%4,v=axes[j],bis=u.clone().add(v).normalize(),tan=U(-bis.y,bis.x)
  const angle=u.angleTo(v),real=arms[i].angleTo(arms[j]),L=half/Math.sin(angle/2)
  const q=(s,t=0)=>bis.clone().multiplyScalar(s).addScaledVector(tan,t)
  const C=L*.5,inner=neck/2,outer=inner+depth*.32
  // Round the re-entrant corners of an integral flared tongue.
  const control=[[0,0],[C-inner,0],[C-outer,depth],[C+outer,depth],[C+inner,0],[L,0]]
  const line=[q(0)]
  let minRadius=Infinity
  for(let r=1;r<control.length-1;r++){
   const p=U(...control[r]),aa=U(...control[r-1]).sub(p),bb=U(...control[r+1]).sub(p)
   const alpha=aa.angleTo(bb),fillet=Math.min(Math.min(aa.length(),bb.length())*.47,4/Math.tan(alpha/2))
   const radius=fillet*Math.tan(alpha/2);minRadius=Math.min(minRadius,radius)
   aa.normalize();bb.normalize()
   const c=p.clone().addScaledVector(aa.clone().add(bb).normalize(),radius/Math.sin(alpha/2))
   const start=p.clone().addScaledVector(aa,fillet).sub(c).angle(),turn=-Math.sign(aa.cross(bb))*(pi-alpha)
   for(let t=0;t<=8;t++){let f=start+turn*t/8;line.push(q(c.x+radius*Math.cos(f),c.y+radius*Math.sin(f)))}
  }
  line.push(q(L))
  let gap=Math.max(...line.map(p=>Math.abs(p.dot(u)*slope[i]-p.dot(v)*slope[j])))
  return {angle,real,line,L,minRadius,contact:ht-gap}
 })
 let reach=Math.max(...seams.map(s=>s.L)),end=reach+1.2*89
 let parts=axes.map((u,i)=>{
  let v=U(-u.y,u.x),left=seams[i].line,right=seams[(i+3)%4].line
  let loop=[...right,u.clone().multiplyScalar(end).addScaledVector(v,-half),u.clone().multiplyScalar(end).addScaledVector(v,half),...left.slice(1).reverse()]
  let height=p=>p.dot(u)*slope[i],z=p=>height(p)+ht/2
  let make=(p,offset)=>V(p.x,p.y,z(p)+offset)
  let arr=[],emit=(a,b,c)=>arr.push(...a,...b,...c)
  let tris=T.ShapeUtils.triangulateShape(loop.slice(),[])
  for(let [a,b,c] of tris){
   emit(make(loop[a],0),make(loop[b],0),make(loop[c],0))
   emit(make(loop[c],-ht),make(loop[b],-ht),make(loop[a],-ht))
  }
  for(let j=0;j<loop.length;j++){
   let a=loop[j],b=loop[(j+1)%loop.length]
   emit(make(a,0),make(a,-ht),make(b,-ht));emit(make(a,0),make(b,-ht),make(b,0))
  }
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.computeVertexNormals()
  let local=loop.map(p=>[p.dot(u),p.dot(v)+half])
  return {g,loop,local,u,v,tris,area:T.ShapeUtils.area(loop),minX:Math.min(...local.map(p=>p[0]))}
 })
 function intersects(p,q,r,s){
  const side=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
  return side(p,q,r)*side(p,q,s)<-1e-7&&side(r,s,p)*side(r,s,q)<-1e-7
 }
 const ok=parts.every(p=>p.tris.length===p.loop.length-2&&p.area>0&&p.local.every(([x,y])=>y>=-1e-5&&y<=89.00001))
 let clash=false
 for(let i=0;i<4;i++)for(let j=i;j<4;j++){
  let a=parts[i].loop,b=parts[j].loop
  for(let l=0;l<a.length;l++)for(let r=0;r<b.length;r++)if(intersects(a[l],a[(l+1)%a.length],b[r],b[(r+1)%b.length]))clash=true
 }
 const spare=length/Math.hypot(1,slope[0])-2*reach
 const valid=ok&&!clash&&seams.every(s=>s.contact>0)&&spare>0
 return {arms,axes,slope,N,parts,seams,valid,ok,clash,spare,reach,end,ht,tilt:Math.atan(slope[0]),length}
}

export function woodGuard(types,D,stock,trim,kerf){
 const finite=Number.isFinite(trim)&&trim>=0&&trim<=200&&Number.isFinite(kerf)&&kerf>=.1&&kerf<=30
 const net=stock-2*trim
 const all=types.map(type=>({name:type.name,qty:type.q,len:used(type,D)})).sort((a,b)=>b.len-a.len)
 const long=all.filter(x=>x.len>net+1e-8),qty=long.reduce((q,x)=>q+x.qty,0)
 const max=all[0]
 const text=!finite?'Revisa los campos de corte y saneado.':qty?qty+' piezas de '+long.length+' familias superan '+net.toFixed(1)+' mm útiles. La más larga es '+max.name+' con '+max.len.toFixed(1)+' mm de reserva. Excede por '+(max.len-net).toFixed(1)+' mm.':''
 return {ok:finite&&qty===0,net,long,qty,max,text}
}

export const frameIndex=a=>(a.k-1)*2+(a.side==='↓'?1:0)
export function frameBook(c){
 const {n,m,D,H,cut=.5,gain=1,top=0,w,t}=c
 const all=layout(n,D,H/D,m,cut,gain,top),models=[],lookup=new Map(),types=[]
 for(let a of all){
  const key=frameIndex(a)
  if(!lookup.has(key)){
   const p=panel(a,t,{neck:c.neck??13,depth:c.depth??10,flare:c.flare??.32,radius:c.radius??4},w)
   p.f=a
   p.ok=p.rin>=w+1&&p.corners.every(v=>v.key&&v.key.shoulder>0&&v.key.throat>0)&&p.rails.every(r=>r.vol>0&&r.g.attributes.position.count===3*(r.flat.length*4-4)&&r.back.concat(r.flat).every(([x,y])=>x>=-.001&&x<=r.len+.001&&y>=-.001&&y<=w+.001))
   lookup.set(key,models.length);models.push(p)
   types.push({name:'B'+a.k+a.side,f:p.rails[0].len/D,q:n,extra:0},{name:'A'+(a.k+(a.side==='↓'?1:0))+a.side,f:p.rails[1].len/D,q:2*n,extra:0})
  }
  a.idx=lookup.get(key)
 }
 return {all,models,types}
}
