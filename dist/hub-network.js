import * as T from './three.js'
import {makeMesh} from './precision.js'
import {hubSolids,survey} from './hub.js'
const V=(...a)=>new T.Vector3(...a)
import {partsFor,connections,hubAt} from './strut.js'
import {vertexId} from './precision.js'
const teal=0x43c0b1,red=0xff6545
const memory=new WeakMap()
export function currentNetwork(book,gap,profile={}){
 const key=JSON.stringify([gap,profile])
 const memo=memory.get(book)
 if(memo?.key===key)return memo
 const all=survey(book,{...profile,shape:'round',gap})
 const parts=partsFor(book,all),links=connections(book,parts)
 const noRoom=[...parts.values()].filter(b=>!b.ok)
 const result={all,gap,key,parts,links,detail:new Map(),buffers:new Map(),overlap:noRoom.reduce((s,b)=>s+b.qty,0),count:all.cases.reduce((s,r)=>s+(r.k?book.cfg.n:1),0)}
 memory.set(book,result);return result
}
// A panel uses three existing edges and three existing nodes. Select a
// representative horizontal edge per ring, then find its common neighbours.
export function triangles(book){
 const links=new Map(),faces=[]
 for(const p of book.placements){
  for(const [id,other] of [[p.from,p.to],[p.to,p.from]]){
   if(!links.has(id))links.set(id,new Map())
   links.get(id).set(other,p)
  }
 }
 for(const e of book.placements){
  if(e.i!==0||!(e.code==='BASE'||/^H/.test(e.code)))continue
  for(const [id,a] of links.get(e.from)){
   const b=links.get(e.to).get(id)
   if(!b)continue
   const apex=a.from===id?a.a:a.p
   const center=e.a.clone().add(e.p).add(apex).multiplyScalar(1/3)
   const X=e.p.clone().sub(e.a).normalize()
   const Z=X.clone().cross(apex.clone().sub(e.a)).normalize()
   if(Z.dot(center)<0)Z.negate()
   const Y=Z.clone().cross(X)
   if(Y.y<0){Y.negate();X.negate()}
   const label=e.code+' · '+(apex.y>e.a.y?'superior':'inferior')
   faces.push({label,edges:[e,a,b],center,view:new T.Matrix4().makeBasis(X,Y,Z).setPosition(center).invert()})
  }
 }
 return faces
}
const palette=[0xf4ac60,0x60bcb6,0xd9744e,0xffda9c,0x93b2db,0xc896ad]
const move=v=>new T.Matrix4().makeTranslation(v.x,v.y,v.z)
const mid=x=>Math.max(0,x-.3)*115
export function localHub(net,r){
 if(!net.detail.has(r.k))net.detail.set(r.k,hubSolids(r))
 return net.detail.get(r.k)
}
function geometry(net,key,create){
 if(!net.buffers.has(key)){
  const g=create()
  g.computeBoundingBox()
  net.buffers.set(key,g)
 }
 return net.buffers.get(key)
}
export function coreBuffer(h){
 const g=makeMesh(h.arr),shades=new Float32Array(h.arr.length).fill(1)
 for(const [a,b] of h.floors)shades.fill(.30,a*3,b*3)
 g.setAttribute('color',new T.BufferAttribute(shades,3))
 return g
}
export function networkView({book,net,k,mode,sep=0,member=0,isolated,spread,mesh,baseTri,panel=0,openings,focus,frontSlice,barView={}}){
 const {cfg}=book,{n,t,w,top}=cfg,{all,links}=net
 const hub=all.cases.find(r=>r.k===k)
 const box=new T.Box3(),origin=V()
 const panels=mode==='tri'||baseTri?triangles(book):[]
 const face=baseTri?panels.find(t=>t.label.startsWith('BASE')):panels[panel]||panels[0]
 if((baseTri||mode==='tri')&&!face)throw Error('No hay triángulos cerrados en esta retícula.')
 let disks=0,lines=0,blocked=0,err='',selected=null,labels=[]
 const put=(g,col,matrix)=>{
  const o=mesh(g,col,V(),false)
  if(g.attributes.color)o.material.vertexColors=true
  if(matrix)o.applyMatrix4(matrix)
  if(face)o.applyMatrix4(face.view)
  o.updateMatrixWorld()
  if(!g.boundingBox)g.computeBoundingBox()
  box.union(g.boundingBox.clone().applyMatrix4(o.matrixWorld))
  return o
 }
 function core(r,mat){
  let g,col=teal
  try{g=geometry(net,'hub'+r.k,()=>coreBuffer(localHub(net,r)))}
  catch(e){
   // A blank is marked as blocked, never exported as a slotted part.
   err||=e.message
   g=geometry(net,'blank'+r.k,()=>new T.CylinderGeometry(r.R,r.R,r.t,64).rotateX(Math.PI/2).translate(0,0,r.front-r.t/2))
   col=red
  }
  put(g,col,mat);disks++
 }
 function beam(entry,mat,col){
  const {bar}=entry
  if(!bar.ok)return
  const g=geometry(net,bar.code,()=>makeMesh(bar.surface.arr))
  put(g,col,mat);lines++
 }
 function guide(entry,mat){
  const {edge,bar}=entry
  // A thin line is the nominal axis, not a made-up negative-length solid.
  const a=edge.a.clone().applyMatrix4(mat),b=edge.p.clone().applyMatrix4(mat)
  const d=b.clone().sub(a)
  const rot=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize())
  put(new T.CylinderGeometry(2,2,d.length(),6),red,new T.Matrix4().compose(a.lerp(b,.5),rot,V(1,1,1)))
  blocked++;err||=bar.code+' · '+bar.error
 }
 const detail=['foot','detail','crown'].includes(mode)&&!baseTri
 const solo=mode==='strut'||detail&&isolated
 if(detail)selected=links.at(k,hub.node.arms[member]||hub.node.arms[0])
 if(mode==='strut'){
  const copies=links.byCode.get(barView.family)||[...links.byCode.values()].find(v=>v[0].bar.ok)||[...links.byCode.values()][0]
  selected=copies[barView.copy]||copies[0]
 }
 if(solo){
  const {bar,ends,matrix}=selected
  if(bar.ok){
   beam(selected,null,0xf2ac5c)
   const up=matrix.clone().invert()
   if(barView.hubs)for(const [i,e] of ends.entries()){
    const m=up.clone().multiply(hubAt(e.r,n,e.sector))
    const axis=V(0,0,-1).transformDirection(m)
    const shift=axis.multiplyScalar(Math.min(1,sep/.35)*(t+4))
    shift.x+=(i?1:-1)*mid(sep)
    core(e.r,move(shift).multiply(m))
   }
   labels=[V(0,w/2,t),V(bar.span,w/2,t)]
  }else{
   const mat=new T.Matrix4().makeBasis(bar.a.e,bar.a.B,bar.a.Z).setPosition(bar.left.node.O)
   const inv=turnForEdge(mat,selected.edge.i,n).invert()
   guide(selected,inv)
   for(const e of ends)core(e.r,inv.clone().multiply(hubAt(e.r,n,e.sector)))
  }
 }else if(detail){
  core(hub,null)
  const inv=hubAt(hub,n).invert()
  for(const [i,arm] of hub.node.arms.entries()){
   const entry=links.at(k,arm)
   if(!entry.bar.ok){guide(entry,inv);continue}
   const s=spread||i===member?sep:0
   const push=V(arm.u.x*mid(s),arm.u.y*mid(s),Math.min(1,s/.3)*(hub.p.pocket+5))
   beam(entry,move(push).multiply(inv).multiply(entry.matrix),palette[i%6])
  }
 }else{
  const live=mode==='doors'&&!!openings?.complete&&openings.plans.length>0
  const shown=new Set(),unknown=new Map()
  const edges=face?face.edges:live?openings.all:book.placements
  for(const [i,edge] of edges.entries()){
   if(live&&!edge.matrix)continue
   const {a,p}=edge,entry=links.byId.get(edge.id),b=entry?.bar
   if(mode==='rim'&&(!b||b.k!==top||b.j!==top))continue
   if(live&&focus&&frontSlice&&Math.max(a.dot(focus.radial),p.dot(focus.radial))<=0)continue
   shown.add(edge.from);shown.add(edge.to)
   if(entry&&!edge.owners){
    if(!b.ok){guide(entry,new T.Matrix4());continue}
    const mat=entry.matrix.clone()
    if(face&&(spread||member===i)){
     const push=a.clone().lerp(p,.5).sub(face.center).normalize().multiplyScalar(sep*b.L*.19)
     mat.premultiply(move(push))
    }
    beam(entry,mat,b.code==='BASE'?0xaf6b3c:b.code.startsWith('H')?0xe5954d:b.code.endsWith('D')?0xe2a261:0xffc579)
   }else{
    // Non-standard aperture members stay explicit studies, never regular stock.
    unknown.set(edge.from,a);unknown.set(edge.to,p)
    const x=p.clone().sub(a).normalize(),normal=Math.abs(x.y)>.99?V(0,0,1):V(0,1,0)
    const y=normal.cross(x).normalize(),z=x.clone().cross(y)
    put(new T.BoxGeometry(a.distanceTo(p),w,t),0xb6db88,new T.Matrix4().makeBasis(x,y,z).setPosition(a.clone().lerp(p,.5)))
    lines++
   }
  }
  for(const r of all.cases)for(let i=0;i<(r.k?n:1);i++){
   const id=vertexId(r.k,i,n)
   if(shown.has(id)){unknown.delete(id);core(r,hubAt(r,n,i))}
  }
  for(const pos of unknown.values())put(new T.SphereGeometry(w*.58,10,8),0xf3d643,move(pos))
  if(live)err='Vanos de referencia · núcleos especiales sin resolver'
 }
 if(box.isEmpty())throw Error('Faltan barras en este nivel.')
 let span=Math.max(...box.getSize(origin).toArray())*(detail&&!solo?1.03:1)
 let target=box.getCenter(origin)
 if(solo&&selected.bar.ok&&['E1','E2'].includes(barView.focus)){
  const i=Number(barView.focus==='E2'),e=i?selected.bar.finish:selected.bar.start
  const length=Math.min(selected.bar.span,e.maxX-e.minX)
  target=V(i?selected.bar.span-length*.35:length*.35,w/2,t/2)
  span=Math.max(w*1.45,length*1.5)
  if(barView.hubs)span+=mid(sep)
 }
 return {target,span,lines,disks,hub,detail,err,face,panels,selected,solo,labels,blocked}
}
function turnForEdge(mat,i,n){
 return new T.Matrix4().makeRotationY(2*Math.PI*i/n).multiply(mat)
}
