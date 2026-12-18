// Irregular boundary stars. A physical joint has one world position,
// a normal and a single curve shared in reverse by the two mating ends.
import * as T from './three.js'
import {keyPath,bearing,endcut,boundaryShape,matrixFor} from './precision.js'
const {abs,cos,sin,max,min,atan2,hypot,PI}=Math,TAU=2*PI
const V=(...v)=>new T.Vector3(...v),P=(...p)=>new T.Vector2(...p),up=V(0,1,0)
const pad=i=>String(i).padStart(2,'0')
const key=(i,j)=>i<j?i+'/'+j:j+'/'+i
const perp=(n,v)=>n.clone().addScaledVector(v,-n.dot(v)).normalize()
const halfTurn=(v,a)=>v.clone().applyAxisAngle(up,a)
const at=(row,s)=>s<0?row.a:row.b
export function addPosts(book,plans,coords,originals,intact,fresh,removed,changed,conflicts,idAt){
 const {m,n,t,w,H}=book.cfg
 const meta=new Map(),starts=new Map(),holes=new Map(),posts=new Map()
 for(const e of originals.values()){
  const bar=book.bars.find(b=>b.code===e.code)
  for(const [id,k,i] of [[e.from,bar.a.k,e.i],[e.to,bar.b.k,e.j]])if(!meta.has(id))
   meta.set(id,{k,i,N:halfTurn(book.nodes[k].N,TAU*i/n)})
 }
 const original=new Map(coords)
 const horiz=new Map([...intact,...fresh].filter(e=>e.owners).map(e=>[key(e.from,e.to),e]))
 const position=(level,u)=>level%2?original.get(idAt(level,u-1)).clone().lerp(original.get(idAt(level,u+1)),.5):original.get(idAt(level,u)).clone()
 const tag=(e,p,role)=>{
  e.owners??=[]
  if(!e.owners.some(a=>a.key===p.key))e.owners.push({key:p.key,role})
 }
 // An opening can share a boundary with another. The lower reference
 // determines the straight line in that case, independent of input order.
 for(const p of [...plans].sort((a,b)=>a.fromLevel-b.fromLevel||a.key.localeCompare(b.key))){
  p.posts=[]
  for(const side of [-1,1]){
   const u=p.center+side*p.bays,sideName=side<0?'Izquierdo':'Derecho'
   const col=((u%(2*n))+2*n)%(2*n)
   const knot=level=>level%2?'J'+pad(m-level)+'-'+pad(col+1):idAt(level,u)
   let last=null
   const base=starts.get(knot(p.fromLevel))||position(p.fromLevel,u)
   if(p.screen&&!starts.has(knot(p.fromLevel)))base.lerp(position(p.atLevel,u),.5)
   for(const row of p.rows){
    const l=row.level,id=knot(l),here=base.clone().setY(l*H/m)
    if(starts.has(id)&&starts.get(id).distanceTo(here)>1e-6)conflicts.push(id+' · dos vanos piden distinta posición para el mismo lateral.')
    if(!starts.has(id)){
     starts.set(id,here);coords.set(id,here)
     const k=m-l
     const N=halfTurn(book.nodes[k].N,TAU*((n-k-u)/2)/n)
     const g=hypot(N.x,N.z)
     N.y=max(-g,min(g,N.y));N.normalize()
     meta.set(id,{k,i:meta.get(id)?.i??0,N,post:true})
    }
    changed.add(id)
    if(l%2){
     const out=at(row,side),inside=idAt(l,u-side)
     const role=l===p.atLevel?'Superior':l===p.fromLevel?'Inferior':'Costado'
     const pair=key(out,inside),e=horiz.get(pair)
     if(e){
      if(!holes.has(pair))holes.set(pair,{e,cuts:new Map()})
      holes.get(pair).cuts.set(id,{id,p,side,role})
     }else if(!horiz.has(key(out,id))){
      const code='H'+p.key+(side<0?'I':'D')+pad(l)
      const h={code,id:code,from:out,to:id,level:l,type:'Horizontal'}
      tag(h,p,'Costado');fresh.push(h);horiz.set(key(out,id),h);changed.add(out)
     }else tag(horiz.get(key(out,id)),p,'Costado')
    }
    if(side<0)row.a=id
    else row.b=id
    if(last){
     const token=key(id,last)
     let e=posts.get(token)
     if(!e){
      const code='V'+p.key+(side<0?'I':'D')+pad(l)
      // All descending sticks use E1 high and E2 low, including uprights.
      e={id:code,code,level:l,from:id,to:last,type:'Vertical',side:sideName}
      fresh.push(e);posts.set(token,e)
     }
     tag(e,p,sideName)
     p.posts.push(e)
    }
    last=id
   }
  }
  for(const row of p.rows)row.span=coords.get(row.a).distanceTo(coords.get(row.b))
  p.width=p.rows[0].span;p.topWidth=p.rows.at(-1).span
  p.radius=p.radial.dot(coords.get(p.rows[0].a))
 }
 // Insert exact nodes into a staggered sill/lintel, never on top of an
 // uncut beam. Both halves will get their own end profiles and stock IDs.
 for(const {e,cuts} of holes.values()){
  const collection=e.type?fresh:intact
  collection.splice(collection.indexOf(e),1)
  if(!e.type){
   removed.add(e.id)
   for(const p of plans)if(e.owners.some(o=>o.key===p.key))p.hits.push(e.id)
  }
  const v=original.get(e.to).clone().sub(original.get(e.from))
  const path=[e.from,...[...cuts.keys()].sort((a,b)=>coords.get(a).dot(v)-coords.get(b).dot(v)),e.to]
  for(const id of path)changed.add(id)
  for(let i=1;i<path.length;i++){
   const code=e.id+'S'+i
   fresh.push({code,id:code,level:e.level,from:path[i-1],to:path[i],type:'Horizontal',owners:e.owners.map(o=>({...o}))})
  }
 }
 const all=intact.concat(fresh),stars=new Map(),unique=new Set()
 // Blend jamb displacement into neighboring ring positions by their
 // half-bay distance. Offset 1 receives 2/3, offset 2 receives 1/3.
 // On the immediately adjacent course propagate only half the shift.
 const moved=new Set(starts.keys()),shifts=new Map()
 const blend=(id,v)=>{
  const a=meta.get(id)
  if(!a||starts.has(id)||a.k===m||a.k<=(book.cfg.top||0))return
  if(!shifts.has(id))shifts.set(id,[])
  shifts.get(id).push(v)
 }
 for(const p of plans)for(const row of p.rows)for(const s of [-1,1]){
  const u=p.center+s*p.bays,l=row.level,shift=coords.get(at(row,s)).clone().sub(position(l,u))
  if(shift.length()<1e-6)continue
  for(const sign of [-1,1]){
   const step=l%2?1:2
   blend(idAt(l,u+step*sign),shift.clone().multiplyScalar(1-step/3))
  }
  for(const dir of [-1,1])if(dir===1?l===p.atLevel:l===p.fromLevel){
   const near=l+dir
   if(near<1||near>=m)continue
   for(const d of near%2?[-1,1]:[0])blend(idAt(near,u+d),shift.clone().multiplyScalar(dir<0?1/3:.5))
  }
 }
 for(const [id,list] of shifts){
  const point=original.get(id).clone().add(list.reduce((a,v)=>a.add(v),V()).multiplyScalar(1/list.length))
  const f=Math.min(1,book.cfg.D/2/Math.hypot(point.x,point.z))
  point.x*=f;point.z*=f
  coords.set(id,point);moved.add(id)
 }

 for(const e of all){
  e.a=coords.get(e.from);e.p=coords.get(e.to)
  e.i=meta.get(e.from).i;e.j=meta.get(e.to).i
  const edge=key(e.from,e.to)
  if(unique.has(edge))conflicts.push(e.id+' · doble ocupación. Separa los vanos.')
  unique.add(edge)
  for(const id of [e.from,e.to]){
   if(!stars.has(id))stars.set(id,[])
   stars.get(id).push(e)
  }
  if(moved.has(e.from)||moved.has(e.to)){changed.add(e.from);changed.add(e.to)}
 }
 for(const p of plans){
  p.horizontals=all.filter(e=>e.type!=='Vertical'&&e.owners?.some(o=>o.key===p.key))
  p.parts=[...p.posts,...p.horizontals]
  p.nodes=p.rows.flatMap(r=>[r.a,r.b])
 }
 return {all,stars,meta,posts:[...posts.values()]}
}

