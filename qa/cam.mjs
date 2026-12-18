import assert from 'node:assert/strict'
import fs from 'node:fs'
import {materials,defaults,rays,stations,fitGap,tools} from '../dist/cam-core.js'
import {suggest,neighbors,engrave} from '../dist/cam-design.js'
import {toolFiles,bitGeometry} from '../dist/cam-bits.js'
import {pack,report,inspect,trialPack} from '../dist/cam-report.js'
import {trial,radiusAt,rise} from '../dist/cam-sim.js'
import {zip} from '../dist/workshop.js'
import {pieceBook,signature,orderTypes} from '../dist/precision.js'
import {woodGuard,plan} from '../dist/math.js'
import {doors,crossings} from '../dist/portals.js'
import {windowSpecs,windowDefaults} from '../dist/frances.js'
const c={n:20,m:5,cut:.5,top:2,D:5000,H:2000*5/3,w:75,t:75,twist:0,depth:10,neck:13,flare:.32,radius:4,profile:'compact',braced:true}
const book=pieceBook(c),types=orderTypes(book),o=structuredClone(defaults)
const s={book,mode:'full',types,config:c,guard:woodGuard(types,5000,2490,0,6),rev:signature(c),geomOK:book.valid,bedMM:1450,price:179,stock:2490,sku:'562394',packing:plan(types,5000,2490,6,0),trim:0,kerf:6}
assert(book.valid&&s.packing.bins.length===64)
assert.equal(stations(540,75,o).passes.length,2)
assert.equal(stations(541,75,o).passes.length,4)
assert.equal(fitGap(o).low,-.25)
const planes=doors(book,[{dir:0,width:1260,height:1850,style:'arch',rise:400},...windowSpecs({...windowDefaults,dirs:[6]})],0)
const hits=crossings(book,planes)
assert.equal(planes[1].azi,135) // Sureste explícito, independiente del ajuste de puertas
assert(planes[0].hits.some(x=>x.startsWith('BASE')))
assert(!planes[1].hits.some(x=>x.startsWith('BASE')))
assert(planes[1].hits.length>0)
console.log('puerta y ventana',planes.map(p=>[p.azi,p.hits.length]))
for(const [i,x] of tools.entries()){
 const g=bitGeometry(i,o);g.computeBoundingBox()
 const box=g.boundingBox.max
 assert(Math.abs(box.z-x.L)<1e-4&&Math.abs(box.x-Math.max(x.shank,x.d)/2)<1e-4)
 if(i!==5)for(let r=.1;r<Math.min(3,x.d/2);r+=.1){
  const z=rise(x,r,o);if(z>0)assert(Math.abs(radiusAt(x,z,o)-r)<1e-6)
 }
}
for(const sex of ['H','M']){
 const x=trial(o,75,75,sex)
 assert(x.excess<1e-6&&x.over<1e-6&&x.stats.time===null&&x.errors.length>0)
}
const rows=book.bars.map(b=>inspect(s,b,o,true))
assert(rows.every(r=>r.sim&&r.status==='NO FABRICABLE'&&r.g.odd===0&&r.sim.worst>31&&r.g.max>22))
for(const p of book.placements){
 const lines=engrave(p,book.bars.find(b=>b.code===p.code),75)
 assert(lines.length>0&&neighbors(book,p).every(v=>v.length>0))
}
console.log(s.rev,rows.map(r=>[r.code,r.L.toFixed(3),r.g.N,r.sim.excess.toFixed(1),r.sim.worst.toFixed(3)]))
const b=book.bars[0],alt=inspect(s,b,{...o,sideClamp:true},true)
console.log('colisiones por prensa superior y lateral',rows[0].sim.c.bad,alt.sim.c.bad)
const output=process.argv[2]
if(output){
 const write=async(name,buf)=>fs.writeFileSync(output+'/'+name,typeof buf==='string'?buf:new Uint8Array(await buf.arrayBuffer()))
 await write('Zome-Caduano-CAM.html',report(s,rows,o))
 await write('Zome-Caduano-Taller.zip',pack(s,rows,o))
 await write('Fresas-Caduano-3D.zip',zip(toolFiles(o)))
 await write('Probeta-Caduano-14.zip',zip(trialPack(o,75,75)))
}
const pilot=pieceBook({...c,n:16,m:6,top:2,H:3000,twist:Math.PI/45})
console.log('initial',pilot.valid,Math.max(...pilot.bars.map(b=>b.span)))
