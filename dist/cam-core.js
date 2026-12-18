import {spread,blank} from './precision.js'
import {deg} from './math.js'
const toolURLs=["https://global.toolstoday.com/v-13780-46315-k.html","https://global.toolstoday.com/v-13354-46170-k.html","https://idcwoodcraft.com/products/the-little-b-jenny","https://global.toolstoday.com/v-5711-45718.html","https://global.toolstoday.com/v-5705-45705.html","https://global.toolstoday.com/v-8456-45804.html"]
const depot=["https://www.homedepot.com.mx/p/polin-de-madera-dimensionado-3-1-4-x-3-1-4-x-8-pies-para-cimbra-562394-562394","https://www.homedepot.com.mx/p/polin-de-madera-dimensionado-86-x-2433-cm-para-cimbra-211898-mu-211898"]
export const materials=[
 ['562394','Cimbra · 3¼″ × 8′',75,75,2490,179,depot[0],'La ficha difiere del nombre comercial. Pino de cimbra sin grado estructural confirmado.'],
 ['211898','Cimbra · 8.6 cm',86,32,2433,73,depot[1],'Profundidad publicada de 32 mm y espesor discordante de 3.81 mm. Medir antes de usar.'],
 ['105038','MUVA · 2×4 × 10′',90,39,3055,245,'https://www.homedepot.com.mx/p/muva-tablon-de-madera-tratada-2-x-4-x-10-105038-105038','Tratada. Revisar tratamiento y uso previsto.'],
 ['926942','Tratado · 4×4 × 8′',101,101,2440,489,'https://www.homedepot.com.mx/es-es/p/madera-dimensionada-polin-tratada-4-x-4-x-8-pies-para-construccion-926942-926942','Supera el recorrido de referencia incluso sin guía.'],
 ['manual','4×4 × 10′ · por medir',89,89,3048,null,'','Referencia anterior sin precio ni dimensiones reales verificadas.']
]
// A catalogue identity, not a nominal inch-to-mm conversion.
export const defaultStock=materials.find(m=>m[0]==='105038')
export const tools=[
 ['46315-K','Desbaste',6.35,25.4,0,63.5,'flat'],
 ['46170-K','Contorno',6.35,22.225,0,63.5,'flat'],
 ['Little B Jenny','Acabado',3.175,28.575,3.4,76.2,'ball'],
 ['45718','Grabar 90°',22.225,11.1125,90,47.625,'v'],
 ['45705','Grabar 60°',12.7,11.1125,60,44.45,'v'],
 ['45804','Cola de milano',12.7,12.7,14,44.45,'tail']
].map(([id,name,d,h,a,L,kind],i)=>({id,name,d,h,a,L,kind,url:toolURLs[i],shank:6.35}))
export const defaults={tableX:600,tableY:500,stroke:100,overlap:80,ear:40,both:true,gap:.15,step:.5,cone:3.4,guide:8,clamp:10,bridge:null,spindle:null,nut:null,nutH:null,reg:null,rapid:null,plunge:null,mark:.35,vee:4,seat:.3,root:14,tail:12.7,loose:null,over:null,flat:null,stockMeasured:false,grain:false,confirmed:false,feed:tools.map(()=>null),reach:tools.map(()=>null),pass:[3,null,null,null,null,null]}
export const F=(v,k=3)=>Number.isFinite(v)?Number(v.toFixed(k)).toString():'pendiente'
export function fitGap(o){
 const low=o.gap-.4,high=o.gap+.4
 return {low,high,status:low< -1e-8?'Puede trabarse':o.loose==null?'Entra en el modelo. Falta límite de juego':high>o.loose?'Puede quedar floja':'Dentro del intervalo elegido'}
}
// Vertical ray/triangle intersections. Retain all distinct depths, so a void
// behind two skins is not filled in as it would be in a single heightmap.
export function rays(arr,L,w,t,step=.5){
 if(!(step>0&&step<=.5))throw Error("Paso de rayos fuera de rango")
 const nx=Math.ceil(L/step),ny=Math.ceil(w/step),dx=L/nx,dy=w/ny,N=nx*ny
 if(N>1600000)throw Error('Dividir la pieza para evaluar su malla.')
 const lo=new Float64Array(N).fill(t),hi=new Float64Array(N),many=new Map(),hits=new Uint8Array(N)
 const xy=i=>[(i%nx+.5)*dx,(Math.floor(i/nx)+.5)*dy]
 for(let q=0;q<arr.length;q+=9){
  const x=arr[q],y=arr[q+1],z=arr[q+2],a=arr[q+3]-x,b=arr[q+4]-y,c=arr[q+5]-z,d=arr[q+6]-x,e=arr[q+7]-y,f=arr[q+8]-z,D=a*e-b*d
  if(Math.abs(D)<1e-10)continue
  const x0=Math.max(0,Math.floor((x+Math.min(0,a,d))/dx)),x1=Math.min(nx-1,Math.floor((x+Math.max(0,a,d))/dx))
  const y0=Math.max(0,Math.floor((y+Math.min(0,b,e))/dy)),y1=Math.min(ny-1,Math.floor((y+Math.max(0,b,e))/dy))
  for(let j=y0;j<=y1;j++)for(let k=x0;k<=x1;k++){
   const X=(k+.5)*dx-x,Y=(j+.5)*dy-y,u=(X*e-Y*d)/D,v=(a*Y-b*X)/D
   if(u< -1e-9||v< -1e-9||u+v>1.000000001)continue
   const Z=Math.max(0,Math.min(t,z+u*c+v*f)),i=k+j*nx
   if(hits[i]&&(Math.abs(Z-lo[i])<1e-6||Math.abs(Z-hi[i])<1e-6))continue
   if(hits[i]>=2){
    const r=many.get(i)||[lo[i],hi[i]]
    if(r.some(z=>Math.abs(z-Z)<1e-6))continue
    r.push(Z);many.set(i,r)
   }
   hits[i]++;lo[i]=Math.min(lo[i],Z);hi[i]=Math.max(hi[i],Z)
  }
 }
 let below=0,backAt=0,hiddenA=0,aNeed=0,bottomN=0,reachDeficit=0
 let shadow=0,odd=0,at=0,through=0,max=0,index=0,face='',thin=t,wall=0,vol=0
 for(let i=0;i<N;i++){
  if(hits[i]%2)odd++
  const depth=hits[i]?t-hi[i]:t
  aNeed=Math.max(aNeed,depth)
  reachDeficit+=Math.max(0,depth-22)
  if(hits[i]>=2&&lo[i]>1e-5){
   hiddenA+=lo[i];bottomN++
   if(lo[i]>below){below=lo[i];backAt=i}
  }
  if(!hits[i])through++
  let h=hits[i]?Math.max(t-hi[i],lo[i]):t/2
  if(h>max){max=h;index=i;face=hits[i]?(t-hi[i]>lo[i]?'A':'B'):'A+B'}
  if(hits[i]>=2&&hi[i]-lo[i]<thin){thin=hi[i]-lo[i];wall=i}
  if(hits[i]>=2)vol+=hi[i]-lo[i]
  if(many.has(i)){
   const r=many.get(i).sort((a,b)=>a-b)
   for(let k=1;k+2<r.length;k+=2){
    const v=r[k+1]-r[k];vol-=v;hiddenA+=v
    if(v>shadow){shadow=v;at=i}
   }
  }
 }
 const loc=i=>xy(i).map(x=>F(x)).join(' / ')
 return {lo,hi,many,hits,N,nx,ny,dx,dy,xy,loc,L,w,t,stats:{below,back:loc(backAt),hiddenA:hiddenA*dx*dy,bottomN,aNeed,reachDeficit:reachDeficit*dx*dy,shadow,hidden:loc(at),odd,max,face,where:loc(index),thin,wall:loc(wall),through,vol:vol*dx*dy,N}}
}
export function stations(L,w,o){
 const usable=(o.tableX??600)-60,advance=usable-(o.overlap??80),cap=usable+2*advance
 if(!(advance>=50))throw Error('Aumenta la mesa o reduce el solape. El paso del carro debe ser de al menos 50 mm.')
 const count=1+Math.ceil(Math.max(0,L-usable-1e-7)/advance),split=count>1
 const starts=Array.from({length:count},(_,i)=>i*advance)
 const marks=starts.slice(1).map(x=>x+(usable-advance)/2),passes=(o.both?['A','B']:['A']).flatMap(f=>starts.map((x,i)=>f+(1+i)+' ↑ '+F(x)+' mm'))
 const err=Math.max(0,...marks.map((x,i)=>Math.abs(x-starts[i]-advance-(x-starts[i+1]))))
 return {usable,advance,count,starts,blank:L+2*(o.ear??40),cap,split,marks,err,passes,center:null,side:w+169,reg:err+(o.reg==null?NaN:2*o.reg+.4)}
}
export function audit(b,book,o,stock,bed,grid){
 const {t,w}=book.cfg,L=b.span,g=grid?.stats,s=stations(L,w,o),issues=[],warn=[],fit=fitGap(o)
 const bad=(n,x,v)=>issues.push('R'+n+' · '+x+' → '+v)
 if(!book.valid||!b.valid)bad(1,'Malla o nudo inválido','Revisar sección, giro y cuello antes de mecanizar')
 if(!g)bad(1,'Rayos sin resolver','Revisar la malla de esta longitud')
 else{
  if(!o.both&&g.below>1e-5)bad(1,'Cara A deja '+F(g.below)+' mm inferiores en XY '+g.back+' y '+F(g.hiddenA/1000,2)+' cm³ ocultos','Estudiar una unión superficial por la cara exterior')
  if(!o.both&&g.aNeed>22)bad(3,'Desde A requiere '+F(g.aNeed)+' mm frente a 22 permitidos','Separar el corte pasante del rebaje CNC y rediseñar el asiento')
  if(g.shadow>1e-5)bad(1,F(g.shadow)+' mm ocultos en XY '+g.hidden,'Abrir el acceso desde A o B, sin inclinar el husillo')
  if(g.odd)bad(1,g.odd+' rayos ambiguos','Verificar aristas y estanqueidad')
  if(o.both&&g.max>22+1e-6)bad(3,'Cara '+g.face+' exige '+F(g.max)+' mm en XY '+g.where+' frente a 22 mm. Filo plano 25.4 y 22.225 mm','Sustituir el extremo pasante por un asiento superficial')
  if(o.both&&g.through&&t>44)bad(3,F(t-44)+' mm centrales inaccesibles en '+g.through+' columnas pasantes','Reformular el empalme local sin atravesar')
  if(g.thin<12-1e-6)warn.push('R4 · Borde inclinado de '+F(g.thin,5)+' mm en '+g.wall+'. Distinguir bisel de pared portante.')
 }
 const ends=[b.a,b.b].map((p,i)=>{
  const end=i?b.finish:b.start,label=i?'E2':'E1'
  const r=(end.retained||[p.left,p.right]).map(s=>s.key),min=k=>r.length?Math.min(...r.map(x=>x[k])):null
  if(end.exposed?.length)warn.push(label+' · Borde libre sin gancho en '+end.exposed.map(x=>x==='left'?'izquierda':'derecha').join(' y ')+'. Validar apoyo y cargas locales.')
  const radius=min('minR'),neck=min('throat'),land=min('shoulder')
  if(radius!=null&&radius<3.2)bad(2,label+' R'+F(radius),'Redondear a R ≥ 3.2 en la trayectoria proyectada')
  if(neck!=null&&neck<12)bad(4,label+' cuello de '+F(neck)+' mm','Aumentar el cuello a 12 mm o más')
  if(land!=null&&land<10)bad(6,label+' hombro de '+F(land)+' mm','Reservar 10 mm y evitar fibra corta')
  return {label,radius,neck,land,angles:[p.left.real,p.right.real,p.tilt,p.roll].map(x=>deg(x)),id:p.id,k:p.k}
 })
 if(!o.grain||!o.stockMeasured||o.flat==null)warn.push('R4/6 · Medir el lote y la torsión, inspeccionar veta y nudos.')
 if(t-2*22<12)warn.push('R4 · Dos cajeras opuestas de 22 dejarían '+F(t-44)+' mm. Revisar su solape.')
 if(ends.some(e=>e.neck!=null))bad(5,'Perfil pasante '+book.cfg.profile+' en A y B, espesor '+t+' mm, apertura '+F(deg(Math.atan(book.cfg.flare)))+'° en planta','Probar corredera lateral 14° a ≤12.7 mm sin cambiar el zome. No equivale al perfil pasante')
 const diff=deg(spread(b,book))
 if(diff>1e-6)bad(7,'Ejes de entrada separados '+F(diff)+'°','Validar cierre por etapas o diseñar guías paralelas. El mazo no corrige el ángulo')
 if(L>1000)bad(8,'Largo '+F(L)+' mm supera 1000','Revisar lados y niveles en el asistente')
 if(L>bed)warn.push('Batea · excede '+F(L-bed)+' mm útiles.')
 if(L>s.cap||s.side>(o.tableY??500))bad(8,F(L)+' × '+F(s.side)+' mm fuera de tres estaciones','Reducir a '+s.cap+' × '+(o.tableY??500)+' mm con guía')
 if(s.split&&o.over!==true)warn.push('R8 · Confirmar soporte coplanar y paso libre para '+F(L-s.usable)+' mm de prolongación.')
 if(s.split&&o.reg==null)warn.push('R8 · Falta repetibilidad real de topes del carro.')
 if(s.blank>stock)bad(8,F(s.blank)+' mm no caben en '+stock,'Revisar largo de compra')
 if(b.web<60)bad(9,'Zona común de '+F(b.web)+' mm','Reservar 30 mm de apoyo y 30 de separación')
 if(fit.low<0||fit.high>o.loose&&o.loose!=null)bad(10,'Juego lateral '+F(fit.low)+' a '+F(fit.high)+' mm','Ensayar holgura >0.40 mm por lado y limitar el juego máximo')
 const stack=t+o.guide+(o.sideClamp?0:o.clamp)+(o.flat||0)
 if(o.stroke!=null&&stack>o.stroke)bad(9,'Conjunto de '+F(stack)+' mm sobre el límite de proyecto Z '+F(o.stroke)+' mm','Verificar gálibo y replantear la fijación')
 if(o.bridge!=null&&stack>o.bridge)bad(9,'Altura '+F(stack)+' mm frente a '+F(o.bridge)+' mm','Bajar guía o prensas y comprobar puente')
 if(o.stroke!=null&&o.stroke<Math.min(22,g?.aNeed??22)+3)bad(3,'Carrera Z insuficiente con 3 mm de retirada','Medir Z útil')
 if(o.ear!=null&&o.ear<40)warn.push('R9 · Revisar patrón de las orejas para reservas menores de 40 mm.')
 if(o.bridge==null||o.nut==null||o.spindle==null||o.nutH==null)warn.push('R9 · Falta gálibo, tuerca o husillo medido.')
 if(!o.confirmed)warn.push('R7 · Confirmar semiángulo de la fresa cónica y montaje.')
 return {code:b.code,L,w,t,qty:b.qty,s,g,stack,issues,warn,ends,diff,web:b.web,status:issues.length||warn.length?'NO FABRICABLE':'FABRICABLE'}
}
