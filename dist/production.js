// A machine family is an equivalence class of the *finished* local solids.
// Group only identical bilateral profiles of the same original family.
// Positions keep their physical ID and the whole shortened inventory travels
// together from the viewport to the worker, CSV and registration report.
import {frameStudy} from './frances.js'
export function camBook(book,v){
 if(!v?.plans.length)return book
 if(!v.complete)throw Error('Revisa las aberturas antes de preparar la revisión CNC.')
 const variants=new Map(),bars=[],placements=[]
 const counts=new Map()
 for(const e of v.all){
  const b=e.bar
  const key=JSON.stringify([e.code,b.L,...[b.start,b.finish].map(end=>[end.cad,end.arm.roll,end.arm.tilt,end.exposed||[]])])
  if(!variants.has(key)){
   const i=(counts.get(e.code)||0)+1
   counts.set(e.code,i)
   const code=e.code+(i===1?'':'-R'+i)
   const shape={...b,a:b.start.arm,b:b.finish.arm,code,qty:0}
   bars.push(shape);variants.set(key,shape)
  }
  const family=variants.get(key)
  family.qty++
  placements.push({id:e.id,from:e.from,to:e.to,a:e.a,p:e.p,i:e.i,j:e.j,code:family.code})
 }
 const check={...book.check,volume:bars.reduce((n,b)=>n+b.qty*b.volume,0)}
 return {...book,bars,placements,check,valid:book.valid&&bars.every(b=>b.valid),openings:true}
}
export function activeJob(s){
 if(!s.integrated?.complete||!s.integrated.plans.length)return s
 const layout={doors:s.chosen.map(i=>s.specs[i]),windows:s.windows,turn:s.turn}
 return {...s,layout,book:camBook(s.book,s.integrated)}
}
export function jobBook(book,layout){
 return !layout?book:camBook(book,frameStudy(book,layout.doors,layout.windows,layout.turn))
}
export function accessTotals(rows){
 const out={qty:0,one:0,two:0,unsampled:0,through:0,under:0,maxA:0,maxAB:0}
 for(const r of rows){
  out.qty+=r.qty
  const g=r.g
  if(!g){out.unsampled+=r.qty;continue}
  if(g.through)out.through+=r.qty
  if(g.below>1e-5||g.shadow>1e-5)out.under+=r.qty
  out.maxA=Math.max(out.maxA,g.aNeed);out.maxAB=Math.max(out.maxAB,g.max)
  if(g.odd||g.shadow>1e-5)continue
  if(g.below<=1e-5&&g.aNeed<=22+1e-6)out.one+=r.qty
  if(g.max<=22+1e-6)out.two+=r.qty
 }
 return out
}
