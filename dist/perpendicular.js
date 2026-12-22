// Perpendicular hub/strut coupon in the actual local frame of one Zome port.
// The female hub seat's face normal is aligned with the incoming strut axis.
// The 90-degree coupon is rigidly rotated; the underlying Zome node is not altered.
import * as T from './three.js'
import {designSeat} from './ari.js'
import {auditMesh} from './precision.js'
import {hubAt} from './strut.js'
import {perpendicularMachineMeshes} from './cnc-joint.js'

const V=(...a)=>new T.Vector3(...a)
const {abs}=Math

function transformMesh(source,matrix){
 const out=new Float64Array(source.length)
 const p=V()
 for(let i=0;i<source.length;i+=3)p.fromArray(source,i).applyMatrix4(matrix).toArray(out,i)
 return out
}

export function perpendicularSeat(r,arm,n,opts={}){
 if(!r||!arm||!Number.isInteger(n)||n<3)throw Error('Falta el nudo, la barra o el número de lados.')
 const inverse=hubAt(r,n).invert()
 const axis=arm.e.clone().transformDirection(inverse)
 const side=arm.B.clone().transformDirection(inverse)
 const normal=arm.Z.clone().transformDirection(inverse)
 const orthogonality=Math.max(abs(axis.dot(side)),abs(axis.dot(normal)),abs(side.dot(normal)))
 if(orthogonality>1e-7)throw Error('El marco local de la barra no es ortogonal.')
 // In this frame X is the receiver width, Y is the strut axis and Z is
 // the hub/strut section thickness. X × Y = Z (right-handed basis).
 const basis=new T.Matrix4().makeBasis(side,axis,normal.clone().negate())
 const determinant=basis.determinant()
 if(abs(determinant-1)>1e-7)throw Error('La orientación perpendicular no conserva una base rígida.')
 const model=designSeat({
  angle:90,w:r.w,t:r.t,depth:12,neck:16,gap:.45,
  floor:.4,round:true,...opts
 })
 const prismH=transformMesh(model.prismH,basis)
 const prismM=transformMesh(model.prismM,basis)
 const audit=[auditMesh(prismH),auditMesh(prismM)]
 if(!audit.every(x=>x.ok))throw Error('La transformación abrió una de las mallas.')
 return {
  ...model,prismHLocal:model.prismH,prismMLocal:model.prismM,prismH,prismM,audit,
  frame:{
   angle:90,axis:axis.toArray(),seatNormal:axis.toArray(),receiver:side.toArray(),thickness:normal.toArray(),
   orthogonalityError:orthogonality,determinant
  },
  joint:{type:'perpendicular-seat',angle:90,port:arm.id,node:r.k,units:'mm'},
  cncMeshes:perpendicularMachineMeshes({prismH:model.prismH,prismM:model.prismM})
 }
}
