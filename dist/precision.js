// Units: millimetres, radians. World Y up, azimuth positive from +Z toward +X.
import * as T from './three.js'
import {deg,layerLength} from './math.js'
const V=(...args)=>new T.Vector3(...args), P=(...args)=>new T.Vector2(...args)
const {PI,sin,cos,atan2,abs,min,max,hypot,tan}=Math,TAU=2*PI
const unitInPlane=(d,u)=>d.clone().addScaledVector(u,-d.dot(u)).normalize()
const angle3=(a,b)=>atan2(a.clone().cross(b).length(),a.dot(b))
const signed=(a,b,u)=>atan2(u.dot(a.clone().cross(b)),a.dot(b))
const rotate=(p,a)=>P(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a))
const pad=i=>String(i).padStart(2,'0')
export const vertexId=(k,i,n)=>k?'N'+pad(k)+'-'+pad((i+n)%n+1):'CIMA'
export function dimensions(c){
 const sweep=PI*(c.cut??.5)
 const values=Array.from({length:c.m+1},(_,k)=>k<(c.top||0)?0:sin(sweep*k/c.m))
 const peak=max(...values),maxAt=values.indexOf(peak)
 return {gain:1/peak,base:c.D*values[c.m]/peak,maxAt,width:c.D,radii:values.map(s=>c.D*s/(2*peak))}
}
export function point(k,i,n,D,H,m=n/2,twist=0,cut=.5,gain=1){
 const a=(2*i+k)*PI/n+k*twist,R=D/2*gain*sin(k*PI*cut/m)
 return V(R*sin(a),H*(1-k/m),R*cos(a))
}
function localFrame(k,i,n,D,H,m,twist=0,cut=.5,gain=1){
 if(k===0)return {N:V(0,1,0),X:V(1,0,0),Y:V(0,0,-1)}
 const a=(2*i+k)*PI/n+k*twist,s=PI/n
 const X=V(cos(a),0,-sin(a))
 const N=V(sin(a),D/2*gain*cos(k*PI*cut/m)*sin(PI*cut/m)*cos(s)*cos(twist)/(H/m),cos(a)).normalize()
 return {X,N,Y:N.clone().cross(X)}
}
import {keyPath} from './keys.js'
export {keyPath}
// One record per rotational orbit of a complete stick. Port labels correspond to the
// outside view. Normal at a ring is perpendicular to the plane of adjacent vertices.
export function activeNodes(book){return book.nodes.slice(book.cfg.top||0)}
export function heightOf(c){return c.H*(c.m-(c.top||0))/c.m}
export function network(cfg){
 const {n,D,H,w,t,m=n/2,top=0,twist=0,cut=.5,gain=1}=cfg,nodes=[],bars=[]
 for(let k=0;k<=m;k++){
  if(k<top){nodes.push({k,arms:[],seams:[],ends:[]});continue}
  const adj=k===0?Array.from({length:n},(_,i)=>['T'+pad(i+1),1,i]):
   [...(k===top?[]:k===1?[['U',0,0]]:[['A',k-1,1],['B',k-1,0]]),
    ...((cfg.braced||k===top)&&k<m?[['L',k,-1]]:[]),
    ...(k===m?[['C',m,-1],['D',m,1]]:[['C',k+1,-1],['D',k+1,0]]),...((cfg.braced||k===top)&&k<m?[['R',k,1]]:[])]
  const O=point(k,0,n,D,H,m,twist,cut,gain),{N,X,Y}=localFrame(k,0,n,D,H,m,twist,cut,gain)
  const arms=adj.map(([name,l,j])=>{
   const v=point(l,j,n,D,H,m,twist,cut,gain).sub(O),e=v.clone().normalize()
   const F=localFrame(l,j,n,D,H,m,twist,cut,gain),normal0=unitInPlane(N,e),normal1=unitInPlane(F.N,e)
   const Z=normal0.clone().add(normal1).normalize(),B=Z.clone().cross(e).normalize()
   const roll=signed(normal0,Z,e),tilt=atan2(v.dot(N),hypot(v.dot(X),v.dot(Y)))
   const u=P(v.dot(X),v.dot(Y)).normalize()
   const extent=(w*abs(cos(roll))+t*abs(sin(roll)))/2
   return {k,id:name,to:l,j,v,e,Z,B,u,tilt,roll,extent,L:v.length(),az:atan2(v.x,v.z),el:atan2(v.y,hypot(v.x,v.z))}
  })
  const seams=arms.map((p,i)=>{
   const q=arms[(i+1)%arms.length]
   let angle=atan2(p.u.cross(q.u),p.u.dot(q.u))
   if(angle<0)angle+=TAU
   const real=angle3(p.e,q.e),L=min(p.extent,q.extent)/sin(angle/2)
   return {i,angle,real,L,a:p.id,b:q.id}
  })
  arms.forEach((p,i)=>{p.left=seams[i];p.right=seams[(i+arms.length-1)%arms.length]})
  nodes.push({k,O,X,Y,N,arms,seams})
 }
 function bar(k,id,j,id2,code){
  let a=nodes[k].arms.find(x=>x.id===id),b=nodes[j].arms.find(x=>x.id===id2)
  bars.push({code,a,b,L:a.L,qty:n,di:a.j})
 }
 if(!top)bar(0,'T01',1,'U','Z01')
 for(let k=top||1;k<m;k++){
  bar(k,'D',k+1,'B','Z'+pad(k+1)+'D')
  bar(k,'C',k+1,'A','Z'+pad(k+1)+'C')
 }
 bar(m,'D',m,'C','BASE')
 for(let k=top||1;k<m;k++)if(cfg.braced||k===top)bar(k,'R',k,'L','H'+pad(k))
 return {nodes,bars}
}
// Along the radial tool axis the reference section is rotated by roll. Intersect
// the projected contour with all four stock planes, not with an ideal flat slab.
export function limits(y,arm,cfg){
 const {w,t}=cfg,c=cos(arm.roll),s=sin(arm.roll)
 let lo=(-t/2+y*s)/c,hi=(t/2+y*s)/c
 if(abs(s)>1e-10){
  let a=(-w/2-y*c)/s,b=(w/2-y*c)/s
  hi=min(hi,max(a,b));lo=max(lo,min(a,b))
 }
 if(abs(hi-lo)<1e-7)hi=lo=(lo+hi)/2
 return [lo,hi]
}
function profile(arm,side){
 const seam=arm[side],rot=(side==='left'?1:-1)*seam.angle/2
 const L=arm.extent/sin(seam.angle/2),key=seam.key
 const line=key.line.map((v,i)=>rotate(i===key.line.length-1?P(L,0):v,rot))
 const cad=key.cad.map(([x,y,b],i)=>[...rotate(P(i===key.cad.length-1?L:x,y),rot),b])
 return {line,cad}
}
function split(p,ys){
 let res=[p[0]]
 for(let i=1;i<p.length;i++){
  let a=p[i-1],b=p[i]
  if(abs(b.y-a.y)>1e-9){
   const cuts=ys.map(y=>(y-a.y)/(b.y-a.y)).filter(t=>t>1e-9&&t<1-1e-9).sort((a,b)=>a-b)
   for(let t of cuts)res.push(a.clone().lerp(b,t))
  }
  res.push(b)
 }
 return res
}
function intersect(a,b,c,d){
 const side=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x)
 return side(a,b,c)*side(a,b,d)<-1e-8&&side(c,d,a)*side(c,d,b)<-1e-8
}
function pathClear(path){
 for(let i=1;i<path.length;i++)for(let j=i+2;j<path.length;j++)
  if(intersect(path[i-1],path[i],path[j-1],path[j]))return false
 return true
}
export function endcut(arm,cfg){
 const {w,t}=cfg,s=sin(arm.roll),c=cos(arm.roll),ct=cos(arm.tilt)
 const left=profile(arm,'left'),right=profile(arm,'right')
 const outline=right.line.reverse().concat(left.line.slice(1))
 const cad=right.cad.map((_,i,ar)=>{let j=ar.length-1-i;return [ar[j][0],ar[j][1],j?-ar[j-1][2]:0]}).concat(left.cad.slice(1))
 const turnY=(w*c-t*abs(s))/2
 const path=split(outline,abs(s)>1e-10?[turnY,-turnY]:[])
 const ok=pathClear(path)&&path.every(p=>abs(p.y)<=arm.extent+1e-7)
 const sections=path.map(p=>limits(p.y,arm,cfg).map(q=>V(p.x/ct+q*tan(arm.tilt),p.y*c+q*s,-p.y*s+q*c)))
 const pts=sections.flat()
 const minX=min(...pts.map(v=>v.x)),maxX=max(...pts.map(v=>v.x))
 return {path,cad,sections,minX,maxX,ok,arm,turnY}
}
export function bearing(p,xy,cfg){
 const x=xy.dot(p.u),y=p.u.cross(xy)
 return limits(y,p,cfg).map(q=>x*tan(p.tilt)+q/cos(p.tilt))
}
export function design(cfg,steps=12){
 let {nodes,bars}=network(cfg)
 for(let node of nodes){
  let {arms,seams}=node
  for(let [i,seam] of seams.entries()){
   const p=arms[i],q=arms[(i+1)%arms.length]
   seam.key=keyPath(seam.L,cfg.neck>=seam.L?{...cfg,neck:seam.L*.3,depth:5,flare:0}:cfg,steps)
   let angle=p.u.angle()+seam.angle/2
   // Contact through the keyed portion only. Side edges naturally taper to zero.
   seam.contact=min(...seam.key.line.slice(1,-1).map(pt=>{
    let w=rotate(pt,angle),a=bearing(p,w,cfg),b=bearing(q,w,cfg)
    return min(a[1],b[1])-max(a[0],b[0])
   }))
  }
  node.ends=arms.map(p=>endcut(p,cfg))
  node.valid=node.ends.every(e=>e.ok)&&seams.every(s=>s.L>cfg.neck&&s.contact>0&&s.key.undercut>=-1e-7)
 }
 for(let bar of bars){
  const end=p=>nodes[p.k].ends.find(e=>e.arm===p)
  bar.start=end(bar.a);bar.finish=end(bar.b)
  bar.length=bar.L-bar.start.minX-bar.finish.minX
  bar.web=bar.L-bar.start.maxX-bar.finish.maxX
  bar.valid=bar.web>0&&nodes[bar.a.k].valid&&nodes[bar.b.k].valid
 }
 return {cfg,nodes,bars,valid:bars.every(b=>b.valid)}
}
function rim(points,axis,target){
 let index=points.findIndex(p=>abs(p[axis]-target)>1e-6),side=[],gap=false,breaks=0
 for(let k=1;k<=points.length;k++){
  let p=points[(index+k)%points.length]
  if(abs(p[axis]-target)<1e-6){
   if(gap)breaks++
   if(!side.length||p.distanceTo(side.at(-1))>1e-7)side.push(p)
   gap=false
  }else if(side.length)gap=true
 }
 return {side,breaks}
}
// Stock frame X is longitudinal, Z is the outside face. At the far end, both
// X and Y reverse. Build both end surfaces and the four unwarped stock faces.
export function surfaces(bar,cfg){
 const {t,w}=cfg,arr=[],sides=[],off=bar.start.minX
 let good=true
 function emit(a,b,c){
  if(a.distanceTo(b)<1e-7||a.distanceTo(c)<1e-7||b.distanceTo(c)<1e-7)return
  for(let p of [a,b,c])arr.push(p.x-off,p.y+w/2,p.z+t/2)
 }
 const rims=[bar.start,bar.finish].map((cut,end)=>{
  const sections=cut.sections.map(s=>s.map(v=>end?V(bar.L-v.x,-v.y,v.z):v))
  for(let i=1;i<sections.length;i++){
   let [a,b]=sections[i-1],[c,d]=sections[i]
   emit(a,b,d);emit(a,d,c)
  }
  return sections.map(([a])=>a).concat(sections.map(([,b])=>b).reverse())
 })
 for(let [axis,other,h] of [['y','z',w/2],['z','y',t/2]])for(let sign of [-1,1]){
  let [a,b]=rims.map(r=>rim(r,axis,h*sign))
  if(a.breaks||b.breaks||a.side.length<2||b.side.length<2){good=false;continue}
  let A=a.side,B=b.side
  if(A[0][other]>A.at(-1)[other])A.reverse()
  if(B[0][other]<B.at(-1)[other])B.reverse()
  const ring=[...A,...B],pts=ring.map(p=>P(p.x,p[other]))
  let tris=T.ShapeUtils.triangulateShape(pts.slice(),[])
  if(tris.length!==ring.length-2)good=false
  for(let indices of tris){
   if((axis==='y'?-1:1)!==sign)indices.reverse()
   emit(...indices.map(i=>ring[i]))
  }
  sides.push({axis,sign,points:ring.map(p=>[p.x-off,p[other]+(other==='z'?t:w)/2])})
 }
 return {arr,sides,good}
}
export function matrixFor(bar,cfg,sector){
 if(bar.origin){
  const {e,B,Z}=bar.a
  return new T.Matrix4().makeBasis(e,B,Z).setPosition(bar.origin.clone().addScaledVector(e,bar.start.minX).addScaledVector(B,-cfg.w/2).addScaledVector(Z,-cfg.t/2))
 }
 const {D,H,n,t,w}=cfg
 return new T.Matrix4().makeRotationY(TAU*sector/n).multiply(new T.Matrix4().makeBasis(bar.a.e,bar.a.B,bar.a.Z).setPosition(
  point(bar.a.k,0,n,D,H,cfg.m,cfg.twist,cfg.cut,cfg.gain).addScaledVector(bar.a.e,bar.start.minX).addScaledVector(bar.a.B,-w/2).addScaledVector(bar.a.Z,-t/2)))
}
export function makeMesh(arr){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(arr,3))
 g.computeVertexNormals()
 return g
}
export function auditMesh(arr){
 const edges=new Map()
 let volume=0
 for(let i=0;i<arr.length;i+=9){
  const [a,b,c]=[0,3,6].map(j=>V().fromArray(arr,i+j))
  volume+=a.dot(b.clone().cross(c))/6
  const pts=[a,b,c].map(v=>v.toArray().map(n=>Math.round(n*1e6)).join(','))
  for(let j=0;j<3;j++){
   let u=pts[j],v=pts[(j+1)%3]
   const key=u<v?u+'/'+v:v+'/'+u
   let e=edges.get(key)||{sum:0,count:0}
   e.sum+=u<v?1:-1;e.count++;edges.set(key,e)
  }
 }
 const open=[...edges.values()].filter(e=>e.sum||e.count!==2).length
 return {volume,open,ok:open===0&&volume>0}
}
// Extrema of a circular edge after both projection and roll. At each Y the domain
// in q is bounded by four planes. Longitudinal extrema occur at endpoints, at
// projected stock corners, or at extrema of an affine function on a true arc.
export function exactLimits(e,cfg){
 const {arm,cad,turnY}=e,si=sin(arm.roll),co=cos(arm.roll),C=cos(arm.tilt),S=sin(arm.tilt)
 let lo=e.minX,hi=e.maxX
 for(let i=0;i<cad.length-1;i++){
  let [x,y,b]=cad[i],[u,v]=cad[i+1]
  if(!b)continue
  let a=(1-b*b)/(4*b),cx=(x+u)/2-(v-y)*a,cy=(y+v)/2+(u-x)*a
  const r=hypot(cx-x,cy-y),start=atan2(y-cy,x-cx),sweep=4*Math.atan(b)
  const test=angle=>{
   let diff=((angle-start)*Math.sign(sweep)%TAU+TAU)%TAU
   if(diff>abs(sweep)+1e-10)return
   let py=cy+r*sin(angle)
   for(let q of limits(py,arm,cfg)){
    let d=(cx+r*cos(angle)+q*S)/C
    lo=min(lo,d);hi=max(hi,d)
   }
  }
  for(let h of [S*si/co,...(abs(si)>1e-10?[-S*co/si]:[])]){
   test(Math.atan(h));test(Math.atan(h)+PI)
  }
  for(let y0 of [-turnY,turnY])if(abs(y0-cy)<=r){
   let f=Math.asin((y0-cy)/r);test(f);test(PI-f)
  }
 }
 return [lo,hi]
}
export function pieceBook(cfg){
 const dim=dimensions(cfg);cfg={...cfg,gain:dim.gain}
 const d=design(cfg),{n,D,H,t,w}=cfg
 let check={length:0,placement:0,angle:0,normal:0,projected:0,meshError:0,volume:0,holes:0,ok:false}
 let placements=[]
 for(let node of activeNodes(d)){
  check.projected=max(check.projected,abs(deg(node.seams.reduce((s,a)=>s+a.angle,0)-TAU)))
  for(let [i,p] of node.arms.entries()){
   let q=node.arms[(i+1)%node.arms.length]
   let x=p.v.distanceTo(q.v)
   let ref=Math.acos(min(1,max(-1,(p.L**2+q.L**2-x*x)/(2*p.L*q.L))))
   check.angle=max(check.angle,abs(deg(ref-node.seams[i].real)))
  }
 }
 for(let b of d.bars){
  let [x1,a1]=exactLimits(b.start,cfg),[x2,a2]=exactLimits(b.finish,cfg)
  b.span=b.L-x1-x2
  b.allow1=-x1;b.allow2=-x2;b.web=b.L-a1-a2
  b.surface=surfaces(b,cfg)
  const mesh=auditMesh(b.surface.arr)
  b.volume=mesh.volume
  check.volume+=b.qty*b.volume
  check.holes+=mesh.open
  check.meshError=max(check.meshError,abs(b.span-b.length))
  b.valid=b.valid&&b.surface.good&&mesh.ok&&b.web>0&&abs(b.span-b.length)<.04
  const ref=b.a.k===b.b.k?2*sin(PI/n)*dim.radii[b.a.k]:layerLength(n,cfg.m??n/2,b.b.k,D,H,(cfg.twist||0)*(b.di===-1?-1:1),cfg.cut,cfg.gain)
  check.length=max(check.length,abs(ref-b.L),abs(b.L-b.b.L))
  for(let i=0;i<n;i++){
   let mat=matrixFor(b,cfg,i),a=point(b.a.k,i,n,D,H,cfg.m,cfg.twist,cfg.cut,cfg.gain),j=(i+b.di+n)%n,p=point(b.b.k,j,n,D,H,cfg.m,cfg.twist,cfg.cut,cfg.gain)
   let A=V(-b.start.minX,w/2,t/2).applyMatrix4(mat),B=V(b.L-b.start.minX,w/2,t/2).applyMatrix4(mat)
   const Ze=b.b.Z.clone().applyAxisAngle(V(0,1,0),j*TAU/n)
   const Za=b.a.Z.clone().applyAxisAngle(V(0,1,0),i*TAU/n)
   check.placement=max(check.placement,A.distanceTo(a),B.distanceTo(p))
   check.normal=max(check.normal,deg(angle3(Ze,Za)))
   placements.push({code:b.code,id:b.code+'-'+pad(i+1),i,j,from:vertexId(b.a.k,i,n),to:vertexId(b.b.k,j,n),a,p})
  }
 }
 check.ok=d.bars.every(b=>b.valid)&&max(check.normal,check.angle,check.projected,check.length,check.placement)<1e-7
 const book={...d,dim,check,placements,valid:d.valid&&check.ok}
 if(cfg.top)book.sky=opening(book)
 return book
}
export function nodeSamples(book,k){
 const {cfg}=book,{t,w}=cfg,node=book.nodes[k]
 const L=max(...node.ends.map(e=>e.maxX))+1.2*w
 const flat={sections:[-w/2,w/2].map(y=>[V(0,y,-t/2),V(0,y,t/2)])}
 const rot=new T.Matrix4().makeBasis(node.X,node.Y,node.N).transpose()
 const parts=node.ends.map(start=>{
  let a=start.arm,bar={start,finish:flat,L}
  let m=new T.Matrix4().makeBasis(a.e,a.B,a.Z).setPosition(a.e.clone().multiplyScalar(start.minX).addScaledVector(a.B,-w/2).addScaledVector(a.Z,-t/2))
  let surface=surfaces(bar,cfg)
  return {g:makeMesh(surface.arr).applyMatrix4(rot.clone().multiply(m)),arr:surface.arr,L,span:L-start.minX,local:start.cad.map(a=>a.slice(0,2)),cad:start.cad,good:surface.good}
 })
 const arms=node.arms.map(p=>p.v),seams=node.seams.map(s=>({...s,minRadius:s.key.minR}))
 const match=node.arms.map(a=>k===0?book.bars[0]:book.bars.find(b=>b.a===a||b.b===a))
 return {end:L,arms,parts,seams,match,length:node.arms[0].L,ht:t/cos(node.arms[0].tilt),valid:node.valid&&parts.every(p=>p.good)&&match.every(b=>b.valid),tilt:node.arms[0].tilt,spare:min(...match.map(b=>b.web))}
}
export function spread(b,book){
 if(b.origin)return angle3(b.a.N,b.b.N)
 const n=book.nodes[b.b.k].N.clone().applyAxisAngle(V(0,1,0),TAU*b.di/book.cfg.n)
 return angle3(n,book.nodes[b.a.k].N)
}
export const blank=(value)=>Math.ceil((value-1e-8)*10)/10
export function orderTypes(book){
 return book.bars.map(b=>({name:b.code,f:b.L/book.cfg.D,extra:b.span-b.L,q:b.qty}))
}
// Coupons share the same master profile. Offsetting the female by a distance
// increases the socket width by twice the clearance on its straight flanks.
export function gauge(cfg,clearance=0){
 const size=Math.max(60,Math.ceil(cfg.neck+2*cfg.flare*cfg.depth+24)),border=22,height=cfg.depth+12,master=keyPath(size,cfg,24)
 let pts=master.line
 let male=pts.map(p=>[p.x+4,p.y+border])
 male.push([size+4,0],[4,0])
 let female=pts.map((p,i)=>{
  let a=pts[max(0,i-1)],b=pts[min(i+1,pts.length-1)]
  const normal=(u,v)=>P(u.y-v.y,v.x-u.x).normalize()
  let offset=P(0,clearance)
  if(i&&i<pts.length-1){
   const x=normal(a,p),y=normal(p,b)
   offset=x.clone().add(y).multiplyScalar(clearance/(1+x.dot(y)))
  }
  return [p.x+offset.x,p.y+offset.y]
 })
 female.push([size,height],[0,height])
 return {male,female,height,master,border,size}
}
export function gaugeMesh(points,h,x,y){
 const path=points.map(([a,b])=>P(a+x,b+y))
 return new T.ExtrudeGeometry(new T.Shape(path),{depth:h,bevelEnabled:false})
}
export function station(book,k){
 const base=book.nodes.length-1
 if(k===0)return 'Corona'
 if(k===book.cfg.top)return 'Óculo N'+k
 if(k===base)return 'Base'
 return 'Nivel '+k
}
export function portName(book,p){
 return station(book,p.k)+' · '+p.id
}
export function assembleBottom(book){
 const {n}=book.cfg
 // Viewed from outside, two bottom corners at azimuth -π/n,+π/n.
 // Their common point is on the previous ring, sector 1.
 const p=book.bars.findIndex(b=>b.code==="BASE"),pair=book.bars.slice(p-2,p+1)
 return [[pair[0],0],[pair[1],0],[pair[2],-1]]
}
export function signature(cfg){
 const s=JSON.stringify(cfg,Object.keys(cfg).filter(k=>k!=="gain").sort())
 let hash=2166136261
 for(const c of s)hash=Math.imul(hash^c.charCodeAt(0),16777619)
 return 'C5-'+(hash>>>0).toString(16).padStart(8,'0').toUpperCase()
}

