import assert from 'node:assert/strict'
import {node4,phi,sizes,fit} from './dist/math.js'
let count=0
for(let n=8;n<=20;n+=2)for(let r of [1/phi,phi])for(let t of [38,89]){
 for(let k=2;k<n/2;k++){
 const p=node4(n,6000,r,k,t,12,13)
 assert(Math.abs(p.seams.reduce((s,x)=>s+x.angle,0)-Math.PI*2)<1e-7)
 assert(!p.clash&&p.ok)
 assert(p.seams.every(s=>s.contact>0))
 if(n===16)assert(p.valid)
 for(let part of p.parts){
 let pos=part.g.attributes.position,edges=new Map()
 for(let i=0;i<pos.count;i+=3)for(let j=0;j<3;j++){
 let key=[j,(j+1)%3].map(q=>[pos.getX(i+q),pos.getY(i+q),pos.getZ(i+q)].join(',')).sort().join('/')
 edges.set(key,(edges.get(key)||0)+1)
 }
 assert([...edges.values()].every(v=>v===2));count++
 }
 }
}
let a=sizes(16,1/phi)
for(let types of [a,[{...a[0],q:a[0].q/2},a.at(-1)]]){
 let p=fit(types,6000,3048,6,0,0)
 assert(Math.abs(p.wood+p.kerf+p.tail-p.bins.length*3048)<1e-5)
 console.log(p.D,p.eff,p.tail,p.kerf)
}
console.log(count,'closed meshes')
