// Review-only view of horizontal access corridors. +X east and -Z north.
// Pieces are cut away in the viewport only. The open surfaces are never exported.
import * as T from './three.js'
import {matrixFor,heightOf} from './precision.js'
const {sin,cos,PI,min,max,abs}=Math
export const bearings=[['Oriente',90],['Norte',0],['Poniente',270],['Sur',180],['Noreste',45],['Noroeste',315],['Sureste',135],['Suroeste',225]]
const vec=(...p)=>new T.Vector3(...p)
export function doors(book,choices,rotation){
 return choices.map(({dir,width,height,leafW,leafH,style="rect",sill=0,rise=0,swing=0,screen=false,inside=false,offset=0})=>{
  const azi=(bearings[dir][1]+rotation+offset+360)%360,a=azi*PI/180,radial=vec(sin(a),0,-cos(a)),right=vec(cos(a),0,sin(a))
  const {n,m,twist}=book.cfg
  const step=PI*2/n,normal=m*(PI/n+twist)+PI/n
  const delta=PI-a-normal,localOffset=delta-Math.round(delta/step)*step
  const radius=book.dim.base/2*cos(PI/n)/cos(localOffset)
  const planes=[[radial,0],[right,width/2],[right.clone().negate(),width/2],[vec(0,-1,0),height+sill]]
  if(sill>0)planes.push([vec(0,1,0),-sill])
  if(style!=='rect'){
   rise=Math.max(1,Math.min(rise,width/2,height-1))
   const R=((width/2)**2+rise*rise)/(2*rise),theta=Math.asin(width/(2*R))
   for(let j=-16;j<=16;j++)if(j!==0){
    const q=theta*j/16
    planes.push([right.clone().multiplyScalar(-sin(q)).add(vec(0,-cos(q),0)),R+(height+sill-R)*cos(q)])
   }
  }
  return {dir,sill,rise,style,screen,swing,inside,name:(screen?'Ventana ':'')+bearings[dir][0],azi,radial,right,width,height,leafW,leafH,radius,planes,hits:[],bad:height+sill>=heightOf(book.cfg)||width>=2*radius}
 })
}
function split(poly,normal,c){
 const inside=[],outside=[]
 let p=poly.at(-1),d=p.dot(normal)+c
 for(const q of poly){
  const t=q.dot(normal)+c
  if((d>=0)!==(t>=0)){
   const v=p.clone().lerp(q,d/(d-t))
   inside.push(v);outside.push(v)
  }
  ;(t>=0?inside:outside).push(q)
  p=q;d=t
 }
 return {inside,outside}
}
function subtract(poly,door,out){
 const kept=[]
 for(const [v,h] of door.planes){
  const {inside,outside}=split(poly,v,h)
  if(outside.length>2)kept.push(outside)
  if(inside.length<3){out.push(...kept);return false}
  poly=inside
 }
 out.push(...kept)
 return true
}
export function crossings(book,plans){
 const result=new Map(),{n,t,w}=book.cfg
 for(let b of book.bars)for(let i=0;i<n;i++){
  const mat=matrixFor(b,book.cfg,i)
  const pos=vec(b.span/2,w/2,t/2).applyMatrix4(mat)
  const bases=[b.span,w,t].map((len,j)=>vec().setFromMatrixColumn(mat,j).multiplyScalar(len/2))
  const near=plans.filter(door=>door.planes.every(([v,h])=>pos.dot(v)+h+bases.reduce((s,u)=>s+abs(u.dot(v)),0)>=-1e-4))
  if(!near.length)continue
  const id=b.code+'-'+String(i+1).padStart(2,'0'),verts=[],cut=new Set()
  const arr=b.surface.arr
  for(let k=0;k<arr.length;k+=9){
   let polys=[[0,3,6].map(j=>vec().fromArray(arr,k+j).applyMatrix4(mat))]
   for(let d of near){
    let next=[]
    for(let poly of polys)if(subtract(poly,d,next))cut.add(d)
    polys=next
   }
   for(let p of polys)for(let j=2;j<p.length;j++)for(let q of [p[0],p[j-1],p[j]])verts.push(q.x,q.y,q.z)
  }
  if(cut.size){
   for(let d of cut)d.hits.push(id)
   result.set(id,verts)
  }
 }
 return result
}
