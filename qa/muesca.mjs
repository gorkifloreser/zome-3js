import assert from 'node:assert/strict'
import {testSaddle} from '../dist/saddle.js'
import {defaults} from '../dist/cam-core.js'
import {frameBook} from '../dist/math.js'
import {shell} from '../dist/layout-config.js'
import {auditMesh} from '../dist/precision.js'
import {suggest} from '../dist/cam-design.js'
for(const tableX of [460,600]){
 const trial=testSaddle({...defaults,tableX,tableY:tableX===460?460:500},75,75)
 const {H,M,par,history,checks}=trial
 assert(history[0].out>0)
 assert(history.at(-1).out===0)
 assert.equal(checks.filter(x=>x.ok).length,checks.length)
 assert(trial.wait.length&&trial.pair.adverseLift>0)
 assert([H,M].every(m=>m.worst<.02&&!m.grid.through&&!m.grid.shadow&&m.grid.thin>=12&&m.biggest<=3.00001))
 console.log({tableX,par,history,adverse:trial.pair.adverseLift,tests:checks.length})
}
assert(testSaddle({...defaults,bridge:65},75,75).checks.some(x=>!x.ok))
const a={stock:2490,price:179,trim:0,kerf:6,bed:1450,base:5000,active:7,cut:.6875,gold:'hor',height:2000,n:16,w:75,t:75,sky:true,braced:true}
const {cfg,dim}=shell(a),panels=frameBook({...cfg,gain:dim.gain})
let n=0
for(const p of panels.models)if(p.ok){
 n++
 for(const r of p.rails)assert(auditMesh(r.arr).ok)
 for(const [i,c] of p.corners.entries()){
  assert(c.key.undercut>0&&c.line.length>10)
  for(const pt of c.line.slice(1,-1)){
   assert(p.rails[i].front.includes(pt))
   assert(p.rails[(i+2)%3].front.includes(pt))
  }
 }
}
assert(n>0)
const gen=suggest({...a,compareCurve:true});let ret
do{ret=gen.next()}while(!ret.done)
console.log(n,ret.value.map(q=>[q.base.toFixed(0),q.max.toFixed(1),q.filing,q.problems[0]]))
assert(ret.value[0].filing&&ret.value[0].max<=1000)
assert(ret.value.find(q=>q.original)?.problems[0]?.includes('mm'))
assert(ret.value.some(x=>x.newCurve&&Math.abs(x.base-5000)<1e-6)&&ret.value[0].max<=999.6)
import {pairOptions,assembled,pairView} from '../dist/common-axis.js'
import {pieceBook} from '../dist/precision.js'
const rows=pairOptions(pieceBook(shell({...a,cut:.54,gold:'free'}).cfg))
assert(rows.length>0&&rows.every(p=>p.error<1e-8))
const pair=rows.find(x=>x.id==='N08-01')
const q=testSaddle(defaults,75,75,{cross:pair.angle})
assert(q.checks.every(x=>x.ok)&&q.history.at(-1).verified)
console.log('pair',pair.id,pair.a,pair.b,pair.angle,pair.heading,q.history.at(-1),q.par.body,q.pair,q.fit)
for(const a of [q.M,q.H]){
 assert(a.range.worst>=a.worst)
 const arr=assembled(a.arr,pair,q.par,a.kind==='M')
 assert(auditMesh(arr).ok)
}
const shown=pairView(q)
assert(shown.frames.every(f=>f.length===shown.xyz.length&&f.every(Number.isFinite)))
for(const cross of [45,60,90,121]){
 const r=testSaddle(defaults,75,75,{size:'deg',value:45,cross,unit:'deg',tol:.5})
 assert(r.checks.every(x=>x.ok),JSON.stringify(r.checks.filter(x=>!x.ok)))
 assert(Math.abs(r.par.angle-45)<1e-9&&r.M.boundAngle<=.5&&r.H.boundAngle<=.5)
 console.log('angle',cross,r.H.boundAngle,r.M.boundAngle,r.history.at(-1).worst)
}
const strict=testSaddle(defaults,75,75,{tol:.001})
assert(!strict.H.verified&&strict.par.tol===.001)
const fit=testSaddle(defaults,75,75,{fixed:true})
assert(fit.par.gap===.15&&fit.fit.low<0&&fit.checks.some(q=>!q.ok))
assert.throws(()=>testSaddle(defaults,75,75,{size:'deg',value:65}),/rango/)
