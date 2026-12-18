// Two separate stocks, each presented to a vertical tool with its working
// face up. No rotation of the spindle. Project the same world line into
// the two local XY systems. This is a proposed test, not an applied offset.
import {matrixFor} from './precision.js'
import {Vector3} from './three.js'
const {PI,abs,acos,sin,cos,min,max}=Math
const rad=180/PI
const clamp=d=>max(-1,min(1,d))
const skew=(u,v)=>acos(clamp(abs(u.dot(v))))*rad
export function pairOptions(book){
 const byNode=new Map(),byCode=new Map(book.bars.map(b=>[b.code,b]))
 for(const p of book.placements){
  const b=byCode.get(p.code),z=new Vector3(0,0,1).transformDirection(matrixFor(b,book.cfg,p.i))
  for(const [id,a,b] of [[p.from,p.a,p.p],[p.to,p.p,p.a]]){
   if(!byNode.has(id))byNode.set(id,[])
   byNode.get(id).push({name:p.id,z,x:b.clone().sub(a).normalize()})
  }
 }
 const rows=[]
 for(const [id,arms] of byNode)for(let i=0;i<arms.length;i++)for(const m of arms.slice(i+1)){
  const h=arms[i],dot=clamp(h.x.dot(m.x)),e=h.x.clone(),f=m.x.clone()
  if(dot<0)f.negate()
  const N=e.clone().cross(f)
  if(N.length()<1e-7)continue
  N.normalize()
  const Q=e.clone().add(f).normalize(),S=N.clone().cross(Q).normalize()
  const yh=N.clone().cross(e),ym=f.clone().cross(N)
  const world=(x,y)=>x.clone().multiplyScalar(S.dot(x)).addScaledVector(y,S.dot(y))
  const error=world(e,yh).distanceTo(world(f,ym))*book.cfg.w
  const angle=acos(dot)*rad
  const turns=[skew(N,h.z),skew(N,m.z)]
  const heading=[Math.atan2(S.dot(yh),S.dot(e))*rad,Math.atan2(S.dot(ym),S.dot(f))*rad]
  rows.push({id,a:h.name,b:m.name,angle,turns,heading,error,reverse:dot<0,
   normal:N.toArray(),axis:S.toArray(),u:e.toArray(),v:f.toArray(),yh:yh.toArray(),ym:ym.toArray(),
   off:skew(h.z,m.z),deviation:Math.asin(clamp(abs(S.dot(h.z))))*rad,other:Math.asin(clamp(abs(S.dot(m.z))))*rad})
 }
 return rows
}
export function angledSpec(par,angle){
 if(!Number.isFinite(angle)||angle<0||angle>=180)throw Error('El cruce debe estar entre 0 y 180° sin llegar a 180°.')
 const delta=min(angle,180-angle)/(2*rad),co=cos(delta),si=sin(delta)
 const body=max(par.L,Math.ceil((2*(par.c+par.run+max(.7,par.gap)+15)+par.w*si)/co))
 const proj=body*co+par.w*si
 const L=Math.ceil(proj*5-1e-7)/5
 return {...par,L,body,angle3:angle,delta:delta*rad,co,si,proj}
}
// Segment of a constant-q line inside the rectangle (pad extends the path
// into the surrounding waste beyond the cutter radius).
export function crossLine(p,q,pad=0){
 const {body,w,co,si}=p,A=body/2+pad,B=w/2+pad
 const l=max((-B-q*si)/co,si>1e-10?(q*co-A)/si:-Infinity)
 const u=min((B-q*si)/co,si>1e-10?(q*co+A)/si:Infinity)
 const xy=v=>[body/2+q*co-v*si,w/2+q*si+v*co]
 return {a:xy(l),b:xy(u),length:max(0,u-l)}
}
export function obliqueSlab(z,p,dx){
 const {L,w,t,body,co,si,proj}=p
 const a=[],xs=[-proj/2,proj/2,(body*co-w*si)/2,(-body*co+w*si)/2]
 for(let i=1;i<z.length-1;i++){
  const x=i*dx-L/2
  if(abs(x)<proj/2&&xs.slice(0,4).every(v=>abs(v-x)>1e-5))xs.push(x)
 }
 xs.sort((a,b)=>a-b)
 const tri=(x,y,z)=>{if([x,y,z].every((r,i)=>r.some((v,j)=>abs(v-[y,z,x][i][j])>1e-7)))a.push(...x,...y,...z)}
 const quad=(p,q,r,s)=>{tri(p,q,r);tri(p,r,s)}
 let prev
 for(const x of xs){
  const {a,b}=crossLine(p,x),idx=max(0,min(z.length-1,(x+L/2)/dx)),i=Math.floor(idx),v=t-z[i]-(idx-i)*((z[i+1]??z[i])-z[i])
  const sec=[[...a,0],[...b,0],[...b,v],[...a,v]]
  if(prev)for(let j=0;j<4;j++){const k=(j+1)%4;quad(prev[j],prev[k],sec[k],sec[j])}
  prev=sec
 }
 return a
}
export function assembled(xyz,pair,par,male,lift=0){
 const ex=male?pair.v:pair.u,ey=male?pair.ym:pair.yh,N=pair.normal,out=[]
 for(let i=0;i<xyz.length;i+=3){
  const s=xyz[i]-par.body/2,u=xyz[i+1]-par.w/2
  const z=male?par.t-par.h-xyz[i+2]+lift:xyz[i+2]-par.t
  for(let k=0;k<3;k++)out.push(ex[k]*s+ey[k]*u+N[k]*z)
 }
 return out
}
// Rigid placements in the frame (Q,S,N). H and M stay distinct, including
// in their final position. The slider separates them without distorting them.
export function pairView(r){
 const p=r.par,{body:L,w,t,h,si,co}=p
 const xyz=[],diff=[],ideal=[],frames=Array.from({length:11},()=>[]),labels=frames.map((_,i)=>'Separación '+(10-i)*3+' mm')
 const size=Math.hypot(L,w),T=2*t-h+30
 const datum=T/2+h/2
 for(const a of [r.H,r.M]){
  const m=a===r.M
  for(let xi=0;xi<=2*L;xi++)for(let yi=0;yi<=Math.ceil(w*2);yi++){
   const x=xi/2-L/2,y=w*yi/Math.ceil(w*2)-w/2
   const q=x*co+y*si,s=(-x*si+y*co)*(m?-1:1)
   const i=Math.round((q+p.L/2)/a.dx)
   xyz.push(q+size/2,s+size/2)
   diff.push(a.ideal[i]-a.actual[i])
   const heights=(arr,d,space)=>m?arr.push(datum-h+d+space,datum-h+t+space):arr.push(datum-t-space,datum-d-space)
   heights(ideal,a.ideal[i],0)
   for(let j=0;j<frames.length;j++)heights(frames[j],a.actual[i],(10-j)*1.5+(m?Math.max(0,-r.pair.nominal):0))
  }
 }
 return {xyz,diff,ideal,frames,labels,L:size,w:size,t:T,pair:true}
}
// Necessary (never sufficient) condition if the same flat stock face is to
// service two non-parallel crossings at opposite ends. Test both signs of
// the face normal. Optimistic: ignores handedness, neighbouring solids and
// simultaneous choice of partners elsewhere. Missing mates remain unresolved.
export function faceSurvey(book,pairs,par){
 const ends=new Map()
 for(const r of pairs)for(const name of [r.a,r.b]){
  const key=name+'@'+r.id
  if(!ends.has(key))ends.set(key,[])
  ends.get(key).push(r)
 }
 const rows=book.placements.map(p=>{
  let best=Infinity,names=[]
  for(const a of ends.get(p.id+'@'+p.from)||[])for(const b of ends.get(p.id+'@'+p.to)||[]){
   const turn=skew(new Vector3(...a.normal),new Vector3(...b.normal))
   if(turn<best){best=turn;names=[a.a===p.id?a.b:a.a,b.a===p.id?b.b:b.a]}
  }
  if(!Number.isFinite(best))return [p.id,p.from,p.to,'','','','','Sin par']
  const lift=par.w/2*sin(best/rad)
  const fits=lift<=par.limit+1e-9&&(par.unit!=='deg'||best<=par.tol+1e-9)
  return [p.id,p.from,p.to,...names,best,lift,fits?'Dentro':'Fuera']
 })
 const valid=rows.filter(r=>r.at(-1)==='Dentro').length,missing=rows.filter(r=>r.at(-1)==='Sin par').length
 return {total:rows.length,valid,missing,count:pairs.length,rows}
}
