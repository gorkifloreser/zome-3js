// Geometric sweep of the flat bit over the height map. Millimetres.
// For each possible centre, find the deepest tip that leaves all sampled
// material intact. Accumulate its footprint at successive Z levels.
// This is a best-case accessibility bound on a grid, not ordered G-code.
import {limits} from './precision.js'
import {partsFor} from './strut.js'
import {tools,rays,stations} from './cam-core.js'
import {review,hubSolids} from './hub.js'
const {min,max,ceil,floor,abs,cos,sin,tan,hypot}=Math
export function mill(g,cam,{disk=false,slope=0,cross=0}={}){
 const {lo,hi,hits,nx,ny,N,dx,dy,t,many}=g
 const tool=tools[0],radius=tool.d/2,limit=min(22,tool.h),step=min(3,cam.pass[0]||3)
 const mask=[],top=new Float64Array(N),bottom=new Float64Array(N)
 const layers=[],faces=disk||!cam.both?1:2
 if(!(step>=.1&&step<=3))throw Error('Revisa el paso de desbaste. Se simula de 0.1 a 3 mm.')
 for(let i=-floor(radius/dy);i<=floor(radius/dy);i++)for(let j=-floor(radius/dx);j<=floor(radius/dx);j++)
  if(hypot(i*dy,j*dx)<=radius)mask.push({x:j,y:i,k:i*nx+j,delta:slope*j*dx+cross*i*dy})
 // For an inclined billet, the two longitudinal corners may not span the
 // entire height of the vertical ray. Never count air as solid or shavings.
 const low=i=>g.bottom?.[Math.floor(i/nx)]??0,high=i=>g.top?.[Math.floor(i/nx)]??t
 const allowThrough=min(limit,t/faces)
 // Initialise both faces even in a one-sided run. Air at a rolled corner
 // and the volume already cleared from the opposite face are not chips.
 if(g.bottom)for(let i=0;i<N;i++){bottom[i]=low(i);top[i]=t-high(i)}
 let unreachable=0,shadow=0
 for(let i=0;i<N;i++){
  if(hits[i]){
   if(lo[i]>max(low(i),faces===1?0:limit)+1e-5||hi[i]<min(high(i),t-limit)-1e-5||many.has(i))unreachable++
   if(many.has(i))shadow++
  }else if(!disk&&t>faces*limit+1e-5)unreachable++
 }
 for(let side=0;side<faces;side++){
  const a=side?bottom:top,sign=side?-1:1
  const other=side?top:bottom
  const goal=new Float32Array(N)
  for(let i=0;i<N;i++)goal[i]=hits[i]?min(limit,side?lo[i]:t-hi[i]):disk?limit:allowThrough
  const sweeps=[]
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
   const i=x+y*nx
   if(goal[i]<=1e-6)continue
   let cap=goal[i],inside=!disk||hits[i]>0
   for(const b of mask){
    if(x+b.x<0||x+b.x>=nx||y+b.y<0||y+b.y>=ny)continue
    const j=i+b.k
    if(disk&&!hits[j])continue
    inside=true
    // Local depth increases on the upper side when its stock surface rises.
    cap=min(cap,goal[j]-sign*b.delta)
    if(cap<1e-6)break
   }
   if(inside&&cap>1e-6)sweeps.push({i,x,y,cap})
  }
  for(let z=0;z<limit-1e-7;z+=step){
   let delta=0,points=0,peak=0
   for(const c of sweeps){
    if(c.cap<=z+1e-7)continue
    const d=min(c.cap,z+step);points++
    for(const b of mask){
     if(c.x+b.x<0||c.x+b.x>=nx||c.y+b.y<0||c.y+b.y>=ny)continue
     const j=c.i+b.k
     if(disk&&!hits[j])continue
     const depth=min(t-other[j],d+sign*b.delta)
     if(depth>a[j]){
      delta+=depth-a[j];a[j]=depth;peak=max(peak,depth)
     }
    }
   }
   if(delta>.00001)layers.push({face:side?'B':'A',z:min(z+step,limit),maxDepth:peak,mm3:delta*dx*dy,points})
  }
 }
 let excess=0,over=0,target=0,worst=0,at=0
 for(let i=0;i<N;i++){
  if(disk&&!hits[i])continue
  const B=bottom[i],T=t-top[i]
  let keep=0,match=0
  if(hits[i]){
   const ranges=many.get(i)||[lo[i],hi[i]]
   for(let j=1;j<ranges.length;j+=2){
    keep+=ranges[j]-ranges[j-1];match+=max(0,min(ranges[j],T)-max(ranges[j-1],B))
   }
  }
  const left=max(0,T-B-match),lost=max(0,keep-match)
  if(left+lost>worst){worst=left+lost;at=i}
  excess+=left;over+=lost;target+=high(i)-low(i)-keep
 }
 return {layers,faces,excess:excess*dx*dy,over:over*dx*dy,target:target*dx*dy,worst,where:g.xy(at),
  xyBound:hypot(dx,dy)/2,unreachable,shadow,odd:g.stats.odd,access:unreachable===0&&g.stats.odd===0}
}
export function tipGrid(r,tail,tilted,res){
 const {arr,f}=tail,c=cos(f.dir??f.a),s=sin(f.dir??f.a),beta=f.arm.tilt,ct=cos(beta),st=sin(beta)
 const rho=r.round?f.arm.roll:0,cr=cos(rho),sr=sin(rho)
 const half=tilted&&r.round?f.arm.extent:r.w/2
 const X=tilted?(tail.start?min(...tail.start.outline.map(p=>p[0])):r.R-r.p.depth):(tail.start?.minX??((r.R-r.p.depth)/ct-r.t/2*abs(tan(beta))))
 const sample=[]
 for(let i=0;i<arr.length;i+=3){
  const x=arr[i]*c+arr[i+1]*s,y=-arr[i]*s+arr[i+1]*c,z=arr[i+2]
  const q=-st*x+ct*z
  sample.push(...(tilted?[x-X+6,y+half,z-f.floor(x,y)]:[ct*x+st*z-X+6,cr*y+sr*q+half,-sr*y+cr*q+r.t/2]))
 }
 // Short end coupon. Window from 6 mm before the tip through both shoulders.
 const span=tilted?(tail.start?max(...tail.start.outline.map(p=>p[0]))-X:r.p.depth):(tail.start?tail.start.maxX-X:r.p.depth/ct+r.t*abs(tan(beta)))
 if(span>1000)throw Error('Ángulo fuera de la ventana de la probeta.')
 const g=rays(sample,ceil(6+span+12),2*half,tilted?f.Z:r.t,res)
 if(tilted&&r.round&&abs(rho)>1e-9){
  g.bottom=[];g.top=[]
  for(let i=0;i<g.ny;i++){
   const y=(i+.5)*g.dy-half
   const [lo,hi]=limits(y,f.arm,r).map(q=>max(0,min(f.Z,q/ct-f.floor(0,y))))
   g.bottom.push(lo);g.top.push(hi)
  }
 }
 return g
}
export function hubAudit(r,cam,res=.5){
 if(res<.2||res>.5)throw Error('Usa una resolución entre 0.2 y 0.5 mm.')
 const q=review(r,cam),h=hubSolids(r),s=r.stock,c=cos(s.a),u=sin(s.a)
 const report={mark:markFit(cam,2*(r.R-r.p.depth-r.p.gap),r.t,'N'+String(r.k).padStart(2,'0')+'-01'),level:r.k,qty:r.ports.length,mm:res,tool:tools[0].id,check:q,pocket:null,arms:[],reason:'',roll:r.roll,space:r.space}
 const L=ceil(s.L)+10,w=ceil(s.width)+10
 if(ceil(L/res)*ceil(w/res)>1600000)report.reason='Dividir la verificación del núcleo en zonas más pequeñas.'
 else{
  const arr=[]
  for(let i=0;i<h.arr.length;i+=3){
   const x=h.arr[i],y=h.arr[i+1]
   arr.push(x*c+y*u-s.x+L/2,y*c-x*u-s.y+w/2,h.arr[i+2]-r.front+r.t)
  }
  const g=rays(arr,L,w,r.t,res)
  report.pocket=mill(g,cam,{disk:true})
  report.pocket.wall=g.stats.thin;report.pocket.z=r.t-g.stats.thin
 }
 const memo=new Map()
 for(const tail of h.tails){
  const {f}=tail,b=f.arm.tilt,key=r.round?f.arm.id:b.toFixed(9)
  if(!memo.has(key)){
   const flat=mill(tipGrid(r,tail,false,res),cam)
   const jig=mill(tipGrid(r,tail,true,res),cam,{slope:tan(b),cross:f.cross})
   memo.set(key,{flat,jig})
  }
  report.arms.push({id:f.arm.id,tilt:b*180/Math.PI,roll:f.arm.roll*180/Math.PI,...memo.get(key)})
 }
 return report
}
// Projection of a rectangular piece inclined in a fixed cradle. This tests
// the span, NOT the actual gantry clearance or the kinematics of insertion.
export function barAudit(book,all,cam){
 const complete=all.cases[0].round?partsFor(book,all):null
 return all.bars.map((b,i)=>{
  const src=book.bars[i],bar=complete?.get(src.code)
  const ends=[src.a,src.b].map((a,j)=>{
   const r=all.cases.find(n=>n.k===a.k)
   const value=bar?.[j?"finish":"start"]?.minX??((r.R-r.p.depth)/cos(a.tilt)-r.t/2*abs(tan(a.tilt)))
   return {level:r.k,id:a.id,tilt:a.tilt,roll:bar?a.roll:0,value}
  })
  const span=src.L-ends[0].value-ends[1].value
  const usable=(bar?bar.ok:true)&&span>0&&b.space>0,ear=cam.ear??40
  const z=usable?max(...ends.map(e=>(span+2*ear)*abs(sin(e.tilt))+(book.cfg.t*abs(cos(e.roll))+book.cfg.w*abs(sin(e.roll)))*cos(e.tilt))):null
  return {...b,web:bar?.web,reason:bar?.error,mark:markFit(cam,bar?.web??b.space,book.cfg.t,'< '+b.code+'-01 >'),ends,span,usable,z,stations:usable?stations(span,book.cfg.w,cam).count:null}
 })
}

// Envelope for a shallow single-stroke label on an untouched flat zone.
// One 5 mm em per glyph, with spacing. V angle is the included angle.
export function markFit(cam,span,t,label){
 const bit=tools[cam.vee],d=cam.mark
 if(bit?.kind!=='v'||!(d>0))return {ok:false,label}
 const width=2*d*tan(bit.a*Math.PI/360),need=hypot(label.length*7+width,5+width)+30
 return {label,span,bit:bit.id,depth:d,width,need,ok:span>=need&&t-d>=12&&d<=Math.min(bit.h,22)&&width<=bit.d}
}