const straight=L=>({line:[P(),P(L,0)],cad:[[0,0,0],[L,0,0]]})
function makeSeam(a,b,cfg,id,issues){
 let angle=atan2(a.u.cross(b.u),a.u.dot(b.u))
 if(angle<0)angle+=TAU
 const real=a.e.angleTo(b.e)
 const open=angle>=PI-1e-7||angle<1e-6
 const tilt=open?PI:angle
 const L=min(a.extent,b.extent)/sin(tilt/2)
 const label=id+' · '+a.id+' / '+b.id
 if(angle<1e-6||angle>TAU-1e-6)issues.push(label+' · coinciden las direcciones. Reduce altura o ancho.')
 if(!open&&L<=cfg.neck)issues.push(label+' · cuello mayor que el asiento.')
 const master=open||L<=cfg.neck?straight(L):keyPath(L,cfg)
 const seam={a:a.id,b:b.id,angle:tilt,real,L,key:master,open,id,contact:0}
 a.left=b.right=seam
 if(open||!master.arcs)return seam
 // Project the two half-cuts separately. Only the common keyed portion
 // must coincide. Beyond it, each runs to its own stock edge.
 const left=a.u.angle()+angle/2,right=b.u.angle()-angle/2
 const plane=(v,theta)=>P(v.x*cos(theta)-v.y*sin(theta),v.x*sin(theta)+v.y*cos(theta))
 let contact=Infinity,delta=0
 for(const v of master.line.slice(1,-1)){
  const xy=plane(v,left),yx=plane(v,right),A=bearing(a,xy,cfg),B=bearing(b,yx,cfg)
  delta=max(delta,xy.distanceTo(yx))
  contact=min(contact,min(A[1],B[1])-max(A[0],B[0]))
 }
 seam.contact=contact;seam.delta=delta
 if(!Number.isFinite(contact)||contact<=0||delta>1e-6||master.throat<=0)
  issues.push(label+' · contacto insuficiente entre perfiles.'+(Number.isFinite(contact)&&contact<0?' Faltan '+(-contact).toFixed(2)+' mm para que se toquen en el punto crítico.':'')+' Reduce niveles o cambia el perfil.')
 return seam
}
export function recut(book,layout,changed,coords,conflicts,rework){
 const {all,stars,meta}=layout,c=book.cfg,{n,t,w}=c
 const family=new Map(book.bars.map(b=>[b.code,b])),work=new Map(),seams=[]
 for(const id of changed)if(stars.has(id)){
  const {N,k}=meta.get(id)
  const X=abs(N.y)>.99999?V(1,0,0):up.clone().cross(N).normalize(),Y=N.clone().cross(X).normalize()
  work.set(id,{N,X,Y,k,arms:[]})
 }
 const dirty=[]
 for(const e of all){
  const b=family.get(e.code)
  e.L=e.a.distanceTo(e.p)
  if(!changed.has(e.from)&&!changed.has(e.to)){e.bar=b;e.span=b.span;continue}
  if(!e.type)rework.add(e.id)
  if(e.L<1e-4)throw Error('Longitud nula en '+e.id)
  const u=e.p.clone().sub(e.a).normalize()
  const za=perp(meta.get(e.from).N,u),zb=perp(meta.get(e.to).N,u)
  const Z=za.add(zb).normalize()
  if(Z.length()<.99)throw Error('No hay cara exterior inequívoca en '+e.id)
  const ends=[e.from,e.to].map((id,i)=>{
   const j=i?e.from:e.to,v=(i?e.a:e.p).clone().sub(coords.get(id)),unit=v.clone().normalize()
   const B=Z.clone().cross(unit).normalize(),{N,k}=meta.get(id),to=meta.get(j).k
   const end=work.get(id)
   if(!end){
    const old=i?b.finish:b.start
    return {...old,arm:{...old.arm,N,v,e:unit,Z,B},exposed:[],retained:[old.arm.left,old.arm.right]}
   }
   const normal=perp(N,unit),roll=atan2(unit.dot(normal.clone().cross(Z)),normal.dot(Z))
   const tilt=Math.asin(max(-1,min(1,unit.dot(N))))
   const U=P(v.dot(end.X),v.dot(end.Y)).normalize()
   if(abs(roll)>PI*.495||U.length()<.99)throw Error('El extremo '+e.id+' queda fuera del plano útil del nudo '+id)
   const arm={k,to,id:e.id,v,e:unit,Z,B,N,u:U,tilt,roll,extent:(w*abs(cos(roll))+t*abs(sin(roll)))/2,L:e.L,az:atan2(v.x,v.z),el:atan2(v.y,hypot(v.x,v.z))}
   end.arms.push(arm)
   return {arm}
  })
  dirty.push({e,ends})
 }
 for(const [id,node] of work){
  const arms=node.arms.sort((a,b)=>a.u.angle()-b.u.angle())
  arms.forEach((a,i)=>{
   const b=arms[(i+1)%arms.length],s=makeSeam(a,b,c,id,conflicts)
   if(!s.open)seams.push(s)
  })
 }
 for(const {e,ends} of dirty){
  const [start,finish]=ends.map(old=>{
   if(old.cad)return old
   const arm=old.arm,x=endcut(arm,c),sides=['left','right']
   return {...x,retained:sides.map(a=>arm[a]).filter(s=>!s.open),exposed:sides.filter(a=>arm[a].open)}
  })
  const bar={code:e.code,qty:1,origin:e.a,L:e.L,a:start.arm,b:finish.arm,di:e.j-e.i}
  e.bar=boundaryShape(bar,start,finish,c)
  e.span=e.bar.span
  e.matrix=matrixFor(e.bar,c,e.i)
  if(!e.bar.valid)conflicts.push(e.id+' · encastres fuera de la madera o sin alma entre cortes. Prueba menos niveles.')
 }
 return seams
}
