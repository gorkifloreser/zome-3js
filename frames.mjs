import {frameBook,phi} from './dist/math.js'
import {dimensions,auditMesh} from './dist/precision.js'
import assert from 'node:assert/strict'
let total=0,individual=0
for(let n of [14,16,18,20,22,24,26,28,30,32])for(let m of [8,10])for(let top of [0,1])for(let t of [38,89]){
 let D=6000,ratio=1/phi,w=89,c={n,m,D,H:D*ratio*m/(m-top),t,w,cut:.625,top}
 let {models,all,types}=frameBook({...c,...dimensions(c)})
 assert(models.some(p=>p.ok));assert.equal(models.length*n,all.length)
 assert.equal(types.reduce((s,x)=>s+x.q,0),3*all.length)
 for(let p of models.filter(p=>p.ok))for(let r of p.rails){
  assert(auditMesh(r.g.attributes.position.array).ok)
  assert(r.flat.length>50)
  individual++
 }
 total++
}
console.log(total,'frame configurations and',individual,'individual frame joints checked')
