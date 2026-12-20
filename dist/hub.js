// Separate coupon for the unmodified lattice. X/Y tangent, Z out of shell.
// Arms run from the vertex outwards. Keep the real 3D slope, design the
// transverse edge parallel to each facet. Check roll at the opposite end.
import {disk,rimBetween,circleLayout,diskMargin} from './round-hub.js'
import * as T from './three.js'
import {keyPath} from './keys.js'
import {stockSample} from './strut.js'
import {auditMesh} from './precision.js'
const {PI,sin,cos,tan,abs,min,max,atan2,hypot,acos}=Math
const tau=2*PI,rad=PI/180,epsilon=1e-7
export const roundDefaults=(w)=>({pocket:12.5,depth:w<84?12:14,neck:12,gap:.15,flare:14,single:true,shape:'round'})
export const hubDefaults={pocket:20,depth:20,neck:32,gap:.15,flare:14}
const rotate=(a,x,y=0)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)]
const range=a=>max(...a)-min(...a)
const xy=(face,x,y)=>rotate(face.a,x,y)
const dot=([x,y],a)=>x*cos(a)+y*sin(a)
const check=(x,l,u,name)=>{if(!Number.isFinite(x)||x<l||x>u)throw Error(name+' debe estar entre '+l+' y '+u+'.')}
function ordered(node){
 const arms=node.arms.map(arm=>({arm,a:(atan2(arm.u.y,arm.u.x)+tau)%tau})).sort((a,b)=>a.a-b.a)
 const faces=[]
 let smallest=tau
 for(const [i,x] of arms.entries()){
  const arc=(arms[(i+1)%arms.length].a-x.a+tau)%tau
  smallest=min(smallest,arc)
  // Extra flat sides close wide sectors at the rim. No fake sockets.
  const n=Math.ceil((arc-epsilon)/(PI/2))
  faces.push(x)
  for(let j=1;j<n;j++)faces.push({a:(x.a+j*arc/n)%tau})
 }
 if(smallest<1e-5)throw Error('Dos barras comparten proyección. Se necesita otra disposición.')
 faces.sort((a,b)=>a.a-b.a)
 for(const [i,f] of faces.entries()){
  f.arc=(faces[(i+1)%faces.length].a-f.a+tau)%tau
  f.prev=(f.a-faces[(i+faces.length-1)%faces.length].a+tau)%tau
 }
 return {faces,smallest}
}
// Minimum caliper width of the convex blank. Every candidate axis is
// normal to one side. Other orientations are sampled to economise stock.
export function stockLayout(corners,w,pad=0){
 let best,caliper=Infinity
 for(const a of [...corners.map((p,i)=>{
  const q=corners[(i+1)%corners.length]
  return atan2(q[1]-p[1],q[0]-p[0])
 }),...Array.from({length:180},(_,i)=>i*rad)]){
  const X=corners.map(p=>dot(p,a)),Y=corners.map(p=>dot(p,a+PI/2))
  const width=range(Y),L=range(X),count=Math.ceil((width+2*pad-epsilon)/w)
  caliper=min(caliper,width)
  if(!best||count*(L+2*pad)<best.count*(best.L+2*pad)-1e-6)best={a,width,L,count,x:(max(...X)+min(...X))/2,y:(max(...Y)+min(...Y))/2}
 }
 return {...best,caliper,pad}
}
// Keep stock count fixed. Allow up to 10% more length to avoid putting
// glue lines in a socket. 1 degree grid plus facet directions, 1 mm shifts.
function placeSeams(corners,w,pad,paths,round){
 const base=round?circleLayout(round.R,w,pad):stockLayout(corners,w,pad)
 if(base.count===1)return base
 const half=w*base.count/2
 let best=null
 for(const a of [base.a,...Array.from({length:180},(_,i)=>i*rad)]){
  const X=round?[-round.R,round.R]:corners.map(p=>dot(p,a)),Y=round?X:corners.map(p=>dot(p,a+PI/2))
  const L=range(X),width=range(Y),lo=max(...Y)+pad-half,hi=min(...Y)-pad+half
  if(lo>hi+epsilon||L+2*pad>(base.L+2*pad)*1.1)continue
  const offsets=paths.map(path=>{
   let l=Infinity,h=-Infinity
   for(const p of path){const d=dot(p,a+PI/2);l=min(l,d);h=max(h,d)}
   return [l,h]
  })
  const shifts=[(lo+hi)/2,hi]
  for(let d=lo;d<hi;d+=1)shifts.push(d)
  for(const y of shifts){
   let margin=Infinity,crossed=0
   for(const [l,h] of offsets){
    const j=max(1,min(base.count-1,Math.round(((l+h)/2-y+half)/w)))
    const s=y-half+j*w,clear=max(l-s,s-h)
    if(clear<=0)crossed++
    margin=min(margin,clear)
   }
   const score=crossed*10000-min(margin,6)*100
   if(!best||score<best.score-epsilon||abs(score-best.score)<epsilon&&L<best.L-epsilon)
    best={...base,L,width,x:(max(...X)+min(...X))/2,y,a,score,margin}
  }
 }
 return best||base
}
export function hubSize(book,k,fields={}){
 const p={...(fields.shape==='round'?roundDefaults(book.cfg.w):hubDefaults),...fields},node=book.nodes[k]
 if(!node?.arms.length)throw Error('Elige un nudo de la estructura activa.')
 const {t,w}=book.cfg
 const {depth,neck,flare,pocket,gap}=p
 check(depth,12,28,'La entrada radial en mm');check(neck,p.shape==='round'?10:16,42,'El cuello en mm')
 check(flare,8,22,'El ángulo en grados');check(gap,0,1.5,'El juego en mm')
 check(pocket,10,min(p.shape==='round'?12.7:22,t-12),'El vaciado en mm')
 const orderedNode=ordered(node),{smallest}=orderedNode
 const faces=p.shape==='round'?orderedNode.faces.filter(f=>f.arm):orderedNode.faces
 const round=p.shape==='round'?disk(w,p,faces):null
 const opt={neck,depth,radius:3.6,flare:tan(flare*rad)}
 const male=round?.male??keyPath(w,opt,24),female=round?.female??keyPath(w,{...opt,depth:depth+gap,neck:neck+2*gap},24)
 if(min(female.minR,male.minR)<3.2-1e-8)throw Error('Radio inferior a 3.2 mm. Reduce el cuello o el ángulo.')
 const key=round?[]:female.line.slice(1,-1)
 // Reserves a 6 mm half-web at each radial bisector and 2 mm of
 // geometric space beside both edges of each timber at the shoulder.
 const half=round?.female.halfWidth??max(...key.map(v=>abs(v.x-w/2)))
 const R=round?.R??Math.ceil(10*max(...faces.filter(f=>f.arm).map(f=>{
  const a=min(f.arc,f.prev)/2
  return max((w/2+2)/tan(a),depth+gap+(half*cos(a)+6)/sin(a))
 })))/10
 const corners=round?[[R,0],[0,R],[-R,0],[0,-R]]:faces.map(f=>xy(f,R,-R*tan(f.prev/2)))
 const ports=faces.filter(f=>f.arm)
 for(const f of ports){
  const {tilt}=f.arm
  // Align each recess with the SAME flat face at E1 and E2.
  // roll is measured around the member axis, not the node normal.
  const rho=round?f.arm.roll:0
  const slope=tan(tilt),halfZ=t/(2*cos(tilt)*cos(rho))
  f.cross=tan(rho)/cos(tilt)
  f.floor=(x,y=0)=>x*slope+y*f.cross-halfZ
  f.Z=2*halfZ
  f.shoulder=R*cos(f.delta||0)/cos(tilt)
  f.samples=round?[...female.cut,...round.mouth].map(([x,y])=>f.floor(...rotate(f.delta,x,y))):[f.floor(R),f.floor(R-depth-gap)]
  f.minWeb=round?.web??2*((R-depth-gap)*sin(min(f.arc,f.prev)/2)-half*cos(min(f.arc,f.prev)/2))
 }
 const front=min(...ports.flatMap(f=>f.samples))+pocket
 for(const f of ports){f.deep=front-min(...f.samples);f.shallow=front-max(...f.samples)}
 const blank=round?circleLayout(R,w,0):stockLayout(corners,w)
 const stock=placeSeams(corners,w,15,ports.map(f=>contour({R,w},f,female)),round)
 const support=min(...ports.map(f=>f.shallow))
 const wall=t-pocket,web=min(...ports.map(f=>f.minWeb)),grip=(male.head-female.throat)/2
 return {k,p,node,t,w,R,reason:round?.reason||'',round,faces,ports,corners,front,smallest:smallest/rad,blank,stock,wall,web,grip,support,male,female}
}
export function survey(book,p){
 const cases=book.nodes.filter(n=>n.arms.length).map(n=>hubSize(book,n.k,p))
 const get=(arm)=>cases.find(c=>c.k===arm.k).ports.find(f=>f.arm.id===arm.id)
 const bars=book.bars.map(b=>{
  const a=get(b.a),z=get(b.b),space=b.L-a.shoulder-z.shoulder
  const normal=arm=>arm.Z.clone().applyAxisAngle(arm.e,-arm.roll)
  const roll=acos(min(1,abs(normal(b.a).dot(normal(b.b).applyAxisAngle(new T.Vector3(0,1,0),b.di*tau/book.cfg.n)))))/rad
  return {code:b.code,k:b.a.k,j:b.b.k,qty:b.qty,space,roll}
 })
 for(const r of cases){
  r.adjacent=bars.filter(b=>b.k===r.k||b.j===r.k)
  r.space=min(...r.adjacent.map(b=>b.space))
  r.roll=max(...r.adjacent.map(b=>b.roll))
 }
 return {cases,bars}
}
function faceTri(out,path,height,flip=false){
 const tris=T.ShapeUtils.triangulateShape(path.map(([x,y])=>new T.Vector2(x,y)),[])
 for(const tri of tris)for(const i of flip?[...tri].reverse():tri)out.push(...path[i],height(path[i]))
}
function side(out,poly){
 const c=poly.reduce((a,p)=>a.add(new T.Vector3(...p)),new T.Vector3()).multiplyScalar(1/poly.length).toArray()
 for(let i=0;i<poly.length;i++)out.push(...c,...poly[i],...poly[(i+1)%poly.length])
}
const contour=(r,f,key)=>key.cut?key.cut.map(([x,y])=>xy(f,x,y)):key.line.slice(1,-1).map(p=>xy(f,r.R-p.y,p.x-r.w/2))
export function hubSolids(r){
 if(r.reason)throw Error(r.reason)
 if(r.support<.01)throw Error('Al menos una barra queda fuera del bloque. La diferencia entre fondos es excesiva. Revisa el nivel o el vaciado.')
 const {front,faces,t,w,R,corners}=r
 const floors=[],arr=[],perimeter=[],sockets=[],tails=[],outline=[]
 for(const [i,f] of faces.entries()){
  const rim=r.round?rimBetween(r.round,f,faces[(i+faces.length-1)%faces.length]):[corners[i]]
  for(const v of rim){outline.push(v);perimeter.push({v,h:front})}
  if(!f.arm)continue
  const path=contour(r,f,r.female),bottom=p=>f.floor(dot(p,f.dir??f.a),dot(p,(f.dir??f.a)+PI/2))
  outline.push(...path);sockets.push(path)
  const mouth=r.round?r.round.mouth.map(([x,y])=>xy(f,x,y)):[path[0],path.at(-1)]
  perimeter.push(...mouth.map(v=>({v,h:bottom(v)})))
  const begin=arr.length/3
  faceTri(arr,[...path,...mouth.slice(1,-1).reverse()],bottom)
  floors.push([begin,arr.length/3])
  for(let j=0;j<path.length-1;j++){
   const a=path[j],b=path[j+1]
   side(arr,[[...a,bottom(a)],[...b,bottom(b)],[...b,front],[...a,front]])
  }
  if(r.round){tails.push(stockSample(r,f));continue}
  const end=R+min(155,max(55,f.arm.L*cos(f.arm.tilt)-R))
  const head=[xy(f,R,-w/2),...contour(r,f,r.male),xy(f,R,w/2)]
  const armPath=[...head,xy(f,end,w/2),xy(f,end,-w/2)].reverse()
  const part=[]
  faceTri(part,armPath,bottom,true);faceTri(part,armPath,p=>bottom(p)+f.Z)
  for(let j=0;j<armPath.length;j++){
   const a=armPath[j],b=armPath[(j+1)%armPath.length]
   side(part,[[...a,bottom(a)],[...b,bottom(b)],[...b,bottom(b)+f.Z],[...a,bottom(a)+f.Z]])
  }
  tails.push({arr:part,f,armPath})
 }
 faceTri(arr,outline,()=>front)
 const z=front-t
 for(let i=0;i<perimeter.length;i++){
  const {v:a,h:ha}=perimeter[i],{v:b,h:hb}=perimeter[(i+1)%perimeter.length]
  const mouth=ha<front&&hb<front
  const sidePoly=[[...a,z],[...b,z]]
  if(hb<front)sidePoly.push([...b,hb])
  if(!mouth)sidePoly.push([...b,front],[...a,front])
  if(ha<front)sidePoly.push([...a,ha])
  side(arr,sidePoly)
  arr.push(0,0,z,...b,z,...a,z)
 }
 const audit=[arr,...tails.map(t=>t.arr)].map(auditMesh)
 if(!audit.every(q=>q.ok))throw Error('La geometría del núcleo o una barra no cierra. Cambia el perfil.')
 return {arr,tails,sockets,outline,audit,floors}
}

