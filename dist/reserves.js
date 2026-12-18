import {plan,used} from './math.js'
// Alternate packing when descending best-fit leaves many unusable scraps.
// Reserve one full kerf for each blank, and try balanced batches.
export function fixturePlan(book,stock,kerf,trim,ear){
 if(!(stock>trim*2&&kerf>=.1&&trim>=0))return null
 const types=book.bars.map(b=>({name:b.code,f:0,extra:b.span+ear*2,q:b.qty}))
 const length=x=>used(x,1)+kerf,U=stock-2*trim
 const list=types.flatMap(t=>Array(t.q).fill(t)).sort((a,b)=>length(b)-length(a))
 if(!list.length||length(list[0])>U)return null
 let best=null
 const trial=(n,short=0,paired=false)=>{
  const bins=[]
  const make=()=>{const b={items:[],free:U,sum:0};bins.push(b);return b}
  function add(b,x){b.free-=length(x);b.items.push(x)}
  function fit(x){
   let y
   for(const b of bins)if(b.free>=length(x)-1e-7&&(!y||y.free>b.free))y=b
   add(y||make(),x)
  }
  if(!n)list.forEach(fit)
  else{
   const large=list.filter(x=>length(x)>U/(n+1)),small=list.filter(x=>length(x)<=U/(n+1))
   if(paired){
    const top=U/(n+1)
    while(small.length>=2&&length(small[0])>=short*top){
     const b=make()
     add(b,small.shift());if(b.free>=length(small[0]))add(b,small.shift())
     while(large.length&&b.items.length<n+1&&b.free>=length(large.at(-1)))add(b,large.pop())
    }
   }
   while(large.length){
    const b=make();add(b,large.shift())
    while(large.length&&b.items.length<n&&b.free>=length(large.at(-1)))add(b,large.pop())
   }
   small.forEach(fit)
  }
  if(best&&bins.length>=best.bins.length)return
  let tail=0,wood=0,loss=0
  for(const b of bins){b.loss=kerf*b.items.length;b.rest=Math.max(0,b.free);tail+=b.rest;loss+=b.loss;wood+=U-b.free-b.loss}
  best={bins,tail,wood,kerf:loss,eff:wood/(stock*bins.length)}
 }
 trial(0)
 const n=Math.floor(U/length(list[Math.floor(list.length/2)]))
 for(const count of new Set([n,n+1])){
  if(count<2||count>10)continue
  trial(count)
  for(const ratio of [.6,.75,.85])trial(count,ratio,true)
 }
 return best
}