// Point-to-triangle distance in the horizontal projection. Every sector is a
// rotation of sector zero. Include the full solid of each family, not just H.
export function opening(book){
 const {n,m,D,top}=book.cfg
 const diameter=2*book.dim.radii[top],flats=diameter*cos(PI/n)
 let radius=Infinity,near='',peak=-Infinity
 const center=V(),tmp=V(),tri=new T.Triangle()
 for(const b of book.bars){
  const mat=matrixFor(b,book.cfg,0)
  for(let i=0;i<b.surface.arr.length;i+=9){
   for(let [j,p] of [tri.a,tri.b,tri.c].entries()){
    p.fromArray(b.surface.arr,i+3*j).applyMatrix4(mat)
    peak=max(peak,p.y);p.y=0
   }
   // Collinear projections at vertical sides are bounded by their rim edges.
   if(tri.getArea()<=1e-10)continue
   const r=tri.closestPointToPoint(center,tmp).length()
   if(r<radius){radius=r;near=b.code}
  }
 }
 return {diameter,flats,clear:radius*2,near,peak}
}

// An opening removes complete arms. At each surviving end keep the
// complementary key only where the mating arm still exists. Where an
// H member is introduced, every arm uses the same triangulated template.
export function boundaryEnd(cut,node,mask,cfg){
 const i=node.ends.indexOf(cut),a=node.arms[i],n=node.arms.length
 const retained=[],exposed=[]
 function side(name,neighbor){
  const s=a[name],present=mask.has(node.arms[(neighbor+n)%n].id)
  if(present){retained.push(s);return s}
  exposed.push(name)
  return {...s,key:{line:[P(),P(s.L,0)],cad:[[0,0,0],[s.L,0,0]]}}
 }
 const arm={...a,left:side('left',i+1),right:side('right',i-1)}
 const end=exposed.length?endcut(arm,cfg):cut
 return {...end,retained,exposed}
}
export function boundaryShape(bar,start,finish,cfg){
 const b={...bar,start,finish}
 const [a,c]=exactLimits(start,cfg),[p,q]=exactLimits(finish,cfg)
 b.span=b.L-a-p;b.length=b.L-start.minX-finish.minX;b.web=b.L-c-q
 b.surface=surfaces(b,cfg)
 const mesh=auditMesh(b.surface.arr)
 b.volume=mesh.volume;b.allow1=-a;b.allow2=-p
 b.valid=b.web>0&&start.ok&&finish.ok&&b.surface.good&&mesh.ok&&
  [start,finish].every(e=>e.retained.every(s=>s.contact>0&&s.L>cfg.neck))&&Math.abs(b.length-b.span)<.04
 return b
}