// Sweep the two polygonal sections at their combined breakpoints. The
// half width is affine between them. At y=0 test only the mouth of the key.
export function flankMargin(r){
 if(r.round)return diskMargin(r.round)
 const side=key=>key.line.slice(1,1+(key.line.length-2)/2).map(p=>[Math.max(0,p.y),r.w/2-p.x])
 const A=side(r.male),B=side(r.female)
 function width(points,h){
  for(let i=1;i<points.length;i++){
   const [y,x]=points[i-1],[v,u]=points[i]
   if(h<=v+1e-8)return x+(u-x)*(h-y)/(v-y)
  }
  throw Error('El saliente supera la profundidad de entrada.')
 }
 return min(...A.concat(B).filter(([h])=>h<=A.at(-1)[0]+1e-8).map(([h])=>width(B,h)-width(A,h)))
}
export function review(r,cam){
 const {L,count,pad,a,y}=r.stock
 const length=Math.ceil(L+2*pad),width=r.w*count
 const seams=Array.from({length:count-1},(_,i)=>y-width/2+(i+1)*r.w)
 const bonds=r.ports.filter(f=>{
  const sample=contour(r,f,r.female).map(q=>dot(q,a+PI/2))
  return seams.some(s=>s>=min(...sample)&&s<=max(...sample))
 }).map(f=>f.arm.id)
 const fits=(x,y)=>x<=cam.tableX&&y<=cam.tableY
 const maxZ=max(...r.ports.map(f=>f.Z))
 return {length,width,bonds,maxZ,fits:fits(length,width)||fits(width,length),lateral:flankMargin(r),
  clearance:r.p.gap-.4,unreached:max(0,r.t-44),blocking:r.adjacent.filter(b=>b.space<=0)}
}
