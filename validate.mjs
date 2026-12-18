import {sizes,layout,fit,plan,deg,phi,panel} from './dist/math.js'
function cross(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])}
function self(p){for(let i=0;i<p.length;i++)for(let j=i+2;j<p.length;j++){
 let [a,b,c,d]=[p[i],p[(i+1)%p.length],p[j],p[(j+1)%p.length]]
 if(cross(a,b,c)*cross(a,b,d)<-1e-8&&cross(c,d,a)*cross(c,d,b)<-1e-8)return true
}return false}
for(let n of [8,10,12,14,16,18,20]){
for(let h of [1/phi,phi]){
for(let t of [38,89]){
let d=6000
let p=layout(n,d,h),bad=0,count=0,non=0
let f=p.filter((x,i)=>i===p.findIndex(t=>x.k===t.k&&x.side===t.side))
let min=6000*90/Math.min(...f.map(t=>panel(t,38).rin))
for(let v of layout(n,Math.max(min,3000),h).filter((x,i)=>i===p.findIndex(t=>x.k===t.k&&x.side===t.side))){
 for(let r of panel(v,t).rails){
 count++
 if(self(r.flat)||self(r.back)||r.flat.concat(r.back).some(([x,y])=>x<-.01||x>r.len+.01||y<-.01||y>89.01)){bad++; if(bad===1)console.log('first',v.k,v.side,r.name)}
 if(r.g.attributes.position.count!==3*(r.flat.length*4-4))non++
 }
}
console.log(n,h.toFixed(2),t,bad,count,non)
}}}
