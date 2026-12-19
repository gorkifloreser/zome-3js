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
export function disk(w,p,gapAngle){
 // 2 mm beyond either edge of the timber, 6 mm each side of each
 // radial bisector. Grow the radius if fillets or web need more room.
 const beta=min(PI,gapAngle)/2
 let R=ceil(10*(w/2+2)/sin(beta))/10
 let male,female,web
 for(let i=0;i<1000;i++){
  male=profile(R,w,p,0);female=profile(R,w,p,p.gap)
  if(male&&female){
   web=2*((R-p.depth-p.gap)*sin(beta)-female.halfWidth*cos(beta))
   if(web>=12-1e-7)break
   R=ceil(10*(R+(12-web)/(2*sin(beta))))/10
  }else R=Math.round((R+1)*10)/10
 }
 if(!male||!female||!(web>=12-1e-7))throw Error('La cola y sus radios no caben en el disco. Aumenta la entrada o reduce el cuello.')
 // Use shared vertices along both mating curves, including the portion
 // between the male/female tangencies. No flat shoulder hidden in the disk.
 const {a,half}=female
 const outer=arc(R,a,half,3)
 const transition=p.gap>1e-7?arc(R,male.a,a).slice(1):[]
 const shoulder=[...transition,...outer.slice(1)]
 const tip=[...flip(shoulder),...male.cut,...shoulder]
 const mouth=[...flip(transition),...arc(R,-male.a,male.a,5),...transition]
 const sag=R-sqrt(R*R-w*w/4)
 return {R,male,female,web,sag,outer,tip,mouth}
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
 const count=ceil((2*R+2*pad-1e-7)/w)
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
