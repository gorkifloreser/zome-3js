import * as T from './three.js'
import {makeMesh} from './precision.js'
import {hubSolids,survey} from './hub.js'
const V=(...a)=>new T.Vector3(...a)
const turn=(n,i)=>new T.Matrix4().makeRotationY(2*Math.PI*i/n)
const teal=0x43c0b1,red=0xff6545
const memory=new WeakMap()
export function currentNetwork(book,gap,profile={}){
 const key=JSON.stringify([gap,profile])
 const memo=memory.get(book)
 if(memo?.key===key)return memo
 const all=survey(book,{...profile,shape:'round',gap})
 const noRoom=all.bars.filter(b=>b.space<=0)
 const result={all,gap,key,detail:new Map(),overlap:noRoom.reduce((s,b)=>s+b.qty,0),count:all.cases.reduce((s,r)=>s+(r.k?book.cfg.n:1),0)}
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
function geometry(r){
 const g=new T.CylinderGeometry(r.R,r.R,r.t,40)
 g.rotateX(Math.PI/2);g.translate(0,0,r.front-r.t/2)
 return g
}
// Exteriors at true size for the large view. The short end samples in
// the node inspector are a separate mesh. No stretching or shrinking of
// the discs when the chosen geometry creates a collision.
export function networkView({book,net,k,mode,sep,member,isolated,spread,mesh,baseTri,panel=0,openings,focus,frontSlice}){
 const {cfg}=book,{n,t,w,m,top}=cfg
 const {all}=net,hub=all.cases.find(r=>r.k===k)
 const box=new T.Box3(),origin=V()
 const panels=mode==='tri'||baseTri?triangles(book):[]
 const face=baseTri?panels.find(t=>t.label.startsWith('BASE')):panels[panel]||panels[0]
 if((baseTri||mode==='tri')&&!face)throw Error('No hay triángulos cerrados en esta retícula.')
 let disks=0,lines=0,err=''
 const put=(g,col,matrix)=>{
  const o=mesh(g,col,V(),false)
  if(matrix)o.applyMatrix4(matrix)
  if(face)o.applyMatrix4(face.view)
  o.updateMatrixWorld()
  if(!g.boundingBox)g.computeBoundingBox()
  box.union(g.boundingBox.clone().applyMatrix4(o.matrixWorld))
  return o
 }
 const detail=['foot','detail','crown'].includes(mode)&&!baseTri
 if(detail){
  try{
   if(!net.detail.has(k))net.detail.set(k,hubSolids(hub))
   const h=net.detail.get(k)
   if(!isolated){
    const core=put(makeMesh(h.arr),teal)
    const shades=new Float32Array(h.arr.length).fill(1)
    for(const [a,b] of h.floors)shades.fill(.31,a*3,b*3)
    core.geometry.setAttribute('color',new T.BufferAttribute(shades,3));core.material.vertexColors=true
    disks++
   }
   for(const {arr,f} of h.tails){
    const i=hub.node.arms.findIndex(a=>a.id===f.arm.id)
    if(isolated&&member!==i)continue
    const move=isolated||!spread&&i!==member?0:sep
    const d=Math.max(0,move-.3)*130
    put(makeMesh(arr),[0xf4ac60,0x60bcb6,0xd9744e,0xffda9c,0x93b2db,0xc896ad][i%6],
     new T.Matrix4().makeTranslation(d*Math.cos(f.a),d*Math.sin(f.a),Math.min(1,move/.3)*(hub.p.pocket+3)))
    lines++
   }
  }catch(e){put(geometry(hub),red);err=e.message}
 }else{
  const index=new Map(all.cases.map(r=>[r.k,r]))
  const sector=new Map(book.placements.map(p=>[p.id,p]))
  const families=new Map(all.bars.map((b,i)=>[b.code,{...b,src:book.bars[i]}]))
  const look=mode==='rim'?top:null
  const live=mode==='doors'&&!!openings?.complete&&openings.plans.length>0
  const shown=new Set(),unknown=new Map()
  const edges=face?face.edges:live?openings.all:book.placements
  for(const edge of edges){
   if(live&&!edge.matrix)continue
   const {a,p}=edge
   const line=sector.get(edge.id),b=families.get(line?.code)
   if(look!==null&&(!b||b.k!==look||b.j!==look))continue
   if(live&&focus&&frontSlice&&Math.max(a.dot(focus.radial),p.dot(focus.radial))<=0)continue
   shown.add(edge.from);shown.add(edge.to)
   const d=p.clone().sub(a),len=d.length(),x=d.normalize()
   let z,sa=0,sb=0,col=edge.owners?0xb6db88:0xeeb871
   if(b&&!edge.owners){
    const u=index.get(b.k),v=index.get(b.j)
    z=b.src.a.Z.clone().applyMatrix4(turn(n,line.i))
    // Schematic shoulders stop just inside the socket. The tenon is
    // inspected in the true local detail, never used to issue a cut.
    sa=u.R/Math.cos(b.src.a.tilt)-u.p.depth/2
    sb=v.R/Math.cos(b.src.b.tilt)-v.p.depth/2
    col=b.code==='BASE'?0xaf6b3c:b.code.startsWith('H')?0xe5954d:b.code.endsWith('D')?0xe2a261:0xffc579
    if(b.space<=0){sa=sb=0;col=red}
   }else{
    z=V(0,1,0)
    if(Math.abs(z.dot(x))>.99)z=V(0,0,1)
    unknown.set(edge.from,a);unknown.set(edge.to,p)
   }
   const y=z.clone().cross(x).normalize()
   z=x.clone().cross(y).normalize()
   const mid=a.clone().lerp(p,.5).addScaledVector(x,(sa-sb)/2)
   if(face&&(spread||member===edges.indexOf(edge)))mid.addScaledVector(mid.clone().sub(face.center).normalize(),sep*len*.24)
   put(new T.BoxGeometry(Math.max(1,len-sa-sb),w,t),col,new T.Matrix4().makeBasis(x,y,z).setPosition(mid))
   lines++
  }
  for(const r of all.cases){
   const g=geometry(r),f=r.node
   const mat=new T.Matrix4().makeBasis(f.X,f.Y,f.N).setPosition(f.O)
   for(let i=0;i<(r.k?n:1);i++){
    const id=r.k?'N'+String(r.k).padStart(2,'0')+'-'+String(i+1).padStart(2,'0'):'CIMA'
    if(!shown.has(id))continue
    unknown.delete(id)
    put(g,r.space<=0?red:teal,turn(n,i).multiply(mat));disks++
   }
  }
  for(const pos of unknown.values())put(new T.SphereGeometry(w*.58,10,8),0xf3d643,new T.Matrix4().setPosition(pos))
  if(live)err='Vanos de referencia · núcleos especiales sin resolver'
 }
 if(box.isEmpty())throw Error('Faltan barras en este nivel.')
 const span=Math.max(...box.getSize(origin).toArray())*(detail?1.04:1)
 return {target:box.getCenter(origin),span,lines,disks,hub,detail,err,face,panels}
}
