import {pieceBook,dimensions} from '../dist/precision.js'
import {frameStudy,windowDefaults} from '../dist/frances.js'
import assert from 'node:assert/strict'
for(const base of [5000,9000]){
 const top=base===5000?1:0,cut=top?.54:.5,m=7+top,n=16,D=base/dimensions({D:1,cut,m,top}).base
 const c={n,m,top,cut,D,H:(top?2000:9000/((1+Math.sqrt(5))/2))*m/7,w:75,t:75,twist:0,depth:10,neck:13,flare:.32,radius:4,profile:'compact',braced:true}
 const book=pieceBook(c)
 for(let count of [1,2,4]){
 const ds=Array.from({length:count},(_,dir)=>({dir,auto:true,width:1200,height:top?950:2130,rise:400,style:'arch'}))
 console.time('marcos')
 const v=frameStudy(book,ds,{...windowDefaults,dirs:top?[]:[0,1,2,3]},0)
 console.timeEnd('marcos')
 console.log(base,count,v.plans[0].width,v.plans[0].anchorIds,v.plans[0].azi,book.valid,v.removed.size,v.rework.size,v.fresh.length,v.anchors.length,v.pending.length,v.pending.slice(0,4))
 assert.equal(v.intact.length+v.removed.size,book.placements.length)
 assert(Math.abs(v.plans[0].width-(base*Math.sin(Math.PI/16)-75))<1e-6)
 assert(v.fresh.every(e=>e.vertices.length&&e.vertices.every(Number.isFinite)))
 }
}
