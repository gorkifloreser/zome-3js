// Angular coordinates are in half-bays. Each side has one plumb axis.
import {addPosts,recut} from './uprights.js'
import * as T from './three.js'
import {pieceBook,vertexId,matrixFor} from './precision.js'
import {bearings} from './portals.js'
import {F} from './cam-core.js'
import {csv} from './cam-report.js'
const {abs,min,max,PI,sin,cos}=Math
const mod=(a,n)=>((a%n)+n)%n,wrap=(a,n)=>mod(a+n,2*n)-n
const clamp=(v,a,b)=>min(b,max(a,Math.round(v)))
const V=(...args)=>new T.Vector3(...args)
const cache=new WeakMap()
export const windowDefaults={dirs:[],angle:0,bays:1,fromLevel:2,levels:2}
export const entrySpec=(_,dir)=>({dir,bays:1,levels:3,keepBase:true})
export const windowSpecs=w=>w.dirs.map(dir=>({...w,dir,screen:true,style:'rect',offset:0,width:w.w||1000,height:w.h||950,sill:w.sill||700}))
export const limitFor=c=>c.m-Math.max(1,c.top||0)
export function baseFit(base,n,w,bays=1){
 const steps=clamp(bays,1,3),chord=base*sin(PI*steps/n)
 return {steps,chord,width:chord-w,radius:base*cos(PI*steps/n)/2}
}
// Convert pre-opening saves by snapping their dimensions to rings once.
export function moduleSize(c,d,screen=false){
 const pitch=c.H/c.m,limit=limitFor(c)
 const from=screen?clamp(d.fromLevel??(d.sill??pitch*2)/pitch,1,limit-1):0
 const levels=clamp(d.levels??(d.atLevel?d.atLevel-from:((screen?d.h:d.height)??pitch*(screen?2:3))/pitch),1,limit-from)
 return {bays:clamp(d.bays||1,1,3),levels,fromLevel:from,atLevel:from+levels,keepBase:d.keepBase!==false,angle:0}
}
const edgeKey=(a,b)=>a<b?a+'/'+b:b+'/'+a
export function frameStudy(book,requested,windows=windowDefaults,rotation=0){
 const c=book.cfg,{m,H,n,w,t}=c,pitch=H/m,unit=180/n
 const specs=[...requested.slice().sort((a,b)=>a.dir-b.dir),...windowSpecs(windows)]
 const plans=[],removed=new Set(),rework=new Set(),coords=new Map(),conflicts=[],pending=[]
 const originals=new Map(book.placements.map(e=>[e.id,e]))
 const shapes=new Map(book.bars.map(b=>[b.code,b]))
 const nodeUnits=new Map()
 for(const e of book.placements){
  const b=shapes.get(e.code)
  for(const [id,i,k,v] of [[e.from,e.i,b.a.k,e.a],[e.to,e.j,b.b.k,e.p]]){
   if(!coords.has(id))coords.set(id,v)
   if(k>0)nodeUnits.set(id,n-2*i-k)
  }
 }
 const natural=(dir,bays)=>{
  const target=(bearings[dir][1]+rotation)/unit,phase=n-m-bays
  return phase+2*Math.round((target-phase)/2)
 }
 // One physical reference direction for all openings, even across 0°.
 const north=specs.length?natural(specs[0].dir,specs[0].bays||1)*unit-bearings[specs[0].dir][1]:rotation
 const idAt=(level,unitPos)=>{
  const k=m-level
  return vertexId(k,mod((n-k-unitPos)/2,n),n)
 }
 const needed=new Map(),edgeNodes=new Map(),mark=(p,left,right,role,level)=>{
  const from=idAt(level,left),to=idAt(level,right),token=edgeKey(from,to)
  if(!coords.has(from)||!coords.has(to))conflicts.push(p.key+' · no existe el nudo de nivel '+level)
  if(!needed.has(token))needed.set(token,{from,to,level,owners:[]})
  needed.get(token).owners.push({key:p.key,role})
  p.tokens.add(token)
 }
 for(const d of specs){
  const size=moduleSize(c,d,!!d.screen),{bays,fromLevel:lo,atLevel:hi,levels}=size
  const target=bearings[d.dir][1],phase=n-m-bays
  const center=phase+2*Math.round(((target+north)/unit-phase)/2+1e-10)
  const azi=mod(center*unit,360),r=azi*PI/180,screen=!!d.screen
  const name=(screen?'Ventana · ':'Puerta · ')+bearings[d.dir][0]
  const p={...size,name,screen,dir:d.dir,key:(screen?'V':'P')+(d.dir+1),azi,bearing:mod(azi-north,360),center,
   radial:V(sin(r),0,-cos(r)),right:V(cos(r),0,sin(r)),sill:lo*pitch,height:levels*pitch,
   radius:book.dim.radii[m-lo]*cos(PI*bays/n),chord:book.dim.base*sin(PI*bays/n),hits:[],tokens:new Set(),rows:[],horizontals:[]}
  if(!screen&&abs(wrap((p.bearing-target)/unit,n))>1e-6)
   conflicts.push(name+' no coincide con el rumbo. Usa el mismo ancho en bases opuestas o revisa el número de lados.')
  for(const q of plans){
   const sep=abs(wrap(p.center-q.center,n))
   if(max(lo,q.fromLevel)<min(hi,q.atLevel)&&sep<bays+q.bays)
    conflicts.push(name+' y '+q.name+' se superponen. Cambia el rumbo, el ancho o el nivel de inicio.')
  }
  // A neighboring row is shifted half a cell. Round OUT to the next
  // existing node on both sides. Never stop a rail between two nodes.
  for(let level=lo;level<=hi;level++){
   const extent=bays+level%2,left=center-extent,right=center+extent
   const a=idAt(level,left),b=idAt(level,right)
   const row={level,a,b,extent,span:coords.get(a)?.distanceTo(coords.get(b))||0}
   p.rows.push(row)
   for(const id of [a,b]){
    const neighbors=edgeNodes.get(id)||new Set()
    neighbors.add(p.key);edgeNodes.set(id,neighbors)
   }
   const bottom=level===lo,upper=level===hi
   if(upper||bottom&&(screen||p.keepBase)){
    for(let x=left;x<right;x+=2)mark(p,x,x+2,upper?'Superior':screen?'Inferior':'Base',level)
   }
   if(!upper&&!bottom){
    mark(p,left-2,left,'Lateral',level);mark(p,right,right+2,'Lateral',level)
   }
  }
  p.width=p.rows[0].span;p.topWidth=p.rows.at(-1).span
  plans.push(p)
 }
 const crosses=(e,k,l,p)=>{
  if(k===0||l===0)return false
  const u=m-k,v=m-l
  if(min(u,v)<p.fromLevel||max(u,v)>p.atLevel)return false
  if(u===v&&(u===p.atLevel||u===p.fromLevel&&(p.screen||p.keepBase)))return false
  // Adjacent diagonals differ by one half-bay, H bars by two.
  const a=nodeUnits.get(e.from),b=nodeUnits.get(e.to)
  return abs(wrap(a+wrap(b-a,n)/2-p.center,n))<p.bays+(u===v?1:0)
 }
 for(const e of book.placements){
  const b=shapes.get(e.code)
  for(const p of plans)if(crosses(e,b.a.k,b.b.k,p)){removed.add(e.id);p.hits.push(e.id)}
 }
 const coordsFor=e=>({...e,a:coords.get(e.from),p:coords.get(e.to)})
 const intact=book.placements.filter(e=>!removed.has(e.id)).map(coordsFor),fresh=[]
 const byPair=new Map(intact.map(e=>[edgeKey(e.from,e.to),e]))
 const changed=new Set(),triNodes=new Set()
 for(const id of removed){const e=originals.get(id);changed.add(e.from);changed.add(e.to)}
 let tri=book
 if(!c.braced&&needed.size){
  if(!cache.has(book))cache.set(book,pieceBook({...c,braced:true}))
  tri=cache.get(book)
 }
 const candidates=new Map(tri.placements.filter(e=>e.code.startsWith('H')).map(e=>[edgeKey(e.from,e.to),e]))
 for(const [token,req] of needed){
  let e=byPair.get(token)
  if(!e){
   const ref=candidates.get(token)
   if(!ref||removed.has(ref.id)||plans.some(p=>crosses(ref,m-req.level,m-req.level,p))){
    // Two neighboring openings can touch at a shared apex. A side
    // rail there would run directly through the adjacent opening.
    if(req.owners.every(x=>x.role==='Lateral')&&[req.from,req.to].some(id=>edgeNodes.get(id)?.size>1)){
     pending.push('Los vanos se encuentran en el nivel '+req.level+'. Revisar el nudo común sin horizontal intermedio.')
     continue
    }
    conflicts.push('Un horizontal del nivel '+req.level+' cruza otra abertura. Separa los vanos.');continue
   }
   e={...coordsFor(ref),type:'Horizontal',issues:[]}
   fresh.push(e);byPair.set(token,e)
   for(const id of [e.from,e.to]){changed.add(id);triNodes.add(id)}
  }
  e.owners=req.owners;e.level=req.level
  for(const p of plans)if(p.tokens.has(token))p.horizontals.push(e)
 }
 const incomplete=()=>({plans,removed,intact:[],fresh:[],all:[],rework,coords,stars:new Map(),horizontals:[],posts:[],seams:[],complete:false,conflicts:[...new Set(conflicts)],pending,audit:{components:0,gap:0,shared:0,nodes:[],plumb:0},north})
 if(conflicts.length)return incomplete()
 let layout
 try{layout=addPosts(book,plans,coords,originals,intact,fresh,removed,changed,conflicts,idAt)}
 catch(err){conflicts.push(err.message+'. Ajusta la altura o el ancho.');return incomplete()}
 const {all,stars,posts}=layout
 const found=new Set()
 let components=0
 for(const [id,star] of stars){
  if(star.length<2)conflicts.push(id+' queda con una sola barra. Reduce el vano o cambia de nivel.')
  if(found.has(id))continue
  const q=[id];found.add(id);components++
  for(const a of q)for(const e of stars.get(a)){
   const b=e.from===a?e.to:e.from
   if(!found.has(b)){q.push(b);found.add(b)}
  }
 }
 if(components!==1)conflicts.push('El recorte separa la retícula en '+components+' partes.')
 if(conflicts.length)return incomplete()
 let seams
 try{seams=recut(book,layout,changed,coords,conflicts,rework)}
 catch(err){conflicts.push(err.message+'. Reduce altura o ancho.');return incomplete()}
 let gap=0,plumb=0
 const nodes=[],horizontals=[]
 for(const e of all){
  const b=e.bar,modified=changed.has(e.from)||changed.has(e.to)
  if(e.owners||modified){
   const mat=matrixFor(e.bar,c,e.i)
   e.matrix=mat
   const origin=V(-e.bar.start.minX,w/2,t/2),end=origin.clone();end.x+=e.bar.L
   e.error=max(origin.applyMatrix4(mat).distanceTo(e.a),end.applyMatrix4(mat).distanceTo(e.p))
   gap=max(gap,e.error)
   if(!Number.isFinite(e.error)||e.error>1e-5)conflicts.push(e.id+' · el eje no coincide con el nudo.')
  }
  if(e.type==='Vertical'){
   const lean=Math.hypot(e.a.x-e.p.x,e.a.z-e.p.z)
   plumb=max(plumb,lean)
   if(lean>1e-6||abs(e.L-pitch)>1e-6)conflicts.push(e.id+' · montante desalineado.')
   for(const [i,end] of [b.start,b.finish].entries()){
    const mates=end.retained.filter(s=>s.contact>0&&s.key.undercut>1e-6&&s.delta<1e-6)
    if(!mates.length)conflicts.push(e.id+' E'+(i+1)+' · requiere una cola de milano con contraparte. Elige milano compacta o ancha.')
   }
  }else if(e.owners){
   if(abs(e.a.y-e.p.y)>1e-6)conflicts.push(e.id+' · horizontal fuera de nivel.')
   horizontals.push(e)
  }
  if(e.type||modified){
   e.ends=[e.from,e.to].map((id,k)=>{
    const axis=(k?e.a:e.p).clone().sub(coords.get(id)).normalize()
    const incoming=stars.get(id).filter(f=>f!==e).map(f=>{
     const u=(f.from===id?f.p:f.a).clone().sub(coords.get(id)).normalize()
     return {id:f.id,angle:axis.angleTo(u)*180/PI,normal:axis.clone().sub(u).normalize()}
    })
    return {id,incoming}
   })
   e.axes=b.origin?[b.a.e,b.a.B,b.a.Z]:[b.a.e,b.a.B,b.a.Z].map(a=>a.clone().applyAxisAngle(V(0,1,0),2*PI*e.i/n))
  }
 }
 const marked=new Set([...changed,...horizontals.flatMap(e=>[e.from,e.to])])
 for(const id of marked)if(stars.has(id)){
  const edges=stars.get(id),at=coords.get(id),err=max(...edges.map(e=>e.error||0))
  nodes.push({id,at,ids:edges.map(e=>e.id),gap:err,shared:edges.length>1&&err<1e-5&&edges.every(e=>(e.from===id?e.a:e.p)===at)})
 }
 const audit={components,gap,shared:nodes.filter(q=>q.shared).length,nodes,issues:[...conflicts],plumb}
 if(nodes.length!==audit.shared)conflicts.push('Hay extremos que no comparten nudo.')
 if(plans.some(p=>!p.keepBase&&!p.screen))pending.push('Aro de base interrumpido. Requiere una solución de apoyo y continuidad.')
 if(plans.length)pending.push('Pendientes de validar el contacto, la trayectoria de montaje y la resistencia del borde.')
 return {plans,removed,intact,fresh,all,rework,coords,stars,horizontals,posts,seams,complete:!conflicts.length,conflicts:[...new Set(conflicts)],pending:[...new Set(pending)],audit,north}
}
export function nodeCSV(v){
 return csv([['nudo','x_mm','y_mm','z_mm','barras','error_eje_mm','estado'],...v.audit.nodes.map(q=>[q.id,...q.at.toArray().map(x=>F(x,6)),q.ids.join(' '),F(q.gap,8),q.shared?'COMPARTIDO':'REVISAR'])])
}
export function frameCSV(book,v){
 const rows=[['pieza','estado','desde','hasta','nivel','eje_mm','exterior_mm','prueba_extremos_mm','vano','ubicacion','estudio']]
 for(const e of v.all)rows.push([e.id,e.type?'AÑADIR '+e.type.toUpperCase():v.rework.has(e.id)?'REVISAR EXTREMOS':'CONSERVAR',e.from,e.to,e.level,F(e.L,5),F(e.span,5),F(e.error,8),e.owners?.map(a=>a.key).join(' '),e.owners?.map(a=>a.role).join(' '),'NO CORTAR'])
 for(const id of v.removed){
  const e=book.placements.find(e=>e.id===id)
  rows.push([id,'RETIRAR ENTERA',e.from,e.to,'',F(e.a.distanceTo(e.p),5),'','',v.plans.filter(p=>p.hits.includes(id)).map(p=>p.key).join(' '),'','NO CORTAR'])
 }
 return csv(rows)
}
import {plan,used} from './math.js'
import {fixturePlan} from './reserves.js'
export function openingBudget(book,v,stock,kerf,trim,ear=0){
 const items=[...v.intact.map(e=>[e.id,e.span,'Zome']),...v.fresh.map(e=>[e.id,e.span,e.type])]
 const types=items.map(([name,span,type])=>({name,type,extra:span+2*ear,f:0,q:1}))
 const blocked=types.filter(x=>x.extra-2*ear>1000||x.extra<=0)
 const valid=kerf>=.1&&trim>=0&&stock>trim*2&&types.every(x=>Number.isFinite(x.extra)&&x.extra>0)
 const primary=types.filter(x=>x.type==='Zome')
 // Reserve all retained members before assigning any new horizontals.
 // Compare two actual distributions of this same inventory. Seeding plan()
 // preserves board identities and kerf credit for the last cut in a bin.
 const direct=valid?plan(primary,1,stock,kerf,trim):null
 const balanced=direct?fixturePlan({bars:v.intact.map(e=>({code:e.id,span:e.span,qty:1}))},stock,kerf,trim,ear):null
 const byId=new Map(primary.map(x=>[x.name,x]))
 if(balanced)for(const bin of balanced.bins)bin.items=bin.items.map(x=>byId.get(x.name))
 const seeds=[direct,balanced].filter(Boolean).sort((a,b)=>a.bins.length-b.bins.length)
 const existing=seeds[0]?.bins.length??0,newBars=types.filter(t=>t.type!=='Zome')
 const trials=[]
 for(const seed of seeds.filter(q=>q.bins.length===existing))for(const order of newBars.length?['long','short']:['long']){
  const candidate=plan(newBars,1,stock,kerf,trim,order,seed.bins)
  if(!candidate)continue
  candidate.reused=candidate.bins.slice(0,existing).reduce((s,b)=>s+b.items.filter(x=>x.type!=='Zome').length,0)
  trials.push(candidate)
 }
 const p=trials.sort((a,b)=>a.bins.length-b.bins.length||b.reused-a.reused||a.short-b.short)[0]||null
 const data=[['polin','ancho_mm','espesor_mm','largo_compra_mm','piezas','reservas_mm','retiro_sierra_mm','saneado_mm','resto_mm','uso','origen','nuevas']]
 const remnant=[['id_pieza','tipo','polin','origen','largo_reservado_mm','disponible_antes_mm','resto_despues_mm']]
 if(p)for(const [i,b] of p.bins.entries()){
  const source=i<existing?'REMANENTE DE ESTRUCTURA':'POLIN EXTRA'
  b.items.sort((x,y)=>Number(y.type==='Zome')-Number(x.type==='Zome'))
  const more=b.items.filter(x=>x.type!=='Zome')
  let left=stock-2*trim
  for(const [j,item] of b.items.entries()){
   const len=used(item,1),before=left
   left=max(0,left-len-kerf)
   if(item.type!=='Zome')remnant.push([item.name,item.type,i+1,source,F(len),F(before),F(left)])
  }
  data.push([i+1,book.cfg.w,book.cfg.t,stock,b.items.map(x=>x.name).join(' / '),b.items.map(x=>F(used(x,1))).join(' / '),F(b.loss),2*trim,F(b.rest),'ESTUDIO · NO CORTAR',more.length?source:'ESTRUCTURA',more.map(x=>x.name).join(' / ')])
 }
 return {items,blocked,p,existing,additional:p?p.bins.length-existing:null,reused:p?.reused??0,
  boardsCSV:csv(data),remnantCSV:csv(remnant),added:types.filter(x=>x.type!=='Zome').reduce((s,v)=>s+used(v,1),0)}
}
