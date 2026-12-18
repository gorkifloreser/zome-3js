import {pieceBook,dimensions,orderTypes,signature} from '../dist/precision.js'
import {frameStudy,frameCSV,openingBudget,windowDefaults,entrySpec} from '../dist/frances.js'
import {plan,woodGuard,phi} from '../dist/math.js'
import {F,defaults} from '../dist/cam-core.js'
import {zip,stlFrom} from '../dist/workshop.js'
import {pack,report,inspect,trialPack,table} from '../dist/cam-report.js'
import {toolFiles} from '../dist/cam-bits.js'
import {suggest} from '../dist/cam-design.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
export function study(base,angle=0){
 const top=base===5000?1:0,cut=top?.54:.5,m=7+top,n=16,D=base/dimensions({D:1,cut,m,top}).base
 const c={n,m,top,cut,D,H:top?2000*m/7:D/phi,w:75,t:75,twist:0,depth:10,neck:13,flare:.32,radius:4,profile:'compact',braced:true}
 const book=pieceBook(c),types=orderTypes(book),s={book,mode:'full',types,config:c,guard:woodGuard(types,D,2490,0,6),rev:signature(c),geomOK:book.valid,bedMM:1450,price:179,stock:2490,sku:'562394',packing:plan(types,D,2490,6,0),trim:0,kerf:6}
 const doors=[entrySpec(!!top,0)]
 const windows={...windowDefaults,dirs:top?[]:[4,5,6,7],w:1100,h:1200,sill:900,angle}
 const v=frameStudy(book,doors,windows,0),q=openingBudget(book,v,2490,6,0)
 assert.equal(m-top,7);assert(book.valid)
 return {book,v,q,s,windows,doors}
}
for(const d of [5000,9000,10000]){
 const {book,v,q,s}=study(d)
 const a=q.items.map(x=>x[1])
 console.log(d,s.rev,book.valid,book.placements.length,v.intact.length,v.fresh.length,q.p?.bins.length,q.blocked.length,v.pending.slice(0,10),v.pending.length,Math.min(...a),Math.max(...a))
}
import {openingFiles} from '../dist/frame-report.js'
if(process.argv[2]){
 const o=structuredClone(defaults),folder=process.argv[2]+'/'
 const write=async(name,buf)=>fs.writeFileSync(folder+name,typeof buf==='string'?buf:new Uint8Array(await buf.arrayBuffer()))
 const data={}
 for(const size of [5000,9000,10000]){
  const {s,v}=study(size),files=openingFiles(s,v,true)
  for(const [name,blob] of Object.entries(files))data[size/1000+'m/'+name]=blob
  if(size===5000){
   await write('Temazcal-5m-Aberturas.html',files['informe-aberturas.html'])
   const rows=s.book.bars.map(b=>inspect(s,b,o,true))
   await write('Zome-Caduano-CAM.html',report(s,rows,o))
   await write('Zome-Caduano-Taller.zip',pack(s,rows,o))
   console.log('Malla base',s.rev,rows.length,rows.reduce((n,r)=>n+r.g.N,0),s.packing.bins.length,s.book.sky.clear)
  }
 }
 await write('Aberturas-Caduano-5-9-10m.zip',zip(data))
}
