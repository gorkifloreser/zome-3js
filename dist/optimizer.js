import {stressCases} from './effort.js'
import {example} from './loads.js'
import {design,dimensions,exactLimits,pieceBook,orderTypes,signature,heightOf,blank} from './precision.js'
import {phi,plan,woodGuard} from './math.js'
import {jointBounds} from './bounds.js'
import {validBed,bedPlan} from './bed.js'
import {screen,machineStats} from './cnc.js'
import {quote} from './purchase.js'

const {min,max,floor,ceil,abs,hypot}=Math
const tick=x=>floor(x*100+1e-7)/100
const shape=(c,D,gold)=>({...c,D,H:D*(gold==='hor'?1/phi:phi)*c.m/(c.m-c.top)})
const wait=()=>new Promise(resolve=>setTimeout(resolve,0))
const bySize=(a,b)=>a.D-b.D||a.H-b.H||a.m-b.m||a.top-b.top
export const byMaterial=(a,b)=>a.count-b.count||a.waste-b.waste||a.short-b.short||a.distance-b.distance||bySize(a,b)
function check(s,o){
 const p=o.machine
 if(s.mode==='doors'&&s.doorCount)return 'Los vanos interrumpen piezas. Vuelve al zome íntegro para comparar sin puertas.'
 if(s.mode==='tri'||!s.config.braced)return 'Elige Zome y Triangulado. Los marcos necesitan biseles y los rombos sin aros tienen movimiento libre.'
 if(s.unapplied)return 'Hay dimensiones pendientes. Aplícalas antes de comparar.'
 if(!validBed(o.bed))return 'Corrige las medidas de la batea.'
 if(![p.space,p.z,p.width,p.length,p.flute,p.diameter].every(x=>Number.isFinite(x)&&x>0)||![p.margin,p.fixture].every(x=>Number.isFinite(x)&&x>=0))return 'Completa en CNC el puente, la mesa, el recorrido Z, la fresa, el filo útil y la sujeción.'
 if(!(s.kerf>=.1&&s.kerf<=30&&s.trim>=0&&s.trim<=200))return 'Revisa el ancho de corte y el saneado del tablón.'
 if(!(o.low>=3000&&o.high<=30000&&o.low<=o.high&&o.first>=3&&o.last<=31&&o.first<=o.last&&Number.isInteger(o.first)&&Number.isInteger(o.last)))return 'Usa diámetros entre 3 y 30 m y niveles enteros de 3 a 31. El mínimo debe ser menor o igual al máximo.'
 if(!o.tops.length||o.tops.every(t=>t>=o.last))return 'Elige más niveles que el aro superior.'
 if(!o.gold.length||o.gold.some(g=>!['hor','ver'].includes(g)))return 'Elige una orientación áurea.'
 const q=quote(1,o.price,o.spares,o.fees)
 return q.error
}
// Scale only the straight run of each member. Identical angular geometry at
// fixed ratios keeps allowances, end cuts, axis projections and radii constant.
function domain(s,o,j){
 const c=shape({...s.config,m:j.m,top:j.top,twist:j.twist},o.high,j.gold)
 c.gain=dimensions(c).gain
 const book=design(c)
 if(!book.valid||!jointBounds(book).ok)return 'geometry'
 let lo=o.low,hi=o.high
 for(const bar of book.bars){
  const [start,a]=exactLimits(bar.start,c),[end,b]=exactLimits(bar.finish,c)
  bar.span=bar.L-start-end
  lo=max(lo,(a+b+.001)*c.D/bar.L)
  hi=min(hi,(s.stock-2*s.trim+start+end)*c.D/bar.L)
 }
 if(lo>hi)return 'geometry'
 const net=(o.bed.length-o.bed.margin)*10
 for(const bar of book.bars)hi=min(hi,(net-bar.span+bar.L)*c.D/bar.L)
 if(lo>hi)return 'bed'
 const types=orderTypes(book)
 for(let i=0;i<types.length;i++){
  let b=book.bars[i]
  b.span=lo*types[i].f+types[i].extra
 }
 const p=o.machine,rows=screen(book,p)
 if(rows.some(r=>r.fail.length||r.pending.some(x=>x!=='plantilla'||!o.jigs)))return 'cnc'
 for(let i=0;i<rows.length;i++){
  const r=rows[i],v=types[i>>1],angle=r.tilt*Math.PI/180
  const base=blank(v.f*lo+v.extra)
  const rise=abs(Math.sin(angle)),run=abs(Math.cos(angle))
  let longest=Infinity
  if(r.y+2*p.margin<=p.width)longest=p.length-2*p.margin
  else longest=-Infinity
  if(r.y+2*p.margin<=p.length)longest=max(longest,p.width-2*p.margin)
  const up=rise>1e-10?base+(p.space-p.fixture-r.rise-1e-6)/rise:Infinity
  const across=run>1e-10?base+(longest-r.x)/run:Infinity
  hi=min(hi,(floor(min(up,across)*10+1e-7)/10-v.extra)/v.f)
 }
 lo=ceil(lo*100-1e-7)/100;hi=tick(hi)
 if(lo>hi)return 'cnc'
 const ref=pieceBook(shape(c,hi,j.gold))
 if(!ref.valid||!jointBounds(ref).ok)return 'geometry'
 return {ref,types,lo,hi}
}
function assess(s,o,c,book,packing,gold){
 const a=bedPlan({mode:'full',book,geomOK:true,guard:{ok:true}},o.bed)
 if(!a.trips||a.qty)return null
 const count=packing.bins.length,q=quote(count,o.price,o.spares,o.fees)
 if(q.error)throw Error(q.error)
 const supply=count*c.w*c.t*s.stock/1e6
 const waste=supply-book.check.volume/1e6
 if(!(waste>=0&&waste<supply))return null
 const H=heightOf(c),base=dimensions(c).base
 return {c,rev:signature(c),D:c.D,H,base,n:c.n,m:c.m,top:c.top,gold,qty:book.bars.reduce((n,b)=>n+b.qty,0),count,cost:q.total,ordered:q.qty,
  longest:a.longest.span,code:a.longest.code,trips:a.trips.length,kg:a.mass,lanes:a.lanes,slots:a.slots,
  supply,waste,rate:waste/supply,tail:packing.tail,kerf:packing.kerf,trim:2*s.trim*count,short:packing.short,linear:packing.eff,
  distance:hypot((c.D-s.config.D)/s.config.D,(H-heightOf(s.config))/heightOf(s.config))}
}
// Recreate each finalist at its actual dimensions, without the scaling shortcut.
export function verifyOption(s,o,c,gold){
 const book=pieceBook(c),types=orderTypes(book)
 if(!book.valid||!jointBounds(book).ok||!woodGuard(types,c.D,s.stock,s.trim,s.kerf).ok)return null
 const rows=screen(book,o.machine)
 if(rows.some(r=>r.fail.length||r.pending.some(x=>x!=='plantilla'||!o.jigs)))return null
 const packing=plan(types,c.D,s.stock,s.kerf,s.trim)
 if(!packing)return null
 const result=assess(s,o,c,book,packing,gold)
 if(!result)return null
 const stats=machineStats(rows)
 // Minimum number of boards for this exact set of non-nested blanks.
 // There are at least (number of pieces - number of boards) separation cuts.
 const lower=Math.ceil((packing.wood+result.qty*s.kerf-1e-6)/(s.stock-2*s.trim+s.kerf))
 const run=stressCases({book,mode:'full',guard:{ok:true}},example)
 const peak=run.ok?Math.max(...run.cases.map(v=>Math.max(v.tension,v.compression))):null
 return {...result,lower,peak,opening:book.sky?.clear||0,stable:run.ok,concern:run.reason||'',ends:rows.length,oblique:rows.filter(r=>r.oblique).length,rise:stats.rise+o.machine.fixture,pass:stats.pass,radius:stats.radius,fit:jointBounds(book).margin}
}
export async function optimize(s,o,progress=()=>true){
 const error=check(s,o)
 if(error)throw Error(error)
 const jobs=[]
 for(const gold of o.gold)for(let m=o.first;m<=o.last;m++)for(const top of new Set(o.tops))if(top<m){
  jobs.push({m,top,gold,twist:0})
 }
 const total=jobs.length,stats={total,geometry:0,cnc:0,bed:0,load:0,sampled:0,accepted:0,checked:0}
 const pool=[]
 for(const [index,j] of jobs.entries()){
  if(progress(index,total,stats)===false)return null
  await wait()
  const trial=domain(s,o,j)
  if(typeof trial==='string'){stats[trial]++;continue}
  const {lo,hi,ref,types}=trial
  const sizes=new Set([hi,lo,tick(min(hi,max(lo,s.config.D)))])
  for(let i=1;i<18;i++)sizes.add(tick(lo+(hi-lo)*i/18))
  const tested=new Set()
  let admitted=false
  for(const d of sizes){
   const initial=plan(types,d,s.stock,s.kerf,s.trim)
   if(!initial)continue
   // Maximize a feasible packing pattern before it gains another board.
   let a=d,b=min(hi,initial.limit)
   const keeps=D=>initial.bins.every(bin=>bin.items.reduce((v,item)=>v+blank(item.f*D+item.extra)+s.kerf,-s.kerf)<=s.stock-2*s.trim+1e-7)
   if(keeps(b))a=b
   else for(let i=0;i<18&&b-a>.002;i++){const mid=(a+b)/2;if(keeps(mid))a=mid;else b=mid}
   for(const D of [d,tick(a)]){
    if(D<lo||D>hi||tested.has(D))continue
    tested.add(D);stats.sampled++
    const c=shape(ref.cfg,D,j.gold)
    const bars=ref.bars.map((bar,i)=>{
     const dx=(D-hi)*types[i].f
     return {code:bar.code,qty:bar.qty,span:bar.span+dx,volume:bar.volume+dx*c.t*c.w}
    })
    const volume=bars.reduce((v,bar)=>v+bar.qty*bar.volume,0)
    const proxy={cfg:c,bars,check:{volume}}
    const p=d===D?initial:plan(types,D,s.stock,s.kerf,s.trim)
    if(!p)continue
    const r=assess(s,o,c,proxy,p,j.gold)
    if(r){admitted=true;stats.accepted++;pool.push(r)}
   }
  }
  if(!admitted)stats.load++
 }
 const verified=[],seen=new Set()
 async function add(r){
  if(!r||seen.has(r.rev))return
  seen.add(r.rev)
  if(progress(total,total,stats)===false)throw Error('Búsqueda cancelada.')
  await wait()
  stats.checked++
  const v=verifyOption(s,o,r.c,r.gold)
  if(v)verified.push(v)
 }
 pool.sort(byMaterial)
 if(pool.length){
  for(const r of pool){await add(r);if(verified.length)break}
  await add([...pool].sort((a,b)=>a.distance-b.distance||byMaterial(a,b))[0])
  await add([...pool].sort((a,b)=>a.rate-b.rate||byMaterial(a,b))[0])
  await add([...pool].sort((a,b)=>a.waste-b.waste||byMaterial(a,b))[0])
  // Preserve a comparison across rotations and upper rings without allowing a
  // cheaper free mechanism to hide an alternative that has a solvable truss.
  const remates=new Set()
  for(const r of pool){
   const key=[r.gold,r.c.twist,r.top].join('/')
   if(remates.has(key))continue
   remates.add(key)
   await add(r)
  }
  const size=[...pool].sort(bySize)
  await add(size[0]);await add(size.at(-1))
  const range=size.at(-1).D-size[0].D
  for(let i=0;i<10;i++){
   const r=pool.find(p=>min(9,floor(10*(p.D-size[0].D)/(range||1)))===i)
   await add(r)
  }
  for(const r of pool){if(verified.length>=14)break;await add(r)}
 }
 const best=verified.sort(byMaterial)[0]
 const checked=verified.find(v=>v.stable)
 return {rows:verified.sort(bySize),best,checked,stats}
}
