import {frameStudy,windowDefaults,entrySpec,openingBudget} from '../dist/frances.js'
import {pieceBook,orderTypes,signature} from '../dist/precision.js'
import {shell} from '../dist/layout-config.js'
import {activeJob,jobBook,accessTotals} from '../dist/production.js'
import {defaults} from '../dist/cam-core.js'
import {metrics} from '../dist/manufacture.js'
import {inspect,report,listCSV,pack} from '../dist/cam-report.js'
import {purchase,quote,workshopCosts,familiesCSV} from '../dist/purchase.js'
import {bedPlan,defaultBed} from '../dist/bed.js'
import {openingFiles} from '../dist/frame-report.js'
import assert from 'node:assert/strict'
const doors=(levels,bays,dir=0)=>({...entrySpec(true,dir),levels,bays})
const t=braced=>pieceBook(shell({base:5000,gold:'free',sky:true,w:75,t:75,n:16,height:2000,braced}).cfg)
const make=(book,specs,windows=windowDefaults)=>{
 const v=frameStudy(book,specs,windows)
 const s={specs:[0,1,2,3].map(d=>specs.find(s=>s.dir===d)||entrySpec(true,d)),chosen:specs.map(s=>s.dir),windows,turn:0,
 book,config:book.cfg,rev:signature(book.cfg),sku:'562394',cam:defaults,mode:'doors',guard:{ok:true},geomOK:book.valid,
 stock:2490,kerf:6,trim:0,price:179,bedMM:1450,doorCount:v.plans.length,integrated:v,types:orderTypes(book)}
 if(v.complete)s.budget=openingBudget(book,v,2490,6,0,40)
 return s
}
let n=0
for(const braced of [true,false]) {
 const book=t(braced)
 for(const bays of [1,2,3])for(const h of [1,2,3,4])for(const win of [true,false]){
  const s=make(book,win?[]:[doors(h,bays)],{...windowDefaults,bays,dirs:win?[1]:[],levels:h})
  const v=s.integrated
  assert(v.complete,v.conflicts.join(' '))
  assert(v.horizontals.length&&v.audit.components===1&&v.audit.nodes.every(x=>x.shared))
  assert(v.fresh.every(e=>e.type==='Horizontal'&&e.code.startsWith('H')||e.type==='Vertical'&&e.code.startsWith('V')))
  assert.equal(v.posts.length,2*h)
  assert(v.audit.plumb<1e-7&&v.plans[0].rows.every(r=>Math.abs(r.span-v.plans[0].width)<1e-6))
  for(const e of v.posts){
   assert(Math.abs(e.a.x-e.p.x)<1e-7&&Math.abs(e.a.z-e.p.z)<1e-7&&Math.abs(e.a.y-e.p.y-2000/7)<1e-6)
   for(const [id,cut] of [[e.from,e.bar.start],[e.to,e.bar.finish]]){
    assert(cut.retained.length>0)
    for(const seam of cut.retained){
     const mate=v.stars.get(id).find(x=>x.id===(seam.a===e.id?seam.b:seam.a))
     assert(mate&&mate!==e)
     assert((mate.from===id?mate.bar.start:mate.bar.finish).retained.includes(seam))
     assert(seam.contact>0&&seam.key.undercut>0&&seam.delta<1e-6)
    }
   }
  }
  assert(v.horizontals.every(e=>Math.abs(e.a.y-e.p.y)<1e-7))
  assert.equal(new Set(v.all.map(e=>e.id)).size,v.all.length)
  assert.equal(v.all.length,book.placements.length+v.fresh.length-v.removed.size)
  assert(v.all.every(e=>e.bar.valid&&e.bar.volume>0&&!v.removed.has(e.id)))
  assert(v.audit.gap<1e-7&&v.plans[0].levels===h&&v.plans[0].bays===bays)
  assert([...v.stars.values()].every(star=>star.length>1))
  const a=purchase(s),r=metrics(book,v,2490,6,0,1450,defaults,179)
  assert(a.ok,a.error)
  assert.equal(a.count,r.qty);assert.equal(a.boards.length,r.boards)
  assert.deepEqual(new Set(a.boards.flatMap(b=>b.pieces.map(x=>x.id))),new Set(v.all.map(x=>x.id)))
  const cargo=bedPlan(s,defaultBed)
  assert(!cargo.error,cargo.error)
  assert.deepEqual(new Set(cargo.trips.flatMap(b=>b.rows.flatMap(k=>k.items.map(x=>x.id)))),new Set(v.all.map(x=>x.id)))
  n++
 }
}
const book=t(true),s=make(book,[doors(4,1)]),v=s.integrated
assert.equal(v.removed.size,13)
assert.equal(make(book,[],{...windowDefaults,dirs:[1]}).integrated.removed.size,6)
const nocurb=make(book,[{...doors(4,1),keepBase:false}])
assert.equal([...nocurb.integrated.removed].filter(x=>x.startsWith('BASE')).length,1)
assert(!make(book,[doors(4,1)],{...windowDefaults,dirs:[0]}).integrated.complete)
assert(make(book,[doors(2,1)],{...windowDefaults,dirs:[0]}).integrated.complete)
assert.equal(workshopCosts({extraFixture:100,extraCam:300.5,extraHours:2.25,extraOther:12.12}),78825)
assert.equal(quote(10,'150,50','2','15.15').total,182115)
assert.equal(quote(12,'').total,null);assert(quote(12,'-1').error)
let full={...s,mode:'full',integrated:null,budget:null,doorCount:0}
const a=purchase(full);assert(a.ok,a.error);assert.equal(a.boards.length,110)
const job=activeJob(s),mirror=jobBook(pieceBook(book.cfg),job.layout)
assert.deepEqual(job.book.bars.map(x=>[x.code,x.qty,x.span]),mirror.bars.map(x=>[x.code,x.qty,x.span]))
for(const e of v.all){
 const p=job.book.placements.find(p=>p.id===e.id)
 assert.deepEqual(job.book.bars.find(b=>b.code===p.code).surface.arr,e.bar.surface.arr)
}
const results=job.book.bars.map(b=>inspect(job,b,{...defaults,both:false},false))
const totals=accessTotals(results)
assert.equal(totals.qty,v.all.length);assert.equal(totals.one,0);assert.equal(totals.two,0)
assert.equal(totals.unsampled,0);assert.equal(totals.through,totals.qty)
const sample=job.book.bars.find(b=>b.start.exposed?.length||b.finish.exposed?.length)
assert(sample)
const sim=inspect(job,sample,{...defaults,both:false},true,true)
assert(sim.sim.worst>0&&sim.status==='NO FABRICABLE')
assert.equal(listCSV(job,results).split('\r\n').length,totals.qty+1)
assert(report(job,results,defaults).includes('31 mm sin alcanzar'))
assert(pack(job,results,defaults).size>20000)
assert(familiesCSV(purchase(s)).includes('aberturas')||familiesCSV(purchase(s)).includes('Aberturas'))
const files=openingFiles(s,v)
assert(Object.keys(files).some(k=>k.endsWith('E2.dxf')))
assert(files['milanos.csv'])
assert.equal(Object.keys(files).filter(x=>x.startsWith('verticales/')&&x.endsWith('.stl')).length,8)
assert.equal(v.all.filter(e=>e.span>1000).length,0)
const mesh=files['zome-con-aberturas-estudio.stl']
assert.equal(mesh.length,84+v.all.reduce((n,e)=>n+50*e.bar.surface.arr.length/9,0))
console.log({n,totals,groups:results.length,sample:sample.code,deficit:sim.sim.worst,boards:s.budget.p.bins.length,stl:mesh.length})
