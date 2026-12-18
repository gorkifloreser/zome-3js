import {pieceBook,orderTypes,nodeSamples,spread,signature} from './dist/precision.js'
import {deg,plan,phi,fit} from './dist/math.js'
import {zipStudy} from './dist/workshop.js'
import {gravity,example} from './dist/loads.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
let total=0,ok=0,failed=[]
for(const n of [16,8,10,12,14,18,20])for(const m of [8,3,5,10,12])for(const ratio of [1/phi,phi])for(const t of [38,89])for(const braced of [true,false]){
 const cfg={n,m,D:6000,H:6000*ratio,t,w:89,depth:14,neck:20,profile:'wide',braced,flare:.32,radius:4}
 let book=pieceBook(cfg),a=gravity(book,example)
 total++
 assert.equal(book.placements.length,n*(braced?3*m-1:2*m))
 assert.equal(book.nodes.reduce((s,x)=>s+x.arms.length*(x.k?n:1),0),2*book.placements.length)
 assert(book.check.placement<1e-7&&book.check.normal<1e-7&&book.check.angle<1e-7&&book.check.projected<1e-7)
 assert(a.maxErr<1e-7)
 assert.equal(a.stability.braced,0)
 if(book.valid)ok++
 else failed.push([n,m,ratio,t,braced,book.check.holes,book.check.meshError])
 if(n===16&&m===8&&ratio<1&&braced&&t===38){
  let types=orderTypes(book),packing=plan(types,cfg.D,3048,6,0),best=fit(types,6000,3048,6,0,0)
  console.log('BASE',packing.eff,packing.bins.length,packing.tail,packing.kerf,best.D,best.eff,best.bins.length,best.tail,book.check,book.valid)
  console.log(a.total,a.peak,a.peakHoop,a.table.at(-1),a.stability)
  console.log('CROWN',book.bars[0].span,deg(spread(book.bars[0],book)))
  assert(book.valid)
  let bytes=zipStudy({book,rev:signature(cfg),kerf:6,trim:0,packing,stock:3048},example)
  fs.writeFileSync('/tmp/check-package.zip',new Uint8Array(await bytes.arrayBuffer()))
 }
}
console.log('valid, total',ok,total,'flagged',failed.length)
console.log(failed.slice(0,5))
