import assert from 'node:assert/strict'
import {designSeat,locateSeat,referenceBit} from '../dist/ari.js'
import {Vector3} from '../dist/three.js'
import {pieceBook} from '../dist/precision.js'
import {shell} from '../dist/layout-config.js'
import {pairOptions} from '../dist/common-axis.js'
import {tools} from '../dist/cam-core.js'
import {stlFrom} from '../dist/workshop.js'
const cfg=shell({w:90,t:39,base:5000,height:2000,sky:true}).cfg
const book=pieceBook(cfg)
const pairs=pairOptions(book)
const pair=pairs.find(p=>p.id==='N08-01')
assert(Math.abs(pair.angle-119.05149)<.00001)
assert(!tools.includes(referenceBit)&&tools.length===6)
let count=0
for(const round of [true,false])for(const depth of [10,12,12.7])for(const mixed of [true,false])for(const angle of [20,30,45,90,pair.angle,160])for(const gap of [0,.15,.5]){
 const r=designSeat({angle,mixed,round,depth,gap})
 const m=r.marks
 assert.equal(m.wall,(mixed?75:39)-depth)
 assert(Math.abs(m.clearance-gap)<1e-7)
 assert(m.stockMargin>=0)
 assert(Math.abs(m.span-r.Hw/2-r.p.w/2-16)<1e-8)
 assert(r.audit.every(v=>v.ok&&v.volume>0))
 assert((m.cut<0)===!!round)
 for(const arr of [r.prismM,r.prismH]){
  assert(arr.every(Number.isFinite))
  assert.equal(stlFrom([{arr}]).byteLength,84+50*arr.length/9)
 }
 count++
}
for(const p of pairs.filter(p=>p.angle>10&&p.angle<170).slice(0,120)){
 const r=designSeat({angle:p.angle})
 const {world,origin,lines}=locateSeat(book,p,r)
 const line=lines.find(x=>x.id===p.b)
 const dir=line.a.distanceTo(origin)<1e-8?line.b.clone():line.a.clone()
 const up=new Vector3(0,0,0).sub(origin).normalize()
 assert(dir.sub(origin).normalize().dot(up)>.9999999999)
 assert(Math.abs(world.determinant()-1)<1e-9)
}
const orig=designSeat()
assert.equal(orig.marks.floorWidth.toFixed(3),'11.092')
assert(orig.marks.cut<0&&designSeat({neck:16}).marks.cut>0)
assert(orig.marks.low<0&&orig.marks.capture>0)
assert(designSeat({neck:20,angle:20,t:22}).marks.stockMargin<0)
for(const invalid of [{depth:13},{angle:180},{gap:-1},{neck:NaN},{floor:-1}])assert.throws(()=>designSeat(invalid))
console.log('OK',count,'pares y 120 referencias espaciales. Control de diámetros, holgura y salida STL.')
