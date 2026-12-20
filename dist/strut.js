// End coordinates in the straight stock frame. x follows E1 → E2.
// A socket lies in a tangent plane (u,v) and is open along the node normal.
// rho is the signed rotation from projected normal to the stock's Z about e.
// At E2 both x and y reverse. No scaling, blending or twisting the billet.
import * as T from './three.js'
import {limits,surfaces,auditMesh,matrixFor,vertexId} from './precision.js'
const {sin,cos,tan,abs,min,max,PI}=Math
const V=(...a)=>new T.Vector3(...a)
export const turn=(n,i)=>new T.Matrix4().makeRotationY(2*PI*i/n)
export function hubAt(r,n,i=0){
 const {X,Y,N,O}=r.node
 return turn(n,r.k?i:0).multiply(new T.Matrix4().makeBasis(X,Y,N).setPosition(O))
}
// Extend the concave shoulders only to the true projected corners of the stock.
// Split at both cross-section breakpoints so planar faces meet on shared edges.
export function stockEnd(r,arm){
 const {w,t,R,round}=r,{roll,tilt,extent}=arm
 if(!round)throw Error('La barra completa requiere un núcleo circular.')
 if(r.reason)throw Error(r.reason)
 if(r.support<.01)throw Error('No hay apoyo en el núcleo N'+r.k+'.')
 const c=cos(roll),s=sin(roll),ct=cos(tilt)
 if(c<=1e-6||ct<=1e-6)throw Error('Orientación del polín degenerada.')
 const turnY=(w*c-t*abs(s))/2
 const f=r.ports.find(p=>p.arm.id===arm.id)
 const path=[[f.minus,-extent],...f.tip,[f.plus,extent]]
 const outline=[path[0]]
 for(let i=1;i<path.length;i++){
  const [x,y]=path[i-1],[X,Y]=path[i]
  const ts=[]
  if(abs(Y-y)>1e-10&&abs(s)>1e-9){
   for(const b of new Set([turnY,-turnY])){
    const t=(b-y)/(Y-y)
    if(t>1e-9&&t<1-1e-9&&min(abs(b-y),abs(b-Y))>1e-8)ts.push(t)
   }
  }
  for(const t of ts.sort((a,b)=>a-b))outline.push([x+(X-x)*t,y+(Y-y)*t])
  outline.push(path[i])
 }
 const sections=outline.map(([x,y])=>limits(y,arm,r).map(q=>V(x/ct+q*tan(tilt),y*c+q*s,-y*s+q*c)))
 const points=sections.flat(),xs=points.map(p=>p.x)
 if(points.some(p=>!Number.isFinite(p.x+p.y+p.z)||abs(p.y)>w/2+1e-6||abs(p.z)>t/2+1e-6))throw Error('La punta sale de la sección real.')
 return {arm,sections,outline,minX:min(...xs),maxX:max(...xs),turnY}
}
// A true, perpendicular coupon cut from the identical stock, for the local
// CAM comparison. The full assembly uses the two-ended solids below.
export function stockSample(r,f){
 const start=stockEnd(r,f.arm),{w,t}=r
 const L=start.maxX+155
 const finish={sections:[-w/2,w/2].map(y=>[-t/2,t/2].map(z=>V(0,y,z)))}
 const {arr,good}=surfaces({start,finish,L},r)
 if(!good)throw Error('No cierra la probeta inclinada.')
 const node=r.node,arm=f.arm
 const matrix=hubAt(r,1).invert().multiply(new T.Matrix4().makeBasis(arm.e,arm.B,arm.Z).setPosition(node.O))
 for(let i=0;i<arr.length;i+=3)V(arr[i]+start.minX,arr[i+1]-w/2,arr[i+2]-t/2).applyMatrix4(matrix).toArray(arr,i)
 return {arr,f,start}
}
export function fullStrut(src,left,right,cfg){
 const start=stockEnd(left,src.a),finish=stockEnd(right,src.b)
 const span=src.L-start.minX-finish.minX,web=src.L-start.maxX-finish.maxX
 const space=src.L-left.ports.find(f=>f.arm.id===src.a.id).shoulder-right.ports.find(f=>f.arm.id===src.b.id).shoulder
 const piece={code:src.code,L:src.L,a:src.a,b:src.b,qty:src.qty,di:src.di,start,finish,web,span,space}
 if(!(web>1e-5&&space>1e-5))return {...piece,ok:false,error:'Sin tramo libre entre los cortes de E1 y E2.'}
 const surface=surfaces(piece,cfg)
 if(!surface.good)return {...piece,ok:false,error:'El contorno de la barra no se puede cerrar.'}
 const audit=auditMesh(surface.arr)
 if(!audit.ok)return {...piece,ok:false,error:'Malla abierta o con caras invertidas.'}
 return {...piece,surface,audit,ok:true}
}
export function partsFor(book,all){
 const byLevel=new Map(all.cases.map(r=>[r.k,r])),list=new Map()
 for(const [i,src] of book.bars.entries()){
  const left=byLevel.get(src.a.k),right=byLevel.get(src.b.k),family=all.bars[i]
  try{
   const piece=fullStrut(src,left,right,book.cfg)
   list.set(src.code,{...family,...piece,left,right})
  }catch(e){list.set(src.code,{...family,a:src.a,b:src.b,L:src.L,left,right,ok:false,error:e.message})}
 }
 return list
}
// Every occurrence, including rotational copies of the apex, has unique
// port labels. For the apex the canonical T01 rotates to the sector's Txx.
export function connections(book,parts){
 const byId=new Map(),byPort=new Map(),byCode=new Map()
 const {n}=book.cfg
 for(const edge of book.placements){
  const bar=parts.get(edge.code)
  const [a,b]=[bar.a,bar.b]
  const ends=[{node:edge.from,port:a.k?a.id:'T'+String(edge.i+1).padStart(2,'0'),sector:edge.i,r:bar.left,arm:a},
   {node:edge.to,port:b.id,sector:edge.j,r:bar.right,arm:b}]
  const entry={edge,bar,ends,matrix:bar.ok?matrixFor(bar,book.cfg,edge.i):null}
  byId.set(edge.id,entry)
  if(!byCode.has(edge.code))byCode.set(edge.code,[])
  byCode.get(edge.code).push(entry)
  for(const e of ends){
   const key=e.node+'/'+e.port
   if(byPort.has(key))throw Error('Puerto asignado dos veces en '+key)
   byPort.set(key,entry)
  }
 }
 const at=(k,arm)=>byPort.get(vertexId(k,0,n)+'/'+arm.id)
 return {byId,byPort,byCode,at}
}

