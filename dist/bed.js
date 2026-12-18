// Straight loading only, gate closed. Compare the unrounded analytical span
// of the complete machined part with the bed, independently of raw stock.
export const beds={
 typical:{label:'Referencia · 150 cm',length:150,width:110,height:48,note:'Escenario de diseño. Las tres medidas son supuestos editables, sin una camioneta asignada.'},
 frontier:{label:'Frontier PRO-4X 2025',length:150.9,width:113.4,height:51.9,note:'Ficha Nissan México. Ancho máximo 156 cm. El cálculo usa los 113.4 cm entre llantas.',url:'https://www.nissan.com.mx/content/dam/Nissan/mexico/assets/frontier/my25/vlp/catalogos/nissan-2025-frontier-pro4x-catalogo.pdf#page=7'},
 hilux:{label:'Hilux doble cabina 2025',length:155.5,width:110,height:48,note:'Ficha Toyota México, gasolina. Ancho máximo 154 cm. Los 110 cm entre salpicaderas son un supuesto. Mide y corrige ese espacio.',url:'https://www.toyota.mx/sites/default/files/descargables/Ficha_HILUX_Gasolina_25_web.pdf#page=2'},
 v6:{label:'Frontier V6 PRO-4X 2025',length:149.55,width:110,height:49.4,note:'Ficha Nissan México. Ancho máximo 156 cm. Los 110 cm entre salpicaderas son un supuesto por verificar.',url:'https://www.nissan.com.mx/content/dam/Nissan/mexico/assets/frontier_usa/my25/vlp/catalogos/nissan-2025-frontier_v6-catalogo.pdf#page=8'},
 own:{label:'Mi camioneta',note:'Mide el largo interior con la compuerta cerrada, el ancho libre entre salpicaderas y el alto libre hasta el borde o la tapa. Descuenta el recubrimiento y la caja de herramientas.'}
}
export const defaultBed={preset:'typical',length:150,width:110,height:48,margin:5,gap:2,density:500,payload:null}
const $=id=>document.getElementById(id)
const ranges={length:[1,800],width:[1,500],height:[1,500],margin:[0,800],gap:[0,200],density:[1,1500],payload:[1,20000]}
export function validBed(b){
 return !!b&&Object.hasOwn(beds,b.preset)&&Object.entries(ranges).every(([key,[lo,hi]])=>
  (key==='payload'&&b.payload===null)||Number.isFinite(b[key])&&b[key]>=lo&&b[key]<=hi)&&b.margin<b.length
}
export function bedLimit(s,b){
 const net=(b.length-b.margin)*10
 if(!Number.isFinite(net)||net<=0||b.margin<0||b.length>800)return {error:'Revisa el largo interior y el margen total.'}
 const gaps=s.mode==='doors'&&s.doorCount
 if(gaps&&!s.integrated?.complete)return {error:'Corrige los cruces de las aberturas para calcular la carga.'}
 const list=gaps?s.integrated.all.map(e=>({code:e.id,id:e.id,qty:1,span:e.span,volume:e.bar.volume})):s.mode==='tri'?s.models.flatMap((p,i)=>p.rails.map((rail,j)=>({code:'Marco'+(i+1)+'-'+'ABC'[j],qty:s.book.cfg.n,span:rail.len,volume:rail.vol})))
 :s.book.bars.map(({code,qty,span,volume})=>({code,qty,span,volume}))
 list.sort((a,b)=>b.span-a.span)
 const longest=list[0]
 const over=list.filter(p=>p.span-net>1e-7),qty=over.reduce((a,p)=>a+p.qty,0)
 return {net,list,longest,over,qty,difference:net-longest.span,physical:b.length*10-longest.span}
}
// Stack the actual rectangular envelopes. Compare flat and on-edge courses,
// counting a gap between pieces and never nesting the cut-away profiles.
export function bedPlan(s,b){
 const a=bedLimit(s,b)
 if(a.error||a.qty)return a
 if(!validBed(b)||s.unapplied||!s.geomOK||!s.guard.ok)return {...a,error:'Revisa las medidas de la batea, el modelo y el material antes de calcular viajes.'}
 const {w,t}=s.book.cfg,W=b.width*10,H=b.height*10,g=b.gap
 const fit=(len,side)=>Math.floor((len+g+1e-8)/(side+g))
 let slots=[]
 for(let i=0;i<=fit(H,t);i++){
  const j=Math.max(0,fit(H-i*(t+g),w)),c=fit(W,w),d=fit(W,t)
  if(i*c+j*d<=slots.length)continue
  slots=[]
  for(let l=0;l<i+j;l++)for(let k=0;k<(l<i?c:d);k++)slots.push({layer:l+1,row:k+1,flat:l<i})
 }
 if(!slots.length)return {...a,error:'La sección de la pieza supera el ancho o el alto disponible.'}
 const lanes=[]
 for(const p of a.list)for(let i=1;i<=p.qty;i++){
  const mass=p.volume*b.density/1e9
  if(!Number.isFinite(mass)||mass<=0)return {...a,error:'Volumen de madera pendiente.'}
  if(b.payload&&mass>b.payload)return {...a,error:'Una sola pieza supera la carga disponible.'}
  let best=null
  for(const lane of lanes){
   if(lane.used+g+p.span>a.net+1e-7||b.payload&&lane.mass+mass>b.payload)continue
   if(!best||lane.used>best.used)best=lane
  }
  if(!best){best={used:0,mass:0,items:[]};lanes.push(best)}
  if(best.items.length)best.used+=g
  best.items.push({id:p.id||p.code+'-'+String(i).padStart(2,'0'),length:p.span,mass})
  best.used+=p.span;best.mass+=mass
 }
 const trips=[]
 for(const lane of lanes.sort((a,b)=>b.mass-a.mass)){
  let trip=trips.find(t=>t.rows.length<slots.length&&(!b.payload||t.kg+lane.mass<=b.payload))
  if(!trip){trip={kg:0,rows:[]};trips.push(trip)}
  trip.rows.push({...lane,...slots[trip.rows.length]});trip.kg+=lane.mass
 }
 const mass=trips.reduce((v,t)=>v+t.kg,0)
 return {...a,trips,slots:slots.length,lanes:lanes.length,mass,volume:mass/b.density,space:a.net*W*H/1e9}
}
const cm=x=>(x/10).toFixed(2)+' cm'
const excess=x=>(Math.ceil(x*10-1e-8)/100).toFixed(2)+' cm'
function warning(a){
 if(a.error)return a.error
 if(!a.qty)return ''
 return (a.physical< -1e-7?'Excede la batea':'Invade el margen')+' · '+a.longest.code+' mide '+cm(a.longest.span)+' y excede por '+excess(-a.difference)+' el largo útil de '+cm(a.net)+'. '+a.qty+' piezas fuera de límite.'+
 (a.physical< -1e-7?' Con la compuerta cerrada rebasa el largo físico por '+excess(-a.physical)+'.':'')
}
export function installBed(info,save){
 let b={...defaultBed},last={...defaultBed}
 const ids={length:'bedLength',width:'bedWidth',height:'bedHeight',margin:'bedMargin',gap:'bedGap',density:'bedDensity',payload:'bedPayload'}
 function sync(){
  $('bedPreset').value=b.preset
  for(const [key,id] of Object.entries(ids))$(id).value=b[key]??''
 }
 function alert(){
  const a=bedLimit(info(),b)
  const msg=warning(a)
  $('bedAlert').hidden=!msg
  $('bedAlert').textContent=msg
  $('bedOpen').textContent=a.qty?'⚠ Batea · '+a.qty+' largas':a.error?'Revisar batea':'Batea · '+cm(a.net)
  $('bedOpen').classList.toggle('tooLong',!!a.qty)
  $('bedFlag').hidden=!a.qty
  $('bedFlag').textContent=a.qty?'Batea · '+a.longest.code+' supera el útil por '+excess(-a.difference):''
 }
 function display(){
  if(validBed(b))last={...b}
  alert()
  const s=info(),a=bedPlan(s,b),preset=beds[b.preset]
  $('bedSource').innerHTML=preset.note+(preset.url?' <a href="'+preset.url+'" target="_blank" rel="noopener">Ficha mexicana</a>':'')
  $('bedResult').innerHTML=a.longest?'<div class="bedScale"><div style="width:'+Math.min(100,100*a.longest.span/(10*b.length))+'%"></div><span style="left:'+(100*a.net/(10*b.length))+'%"></span></div>'+
   '<p>Más larga · '+a.longest.code+' · '+cm(a.longest.span)+' &nbsp; / &nbsp; Útil · '+cm(a.net)+' &nbsp; / &nbsp; Batea · '+cm(b.length*10)+'</p>':''
  $('bedCSV').disabled=!a.trips
  if(a.error||a.qty){
   $('bedResult').innerHTML+='<p class="alert" role="alert">'+warning(a)+'</p>'+(a.qty?'<details><summary>Familias fuera de límite</summary>'+a.over.map(p=>'<p>'+p.code+' × '+p.qty+' · '+cm(p.span)+' · Exceso '+excess(p.span-a.net)+'</p>').join('')+'</details>':'')
   return
  }
  const label=a.trips.length===1?(b.payload?'Un viaje estimado':'Un viaje por espacio · peso pendiente'):a.trips.length+' viajes estimados'
  $('bedResult').innerHTML+='<h3>'+label+'</h3><p>La pieza más larga deja '+cm(a.difference)+' después del margen. '+a.lanes+' filas en total, hasta '+a.slots+' por viaje.</p>'+
   '<div class="buyTiles"><div><b>'+a.mass.toFixed(1)+' kg</b>Madera perfilada</div><div><b>'+a.volume.toFixed(3)+' m³</b>Volumen de madera</div><div><b>'+a.space.toFixed(3)+' m³</b>Espacio rectangular</div><div><b>'+a.trips.length+'</b>Viajes del plan</div></div>'+
   (!b.payload?'<p class="alert">Sin carga neta confirmada. El número de viajes considera solo las dimensiones.</p>':'')+
   '<details><summary>Ver reparto por viaje</summary>'+a.trips.map((trip,i)=>'<p>Viaje '+(i+1)+' · '+trip.rows.reduce((v,r)=>v+r.items.length,0)+' piezas · '+trip.kg.toFixed(1)+' kg</p>').join('')+'</details>'
  $('bedCSV').onclick=()=>save(s.rev+'-batea.csv',['revision,viaje,capa,fila,posicion,apoyo,pieza,largo_mm,masa_estimada_kg,largo_util_mm,carga_neta_kg',
   ...a.trips.flatMap((trip,i)=>trip.rows.flatMap(r=>r.items.map((item,j)=>[s.rev,i+1,r.layer,r.row,j+1,r.flat?'plano':'canto',item.id,item.length.toFixed(5),item.mass.toFixed(4),a.net,b.payload??'sin_confirmar'].join(','))))].join('\r\n'))
 }
 $('bedOpen').onclick=()=>{sync();display();$('bedDialog').showModal();$('bedDialog').scrollTop=0}
 $('bedClose').onclick=()=>{$('bedDialog').close();if(!validBed(b)){b={...last};sync();alert()}}
 $('bedDialog').onclose=()=>{if(!validBed(b)){b={...last};sync();alert()}}
 $('bedPreset').onchange=()=>{
  b.preset=$('bedPreset').value
  const p=beds[b.preset]
  if(p.length)for(const key of ['length','width','height'])b[key]=p[key]
  sync();display()
 }
 for(const [key,id] of Object.entries(ids))$(id).oninput=()=>{
  b[key]=$(id).value===''?(key==='payload'?null:NaN):Number($(id).value)
  if(['length','width','height'].includes(key))b.preset=$('bedPreset').value='own'
  display()
 }
 return {alert,get:()=>({...b}),set:input=>{b={...(input||defaultBed)};last={...b};sync()}}
}
