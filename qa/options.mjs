import assert from 'node:assert/strict'
import {pieceBook,orderTypes,signature,blank} from '../dist/precision.js'
import {defaultBed,bedPlan,bedLimit} from '../dist/bed.js'
import {optimize,byMaterial,verifyOption} from '../dist/optimizer.js'
import {machines} from '../dist/cnc.js'
import {phi,plan} from '../dist/math.js'
import {jointBounds,boundary} from '../dist/bounds.js'
import {purchase} from '../dist/purchase.js'
const cfg={braced:true,n:16,m:6,D:3048.84,H:3048.84*(1/phi)*6/4,cut:.625,top:2,twist:4*Math.PI/180,t:38,w:89,depth:14,neck:20,radius:4,flare:.32,profile:'wide'}
const book=pieceBook(cfg),types=orderTypes(book)
const s={config:cfg,book,types,mode:'full',geomOK:true,guard:{ok:true},stock:3048,kerf:6,trim:0,rev:signature(cfg),packing:plan(types,cfg.D,3048,6)}
const o={bed:defaultBed,machine:{...machines[0],diameter:6,flute:60,fixture:15,space:190,margin:20},low:3000,high:3300,first:6,last:6,jigs:true,tops:[2],gold:['hor'],price:'173.25',spares:'0',fees:'0'}
const v=verifyOption(s,o,cfg,'hor')
assert(v&&v.stable&&v.lower===40&&v.lower===v.count)
assert.equal(v.cost,693000);assert.equal(v.ends,26)
const imp=bedPlan(s,{...defaultBed,payload:60})
assert(imp.trips.length>=3&&imp.trips.every(t=>t.kg<=60&&t.rows.every(r=>r.used<=1450)))
const all=imp.trips.flatMap(t=>t.rows.flatMap(r=>r.items.map(i=>i.id)))
assert.deepEqual(new Set(all),new Set(book.placements.map(p=>p.id)))
assert.equal(all.length,book.placements.length)
const edge=v.longest/10+5
assert.equal(bedLimit(s,{...defaultBed,length:edge}).qty,0)
assert(bedLimit(s,{...defaultBed,length:edge-.00002}).qty>0)
assert(!verifyOption(s,{...o,jigs:false},cfg,'hor'))
assert(!verifyOption(s,{...o,machine:{...o.machine,flute:38}},cfg,'hor'))
assert(!verifyOption(s,{...o,machine:{...o.machine,space:186}},cfg,'hor'))
assert(!verifyOption(s,{...o,machine:{...o.machine,diameter:8}},cfg,'hor'))
const series=await optimize(s,{...o,bed:{...defaultBed,payload:60}})
assert(series.best.trips>=3&&series.best===series.rows.slice().sort(byMaterial)[0])
for(const [i,p] of series.rows.entries()){
 assert(i===0||p.D>=series.rows[i-1].D)
 assert(Math.abs(p.D/p.H-phi)<1e-12&&p.waste>0&&p.count>=p.lower)
 assert(p.longest<=1450&&p.rise<190)
 assert.equal(p.cost,p.count*17325)
}
for(const change of [{bed:{...defaultBed,length:50}},{machine:{...o.machine,flute:20}},{machine:{...o.machine,space:100}},{jigs:false}]){
 const fail=await optimize(s,{...o,...change})
 assert(!fail.rows.length&&!fail.best)
}
await assert.rejects(()=>optimize({...s,mode:'doors',doorCount:1},o))
await assert.rejects(()=>optimize(s,{...o,machine:{...o.machine,z:0}}))
assert.equal(purchase(s).boards.length,40)
for(let key of ['neck','depth']){
 const limit=boundary(book,key,3048)
 assert(jointBounds(book,{...cfg,[key]:limit}).ok)
 assert(!jointBounds(book,{...cfg,[key]:limit+.1}).ok)
}
console.log('Optimización, empates, cota inferior, perfiles, tres ejes y batea confirmados.')
