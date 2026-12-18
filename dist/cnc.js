import * as T from './three.js'
import {deg} from './math.js'
import {blank} from './precision.js'
const {min,max,abs,cos,sin,hypot}=Math
export const machines=[
 {name:'TRIMAQ 1325 A',length:2500,width:1300,space:200,z:200,url:'https://trimaq.mx/wp-content/uploads/2024/06/Router-CNC-modelo-1325-A.pdf#page=9',note:'Espesor máximo y recorrido publicados. Verifica el puente con el equipo montado.'},
 {name:'Avid PRO4896 · 8″',length:2508,width:1260,space:0,z:203,url:'https://www.avidcnc.com/pro4896-4-x-8-cnc-router-machine-p-1337.html',note:'Recorrido Z de 203 mm. Introduce la altura libre disponible con la mesa actual.'},
 {name:'Shapeoko 5.1 Pro · 4×4',length:1219.2,width:1219.2,space:100,z:0,url:'https://shop.carbide3d.com/pages/how-deep-can-i-cut',note:'Huella nominal de 4 × 4 pies. El fabricante declara 100 mm bajo el puente. Confirmar recorrido Z.'},
 {name:'Router del taller',length:0,width:0,space:0,z:0,note:'Pide medidas efectivas con la mesa de sacrificio, la sujeción y el portaherramientas instalados.'}
]
// An end is cut parallel to its own node normal, in a separate indexed setup.
// The transverse profile is oriented from -Y to +Y, with waste on its left.
// Check a discretized outside offset against nonadjacent edges. This does not
// include the shank or holder and is only a necessary geometric screen.
function cutter(path,r){
 if(!r)return false
 let seg=[]
 for(let i=1;i<path.length;i++){
  const p=path[i-1],v=path[i].clone().sub(p),d=v.length()
  if(d>1e-7)seg.push([p,v,d*d,-v.y/d,v.x/d])
 }
 for(let [p,v,len,nx,ny] of seg){
  for(let f of [.15,.5,.85]){
   const x=p.x+v.x*f+r*nx,y=p.y+v.y*f+r*ny
   for(let [q,w,l] of seg){
    const a=x-q.x,b=y-q.y,t=max(0,min(1,(w.x*a+w.y*b)/l))
    if((a-t*w.x)**2+(b-t*w.y)**2<max(0,r-.025)**2)return false
   }
  }
 }
 return true
}
function inspect(path,radius,diameter){
 return !diameter?'sin fresa':diameter>=2*radius-1e-7?'radio sin margen':!cutter(path,diameter/2)?'posible invasión del contorno':''
}
function evaluate(c,mp){
 const {fixture=0,diameter:d=0,flute=0,margin=0,space=0,z=0,length=0,width=0}=mp
 const fail=[...c.defects],pending=[]
 if(!space)pending.push('puente')
 else if(c.rise+fixture>=space)fail.push('altura de montaje')
 if(!length||!width)pending.push('mesa')
 else if(!((c.x+margin*2<=length&&c.y+margin*2<=width)||(c.y+margin*2<=length&&c.x+margin*2<=width)))fail.push('mesa sin reubicar')
 if(!z)pending.push('recorrido Z')
 else if(c.pass>=z)fail.push('recorrido Z')
 if(!flute)pending.push('filo')
 else if(c.pass>flute+1e-7)fail.push('filo corto')
 if(!d)pending.push('fresa')
 if([d,flute,fixture,margin,z,length,width,space].some(v=>v<0||!Number.isFinite(v)))fail.push('dato inválido')
 if(c.oblique)pending.push('plantilla')
 return {...c,fail,pending,reason:fail.length?fail.join(' · '):pending.length?'Revisar '+pending.join(', '):'Revisar CAM'}
}
export function screen(book,mp){
 const {t,w}=book.cfg
 return book.bars.flatMap(b=>[b.start,b.finish].map(({arm:p,path},i)=>{
  const N=book.nodes[p.k].N,axis=p.e.clone().addScaledVector(N,-p.e.dot(N)).normalize(),trans=N.clone().cross(axis)
  const span=v=>blank(b.span)*abs(p.e.dot(v))+w*abs(p.B.dot(v))+t*abs(p.Z.dot(v))
  const rise=span(N),x=span(axis),y=span(trans)
  const pass=min(t/max(1e-10,abs(p.Z.dot(N))),w/max(1e-10,abs(p.B.dot(N))))
  const radius=min(p.left.key.minR,p.right.key.minR)
  let defects=b.valid?[]:['geometría']
  const chk=inspect(path,radius,mp.diameter)
  if(chk&&mp.diameter)defects.push(chk)
  return evaluate({id:b.code+' E'+(i+1),code:b.code,k:p.k,qty:b.qty,x,y,rise,pass,radius,tilt:deg(p.tilt),roll:deg(p.roll),defects,oblique:abs(p.tilt)+abs(p.roll)>.00001},mp)
 }))
}
export function frameScreen(models,c,mp){
 const t=c.t,w=c.w
 let rows=[]
 // Projected puzzle curves are cubic splines. Their radius is estimated from
 // consecutive sample triples and is treated as a warning even if it passes.
 for(let [i,p] of models.entries())for(let [j,r] of p.rails.entries())for(let [s,corner] of [p.corners[j],p.corners[(j+1)%3]].entries()){
  const line=corner.line
  let radius=Infinity
  for(let k=1;k<line.length-1;k++){
   let a=line[k-1],b=line[k],d=line[k+1],twice=abs(b.clone().sub(a).cross(d.clone().sub(a)))
   if(twice>1e-9)radius=min(radius,a.distanceTo(b)*b.distanceTo(d)*a.distanceTo(d)/(2*twice))
  }
  let defects=p.ok?[]:['marco no cabe']
  if(mp.diameter>=radius*2)defects.push('radio de curva')
  const angle=abs(r.bevel)
  const check=evaluate({id:'M'+(i+1)+' '+['A','B','C'][j]+' E'+(s+1),code:'M'+(i+1)+'-'+j,k:p.f.k,qty:c.n,x:r.len,y:w,rise:t,pass:t,radius,tilt:deg(r.bevel),roll:0,defects,oblique:false},mp)
  check.reason+=(angle>1e-7?' · bisel aparte':' · revisar curva')
  rows.push(check)
 }
 return rows
}
export function machineStats(rows){
 return {ends:rows.length,flagged:rows.filter(p=>p.fail.length).length,rise:max(...rows.map(p=>p.rise)),pass:max(...rows.map(p=>p.pass)),radius:min(...rows.map(p=>p.radius)),badPieces:[...new Map(rows.filter(p=>p.fail.length).map(r=>[r.code,r.qty])).values()].reduce((a,b)=>a+b,0)}
}
const vars={bedL:'length',bedW:'width',travel:'z',bridge:'space',jig:'fixture',cutter:'diameter',flute:'flute',border:'margin'}
const fmt=v=>Number.isFinite(v)?v.toFixed(2):'—'
export function installCNC(info,save){
 const $=id=>document.getElementById(id)
 let rows=[],only=false,params={}
 $('machine').innerHTML=machines.map((m,i)=>'<option value="'+i+'">'+m.name+'</option>').join('')
 function pick(){
  const m=machines[+$('machine').value||0]
  for(let id of ['bedL','bedW','travel','bridge'])$(id).value=m[vars[id]]||''
  $('machineInfo').innerHTML=m.note+(m.url?' <a href="'+m.url+'" target="_blank" rel="noopener">Especificaciones</a>':'')
 }
 function list(){
  $('cncOnly').classList.toggle('on',only);$('cncAll').classList.toggle('on',!only)
  const set=rows.filter(r=>!only||r.fail.length)
  $('cncList').innerHTML=set.length?'<div class="scroll"><table><thead><tr>'+['Extremo','Inclinación','Giro','X × Y mm','Altura¹','Paso','Radio','Resultado'].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+set.map(r=>'<tr class="'+(r.fail.length?'fail':'')+'">'+[r.id,fmt(r.tilt)+'°',fmt(r.roll)+'°',fmt(r.x)+' × '+fmt(r.y),fmt(r.rise+params.fixture),fmt(r.pass),fmt(r.radius),r.reason].map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><p>¹ Altura con plantilla, paso y radio en milímetros. En marcos, la columna de inclinación muestra el bisel de la pieza.</p>':'<p>Sin conflictos detectados en los datos introducidos. Falta la comprobación en CAM.</p>'
 }
 function update(){
  const s=info(),tr=s.mode==='tri'
  params=readMachine()
  rows=tr?frameScreen(s.models,s.config,params):screen(s.book,params)
  const a=machineStats(rows),worst=rows.reduce((x,y)=>x.rise>y.rise?x:y)
  $('cncRev').textContent=s.rev+' · '+(tr?'Marcos':'Entramado')
  const tiles=[[a.flagged+' / '+a.ends,'Extremos con conflicto'],[a.badPieces,'Piezas afectadas'],[fmt(a.rise+params.fixture)+' mm','Máxima altura con base'],[fmt(a.pass)+' mm','Máximo paso teórico']]
  $('cncResult').innerHTML='<div class=tilegrid>'+tiles.map(([v,name])=>'<div><b>'+v+'</b>'+name+'</div>').join('')+'</div><p class=alert>'+(s.guard.ok?'':s.guard.text+' ')+(a.flagged?'Hay conflictos con la configuración indicada. ':'No se detectan conflictos en las comprobaciones realizadas. ')+(rows.some(r=>r.pending.some(v=>v!=='plantilla'))?'Faltan datos del equipo o de la herramienta. ':'')+'La mayor altura sin plantilla es '+fmt(worst.rise)+' mm en '+worst.id+'. Radio mínimo '+fmt(a.radius)+' mm. '+(tr?'Falta resolver el fresado del bisel.':'Las puestas de los dos extremos pueden ser diferentes.')+' Solo estudio.</p>'
  list()
 }
 $('cncOpen').onclick=()=>{update();$('cnc').showModal();$('cnc').scrollTop=0}
 $('cncClose').onclick=()=>$('cnc').close()
 $('machine').onchange=()=>{pick();update()}
 for(const id of Object.keys(vars))$(id).onchange=update
 $('cncOnly').onclick=()=>{only=true;list()};$('cncAll').onclick=()=>{only=false;list()}
 $('cncCSV').onclick=()=>{
  const {rev}=info()
  save(rev+'-CNC-estudio.csv',[['revision','extremo','copias','nivel','inc_deg','giro_deg','X','Y','altura_sin_plantilla','paso','radio',...Object.keys(params),'conflictos','pendiente','estado'],...rows.map(r=>[rev,r.id,r.qty,r.k,r.tilt,r.roll,r.x,r.y,r.rise,r.pass,r.radius,...Object.values(params),r.fail.join(' / '),r.pending.join(' / '),'ESTUDIO'])].map(r=>r.join(',')).join('\r\n'))
 }
 pick()
 return pick
}

export function readMachine(){const $=id=>document.getElementById(id);return Object.fromEntries(Object.entries(vars).map(([id,key])=>[key,$(id).value===''&&['jig','border'].includes(id)?NaN:+$(id).value]))}
