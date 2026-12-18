import {pieceBook,signature} from '../dist/precision.js'
import {suggest} from '../dist/cam-design.js'
import {shell} from '../dist/layout-config.js'
import {frameStudy,windowDefaults,entrySpec,baseFit} from '../dist/frances.js'
import {defaults,stations,fitGap,rays} from '../dist/cam-core.js'
import {metrics,normalChecks} from '../dist/manufacture.js'
import {inspect,report,fixturePack} from '../dist/cam-report.js'
import {openingFiles} from '../dist/frame-report.js'
import assert from 'node:assert/strict'
const A={stock:2490,price:179,trim:0,kerf:6,bed:1450,base:5000,active:7,cut:.54,gold:'free',height:2000,n:16,w:75,t:75,sky:true,braced:true}
const make=x=>pieceBook(shell({...A,...x}).cfg),book=make({}),w={...windowDefaults,dirs:[]}
const d=(dir,bays=1)=>({...entrySpec(true,dir),bays})
const doors=dirs=>dirs.map(i=>d(i))
assert.equal(signature(book.cfg),'C5-FAA3C9D9')
assert.equal(book.placements.length,352)
const s={book,config:book.cfg,mode:'full',rev:signature(book.cfg),stock:2490,kerf:6,trim:0,price:179,bedMM:1450,cam:defaults}
const m=metrics(book,null,2490,6,0,1450)
assert.equal(m.nPass,1344)
assert.equal(metrics(book,null,2490,6,0,1450,{...defaults,tableX:460,tableY:460,overlap:100}).nPass,1536)
assert.equal(stations(1000,75,defaults).count,2)
assert.equal(stations(1000.01,75,defaults).count,3)
assert.equal(stations(1000,75,{...defaults,tableX:460,overlap:100}).count,3)
assert.throws(()=>stations(1000,75,{tableX:300,overlap:198}))
assert.equal(fitGap(defaults).low,-.25)
assert.equal(m.boards,110)
const grouped=book.bars.map(b=>inspect(s,b,{...defaults,both:false},false))
assert(grouped.every(r=>r.status==='NO FABRICABLE'&&r.g.aNeed===75&&r.g.below>1&&r.g.odd===0&&r.s.passes.every(a=>a[0]==='A')))
assert(Object.keys(fixturePack(75,defaults)).some(x=>x.endsWith('.dxf')))
assert(report(s,grouped,defaults).includes('600 × 500'))
const v=frameStudy(book,doors([0,2,1,3]),w)
assert.deepEqual(v.plans.map(x=>Math.round(x.bearing)),[90,0,270,180])
for(const list of [[0,2],[1,3],[0,1,2,3]]){
 const p=frameStudy(book,doors(list),w)
 console.log('opuestas',list,p.complete,p.audit.shared,p.audit.nodes.length,p.conflicts.slice(0,1))
 assert(p.complete&&p.audit.gap<1e-5&&p.audit.plumb<1e-5)
}
assert(!frameStudy(book,[d(0),d(2,2)],w).complete)
assert(!frameStudy(book,[d(0)],{...w,dirs:[0]}).complete)
const levels=frameStudy(book,[{...d(1),atLevel:3}],w)
assert.equal(levels.plans[0].height,6000/7)
assert(Math.abs(levels.plans[0].width-baseFit(5000,16,75).chord)<.001)
assert(normalChecks(levels).length)
const files=openingFiles(s,levels,false)
assert(files['restos.csv']&&files['contactos.csv']&&files['vertices.csv'])
let n=0,conflicts=0
for(const N of [8,10,12,14,16])for(const active of [4,7,9])for(const braced of [false,true]){
 const B=make({n:N,active,braced})
 if(!B.valid)continue
 const h=frameStudy(B,[d(0),d(2)],w)
 assert(Math.abs(Math.abs(h.plans[0].bearing-h.plans[1].bearing)-180)<1e-5)
 if(h.complete){assert.equal(h.audit.shared,h.audit.nodes.length);assert(h.audit.plumb<1e-5)}else conflicts++
 n++
}
console.log('variants',n,'blocked',conflicts)
const gen=suggest({...A,base:8000,gold:'hor'})
let state
do{state=gen.next()}while(!state.done)
console.log('8000',state.value.map(x=>[x.base,x.filing,x.qty]).slice(0,5))
assert(state.value.some(x=>x.base===8000||Math.abs(x.base-8000)<1e-6))
assert(state.value.every(x=>x.cfg.n===16&&x.cfg.m-x.cfg.top===7))
const t=make({base:9000,sky:false,gold:'hor',cut:.5})
let w9=frameStudy(t,[d(0)],{...w,dirs:[4,1,5,6,3,7],sill:900,h:1200})
console.log('6 ventanas',w9.complete,w9.audit.shared,w9.audit.nodes.length,w9.conflicts.slice(0,2))
console.log('OK C5 • ensayos de taller, indexado, ejes y alertas')

import {panels,register} from '../dist/registration.js'
const items=book.placements.map(e=>[e.id,book.bars.find(b=>b.code===e.code).span])
for(const [tableX,tableY,overlap,N] of [[600,500,80,4],[460,460,100,6]]){
 const o={...defaults,w:75,tableX,tableY,overlap}
 const pack=panels(items,o)
 assert.equal(pack.lower,N);assert.equal(pack.N,N)
 assert.equal(pack.items.length,352)
 for(const [n,id,x,y,X,Y,l,w] of pack.items){
  assert(Math.abs(pack.W-x-X-l)<.00001&&y===Y)
  assert(x>=36&&Y>=36&&x+l<=pack.W-36+.001&&y+w<=pack.H-36+.001)
 }
 const files=register({...s,guard:{}},o).files()
 assert(files.size>5000||files.byteLength>5000)
}
for(const b of m.p.bins)assert(b.items.reduce((q,x)=>q+Math.ceil(x.extra*10-1e-8)/10+6,0)<2490.0001)
assert.equal(m.p.bins.reduce((q,b)=>q+b.items.length,0),352)
assert(w9.complete&&w9.audit.nodes.length===w9.audit.shared)
console.log('Paneles, simetría, exportaciones y reserva validados')
