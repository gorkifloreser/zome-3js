// Study in the plane of two real axes. X follows the receiver, Z is
// the sliding direction. Shoulders bear at Y=0. Units are mm.
import * as T from './three.js'
import {auditMesh} from './precision.js'
import {tools} from './cam-core.js'
const {sin,cos,tan,PI,abs,min,max}=Math
const rad=PI/180
export const dovetail=tools.find(x=>x.id==='45804')
export const referenceBit={id:'W04022',shank:6.35,d:6.35,h:50.8,L:101.6,
 url:'https://spetools.com/products/spetool-w04022-spiral-up-cut-router-bit-1-4-dia-1-4-shank-4-extra-long'}
export const seatDefaults={depth:12,neck:13,gap:.15,floor:.4,mixed:false,round:true,angle:90,w:90,t:39}
const alpha=dovetail.a*rad
const fillet=1/cos(alpha)+tan(alpha)
// Section of the right flank. Arcs tangent to the 14° line and the
// shoulders. Sagitta bound for each 2° chord < 0.0005 mm at R3.2.
function flank(width,d,r){
 const x=width/2
 if(!r)return [[x,0],[x+d*tan(alpha),-d]]
 const pts=[]
 const arc=(cx,cy,start,end)=>{
  const steps=Math.ceil(abs(end-start)/2)
  for(let i=0;i<=steps;i++){
   const theta=(start+(end-start)*i/steps)*rad
   pts.push([cx+r*cos(theta),-cy-r*sin(theta)])
  }
 }
 arc(x+r*fillet,r,270,180-dovetail.a)
 arc(x+d*tan(alpha)-r*fillet,d-r,-dovetail.a,90)
 return pts
}
const opposite=pts=>pts.map(([x,y])=>[-x,y]).reverse()
export function prism(pts,w,cut=false){
 const tris=T.ShapeUtils.triangulateShape(pts.map(([x,y])=>new T.Vector2(x,y)),[])
 const a=[],lo=-w/2,hi=cut?0:w/2
 if(!T.ShapeUtils.isClockWise(pts.map(([x,y])=>new T.Vector2(x,y)))){
  for(const [i,j,k] of tris)a.push(...pts[i],hi,...pts[j],hi,...pts[k],hi,...pts[k],lo,...pts[j],lo,...pts[i],lo)
  for(let i=0;i<pts.length;i++){
   const u=pts[i],v=pts[(i+1)%pts.length]
   a.push(...u,lo,...v,lo,...v,hi,...v,hi,...u,hi,...u,lo)
  }
  return a
 }
 return prism([...pts].reverse(),w,cut)
}
export function designSeat(opts={}){
 const p={...seatDefaults,...opts}
 const {depth,neck,gap,floor,mixed,round,angle,w,t}=p
 for(const [field,value,a,b] of [['Profundidad',depth,10,12.7],['Cuello',neck,10,35],['Holgura',gap,0,1.5],['Fondo libre',floor,0,1],['Ancho',w,30,150],['Espesor',t,20,110],['Ángulo',angle,10,170]]){
  if(!Number.isFinite(value)||value<a||value>b)throw Error(field+' fuera del intervalo de estudio ('+a+' a '+b+').')
 }
 const h=depth-floor,r=round?3.2:0,theta=angle*rad,k=cos(theta)/sin(theta)
 const Ht=mixed?75:t,Hw=mixed?75:w
 const male=flank(neck,h,r),female=flank(neck+2*gap,depth,r)
 const half=t/(2*sin(theta)),shoulder=half-male[0][0]
 if(shoulder<=0)throw Error('El cuello consume el asiento. Reduce su ancho o aumenta el espesor del macho.')
 const stockMargin=min(...male.map(([x,y])=>half-x-abs(k*y)))
 const shift=k*Ht/2 // male and receiver centre lines intersect at the node
 const L=max(168,2*(half+abs(shift)+20))
 const xL=-L/2-shift,xR=L/2-shift
 const H=[[xL,-Ht],[xR,-Ht],[xR,0],...female,...opposite(female),[xL,0]]
 // Clip at a plane perpendicular to the incoming timber's axis.
 const len=max(98,abs(k)*t/2+42)
 const a=len*cos(theta),b=len*sin(theta),dx=sin(theta)*t/2,dy=cos(theta)*t/2
 const M=[[-half,0],...opposite(male).reverse(),...male.slice().reverse(),[half,0],[a+dx,b-dy],[a-dx,b+dy]]
 const prismH=prism(H,Hw),prismM=prism(M,w)
 const audit=[auditMesh(prismH),auditMesh(prismM)]
 if(!audit.every(v=>v.ok))throw Error('La malla de estudio no cerró. Cambia la sección o el ángulo.')
 // Both profiles are invariant in Z. Their polygonal sides are linear
 // between vertices, hence worst clearance is at the union of break points.
 const at=(path,y)=>{
  for(let i=1;i<path.length;i++){
   const [x0,y0]=path[i-1],[x1,y1]=path[i]
   if(y>=y1-1e-9&&y<=y0+1e-9)return x0+(x1-x0)*(y-y0)/(y1-y0)
  }
  throw Error('Sección fuera del perfil')
 }
 const clearance=min(...[...male,...female].filter(([,y])=>y>=-h-1e-9).map(([,y])=>at(female,y)-at(male,y)))
 const throat=neck+2*gap+2*r*(fillet-1),head=neck+2*h*tan(alpha)-2*r*(fillet-1)
 const capture=(head-throat)/2,straight=h-2*r*(1+sin(alpha))
 const floorWidth=2*female.at(-1)[0]
 const cut=floorWidth-dovetail.d
 const support=min(Hw,w)*shoulder*2
 const mixSide=max(0,(w-Hw)/2),tilt=abs(angle-90)
 const marks={clearance,low:clearance-.4,high:clearance+.4,throat,head,capture,straight,stockMargin,
  floorWidth,cut,shoulder,support,wall:Ht-depth,tilt,shift,mixSide,span:max(0,(Hw+w)/2+16),h,
  minNeck:dovetail.d-2*(gap+depth*tan(alpha)-r*fillet),radius:r,
  slopeSpan:t*abs(k),rootDifference:r*fillet}
 return {p,marks,H,M,Ht,Hw,L,prismH,prismM,audit}
}
// Local coordinates of the ACTUAL site axes for the surrounding diagram.
// The projected pair is unflipped, even for obtuse opening angles.
export function locateSeat(book,pair,r){
 const u=new T.Vector3(...pair.u),v=new T.Vector3(...pair.v).multiplyScalar(pair.reverse?-1:1)
 const z=u.clone().cross(v).normalize(),y=z.clone().cross(u).normalize()
 const arm=book.placements.find(q=>q.id===pair.a)
 const origin=arm.from===pair.id?arm.a:arm.p
 const world=new T.Matrix4().makeBasis(u,y,z)
 world.setPosition(origin.clone().addScaledVector(y,r.Ht/2).addScaledVector(u,r.marks.shift))
 const inv=world.clone().invert(),local=pt=>pt.clone().applyMatrix4(inv)
 const lines=book.placements.map(e=>({id:e.id,a:local(e.a),b:local(e.p),touch:e.from===pair.id||e.to===pair.id}))
 return {lines,world,origin:local(origin)}
}
