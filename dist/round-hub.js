// X radial (positive towards the strut), Y transverse, Z outwards.
// A true circular shoulder is tangent to a 3.6 mm fillet on the key flank.
const {PI,cos,sin,tan,sqrt,acos,asin,ceil,min,max,hypot,abs}=Math
const tau=2*PI
const pt=(R,a)=>[R*cos(a),R*sin(a)]
export const sagLimit=.005
export function arc(R,a,b,n=1){
 const steps=max(n,ceil(abs(b-a)/(2*acos(1-sagLimit/R))))
 return Array.from({length:steps+1},(_,i)=>pt(R,a+(b-a)*i/steps))
}
const flip=pts=>pts.slice().reverse().map(([x,y])=>[x,-y])
function profile(R,w,p,offset){
 const r=3.6,b=p.neck/2+offset,d=p.depth+offset,phi=p.flare*PI/180
 // The expanded flank is X sin(phi) + Y cos(phi) = R sin(phi) + b cos(phi) + r.
 const a=asin((R*sin(phi)+b*cos(phi)+r)/(R-r))-phi
 const [cx,cy]=pt(R-r,a)
 const ex=R-d+r,ey=b+(d-r)*tan(phi)-r/cos(phi)
 const half=asin(w/(2*R))
 if(!Number.isFinite(a)||a>=half||cx-r*sin(phi)<=ex+r*sin(phi)||ey<=0)return null
 const blend=arc(r,a,-PI/2-phi,24).map(([x,y])=>[cx+x,cy+y])
 const nose=arc(r,PI/2-phi,PI,24).map(([x,y])=>[ex+x,ey+y])
 const edge=[...blend,...nose]
 const cut=[...edge.map(([x,y])=>[x,-y]),...edge.reverse()]
 return {a,half,cut,flank:[cut[blend.length-1],cut[blend.length]],throat:2*(cy-r),head:2*(ey+r),minR:r,halfWidth:max(R*sin(a),ey+r)}
}
// Compact variant. No glued strips. The section determines both dimensions.
// Preserve the projected axes. Move only the ports along the circumference.
// Each socket is separated from the adjacent bisector by at least 6.1 mm,
// including its rounded corners. This is a geometry bound, not a load rating.
export function disk(w,p,ports){
 // A compact single-polín hub is preferred. When too many sockets crowd
 // the circumference, grow the circular core and laminate additional
 // 90 mm strips rather than silently overlapping the ports.
 const requested=max(w/2,p.hubRadius??w/2)
 const maxRadius=max(requested,p.maxHubRadius??w*3)
 let chosen=null
 for(let R=requested;R<=maxRadius+1e-7;R+=.5){
  const male=profile(R,w,p,0),female=profile(R,w,p,p.gap)
  if(!male||!female)continue
  const beta=max(...female.cut.map(([x,y])=>Math.atan2(abs(y),x)+asin(min(1,6.1/hypot(x,y)))))
  const half=female.a+min(2.8/R,(beta-female.a)*.55)
  const delta=2*beta
  if(delta*ports.length<=tau+1e-8){chosen={R,male,female,beta,half,delta};break}
 }
 if(!chosen)throw Error('No cabe el hub de '+ports.length+' puertos dentro del diámetro máximo de '+maxRadius.toFixed(1)+' mm. Reduce cuello/profundidad o cambia el diseño del nudo.')
 const {R,male,female,beta,half,delta}=chosen
 male.half=female.half=half
 const n=ports.length,invalid=false
 const gaps=ports.map((e,i)=>(ports[(i+1)%n].a-e.a+tau)%tau)
 const deficit=gaps.map(g=>delta-g)
 function bound(i,step){
  let sum=0,peak=0
  for(let j=0;j<n-1;j++){sum+=deficit[(i+step*j+n)%n];peak=max(peak,sum)}
  return peak
 }
 // Forward and backward feasible displacements. Their midpoint centres
 // each run of crowded sockets rather than accumulating twist around a ring.
 for(const [i,f] of ports.entries()){
  f.dir=f.a
  f.delta=invalid?0:(bound(i-1,-1)-bound(i,1))/2
  f.a+=f.delta
 }
 let web=Infinity,reason=invalid?'Se requieren '+(delta*n*180/PI).toFixed(1)+'° para '+n+' alojamientos con tabiques de 12 mm. Solo hay 360°. Prueba un óculo o una muesca menor.':''
 for(const [i,f] of ports.entries()){
  const h=ports[(i+1)%n],sector=gaps[i]+h.delta-f.delta
  f.arc=sector;h.prev=sector
  f.clearance=2*min(...female.cut.map(([x,y])=>x*sin(min(PI,sector)/2)-abs(y)*cos(min(PI,sector)/2)))
  web=min(web,f.clearance)
 }
 const a=female.a
 const outer=arc(R,a,half,3)
 const transition=p.gap>1e-7?arc(R,male.a,a).slice(1):[]
 const shoulder=[...transition,...outer.slice(1)]
 const tip=[...flip(shoulder),...male.cut,...shoulder]
 const mouth=[...flip(transition),...arc(R,-male.a,male.a,5),...transition]
 const sag=R*(1-cos(half))
 // Two adjacent struts stay on opposite sides of a common vertical
 // separating plane. These planes are parallel to the original angular
 // bisectors but can shift transversely to accommodate off-centre tenons.
 for(const f of ports){
  const c=cos(f.delta),s=sin(f.delta)
  f.tip=tip.map(([x,y])=>[x*c-y*s,x*s+y*c])
  if(f.tip.some(([x,y])=>x<=0||abs(y)>=f.arm.extent-1e-6))reason||='La cola se sale del polín con el giro requerido.'
 }
 for(const [i,f] of ports.entries()){
  const h=ports[(i+1)%n],b=gaps[i]/2
  const aMax=max(...f.tip.map(([x,y])=>-x*sin(b)+y*cos(b)))
  const bMin=min(...h.tip.map(([x,y])=>x*sin(b)+y*cos(b)))
  const pad=.5
  if(bMin-aMax<2*pad-1e-6)reason||='Los hombros de dos barras se invaden.'
  const shift=max(aMax+pad,min(0,bMin-pad))
  const run=(e,d,point)=>{
   const [x,y]=point
   // Leave the shoulder along the exterior tangent half-plane.
   return max(R+18,(e*cos(b)-d+pad)/sin(b),x-y*(e-y)/max(1,x)+1)
  }
  f.plus=run(f.arm.extent,shift,f.tip.at(-1))
  h.minus=run(h.arm.extent,-shift,[h.tip[0][0],-h.tip[0][1]])
 }
 return {R,male,female,web,sag,outer,tip,mouth,reason,delta,seatWidth:2*R*sin(half),autoSized:R>requested+1e-7,requestedRadius:requested}

}
// Interior of the circular stock. Flat end contact would only be tangential.
// Each arc between sockets begins after the previous strut and ends at
// the next one. The returned list omits the two mouth tangency vertices.
export function rimBetween(round,f,previous){
 const {R,outer,female}=round
 const A=previous.a+female.half,B=f.a-female.half+(previous.a>=f.a?tau:0)
 const at=(p,angle)=>p.map(([x,y])=>[x*cos(angle)-y*sin(angle),x*sin(angle)+y*cos(angle)])
 return [...at(outer.slice(1),previous.a),...arc(R,A,B,2).slice(1,-1),...at(flip(outer.slice(1)),f.a)]
}
export function circleLayout(R,w,pad){
 // A single 90 mm strip remains the preferred blank. Larger hubs are
 // assembled from parallel strips; side allowance is included when seams
 // need room for holding and glue-up.
 const count=R<=w/2+1e-7?1:ceil((2*R+2*pad)/w)
 return {a:0,x:0,y:0,L:2*R,width:2*R,caliper:2*R,pad,count}
}
// Minimum horizontal separation on the straight flanks (same depth).
// The shoulder itself intentionally has zero normal clearance.
export function diskMargin(round){
 const {male,female}=round
 const [a,b]=male.flank,[c,d]=female.flank
 const at=(p,q,x)=>p[1]+(x-p[0])*(q[1]-p[1])/(q[0]-p[0])
 const lo=max(b[0],d[0]),hi=min(a[0],c[0])
 if(hi<=lo)throw Error('Los flancos rectos no comparten intervalo.')
 return min(...[lo,hi].map(x=>at(a,b,x)-at(c,d,x)))
}
