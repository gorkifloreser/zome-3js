import {tools,F,stations,fitGap} from './cam-core.js'
import {coupon,engrave} from './cam-design.js'
const {hypot,min,max,abs,ceil,floor,sqrt,PI,tan,cos,sin}=Math
// Rotational cutting envelope measured from the lowest tip.
export function rise(tool,r,o){
 const a=tool.kind==='ball'?o.cone*PI/180:tool.a*PI/360,R=tool.d/2
 if(tool.kind==='flat')return r<=R?0:Infinity
 if(tool.kind==='v')return r<=R?r/tan(a):Infinity
 if(tool.kind==='ball')return r>tool.shank/2?Infinity:r<=R*cos(a)?R-sqrt(max(0,R*R-r*r)):R*(1-sin(a))+(r-R*cos(a))/tan(a)
 return Infinity // a dovetail is not a single-valued height field
}
export function radiusAt(tool,z,o){
 if(z<0||z>tool.h)return 0
 if(tool.kind==='tail')return tool.d/2-z*tan(tool.a*PI/180)
 if(tool.kind==='v')return min(tool.d/2,z*tan(tool.a*PI/360))
 if(tool.kind==='flat')return tool.d/2
 const a=o.cone*PI/180,R=tool.d/2
 return min(tool.shank/2,z<R*(1-sin(a))?sqrt(max(0,z*(2*R-z))):R*cos(a)+(z-R*(1-sin(a)))*tan(a))
}
export function ledger(o){
 const moves=[],lengths=tools.map(()=>0),maxZ=tools.map(()=>0)
 let travel=0,z=0,last
 function line(i,a,b,depth,station,enter=true,leave=true){
  lengths[i]+=hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
  maxZ[i]=max(depth,maxZ[i])
  if(last&&last.station===station&&last.i===i)travel+=hypot(last.b[0]-a[0],last.b[1]-a[1])
  z+=(enter?a[2]+3:0)+(leave?b[2]+3:0) // model individual retracts to 3 mm above stock
  last={i,a,b,station};moves.push(last)
 }
 function summary(){
  let time=0,missing=[],formula=[]
  lengths.forEach((v,i)=>{if(v){if(!o.feed[i])missing.push(tools[i].id);else time+=v/o.feed[i];formula.push(F(v,1)+'/F'+(i+1))}})
  for(const [val,rate,tag] of [[z,o.plunge,'Fz'],[travel,o.rapid,'Fr']]){
   if(val&&!rate)missing.push(tag);else if(rate)time+=val/rate
   if(val)formula.push(F(val,1)+'/'+tag)
  }
  return {lengths,maxZ,z,travel,time:missing.length?null:time,missing,formula:formula.join(' + '),count:moves.length,stations:[...new Set(moves.map(m=>m.station))].map(s=>s+' '+[...new Set(moves.filter(m=>m.station===s).map(m=>tools[m.i].id))].join('/')).join(' | ')}
 }
 return {line,summary,moves}
}
export function collision(log,L,w,t,o,split){
 const bad=new Set(),unknown=new Set(),side=w/2+o.seat
 const boxes=[]
 const S=stations(L,w,o),ear=o.ear??40
 // Coordinates are s along the blank and u across it, centered laterally.
 for(const sign of [-1,1]){
  const u=sign*side
  boxes.push(['guía lateral',-ear,L+ear,Math.min(u,u+sign*12),Math.max(u,u+sign*12),10-t])
 }
 for(const [p,q] of [[-ear,-ear+15],[L+ear-15,L+ear]])boxes.push(['prensa en reserva',p,q,-w/2,w/2,o.sideClamp?-5:o.clamp])
 // Conservative broad phase. Bounding rectangles include both ends and the
 // whole swept segment, including the linking motions above the stock.
 let prev
 for(const m of log.moves){
  const {a,b,i,station}=m,k=tools[i],d=max(a[2],b[2]),r=o.reach[i]
  const offset=S.starts[+station.slice(1)-1],flip=station.startsWith('B')
  const X=x=>x,Y=y=>(flip?-1:1)*(y-w/2)
  const checks=[[k.id,max(k.d/2,3.175),-d],['vástago',3.175,k.h-d]]
  if(!r||!o.nut||!o.spindle||!o.nutH)unknown.add('Medir salida y portaherramientas de '+k.id)
  if(r){
   if(r<=d||r>=k.L)bad.add(k.id+' · salida '+r+' mm incompatible con profundidad '+F(d)+' mm o largo '+k.L)
   if(o.nut)checks.push(['ER11',o.nut/2,r-d])
   if(o.spindle&&o.nutH)checks.push(['husillo',o.spindle/2,r+o.nutH-d])
  }
  for(const [name,R,z] of checks){
   for(const [ob,x0,x1,y0,y1,h] of boxes){
    if(z>h)continue
    const test=(p,q)=>max(X(p[0]),X(q[0]))+R>=x0&&min(X(p[0]),X(q[0]))-R<=x1&&max(Y(p[1]),Y(q[1]))+R>=y0&&min(Y(p[1]),Y(q[1]))-R<=y1
    if(test(a,b))bad.add(station+' · '+name+' / '+ob+' X '+F(x0)+'–'+F(x1)+' mm')
    if(prev&&prev.station===station&&prev.i===i&&z+d+3<=h&&test(prev.b,a))bad.add(station+' · enlace sobre '+ob+' a Z +3')
   }
  }
  if(min(X(a[0]),X(b[0]))<offset-30||max(X(a[0]),X(b[0]))>offset+S.usable+30)bad.add(station+' · fuera de la mesa')
  if(d>min(22,k.h)+1e-6)bad.add(k.id+' · profundidad '+F(d)+' mm')
  prev=m
 }
 unknown.add('Falta barrido de portaherramientas, pines y soportes medidos durante entradas, enlaces entre estaciones y salidas.')
 if(split)unknown.add('Confirmar apoyo del voladizo y entorno de la mesa auxiliar.')
 return {bad:[...bad],unknown:[...unknown]}
}
function cutter(grid,o,k){
 const rad=k===2?3.175:tools[k].d/2,{dx,dy,nx}=grid,out=[]
 for(let y=-floor(rad/dy);y<=rad/dy;y++)for(let x=-floor(rad/dx);x<=rad/dx;x++){
  const z=rise(tools[k],hypot(x*dx,y*dy),o)
  if(z<Infinity)out.push([x,y,x+nx*y,z])
 }
 return out.sort((a,b)=>a[3]-b[3])
}
// Reconstruct the actual remaining interval in each column. Difference
// against every ideal interval, including inaccessible internal cavities.
export function simulate(b,grid,o,p,visual=false){
 const {nx,ny,dx,dy,L,w,t,lo,hi,N,hits,xy,many}=grid
 const a=new Float32Array(N),z=new Float32Array(N),log=ledger(o),setup=stations(L,w,o),frames=[]
 const sample=[],xyz=[],labels=[]
 const stride=max(1,ceil(nx/320)),sy=max(1,ceil(ny/60))
 if(visual)for(let j=0;j<ny;j+=sy)for(let i=0;i<nx;i+=stride){let k=i+j*nx;sample.push(k);xyz.push(...xy(k))}
 function snapshot(title){
  if(!visual)return
  labels.push(title);const heights=new Float32Array(sample.length*2)
  for(let k=0;k<sample.length;k++){heights[2*k]=z[sample[k]];heights[2*k+1]=t-a[sample[k]]}
  frames.push(heights)
 }
 snapshot('Polín inicial')
 const masks=[cutter(grid,o,0),null,cutter(grid,o,2)]
 masks[1]=masks[0]
 const pass=min(3,o.pass[0]||3),limit=min(22,t-12)
 const lines=engrave(p,b,w)
 const desired=new Float32Array(N)
 let count=0
 for(let side=0;side<(o.both?2:1);side++){
  const removed=side?z:a,tag=side?'B':'A'
  for(let i=0;i<N;i++)desired[i]=hits[i]?min(limit,side?lo[i]:t-hi[i]):min(limit,t/(o.both?2:1))
  for(let tool=0;tool<=2;tool++){
   const mask=masks[tool],strideY=tool===0?max(1,floor(3/dy)):tool===1?2:1
   const step=tool===2?min(o.step,dy):strideY*dy
   const rows=[]
   for(let fy=dy/2;fy<w;fy+=step){
    const y=min(ny-1,floor(fy/dy)),points=[]
    for(let x=0;x<nx;x++){
     const i=y*nx+x
     if(desired[i]<.0001)continue
     let cap=desired[i]
     for(let j=0;j<mask.length;j++){
      const off=mask[j]
      if(x+off[0]<0||x+off[0]>=nx||y+off[1]<0||y+off[1]>=ny)continue
      cap=min(cap,desired[i+off[2]]+off[3])
      if(cap<=.001)break
     }
     if(cap>.001)points.push([x,i,cap])
    }
    if(points.length)rows.push([y,points])
   }
   const increment=tool===0?pass:tool===1?min(pass,o.pass[1]||pass):min(pass,o.pass[2]||pass)
   for(let level=increment;level<limit+increment-.00001;level+=increment){
    const depth=min(limit,level),before=log.moves.length
    for(const [y,pts] of rows){
     let start,last,station
     const end=()=>{if(start){log.line(tool,start,last,max(start[2],last[2]),station);start=last=null}}
     for(let j=0;j<pts.length;j++){
      const [x,i,cap]=pts[j],d=tool===0?min(depth,Math.floor(cap/pass)*pass):min(depth,cap)
      if(d<=level-increment+.0001||d<=removed[i]+.001&&tool!==1)continue
      if(tool===1&&cap>21.99&&cap===pts[j-1]?.[2]&&cap===pts[j+1]?.[2])continue
      const X=(x+.5)*dx,Y=(y+.5)*dy,st=tag+(1+setup.marks.filter(m=>X>m).length)
      if(last&&(X-last[0]>dx*1.01||abs(d-last[2])>1e-5||station!==st))end()
      if(!start){station=st;start=[X,Y,d]}
      last=[X,Y,d]
      for(let h=0;h<mask.length;h++){
       const q=mask[h]
       if(x+q[0]<0||x+q[0]>=nx||y+q[1]<0||y+q[1]>=ny)continue
       const k=i+q[2]
       removed[k]=max(removed[k],d-q[3])
      }
      count++
     }
     end()
    }
    if(before<log.moves.length)snapshot(tag+' · '+tools[tool].name+' ≤ '+F(depth)+' mm')
   }
  }
 }
 const mark=new Float32Array(N),k=o.vee,R=radiusAt(tools[k],o.mark,o)
 for(const path of lines)for(let j=1;j<path.length;j++){
  const [x,y]=path[j-1],[X,Y]=path[j],n=ceil(hypot(X-x,Y-y)/.2)
  const cuts=[0,1]
  for(const m of setup.marks)if((x-m)*(X-m)<0)cuts.push((m-x)/(X-x))
  cuts.sort((a,b)=>a-b)
  for(let h=1;h<cuts.length;h++){
   const pt=r=>[x+(X-x)*r,y+(Y-y)*r,o.mark]
   log.line(k,pt(cuts[h-1]),pt(cuts[h]),o.mark,'A'+(1+setup.marks.filter(m=>pt((cuts[h]+cuts[h-1])/2)[0]>m).length))
  }
  for(let u=0;u<=n;u++){
   const xx=x+(X-x)*u/n,yy=y+(Y-y)*u/n
   for(let j=max(0,floor((yy-R)/dy));j<=min(ny-1,floor((yy+R)/dy));j++)for(let i=max(0,floor((xx-R)/dx));i<=min(nx-1,floor((xx+R)/dx));i++){
    const l=i+j*nx,depth=max(0,o.mark-rise(tools[k],hypot(xx-(i+.5)*dx,yy-(j+.5)*dy),o))
    mark[l]=max(mark[l],depth);a[l]=max(a[l],depth)
   }
  }
 }
 if(lines.length)snapshot('Grabado y registro')
 let excess=0,over=0,worst=0,at=0,net=0,errors=new Float32Array(N)
 for(let i=0;i<N;i++){
  const bottom=z[i],top=t-a[i],solid=max(0,top-bottom)
  let ideal=0,match=0
  if(hits[i]>=2){
   const ranges=many.get(i)||[lo[i],hi[i]]
   for(let j=1;j<ranges.length;j+=2){
    const B=ranges[j-1],T=max(B,min(ranges[j],t-mark[i]))
    ideal+=T-B;match+=max(0,min(top,T)-max(bottom,B))
   }
  }
  const add=solid-match,sub=ideal-match
  errors[i]=add>=sub?add:-sub
  if(add+sub>worst){worst=add+sub;at=i}
  net+=solid;excess+=add;over+=sub
 }
 const dA=dx*dy,c=collision(log,L,w,t,o,setup.split),stats=log.summary()
 if(!lines.length)c.bad.push('No hay superficie segura para el grabado.')
 for(let j=0;j<tools.length;j++)if(stats.maxZ[j]&&!o.pass[j])c.unknown.push('Sin pasada de catálogo en pino para '+tools[j].id)
 return {excess:excess*dA,over:over*dA,worst,where:grid.loc(at),net:net*dA,stats,c,marks:lines.length,count,
  visual:visual?{xyz,frames,labels,L,w,t,diff:sample.map(i=>errors[i]),ideal:sample.flatMap(i=>[lo[i],hi[i]])}:null}
}
// Constant cross-section coupons. Sweep a real cutter from outside both
// ends. Keep the union of Y intervals at each Z, including re-entrant walls.
export function trial(o,w,t,sex,stepZ=.1){
 const q=coupon(o,w,t),{L,C,h,m,g,half,a}=q,female=sex==='H',H=female?h:m,log=ledger(o)
 const slots=[],stages=[],tip=6.35,mm=3.175
 function sweep(index,center,depth){
  const r=tools[index].d/2+1
  log.line(index,[-r,center,depth],[L+r,center,depth],depth,sex+'1')
  slots.push({index,center,depth})
 }
 function raster(y0,y1,d){
  if(y1<y0)return
  const n=max(1,ceil((y1-y0)/3))
  for(let i=0;i<=n;i++)sweep(0,y0+(y1-y0)*i/n,d)
 }
 const inc=min(o.pass[0]||3,3)
 for(let level=inc;level<H+inc-1e-6;level+=inc){
  const d=min(level,H)
  if(female)raster(C-g+mm,C+g-mm,d)
  else{raster(-1,C-half-m*a-mm,d);raster(C+half+m*a+mm,w+1,d)}
  stages.push({end:slots.length,title:'Desbaste '+F(d)+' mm'})
 }
 // Side entry at full depth only. No vertical plunging of a dovetail.
 const offset=female?g+h*a-tip:half+tip
 if(female)for(let x of [0,-offset,offset])sweep(5,C+x,H)
 else for(let x of [-offset,offset])sweep(5,C+x,H)
 stages.push({end:slots.length,title:'45804 · entrada lateral'})
 const vis={xyz:[],frames:[],labels:[],L,w,t,diff:[],ideal:[],section:true}
 const nr=ceil(H/stepZ),dh=H/nr
 function merge(list){
  const out=[]
  for(const [a,b] of list.sort((x,y)=>x[0]-y[0])){
   if(b<=a)continue
   if(!out.length||a>out.at(-1)[1])out.push([a,b])
   else out.at(-1)[1]=max(b,out.at(-1)[1])
  }
  return out
 }
 const length=arr=>arr.reduce((s,[x,y])=>s+y-x,0)
 let excess=0,over=0,worst=0,where=''
 for(const stage of [{end:0,title:'Retazo'},...stages]){
  const frame=[]
  for(let i=0;i<nr;i++){
   const d=dh*(i+.5),cut=[]
   for(const slot of slots.slice(0,stage.end)){
    const r=radiusAt(tools[slot.index],slot.depth-d,o)
    if(r>0)cut.push([max(0,slot.center-r),min(w,slot.center+r)])
   }
   const sim=merge(cut),r=female?g+d*a:half+(H-d)*a
   const aim=female?[[C-r,C+r]]:[[0,C-r],[C+r,w]]
   let match=0
   for(let [a,b] of sim)for(let [l,u] of aim)match+=max(0,min(b,u)-max(a,l))
   if(stage===stages.at(-1)){
    const e=length(aim)-match,v=length(sim)-match
    excess+=e*L*dh;over+=v*L*dh
    if(e+v>worst+1e-9){worst=e+v;where='Z −'+F(d)}
   }
   const left=sim.length?sim[0]:null
   frame.push({d,sim,aim})
  }
  vis.frames.push(frame);vis.labels.push(stage.title)
 }
 const errors=q.errors.slice()
 if(fitGap(o).low<0)errors.push('Posible interferencia de '+F(-fitGap(o).low)+' mm por lado.')
 if(o.pass[5]&&o.pass[5]<H)errors.push('El límite de la 45804 es inferior a la entrada lateral requerida.')
 if(!o.pass[5])errors.push('Confirmar profundidad admisible de la 45804 y entrada lateral con el fabricante.')
 errors.push('R2 · El talón teórico de la sección tiene R0. Falta validar alivio ≥3.2 mm y radio real del filo.','R9 · La probeta requiere una cuna lateral propia sin prensas sobre el barrido.')
 return {excess:max(0,excess),over:max(0,over),worst,where:where||'sin diferencia',visual:vis,stats:log.summary(),errors,slots}
}
