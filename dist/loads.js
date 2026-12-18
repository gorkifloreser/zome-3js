import {point} from './precision.js'
import {Vector3 as Vec} from './three.js'
const {PI,sin,cos,hypot,abs,max}=Math
const g=9.80665/1000 // kg to kN
// Gaussian elimination on the normalized 3D bar compatibility matrix.
// Assumptions: translations restrained at every base vertex, hinges elsewhere.
const cache=new Map()
export function kinematics(n,ratio,m=n/2,top=0,twist=0,cut=.5,gain=1){
 const key=n+'-'+m+'-'+top+'-'+ratio.toFixed(10)+'-'+twist.toFixed(10)+'-'+cut+'-'+gain
 if(cache.has(key))return cache.get(key)
 const dof=3*(top?n*(m-top):1+n*(m-1)),pivots=Array(dof)
 const id=(k,i)=>k===0?0:3*((top?0:1)+(k-(top||1))*n+(i+n)%n)
 let rank=0,links=0
 function add(k,i,l,j){
  const v=point(k,i,n,1,ratio,m,twist,cut,gain).sub(point(l,j,n,1,ratio,m,twist,cut,gain)).normalize().toArray()
  const row=new Float64Array(dof)
  for(let a=0;a<3;a++){
   if(k!==m)row[id(k,i)+a]=v[a]
   if(l!==m)row[id(l,j)+a]=-v[a]
  }
  // Use largest remaining coefficient as pivot, eliminate in insertion order.
  for(let p=0;p<rank;p++){
   const [index,r]=pivots[p],a=row[index]
   if(a===0)continue
   for(let i=0;i<dof;i++)row[i]-=a*r[i]
   row[index]=0
  }
  let col=0
  for(let i=1;i<dof;i++)if(abs(row[i])>abs(row[col]))col=i
  if(abs(row[col])<1e-9)return
  let z=row[col]
  for(let i=0;i<dof;i++)row[i]/=z
  pivots[rank++]=[col,row]
 }
 function layer(k){
  for(let i=0;i<n;i++){
   add(k+1,i,k,i)
   if(k)add(k+1,i,k,i+1)
  }
 }
 function ring(k){for(let i=0;i<n;i++)add(k,i,k,i+1)}
 for(let k=m-1;k>=top;k--){layer(k);links+=k?n*2:n}
 if(top){ring(top);links+=n}
 const free=dof-rank,first=rank
 pivots.fill(undefined);rank=0
 const stages=[{k:m,dof:0,before:0,after:0}]
 let active=0
 for(let k=m-1;k>=top;k--){
  active+=k?3*n:3
  layer(k)
  const before=active-rank
  if(k)ring(k)
  stages.push({k,dof:active,before,after:active-rank})
 }
 const result={free,links,dof,first,rank,braced:dof-rank,stages}
 if(cache.size>30)cache.clear()
 cache.set(key,result);return result
}
export const example={wall:100,palm:30,density:500,rows:2,separate:false}
// Coordinates of an actual sector. The two diagonals have different lengths
// when the rings are rotated. All surface areas use 3D cross products.
function equilibrate(cfg,level,top){
 const {n,D,H,m,twist=0,cut=.5,gain=1}=cfg,a=PI/n
 const pt=(k,i)=>point(k,i,n,D,H,m,twist,cut,gain)
 const total=level.reduce((a,b)=>a+b,0),table=[]
 let maxErr=0,peak=0,peakHoop=0,peakAt=0,minAxial=Infinity
 for(let k=top;k<=m;k++){
  const count=k?n:1,dead=level[k]*g/count,O=pt(k,0)
  const dir=(l,i)=>pt(l,i).sub(O).normalize()
  const theta=k*(a+twist),X=new Vec(cos(theta),0,-sin(theta)),R=new Vec(sin(theta),0,cos(theta))
  const load=new Vec(0,-dead,0)
  const up=[],low=[]
  if(k>top){
   const prev=table.at(-1).low
   up.push(prev[0]);load.addScaledVector(dir(k-1,0),-prev[0])
   if(k>1){up.push(prev[1]);load.addScaledVector(dir(k-1,1),-prev[1])}
  }
  if(!k){
   const force=load.y/(n*dir(1,0).y)
   low.push(force)
   for(let i=0;i<n;i++)load.addScaledVector(dir(1,i),-force)
  } else if(k<m){
   const d=dir(k+1,0),c=dir(k+1,-1)
   const dx=d.dot(X),cx=c.dot(X),fx=load.dot(X),det=d.y*cx-c.y*dx
   const fd=(load.y*cx-c.y*fx)/det,fc=(d.y*fx-load.y*dx)/det
   low.push(fd,fc)
   load.addScaledVector(d,-fd).addScaledVector(c,-fc)
  }
  const outward=load.dot(R),hoop=k&&k<m?outward/(2*sin(a)):0
  const vertical=k===m?total*g/n:0,horizontal=k===m?-outward:0
  if(k&&k<m)load.addScaledVector(dir(k,-1),hoop).addScaledVector(dir(k,1),hoop)
  if(k===m){load.addScaledVector(R,horizontal);load.y+=vertical}
  maxErr=max(maxErr,load.length());peakHoop=max(peakHoop,abs(hoop))
  for(let f of low){if(f>peak){peak=f;peakAt=k+1}minAxial=Math.min(minAxial,f)}
  table.push({k,count,dead,up,low,upCount:up.length,belowCount:k===0?n:low.length,above:up[0]||0,down:low[0]||0,hoop,outward,vertical,horizontal,reaction:hypot(vertical,horizontal)})
 }
 return {total,weight:g*total,peak,peakAt,minAxial,peakHoop,maxErr,table}
}
export function gravity(book,data=example){
 const {n,D,H,t,w,m,top=0,twist=0,cut=.5,gain=1}=book.cfg,a=PI/n,dy=H/m,level=new Float64Array(m+1)
 const band=max(0,Math.min(m-1,m-top,data.rows)),start=m-band
 let roof=0,wall=0,wood=0,rings=0
 const pt=(k,i)=>point(k,i,n,D,H,m,twist,cut,gain)
 for(let k=top+1;k<=m;k++){
  const soil=k>start
  function face(i,j){
   const p=pt(i,0),q=pt(i,1),r=pt(j,j<i?1:0)
   const area=n*q.sub(p).cross(r.sub(p)).length()/2e6
   if(soil)wall+=area
   else roof+=area
   const mass=area*(soil?(data.separate?0:data.wall):data.palm)
   level[i]+=mass*2/3;level[j]+=mass/3
  }
  face(k,k-1)
  if(k>1)face(k-1,k)
 }
 for(let b of book.bars){
  if(b.code.startsWith("H"))continue
  const mass=b.qty*b.span*w*t*data.density/1e9
  level[b.a.k]+=mass/2;level[b.b.k]+=mass/2;wood+=mass
 }
 for(let k=top||1;k<m;k++){
  let load=n*(book.bars.find(b=>b.a.k===k&&b.b.k===k)?.span??D*gain*sin(k*PI*cut/m)*sin(a))*w*t*data.density/1e9
  level[k]+=load;rings+=load
 }
 const gcase=equilibrate(book.cfg,level,top),stability=kinematics(n,H/D,m,top,twist,cut,gain)
 return {...gcase,stability,wall,roof,wood,rings,wallMass:wall*data.wall,roofMass:roof*data.palm,
  site:gcase.total+(data.separate?wall*data.wall:0),bare:gcase.total-rings,wallHeight:dy*band}
}
// Whole levels only. The provisional tie comparison replaces the radial
// support component, never counts it twice. No uplift or partial arcs.
export function installation(book,density=500){
 const {n,D,H,w,t,m,top=0,twist=0,cut=.5,gain=1}=book.cfg
 const st=kinematics(n,H/D,m,top,twist,cut,gain)
 return st.stages.map(stage=>{
  const {k}=stage,level=new Float64Array(m+1)
  const current=book.bars.filter(b=>b.a.k>=k)
  for(let b of current){
   let half=b.span*w*t*density*n/2e9
   level[b.a.k]+=half;level[b.b.k]+=half
  }
  const eq=equilibrate(book.cfg,level,k)
  const {vertical,outward}=eq.table.at(-1)
  const codes=current.filter(b=>b.a.k===k).map(b=>b.code)
  return {...stage,k,qty:current.length*n,mass:eq.total,height:H/m*(m-k),vertical,outward,tie:outward/(2*sin(PI/n)),codes,error:eq.maxErr}
 })
}
