// Geometry experiment, isolated flat triangle. Each interior seam passes through
// the full thickness on the same axis. No bevels for neighbours, no claims
// about transfer of uplift or connection to a second triangular frame.
import * as T from './three.js'
import {assembleBottom,keyPath,gaugeMesh,auditMesh} from './precision.js'
const V=(x,y)=>new T.Vector2(x,y)
function intersects(p,q,r,s){
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
 return cross(p,q,r)*cross(p,q,s)<-1e-11&&cross(r,s,p)*cross(r,s,q)<-1e-11
}
function contains(a,p){
 let yes=false
 for(let i=0;i<a.length;i++){
  const u=a[i],v=a[(i+1)%a.length]
  if((u.y>p.y)!==(v.y>p.y)&&p.x<u.x+(p.y-u.y)*(v.x-u.x)/(v.y-u.y))yes=!yes
 }
 return yes
}
function check(a,b){
 for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
  if(a===b&&(i===j||Math.abs(i-j)===1||Math.abs(i-j)===a.length-1))continue
  if(intersects(a[i],a[(i+1)%a.length],b[j],b[(j+1)%b.length]))return false
 }
 if(a!==b&&(contains(a,b[0])||contains(b,a[0])))return false
 return true
}
export function tabletop(book,gap=.15){
 const c=book.cfg
 const [right,left,base]=assembleBottom(book).map(([b])=>b.L)
 const x=(base**2+left**2-right**2)/(2*base),height=Math.sqrt(Math.max(0,left**2-x**2))
 const P=[V(0,0),V(base,0),V(x,height)]
 const scale=Math.max(2,Math.ceil(Math.max(Math.max(base,left,right)/188,3*c.w/174)))
 const h=c.t/scale,tol=gap*scale
 const radius=base*height/(base+left+right)
 let ok=radius>c.w+1&&h>1
 if(!ok)return {ok:false}
 const corners=P.map((v,i)=>{
  const a=P[(i+1)%3].clone().sub(v).normalize(),b=P[(i+2)%3].clone().sub(v).normalize()
  const axis=a.clone().add(b).normalize(),side=V(-axis.y,axis.x)
  const half=a.angleTo(b)/2,full=c.w/Math.sin(half)
  const k=keyPath(full,c,22)
  const at=q=>v.clone().addScaledVector(axis,q.x).addScaledVector(side,q.y)
  const female=k.line.map((p,i,all)=>{
   if(!i||i===all.length-1)return at(V(p.x+tol/Math.tan(half),tol))
   const norm=(r,s)=>V(r.y-s.y,s.x-r.x).normalize()
   const u=norm(all[i-1],p),v=norm(p,all[i+1])
   return at(p.clone().addScaledVector(u.clone().add(v),tol/(1+u.dot(v))))
  })
  return {male:k.line.map(at),female,key:k}
 })
 const rails=P.map((p,i)=>{
  const j=(i+1)%3,ex=P[j].clone().sub(p),L=ex.length()
  ex.normalize()
  const shape=[...corners[i].male.slice().reverse(),...corners[j].female]
  const flat=shape.map(q=>{
   const v=q.clone().sub(p)
   return [v.dot(ex)/scale,ex.cross(v)/scale]
  })
  const g=gaugeMesh(flat,h,4,4+i*(c.w/scale+5))
  const closed=auditMesh(g.attributes.position.array)
  if(flat.some(([x,y])=>x<-.0001||x>L/scale+.0001||y<-.0001||y>c.w/scale+.0001)||!closed.ok||!check(shape,shape))ok=false
  return {shape,flat,g,L}
 })
 for(let i=0;i<3;i++)if(!check(rails[i].shape,rails[(i+1)%3].shape))ok=false
 const size=[Math.max(...rails.map(r=>r.L))/scale,3*c.w/scale+10,h]
 return {rails,scale,size,ok,base,x,height,gap,lock:Math.min(...corners.map(q=>q.key.undercut))/scale-gap}
}
export function instruction(t,step){
 const colors=['#dc944f','#55b7ae','#e8bf83']
 const words=['Reúne las tres barras','Apoya A en la mesa','Baja B en el extremo derecho','Baja C sobre los dos encastres']
 const hints=['En la cama de impresión, de abajo arriba, identifica A, B y C. La cara impresa hacia arriba debe seguir hacia arriba.','A es el lado horizontal. El saliente queda a la izquierda.','El saliente de B entra en A. Deja el otro extremo libre.','Alinea los dos extremos antes de bajar. Si hace falta doblar una pieza o forzar el ajuste, detente.']
 if(!t.ok)return '<p class="alert">Las tres piezas no pasan las comprobaciones de forma, sección o malla a esta escala. Cambia el perfil o las dimensiones.</p>'
 const S=Math.min(540/t.base,245/t.height)
 const paths=t.rails.map(({shape,L},i)=>{
  const X=320-t.base*S/2,Y=305
  const dx=step===0?[-0,22,-22][i]:0,dy=step===0?[18,-12,-12][i]:0
  const point=p=>[X+p.x*S+dx,Y-p.y*S+dy]
  const pts=shape.map(point)
  const front=pts.map(p=>p.join(',')).join(' ')
  const mid=[0,1].map(j=>pts.reduce((s,p)=>s+p[j],0)/pts.length)
  return '<g opacity="'+(step===0||step>i?1:.13)+'"><polygon transform="translate(0 5)" fill="#091d27" points="'+front+'"/><polygon fill="'+colors[i]+'" stroke="#ffe3bf" stroke-width=".68" points="'+front+'"/><circle cx="'+mid[0]+'" cy="'+mid[1]+'" r="13" fill="#16303c"/><text x="'+mid[0]+'" y="'+(mid[1]+5)+'" text-anchor="middle" font-size="15" fill="white">'+['A','B','C'][i]+'</text></g>'
 }).join('')
 return '<div class=cap>Paso '+(step+1)+' de 4</div><h3>'+words[step]+'</h3><svg viewBox="0 0 640 357"><rect width="640" height="357" fill="#173440" rx="12"/>'+paths+'</svg><p>'+hints[step]+'</p>'
}
