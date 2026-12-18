import {sizes,layout,fit,plan,deg,phi,panel} from './dist/math.js'
for(let n of [8,10,12,14,16,18,20]){
for(let h of [1/phi,phi]){
let ty=sizes(n,h),d=6000
let p=layout(n,d,h)
let f=p.filter((x,i)=>i===p.findIndex(t=>x.k===t.k&&x.side===t.side))
let min=6000*90/Math.min(...f.map(t=>panel(t,38).rin))
let a=fit(ty,d,3048,6,0,min)
console.log(n,h.toFixed(2),min.toFixed(0),a?.D.toFixed(1),a?.eff.toFixed(4),a?.bins.length)
if(n===16){
 console.log(plan(ty,d,3048,6).eff, a.tail,a.kerf,a.wood,a.short)
 console.log(f.map(t=>[t.k,t.side,...t.bevel.map(x=>deg(x).toFixed(1)),panel(t,89).rin.toFixed(1)].join(' ')).join('\n'))
}
}}
