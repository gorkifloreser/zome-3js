// Two test blocks, with a transverse housing and a mating integral land.
// X along grain. Every pass traverses the complete Y width from air to
// air. For these ruled profiles the exact 3D swept cutter reduces to XZ.
// Keep this trial separate from the through-keyed radial nodes.
import {rays,tools,F} from './cam-core.js'
import {rise,ledger,collision} from './cam-sim.js'
import {crossLine,obliqueSlab,angledSpec} from './common-axis.js'
import {auditMesh} from './precision.js'
const {abs,min,max,PI,ceil,cos}=Math
const errors=.2, resolution=.1
function slab(z,w,t,dx){
 const a=[]
 const quad=(p,q,r,s)=>a.push(...p,...q,...r,...p,...r,...s)
 function section(i){const x=i*dx,y=t-z[i];return [[x,0,0],[x,w,0],[x,w,y],[x,0,y]]}
 let A=section(0)
 quad(A[0],A[3],A[2],A[1])
 for(let i=1;i<z.length;i++){
  const B=section(i)
  for(let j=0;j<4;j++){const k=(j+1)%4;quad(A[j],A[k],B[k],B[j])}
  A=B
 }
 quad(...A)
 return a
}
function depth(x,r){
 if(x<=0)return 1
 if(x>=r)return 0
 return (1+cos(PI*x/r))/2
}
// Check a flat roughing cutter against the shallowest point under its
// footprint. Ball finishing uses the minimum of depth + cutter rise.
// Min radius is checked separately. If curvature exceeds that of the tool,
// this convex search cannot be used as proof of accessibility.
// Interval bound over the full sweep, independent of the 0.1 mm display grid.
// Each pass has monotone radial depth. Min/max its depth over each subinterval
// using distances to the far and near endpoint (0 if the centre lies inside).
// The maximum over passes is then bounded too. A coarse grid can reject a
// valid part but cannot approve an unseen peak. X=L/2 is a cell boundary.
function enclose(moves,par,target,o){
 const nx=2*Math.round(par.L*50),dx=par.L/nx
 const lower=new Float64Array(nx),upper=new Float64Array(nx)
 // Only the deepest traverse of each tool on a line influences its envelope.
 const last=new Map()
 for(const m of moves)last.set(m.i+'/'+m.a[0],m)
 for(const {i,a:[x,,d]} of last.values()){
  const tool=tools[i],radius=tool.shank/2
  for(let j=max(0,Math.floor((x-radius)/dx)-1);j<min(nx,ceil((x+radius)/dx)+1);j++){
   const l=j*dx-x,u=(j+1)*dx-x
   const near=max(0,l,-u),far=max(abs(l),abs(u))
   lower[j]=max(lower[j],d-rise(tool,far,o))
   upper[j]=max(upper[j],d-rise(tool,near,o))
  }
 }
 let worst=0,at=0
 for(let j=0;j<nx;j++){
  const l=target(j*dx),u=target((j+1)*dx)
  const bound=max(max(l,u)-lower[j],upper[j]-min(l,u))
  if(bound>worst){worst=bound;at=j*dx}
 }
 return {worst:worst+1e-8,at,dx}
}
export function saddleSpec(o,request={}){
 const h=min(12,o.tail-.6),seat=.6,peak=h+seat
 const size=request.size??'mm',unit=request.unit??'mm',span=5
 const auto=ceil(PI*Math.sqrt(peak*5/2)),D=PI*peak/2
 const v=request.value??(size==='deg'?Math.atan(D/auto)*180/PI:auto)
 const tol=request.tol??(unit==='mm'?.2:1)
 if(!['mm','deg'].includes(size)||!['mm','deg'].includes(unit)||!Number.isFinite(v)||!(v>0)||!Number.isFinite(tol)||tol<=0||unit==='deg'&&tol>=90||size==='deg'&&v>=90)throw Error('Se requieren medidas positivas y ángulos menores de 90°.')
 const c=max(6,o.root/2),L=120
 const run=size==='deg'?D/Math.tan(v*PI/180):v
 const angle=Math.atan(D/run)*180/PI
 const minRun=PI*Math.sqrt(peak*3.2/2)
 const maxRun=L/2-15-c-(request.fixed?o.gap:max(o.gap,.7))
 if(!(h>0&&run>=minRun-1e-9&&run<=maxRun+1e-9)){
  throw Error('Rampa de '+F(run,4)+' mm fuera de rango. Para radio ≥ 3.2 mm y hombros ≥ 15 mm usa entre '+F(Math.ceil(minRun*1000)/1000,3)+' y '+F(Math.floor(maxRun*1000)/1000,3)+' mm, o entre '+F(ceil(Math.atan(D/maxRun)*18000/PI)/100,2)+'° y '+F(Math.floor(Math.atan(D/minRun)*18000/PI)/100,2)+'°. Se conserva tu valor.')
 }
 return {L,h,c,run,angle,seat,size,unit,tol,span,value:v,fixed:!!request.fixed,limit:unit==='mm'?min(tol,errors):errors}
}
function cycle(o,kind,par,step,finish,resolutionX=resolution){
 const {L,w,t,h,c,run,gap,seat}=par
 const neg=kind==='H',peak=h+(neg?seat:0),r=neg?gap:0
 const target=x=>peak*(neg?depth(abs(x-L/2)-c-r,run):1-depth(abs(x-L/2)-c,run))
 const nx=Math.round(L/resolutionX),dx=L/nx,N=nx+1,tracksQ=[]
 const actual=new Float64Array(N),ideal=Float64Array.from({length:N},(_,i)=>target(dx*i))
 const log=ledger(o),stages=[{label:'Retazo',z:actual.slice()}]
 let biggest=0
 const pass=(i,x,d)=>{
  if(d<1e-7)return
  const tool=tools[i],R=tool.shank/2
  tracksQ.push({i,a:[x,0,d]})
  const {a,b}=crossLine(par,x-L/2,5)
  // Where a diagonal reaches an end, stay 5 mm into the sacrificial ear
  // and extend along Y to enter and retract from air, clear of the final solid.
  const pts=[[a[0],-5],a,b,[b[0],w+5]]
  for(let j=1;j<pts.length;j++){
   const A=pts[j-1],B=pts[j]
   if(Math.hypot(A[0]-B[0],A[1]-B[1])>1e-7)log.line(i,[...A,d],[...B,d],d,'A1',j===1||j===2&&abs(a[1]+5)<1e-7,j===3||j===2&&abs(b[1]-w-5)<1e-7)
  }
  for(let j=max(0,Math.floor((x-R)/dx));j<=min(nx,ceil((x+R)/dx));j++){
   const removed=d-rise(tool,abs(dx*j-x),o)
   if(removed>actual[j]){
    biggest=max(biggest,removed-actual[j])
    actual[j]=removed
   }
  }
 }
 function cut(i,pitch){
  const n=ceil(L/pitch),tool=tools[i],R=tool.d/2
  const inc=min(i===0?3:2,o.pass[i]||3)
  const tracks=[]
  for(let k=0;k<=n;k++){
   const x=k*L/n
   let d
   if(!i){
    d=min(target(x-R),target(x+R),target(x))
    if(abs(x-L/2)<R)d=min(d,target(L/2))
    d=max(0,d-(finish?.35:0))
   }else{
    const f=q=>target(x+q)+rise(tool,abs(q),o)
    let l=-R,u=R
    for(let j=0;j<32;j++){
     const v=(u-l)/3
     if(f(l+v)<f(u-v))u-=v;else l+=v
    }
    d=max(0,f((u+l)/2)-1e-6)
   }
   if(d>1e-7)tracks.push({x,d})
  }
  for(let level=inc;level<peak+inc-1e-7;level+=inc){
   const before=log.moves.length
   for(const p of tracks)if(p.d>level-inc+1e-7)pass(i,p.x,min(p.d,level))
   if(before<log.moves.length)stages.push({label:tool.id+' · A · hasta '+F(min(peak,level),2)+' mm',z:actual.slice()})
  }
 }
 cut(0,1.5)
 if(finish)cut(2,step)
 let left=0,over=0,worst=0,index=0,out=0
 for(let i=0;i<N;i++){
  const v=ideal[i]-actual[i],vol=dx*crossLine(par,i*dx-L/2).length*(i===0||i===nx?.5:1)
  left+=max(v,0)*vol;over+=max(-v,0)*vol
  if(abs(v)>par.limit)out++
  if(abs(v)>worst){worst=abs(v);index=i}
 }
 const range=enclose(tracksQ,par,target,o)
 const k=Math.round(par.span/dx)
 let angular=0,angleAt=0,badAngles=0
 const angles=[]
 for(let j=0;j<N-k;j++){
  const a=v=>Math.atan2(v[j+k]-v[j],par.span)*180/PI
  const measured=a(actual),goal=a(ideal),diff=abs(goal-measured)
  if(diff>angular){angular=diff;angleAt=j*dx}
  if(par.unit==='deg'&&diff>par.tol)badAngles++
  angles.push([j*dx,goal,measured,diff])
 }
 // For a chord of projected length L, both endpoint depths can vary by E.
 // The derivative of atan is at most one, hence |Δθ| ≤ 2E/L radians.
 const boundAngle=2*range.worst*180/(PI*par.span)
 const verified=range.worst<=par.limit&&(par.unit!=='deg'||boundAngle<=par.tol)
 return {kind,dx,stages,actual,ideal,left,over,worst,at:index*dx,out,N,biggest,log,range,angular,angleAt,badAngles,angles,boundAngle,verified}
}
function checkPair(par,H,M){
 // The two machined faces oppose each other during assembly. The relief
 // must be at least h after translating the two profiles ±0.4 mm in X.
 const e=Math.ceil(par.offset/H.dx-1e-9)
 let worst=Infinity,shift=0,x=0,nominal=Infinity
 for(let i=-e;i<=e;i++)for(let k=max(0,-i);k<H.N-max(0,i);k++){
  const v=H.actual[k+i]+M.actual[k]-par.h
  if(i===0)nominal=min(nominal,v)
  if(v<worst){worst=v;shift=H.dx*i;x=H.dx*k}
 }
 return {worst,shift,x,nominal,dxLimit:e*H.dx,seatLoss:max(0,-worst),adverseLift:max(0,2*errors-worst)}
}
export function testSaddle(opts,w,t,request={}){
 const o={...opts,both:false}
 const par=angledSpec({w,t,...saddleSpec(o,request),gap:o.gap},request.cross??0)
 const {h,c,body:L,run,seat}=par
 par.offset=2*errors*(par.co+par.si)
 const history=[],attempts=[[false,1.5,o.gap],[true,o.step,o.gap],[true,min(.5,o.step),max(.5,o.gap)],[true,min(.25,o.step),max(.6,o.gap)],[true,min(.125,o.step),max(.7,o.gap)],[true,min(.0625,o.step),max(.7,o.gap)]]
 let H,M,pair,step
 for(const [finish,pitch,gap] of attempts){
  step=pitch;par.gap=par.fixed?o.gap:gap
  H=cycle(o,'H',par,pitch,finish);M=cycle(o,'M',par,pitch,finish)
  pair=checkPair(par,H,M)
  const worst=max(H.worst,M.worst),out=H.out+M.out
  const verified=H.verified&&M.verified
  history.push({finish,pitch,gap:par.gap,worst,out,total:H.N+M.N,seatLoss:pair.seatLoss,angular:max(H.angular,M.angular),bound:max(H.range.worst,M.range.worst),verified})
  if(finish&&verified&&worst<=errors/10&&((par.gap>par.offset&&pair.seatLoss<.01)||par.fixed))break
 }
 const radius=2*run**2/(PI**2*(h+seat)),slope=PI*(h+seat)/(2*run)
 const stack=t+o.guide+(o.sideClamp?0:o.clamp)+(o.flat||0)
 const checks=[],wait=new Set(),add=(text,ok)=>checks.push({text,ok:!!ok})
 for(const r of [H,M]){
  const solid=z=>par.si>1e-10?obliqueSlab(z,par,r.dx):slab(z,w,t,r.dx)
  r.arr=solid(r.actual);r.target=solid(r.ideal)
  const sweep=collision(r.log,L,w,t,o,false)
  r.grid=rays(r.target,L,w,t,.5).stats
  r.time=r.log.summary()
  r.bad=sweep.bad
  for(const message of sweep.unknown)wait.add(message)
  add(r.kind+' · sólidos cerrados y positivos',auditMesh(r.arr).ok&&auditMesh(r.target).ok)
  add(r.kind+' · rayos desde A, sin sombra ni corte pasante',r.grid.odd===0&&!r.grid.through&&r.grid.below<1e-6&&r.grid.shadow<1e-6)
  add(r.kind+' · cota continua de perfil ≤ '+par.limit+' mm',r.verified||r.range.worst<=par.limit)
  if(par.unit==='deg')add(r.kind+' · cota angular ≤ '+par.tol+'° sobre '+par.span+' mm',r.boundAngle<=par.tol)
  add(r.kind+' · espesor restante ≥ 12 mm',r.grid.thin>=12)
  add(r.kind+' · profundidad por cara y filo',r.time.maxZ.every((d,i)=>d<=min(22,tools[i].h)+1e-6)&&r.biggest<=3.0001)
  add(r.kind+' · sin choque detectado con la cuna modelada',!sweep.bad.length)
 }
 add('Radio interior ≥ 3.2 mm y pendiente dentro del cono',radius>=3.2&&slope<1/Math.tan(o.cone*PI/180))
 add('Cuello ≥ 12 mm y hombros de al menos 15 mm',2*c>=12&&(L*par.co-w*par.si)/2-c-par.gap-run>=15-1e-8&&h>=10)
 add('Reserva, huella y recorrido de referencia',o.ear>=15&&L+2*o.ear<=o.tableX&&w+169<=o.tableY&&stack<=o.stroke&&(o.bridge==null||stack<=o.bridge))
 add('Ajuste de estudio en Q a ±'+F(pair.dxLimit,2)+' mm · elevación ≤ 0.05 mm',par.gap>par.offset&&pair.seatLoss<=.05)
 if(par.si>1e-10)wait.add('Aprobar una cuna con entradas por los extremos de sacrificio y verificar las transiciones. No trasladar el desfase al zome.')
 if(max(H.range.worst,M.range.worst)+errors>par.limit)wait.add('El presupuesto de error de la máquina por sí solo puede consumir la tolerancia. Medir ambas piezas.')
 if(!o.confirmed)wait.add('Verificar el semiángulo de la Jenny.')
 if(!o.pass[2])wait.add('La pasada de acabado de hasta 2 mm es de ensayo. Falta confirmar su límite.')
 if(o.loose==null||par.gap+par.offset>o.loose)wait.add('Juego máximo admisible pendiente o superado.')
 if(o.bridge==null||o.flat==null)wait.add('Medir el puente y la planitud.')
 if(!o.grain||!o.stockMeasured)wait.add('Medir la madera e inspeccionar la veta.')
 if(!o.feed[0]||!o.feed[2])wait.add('Avances sin confirmar.')
 const fit={low:par.gap-par.offset,high:par.gap+par.offset}
 return {H,M,par,step,checks,history,wait:[...wait],pair,radius,slope,fit}
}
export function sampleView(r,p){
 const {body:L,w,t}=p
 const xyz=[],frames=r.stages.map(()=>[]),ideal=[],diff=[]
 for(let x=0;x<=L;x+=.4)for(let j=0;j<=w;j+=1){
  const i=Math.round(((x-L/2)*p.co+(j-w/2)*p.si+p.L/2)/r.dx)
  xyz.push(x,j);ideal.push(0,t-r.ideal[i]);diff.push(r.ideal[i]-r.actual[i])
  r.stages.forEach((s,k)=>frames[k].push(0,t-s.z[i]))
 }
 return {xyz,L,w,t,ideal,diff,frames,labels:r.stages.map(s=>s.label)}
}
