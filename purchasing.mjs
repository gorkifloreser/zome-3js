import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pieceBook,orderTypes,signature} from './dist/precision.js'
import {frameBook,plan,woodGuard,phi} from './dist/math.js'
import {readiness} from './dist/rating.js'
import {purchase,quote,familiesCSV,boardsCSV,reportHTML} from './dist/purchase.js'
import {bulkStudy,filesFor} from './dist/workshop.js'
import {example} from './dist/loads.js'

function make(overrides={},mode='full',kerf=6,trim=0){
 const config={n:16,m:10,D:6000,cut:.625,top:0,twist:0,t:38,w:89,depth:14,neck:20,radius:4,flare:.32,profile:'wide',braced:true,...overrides}
 const {D,n,top,m}=config,stock=3048
 config.H??=D*(1/phi)*m/(m-top)
 const book=pieceBook(config),tri=mode==='tri',frames=tri?frameBook(book.cfg):null
 const types=tri?frames.types:orderTypes(book),packing=plan(types,D,stock,kerf,trim)
 return {config,book,rev:signature(config),mode,types,stock,kerf,trim,packing,models:frames?.models,
  geomOK:tri?frames.models.every(p=>p.ok):book.valid,guard:woodGuard(types,D,stock,trim,kerf),
  vol:tri?frames.models.reduce((sum,p)=>sum+n*p.rails.reduce((s,r)=>s+r.vol,0),0):book.check.volume}
}
const main=make(),screenshot=make({D:4542.65,H:2194})
for(const [s,qty,boards] of [[main,464,122],[screenshot,464,88],[make({t:89}),464,124],[make({top:1}),448,119],[make({braced:false}),320],[make({},'tri'),912,239],[make({m:8,top:1,D:3400,twist:Math.PI/30}),352,60],[make({n:20,m:12,D:8000},'full',3.2,7),700]]){
 const r=purchase(s)
 assert(r.ok,r.error)
 assert.equal(r.count,qty)
 if(boards)assert.equal(r.boards.length,boards)
 assert.equal(r.families.reduce((a,x)=>a+x.qty,0),qty)
 const seen=new Set()
 for(const b of r.boards){
  let tally=2*s.trim+b.loss+b.tail
  for(const part of b.pieces){
   assert(!seen.has(part.id));seen.add(part.id)
   assert(part.reserve>=part.span-1e-7&&part.reserve-part.span<.1000001)
   tally+=part.reserve
  }
  assert(Math.abs(tally-3048)<1e-6)
 }
 assert.equal(seen.size,qty)
 if(r.frames)assert(seen.has('Marco1-C-16'))
 else assert.deepEqual(seen,new Set(s.book.placements.map(p=>p.id)))
 assert.equal(boardsCSV(r).split('\r\n').length,1+r.boards.length)
 assert.equal(familiesCSV(r).split('\r\n').length,1+r.families.length)
 assert(!/NaN|undefined|Infinity/.test(reportHTML(r,quote(boards??r.boards.length))))
 console.log(s.rev,r.model,r.count,r.boards.length)
}
for(const s of [make({D:30000}),make({D:4542.65,H:2194,t:89}),{...main,mode:'doors',doorCount:1},{...main,unapplied:true},make({},'full',NaN,7)]){
 assert(!purchase(s).ok)
 assert.equal(readiness(s).level,0)
}
const broken=make()
broken.packing.bins[0].rest+=1
assert(!purchase(broken).ok)
assert.equal(readiness(screenshot).level,1)
assert.equal(readiness(make({braced:false})).level,0)
assert.deepEqual(quote(88,'250,50','2','19.51'),{required:88,qty:90,unit:25050,spares:2,wood:2254500,other:1951,total:2256451})
assert.equal(quote(88).total,null)
assert.equal(quote(88,'0').total,0)
for(const inputs of [['-1'],['abc'],['0.001'],['1','1.5'],['1','0','-3'],['1,000.00'],['999999999999999']])assert(quote(88,...inputs).error)
const r=purchase(screenshot)
fs.writeFileSync('/tmp/purchase.html',reportHTML(r,quote(88,'250')))
assert(filesFor(screenshot,example)['Compra/Tablones.csv'].includes('T088'))
const zip=await bulkStudy(screenshot)
fs.writeFileSync('/tmp/purchase-bulk.zip',new Uint8Array(await zip.arrayBuffer()))
console.log('All model positions, blanks, kerfs, trim, residuals and monetary checks passed.')
const offline=reportHTML(r,quote(88,'250'))
const fields={offline:{},price:{value:'250.50'},extra:{value:'2'},fees:{value:'19,51'},result:{}}
const {runInNewContext}=await import('node:vm')
runInNewContext(offline.match(/<script>(.*?)<\/script>/s)[1],{document:{getElementById:name=>fields[name]}})
fields.offline.oninput()
assert(fields.result.innerHTML.includes('22,564.51'))
fields.price.value='-1';fields.offline.oninput()
assert(fields.result.innerHTML.includes('invalid'))
console.log('Offline calculator validated')
