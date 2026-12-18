import {pieceBook, signature} from './dist/precision.js'
import {gravity,installation,example} from './dist/loads.js'
import {phi} from './dist/math.js'
let ref=[]
const cases=[[8,1,6,3400,.625],[10,0,0,4542.65,.625,2194]]
for(let m of [8,10,11])for(let top of [0,1])for(let degrees of [0,2,4,6])cases.push([m,top,degrees,6000,m/16])
for(let [m,top,degrees,D,cut,height=D*(1/phi)] of cases){
 const cfg={braced:true,n:16,m,D,H:height*m/(m-top),top,cut,twist:degrees*Math.PI/180,t:38,w:89,depth:14,neck:20,radius:4,flare:.32,profile:'wide'}
 let b=pieceBook(cfg),g=gravity(b),stages=installation(b)
 const spans=Object.fromEntries(b.bars.map(x=>[x.code,x.span]))
 ref.push({rev:signature(cfg),degrees,cfg,spans,sky:b.sky,edges:b.placements.map(e=>[e.code,e.from,e.to,e.a.toArray(),e.p.toArray()]),g,stages})
}
console.log(JSON.stringify(ref))
