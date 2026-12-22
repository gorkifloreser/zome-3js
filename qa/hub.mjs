import assert from 'node:assert/strict'
import {survey,hubSolids,review,flankMargin} from '../dist/hub.js'
import {pieceBook} from '../dist/precision.js'
import {shell} from '../dist/layout-config.js'
import {defaults} from '../dist/cam-core.js'
import {hubFiles} from '../dist/hub-ui.js'
const book=overrides=>pieceBook(shell({w:90,t:39,base:5000,height:2000,sky:true,...overrides}).cfg)
const b=book(),a=survey(b)
assert.equal(a.cases.length,8)
const n=a.cases.find(c=>c.k===4),q=review(n,defaults)
assert.equal(n.ports.length,6)
assert.equal(n.stock.count,3)
assert.equal(q.length,254)
assert.equal(q.width,270)
assert.equal(n.wall,19)
assert.equal(q.bonds.length,0)
assert(n.stock.margin>7.5)
assert(n.space>350&&n.space<351&&n.roll>2)
assert(q.fits&&n.blank.caliper>220&&q.clearance<0)
assert(!review(n,{tableX:250,tableY:400}).fits)
assert.equal(a.cases[1].space.toFixed(2),'-134.34')
assert(!review(a.cases[1],defaults).fits)
assert.equal(a.cases[0].ports.length,4)
assert.equal(a.cases.at(-1).ports.length,4)
assert.throws(()=>survey(b,{pocket:22.01}),/vaciado/)
assert.throws(()=>survey(b,{pocket:NaN}),/vaciado/)
assert.throws(()=>survey(b,{neck:65}),/cuello/)
assert.throws(()=>survey(b,{gap:-.2}),/juego/)
const corner=survey(book({sky:false})).cases[0]
assert.equal(hubSolids(corner).tails.length,16)
assert.equal(review(survey(book({w:75,t:75})).cases[3],defaults).unreached,31)
const files=hubFiles(n,hubSolids(n),defaults,a)
assert.equal(Object.keys(files).length,10)
assert('tiras-nucleo.csv' in files)
assert.equal(files['tiras-nucleo.csv'].split('\\r\\n').length,n.stock.count+1)
const v=JSON.parse(files['estudio.json']).litros
assert(Math.abs(v.gross-2.67462)<1e-6&&v.net>1.4&&v.net<1.41&&v.yieldPct<53)
for(const [name,file] of Object.entries(files))if(name.endsWith('.stl'))assert.equal(file.length,new DataView(file.buffer).getUint32(80,true)*50+84)
let studied=0,blocked=0,meshes=0
for(const cfg of [{},{sky:false},{n:8,active:4},{w:75,t:75},{braced:false},{n:12,active:9,cut:.64}]){
 const matrix=book(cfg)
 const original=matrix.bars.map(x=>x.L)
 for(const p of [{},{gap:0,pocket:12},{gap:.45,depth:24,pocket:18,flare:18}]){
  for(const c of survey(matrix,p).cases){
   assert(c.web>=12-1e-6&&c.wall>=12)
   assert(flankMargin(c)>=-1e-8)
   const {a,x,y,count,pad,L}=c.stock
   for(const [u,v] of c.corners){
    assert(Math.abs(u*Math.cos(a)+v*Math.sin(a)-x)<=L/2+1e-6)
    assert(Math.abs(v*Math.cos(a)-u*Math.sin(a)-y)+pad<=count*c.w/2+1e-6)
   }
   if(c.support<.01){assert.throws(()=>hubSolids(c),/fuera/);blocked++;continue}
   const h=hubSolids(c)
   assert.equal(h.tails.length,c.ports.length)
   assert(h.audit.every(o=>o.ok&&o.volume>0))
   for(const f of c.ports)assert(f.deep<=22.00001&&f.shallow>0)
   studied++;meshes+=h.audit.length
  }
 }
 assert.deepEqual(matrix.bars.map(x=>x.L),original)
}
console.log({studied,meshes,blocked})
