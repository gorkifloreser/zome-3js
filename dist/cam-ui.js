import {runSaddle} from './saddle-report.js'
import {quote,workshopCosts} from './purchase.js'
import {activeJob} from './production.js'
import {designer} from './designer.js'
import {bitViewer} from './cam-bits.js'
import * as T from './three.js'
import {register} from './registration.js'
import {describe,metrics} from './manufacture.js'
import {tools,stations,defaults,F,materials,fitGap} from './cam-core.js'
import {shallowProposal,accessSummary,fixturePack,trialPack,notes,recipe,table,listCSV,report,pack,detail,catalog,totals} from './cam-report.js'
import {trial} from './cam-sim.js'
import {coupon,neighbors,engrave} from './cam-design.js'
import {zip,stlFrom,dxf} from './workshop.js'
const $=id=>document.getElementById(id)
const button=(id,txt,cl='')=>'<button id="'+id+'" class="'+cl+'">'+txt+'</button>'
const box=(id,txt,v,min=0,max=100000,step='any')=>'<label>'+txt+'<input type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+(v??'')+'" id="'+id+'" placeholder="Medir"></label>'
const tick=(id,txt,checked)=>'<label><input type="checkbox" id="'+id+'" '+(checked?'checked':'')+'> '+txt+'</label>'
const money=x=>x==null?'Precio pendiente':'$'+x.toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2})+' MXN'
function modal(id,name,html){
 document.body.insertAdjacentHTML('beforeend','<dialog id="'+id+'" class="camDialog large"><div class="sticky"><div><div class=cap>CADUAÑO &nbsp; / &nbsp; ESTUDIO CNC</div><h2>'+name+'</h2></div>'+button(id+'Close','Cerrar')+'</div>'+html+'</dialog>')
 $(id+'Close').onclick=()=>$(id).close()
}
function card(k,v){return '<div><small>'+k+'</small><strong>'+v+'</strong></div>'}
function viewer(){
 let scene,camera,renderer,angle=.35,tilt=.38,data,zoom=1
 const c=$('camPreview')
 function draw(){
  if(!data)return
  const {L,w,t,frames,labels,section}=data,index=+$('camFrame').value
  const mode=$('camView').value,frame=frames[index]
  $('camCaption').textContent=labels[index]+' · '+(index+1)+' / '+frames.length
  if(section)c.hidden=false
  const W=c.clientWidth,H=c.clientHeight
  if(!W||!H)return
  if(section){
   c.hidden=true;$('camSlice').hidden=false
   const h=frame.at(-1).d+.05,parts=[]
   const rect=(x,y,a,b,col)=>'<rect x="'+x+'" y="'+y+'" width="'+a+'" height="'+b+'" fill="'+col+'"/>'
   for(const row of frame){
    const list=mode==='ideal'?row.aim:row.sim
    for(const [a,b] of list)parts.push(rect(a,row.d-.05,b-a,.103,mode==='removed'?'#f9b774':'#122e3a'))
    if(mode==='diff')for(const [a,b] of row.aim){
     let x=a
     for(const [l,r] of list){if(l>x&&x<b)parts.push(rect(x,row.d-.05,Math.min(b,l)-x,.103,'#ec7845'));x=Math.max(x,r)}
     if(x<b)parts.push(rect(x,row.d-.05,b-x,.103,'#ec7845'))
    }
   }
   $('camSlice').innerHTML='<svg viewBox="-3 -4 '+(w+6)+' '+(h+12)+'" width="100%" height="238">'+rect(0,0,w,h+5,mode==='removed'?'#122e3a':'#d9aa72')+parts.join('')+'</svg>'
   return
  }
  if(!renderer){
   if(!c.getContext('webgl2')){
    c.width=W*2;c.height=H*2
    const ctx=c.getContext('2d'),scale=zoom*Math.min(1.8*W/L,1.6*H/(2*t+L*Math.abs(Math.sin(angle)*Math.sin(tilt))))
    const points=[]
    for(let i=0;i<data.xyz.length;i+=2){
     const x=data.xyz[i]-L/2,y=data.xyz[i+1]-w/2,d=data.diff[i/2]
     for(let j=0;j<2;j++){
      const a=mode==='ideal'?data.ideal:frame,h=a[i+j]-t/2
      if(mode==='ideal'&&a[i+1]<=a[i]||mode==='removed'&&Math.abs(a[i+j]-(j?t:0))<1e-5)continue
      const u=x*Math.cos(angle)-y*Math.sin(angle),v=y*Math.cos(angle)+x*Math.sin(angle)
      points.push([h*Math.sin(tilt)-v*Math.cos(tilt),W+scale*u,H+scale*(v*Math.sin(tilt)-h*Math.cos(tilt)),mode==='diff'?d>.001?'#f27740':d<-.001?'#54d6fa':'#58817e':mode==='removed'?'#64d2bf':data.pair&&a[i]>t/3?'#52b7a6':j?'#ebb982':'#b67e52'])
     }
    }
    const size=Math.max(2,zoom*W/180)
    for(const [,x,y,col] of points.sort((a,b)=>a[0]-b[0])){ctx.fillStyle=col;ctx.fillRect(x,y,size,size)}
    return
   }
   renderer=new T.WebGLRenderer({canvas:c,antialias:true})
   scene=new T.Scene();scene.background=new T.Color(0x112e3a)
   camera=new T.OrthographicCamera(-1,1,1,-1,.1,30000)
  }
  for(const obj of [...scene.children]){obj.material.dispose();obj.geometry.dispose();scene.remove(obj)}
  const pos=[],colors=[]
  const xyz=data.xyz
  for(let i=0;i<xyz.length;i+=2){
   const lower=frame[i],upper=frame[i+1],lo=data.ideal[i],hi=data.ideal[i+1]
   for(let k=0;k<2;k++){
    const real=k?upper:lower,ideal=k?hi:lo,diff=data.diff[i/2]
    if(mode==='removed'&&Math.abs(real-(k?t:0))<.0001||mode==='ideal'&&hi<=lo)continue
    pos.push(xyz[i]-L/2,(mode==='ideal'?ideal:real)-t/2,w/2-xyz[i+1])
    const col=new T.Color(mode==='diff'?diff>.001?0xf27740:diff<-.001?0x54d6fa:0x58817e:mode==='removed'?0x64d2bf:data.pair&&lo>t/3?0x52b7a6:k?0xebb982:0xb67e52)
    colors.push(col.r,col.g,col.b)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const a=W/H,d=Math.max(L*.56/a,t*1.5)/zoom
  scene.add(new T.Points(g,new T.PointsMaterial({size:Math.max(2,W/255*zoom),vertexColors:true})))
  Object.assign(camera,{left:-d*a,right:d*a,top:d,bottom:-d})
  camera.position.set(5000*Math.sin(angle)*Math.cos(tilt),5000*Math.sin(tilt),5000*Math.cos(angle)*Math.cos(tilt))
  camera.lookAt(0,0,0);camera.updateProjectionMatrix();renderer.setSize(W,H,false);renderer.render(scene,camera)
 }
 let start
 c.onpointerdown=e=>{start=e;c.setPointerCapture(e.pointerId)}
 c.onpointermove=e=>{if(start){angle-=(e.clientX-start.clientX)*.008;tilt=Math.max(-1.56,Math.min(1.56,tilt+.008*(e.clientY-start.clientY)));start=e;draw()}}
 c.onlostpointercapture=()=>start=null
 c.onwheel=e=>{e.preventDefault();zoom=Math.min(5,Math.max(.4,zoom*Math.exp(-e.deltaY*.001)));draw()}
 $('camView').onchange=()=>{if($('camView').value==='diff')$('camFrame').value=$('camFrame').max;draw()}
 $('camFrame').oninput=()=>{$('camView').value='real';draw()}
 return x=>{data=x;$('camVis').hidden=!x;if(!x)return;c.hidden=false;$('camSlice').hidden=true;zoom=1
 $('camFrame').max=x.frames.length-1;$('camFrame').value=x.frames.length-1;$('camView').value='real';draw()}
}
export function installCam(info,save,apply,choose,direction){
 let worker,opts={...structuredClone(defaults),both:false},rows=[],status='check'
 const stop=()=>{if(worker)worker.terminate();worker=null}
 const start=(req,on,err)=>{
  stop();worker=new Worker(new URL('./cam-worker.js',import.meta.url),{type:'module'})
  worker.onmessage=({data})=>{if(data.done||data.error)stop();if(data.error)err(data.error);else on(data)}
  worker.onerror=e=>{stop();err(e.message||'Revisar carga del módulo CAM.')}
  worker.postMessage(req)
 }
 $('camTop').innerHTML='<div class="camBar">'+button('startDesign','Nuevo diseño','dark')+button('makeCam','Revisar en CNC de 3 ejes','primary')+button('openBitKit','Fresas 3D')+'</div><div id="camBrief"></div><div id="stockBrief"></div>'

 const stockHtml='<div class="camFields">'+box('stockLength','Largo de compra · mm',2490,300,6000)+'<label>Precio por polín · MXN<input type=text inputmode=decimal id=stockPrice placeholder="Tu precio"></label>'+'</div><p id="woodSubtotal" aria-live="polite"></p><small id="matNote"></small><button id="resetPrice" type="button">Restaurar precio de referencia</button>'
 const extras=[['extraFixture','Cuna y topes · MXN'],['extraCam','Taller · MXN/h'],['extraHours','Horas estimadas'],['extraOther','Otros · MXN']]
 const estimate=()=>{
  const s=info(),e=s.integrated?.plans.length?s.integrated:null
  $('woodSubtotal').textContent=s.price==null?'Precio pendiente. Ingresa el de tu proveedor.':''
  if(s.mode==='tri'||!s.book.valid||s.guard.profile||e&&!e.complete||s.price==null){$('fullEstimate').textContent='Corrige el modelo y confirma el precio por polín.';return}
  const vals=extras.map(([id])=>$(id))
  if(vals.some(el=>!el.checkValidity())){$('fullEstimate').textContent='Revisa los importes.';return}
  const m=metrics(s.book,e,s.stock,s.kerf,s.trim,s.bedMM,opts,s.price)
  const extra=workshopCosts(s.cam)/100
  $('woodSubtotal').textContent=m.blocked?'Revisa el reparto de madera.':m.boards+' polines × '+money(s.price)+' = '+money(m.total)
  $('fullEstimate').textContent=m.blocked?'Revisa las reservas.':m.boards+' × '+money(s.price)+' + '+money(extra)+' = '+money(m.total+extra)+' · Con reservas. Añade repuestos y flete en Madera y costos.'
 }
 $('stockPanel').innerHTML=stockHtml+'<details><summary>Costo con sujeción y taller</summary><div class="camFields">'+extras.map(([id,n])=>box(id,n,'',0,1000000)).join('')+'</div><p id="fullEstimate"></p><small>El total solo suma conceptos capturados. Escribe las horas cotizadas y la tarifa para incluir mecanizado. El CAM no ha validado la producción.</small></details>'
 for(const [id] of extras){if(id!=='extraHours')$(id).step='.01';$(id).oninput=estimate}
 const priceKey=v=>'caduano.precio.material.'+v
 function remember(v){
  try{localStorage.setItem(priceKey($('section').value),v==null?'':String(v))}catch{}
 }
 function known(v,ref){
  try{
   const raw=localStorage.getItem(priceKey(v))
   if(raw===null)return ref
   if(!raw)return null
   if(!quote(1,raw).error&&+raw<=100000)return +raw
  }catch{}
  return ref
 }
 $('section').innerHTML=materials.map((x,i)=>'<option value="'+x[3]+'">'+['75 × 75','86 × 32','2×4 · 10′ · 90 × 39','4×4 · 8′','4×4 · 10′'][i]+'</option>').join('')+'<option value=38>2×4 anterior</option>'
 function material(v){
  const row=materials.find(x=>x[3]===+v)
  if(row){
   $('width').value=row[2];$('thick').value=row[3];$('stockLength').value=row[4];$('stockPrice').value=known(v,row[5])??''
  }else{$('width').value=89;$('thick').value=38;$('stockLength').value=3048;$('stockPrice').value=known(v,null)??''}
  opts.stockMeasured=opts.grain=false;opts.flat=null
  return {stock:+$('stockLength').value,price:$('stockPrice').value===''?null:+$('stockPrice').value,sku:row?.[0]||''}
 }
 const numeric=(id,nullable=false)=>{
  const e=$(id);if(!e.checkValidity()||!nullable&&e.value===''){e.focus();throw Error('Completa o corrige '+e.parentElement.textContent)}
  return e.value===''?null:+e.value
 }
 $('stockLength').onchange=()=>{
  try{choose({stock:numeric('stockLength'),price:info().price})}catch(e){$('matNote').textContent=e.message}
 }
 function setUnit(value,persist=true){
  if(persist)remember(value)
  choose({stock:info().stock,price:value,priceOnly:true})
 }
 $('stockPrice').oninput=()=>{
  const raw=$('stockPrice').value.trim(),q=quote(1,raw),invalid=q.error||q.unit>10000000
  $('stockPrice').setAttribute('aria-invalid',!!invalid)
  setUnit(invalid||q.unit===null?null:q.unit/100,!invalid)
  if(invalid)$('woodSubtotal').textContent='Escribe un precio entre 0 y 100,000, con hasta dos decimales.'
 }
 $('stockPrice').onblur=()=>{$('stockPrice').value=info().price??'';$('stockPrice').removeAttribute('aria-invalid');estimate()}
 $('resetPrice').onclick=()=>setUnit(materials.find(x=>x[0]===info().sku)?.[5]??null)
 modal('registration','Registro por máquina','<div id="regReport"></div>'+button('regFiles','DXF y CSV de reservas','dark'))
 $('camTop').insertAdjacentHTML('beforeend',button('regOpen','Paneles e indexado'))
 $('regOpen').onclick=()=>{
  const z=register(info(),opts)
  $('regReport').innerHTML=z.html+'<p><a href="Registro-C5-v3.pdf" target="_blank" rel="noopener">Guía ilustrada de referencia · C5-FAA3C9D9</a></p>'
  $('regFiles').disabled=!z.files
  $('regFiles').onclick=()=>save(info().rev+'-registro-estudio.zip',z.files())
  $('registration').showModal();$('registration').scrollTop=0
 }
 const assist=designer({modal,button,box,tick,info,numeric,start,stop,apply,money})
 const machineFields=[
 ['tableX','Mesa X · eje del carro',300,2000],['tableY','Mesa Y',250,2000],['stroke','Recorrido Z',10,500],['overlap','Solape entre secciones',10,200],['ear','Sacrificio por extremo',15,100],
 ['gap','Holgura por lado',0,2],['loose','Juego máximo admisible',0,4,true],['root','Cuello de probeta',10,40],['tail','Profundidad 14°',3,12.7],['step','Paso lateral Jenny',.1,2],['cone','Semiángulo Jenny °',.1,12],['mark','Grabado en V',.1,1],['guide','Placa de registro',3,30],['seat','Holgura del canal por lado',0,4],['clamp','Prensa sobre la cara',0,100],['reg','Error de tope ±',0,5,true],['flat','Desnivel de madera',0,30,true],['bridge','Paso bajo puente',1,600,true],['nut','Ø tuerca ER11',1,100,true],['nutH','Largo tuerca',1,100,true],['spindle','Ø husillo',1,300,true],['rapid','Enlaces Fr · mm/min',1,50000,true],['plunge','Z Fz · mm/min',1,30000,true]]
 const checks=[['both','Incluir cara B · un volteo longitudinal'],['over','Apoyo exterior comprobado'],['stockMeasured','Lote medido'],['grain','Veta y defectos inspeccionados'],['confirmed','Semiángulo Jenny confirmado'],['sideClamp','Comparar prensas laterales bajas']]
 modal('camLab','Taller de tres ejes',
 '<p id="camIntro"></p><div class="camBar">'+button('modeA','Solo A · sin volteo')+button('modeAB','A + B · un volteo')+'</div><div class="camBar">'+button('runAudit','Revisar accesos')+button('simulateAll','Simular lote','primary')+button('seatCam','Milano con asiento 3D','primary')+button('hubCam','Núcleo de madera','primary')+button('testOpen','Optimizar muesca de una cara','dark')+button('tryJoint','Probeta de 14°')+button('bitsOpen','Fresas 3D')+button('camFix','Buscar alternativas')+'</div><details id="oneFace"><summary>Alternativa de 3 ejes · ranura superficial</summary><div id="singleStudy"></div></details><details id="machineSetup"><summary>Máquina, holgura y seis fresas · editar</summary><div id="camMachine"></div></details><p id="camProgress" role=status></p><div id="camRank"></div>'+
 '<div class="camBar"><select aria-label="Familia" id="camBarCode"></select>'+button('simulateOne','Simular barra','dark')+button('camStl','STL de estudio')+button('camDxf','DXF grabado')+'</div><div id="camVisualTag"></div>'+
 '<div id="camVis" hidden><canvas id="camPreview"></canvas><div id="camSlice"></div><div class="camBar"><select id="camView" aria-label="Material"><option value="real">Material restante</option><option value="ideal">Modelo ideal</option><option value="removed">Áreas retiradas</option><option value="diff">Diferencia final</option></select><b id="camCaption"></b></div><input id="camFrame" aria-label="Etapa simulada" type="range" min="0"><small>Desliza desde el polín inicial. Naranja indica sobrante y azul indica sobrecorte. La barra se muestra con puntos de ambas caras y la probeta en sección transversal ampliada.</small></div><div id="camDetails"></div>'+
 '<details><summary>Grabado de orientación y registro</summary><div id="camGlyph"></div><p>La flecha hacia A identifica la cara superior de mecanizado. Lee el ID central y junta extremos con el mismo código de nudo. En los aros se indican ambos destinos. Las dos V sirven de testigos. Los trazos DXF se entregan por instancia como capa separada del STL.</p></details>'+
 '<details><summary>Plantilla de mesa y sujeción</summary><p>'+recipe+'</p><div id="jigPlan"></div>'+button('getGuide','Registro DXF · estudio')+'</details>'+
 '<div class="camBar">'+button('camCSV','CSV de piezas')+button('camHTML','Informe imprimible')+button('camPack','ZIP de estudio','dark')+'</div><details><summary>Alcance y error de simulación</summary><p>'+notes+'</p><p>La cámara muestra puntos diezmados. Las pasadas de desbaste toman como máximo 3 mm y la profundidad efectiva de cada cara se limita a 22 mm. Los cortes de acabado se aproximan sobre la misma cuadrícula y los movimientos de enlace son virtuales. Los topes se consideran retirados. Las cajas de las prensas superiores ocupan 15 mm a cada lado del centro. En el escenario lateral se colocan fuera del ancho de la madera y 5 mm bajo la cara. No se verifican la fuerza de apriete, la salida del conjunto del puente, el acceso en las transiciones de giro ni movimientos reales del controlador.</p></details>')
 modal('bitsLab','Fresas en 3D','<div class="camBar"><select id="bitIndex" aria-label="Fresa"><option value="-1">Kit completo</option>'+tools.map((t,i)=>'<option value="'+i+'">F'+(i+1)+' · '+t.id+' · '+t.name+'</option>').join('')+'</select>'+button('bitSTL','STL de esta fresa')+button('bitPack','Las seis en ZIP','dark')+'</div><canvas id="bitCanvas"></canvas><p id="bitFacts"></p><p>Arrastra para girar y usa la rueda para acercar. El color identifica la zona de corte. El gris indica el vástago. La superficie representa el volumen barrido por los filos en rotación. Se usa la misma función de radio en la simulación. Hélice, soldaduras y transiciones sin cotas quedan fuera de la réplica. Completa salida, diámetro y altura de tuerca para ver su envolvente.</p>'+catalog())
 const viewBit=bitViewer($('bitCanvas'),()=>opts,save)
 const openBits=(i=-1)=>{if(!$('bitsLab').open)$('bitsLab').showModal();viewBit(i)}
 $('bitsOpen').onclick=()=>openBits()
 $('openBitKit').onclick=()=>openBits()
 const show=viewer()
 function fields(){
  $('camMachine').innerHTML='<div class="camBar">'+button('mainMachine','TTC6050 · candidata')+button('auxMachine','450 Ultra · respaldo')+'</div><p>Envolvente por confirmar con el vendedor. Error por superficie ±0.2 mm. Medidas en mm. Los campos vacíos requieren medición. Guía, prensas y grabado son propuestas editables.</p><div class="camFields">'+machineFields.map(([id,n,a,b])=>box('v'+id,n,opts[id],a,b)).join('')+'<label>Fresa para grabar<select id="vVee"><option value="4">45705 · 60°</option><option value="3">45718 · 90°</option></select></label></div><div class="camBar">'+checks.map(([id,n])=>tick('v'+id,n,opts[id])).join('')+'</div>'+catalog()+
   table(['Fresa','F mm/min','Salida mm','Pasada máx. mm'],tools.map((x,i)=>[x.id,...['feed','reach','pass'].map(k=>box(k+i,'',opts[k][i],k==='feed'?1:.1,k==='feed'?50000:k==='pass'?i===0?3:Math.min(x.h,22):x.L))]))+
   '<p>La salida es el tramo desde la tuerca hasta la punta. No se deduce del largo total. La simulación usa niveles virtuales de hasta 3 mm si faltan límites de acabado. La 45804 entra por el extremo abierto a profundidad completa solo en la probeta virtual. No hay avances de pino validados para esta máquina.</p>'+button('applyMachine','Guardar parámetros y revisar','dark')
  $('vVee').value=opts.vee
  $('camMachine').oninput=()=>{stop();rows=[];show(null);$('camVisualTag').innerHTML='';$('camRank').innerHTML=$('camDetails').innerHTML='';$('camProgress').textContent='Cambios pendientes. Guarda para recalcular.';dirty=true;setEnabled(false)}
  const applyEnvelope=(x,y,z,j)=>{
   for(const [k,v] of Object.entries({tableX:x,tableY:y,stroke:z,overlap:j}))$('v'+k).value=v
   $('camMachine').oninput()
  }
  $('mainMachine').onclick=()=>applyEnvelope(600,500,100,80)
  $('auxMachine').onclick=()=>applyEnvelope(460,460,100,100)
  $('applyMachine').onclick=()=>{
   try{
    const copy=structuredClone(opts)
    for(const [id,,, ,may] of machineFields)copy[id]=numeric('v'+id,may)
    for(const [id] of checks)copy[id]=$('v'+id).checked
    for(const k of ['feed','reach','pass'])copy[k]=tools.map((x,i)=>numeric(k+i,k!=='pass'||i!==0))
    stations(1000,75,copy)
    copy.vee=+$('vVee').value;opts=copy;dirty=false
    try{localStorage.setItem('cad.cam.10',JSON.stringify(opts))}catch{}
    $('machineSetup').open=false;choose({stock:info().stock,price:info().price});open()
   }catch(e){$('camProgress').textContent=e.message}
  }
 }
 let dirty=false,available=true
 function clean(data){
  const m={...structuredClone(defaults),both:false}
  if(!data||typeof data!=='object')return m
  for(const [k,,a,b,nullable] of machineFields)if(Number.isFinite(data[k])&&data[k]>=a&&data[k]<=b||nullable&&data[k]===null)m[k]=data[k]
  for(const [k] of checks)m[k]=data[k]==null?m[k]:data[k]===true
  for(const key of ['feed','reach','pass'])tools.forEach((x,i)=>{const v=data[key]?.[i];if(Number.isFinite(v)&&v>0&&v<=(key==='pass'?(i?Math.min(x.h,22):3):key==='reach'?x.L:50000))m[key][i]=v})
  if(m.overlap>m.tableX-110)m.overlap=80
  m.vee=data.vee===3?3:4;return m
 }
 try{opts=clean(JSON.parse(localStorage.getItem('cad.cam.10')))}catch{}
 function setEnabled(ok){
  for(const id of ['camCSV','camHTML','camPack'])$(id).disabled=!ok
  for(const id of ['runAudit','simulateAll','simulateOne','camStl','camDxf','camBarCode'])$(id).disabled=!available||dirty
  for(const id of ['tryJoint','testOpen','getGuide'])$(id).disabled=dirty
  $('getGuide').disabled=dirty||opts.tableY<info().config.w+169||stations(1000,info().config.w,opts).count>3||opts.ear<40
 }
 let job
 function rank(){
  const a=rows.slice().sort((a,b)=>b.L-a.L)
  $('camRank').innerHTML=a.length?accessSummary(rows,job.config.t)+'<b>'+totals(rows)+'</b>'+table(['Serie','Cant.','Largo ↓','Batea','Puestas','Oculto','Δ mm','Min/pza'],a.map(r=>[button('inspect'+r.code,r.code),r.qty,F(r.L),r.L>info().bedMM?'Excede':r.L>1000?'Más de 1 m':'Cabe',r.s.passes.length,F(r.g?.shadow),F(r.sim?.worst),F(r.sim?.stats.time)])):''
  for(const r of a)$('inspect'+r.code).onclick=()=>{$('camBarCode').value=r.code;select();$('camVisualTag').scrollIntoView({block:'center'})}
 }
 const selected=()=>job.book.bars.find(b=>b.code===$('camBarCode').value)
 function select(){
  const s=job,b=selected()
  if(!b)return
  const p=s.book.placements.find(q=>q.code===b.code),r=rows.find(x=>x.code===b.code),paths=engrave(p,b,b? s.config.w:0)
  const origin=paths.length?Math.min(...paths.flat().map(a=>a[0])):0
  $('camGlyph').innerHTML=paths.length?'<svg viewBox="'+(origin-4)+' 0 '+(Math.max(...paths.flat().map(a=>a[0]))-origin+8)+' '+s.config.w+'" style="width:100%;background:#ebc18f"><g transform="translate(0 '+s.config.w+') scale(1 -1)" stroke="#613516" stroke-width=".5" fill="none">'+paths.map(a=>'<polyline points="'+a.map(q=>q.join(',')).join(' ')+'"/>').join('')+'</g></svg><p>'+p.from+' · '+neighbors(s.book,p)[0]+'<br>'+p.to+' · '+neighbors(s.book,p)[1]+'</p>':'Sin área para registrar.'
  $('camDxf').disabled=!paths.length||!available
  $('camVisualTag').innerHTML='<p><b>'+p.id+'</b> · '+p.from+' → '+p.to+' · Revisión de ambas puntas</p>'
  show(r?.sim?.visual)
  $('camDetails').innerHTML=r?detail(r):''
 }
 function request(kind,code){
  if(!available||dirty)return
  const s=job
  if(!code)rows=[]
  status=kind;show(null);$('camVisualTag').innerHTML='';setEnabled(false)
  $('camProgress').textContent='Revisando '+(code||'todas las familias')+'…'
  start({kind,code,layout:s.layout,cfg:s.book.cfg,stock:s.stock,bedMM:s.bedMM,o:opts},e=>{
   if(e.result){
    rows=rows.filter(x=>x.code!==e.result.code);rows.push(e.result)
    $('camProgress').textContent=kind==='check'?'Rayos verticales · '+rows.length+' de '+s.book.bars.length:'Remoción virtual · '+e.result.code+' · '+rows.filter(x=>x.sim).length+' de '+s.book.bars.length
   }
   if(e.done){
    rank();select();setEnabled(rows.length===s.book.bars.length)
    const blocked=rows.reduce((q,r)=>q+(r.status==='FABRICABLE'?0:r.qty),0)
    $('camProgress').textContent=(blocked?blocked+' barras con bloqueos. ':'Sin conflictos detectados en los filtros ejecutados. ')+(kind==='check'?'Elige una barra o prueba la muesca abierta.':'Revisión de lote sin código G.')
   }
  },e=>{$('camProgress').textContent=e;setEnabled(false)})
 }
 function showTrial(sex){
  const c=job.book.cfg,q=coupon(opts,c.w,c.t),x=trial(opts,c.w,c.t,sex),f=fitGap(opts)
  $('camVisualTag').innerHTML='<h3>Ensayo independiente · corredera de 14°</h3><p>Dos retazos de 90 × '+c.w+' × '+c.t+' mm. La corona concentra el problema de cierre. Esta probeta aísla el perfil y el juego, sin reproducir su inclinación.</p><div class="camBar">'+button('showH','Hembra')+button('showM','Macho')+button('getTrial','Solo probeta STL')+'</div>'
  show(x.visual)
  $('camDetails').innerHTML='<h3>'+(sex==='H'?'Hembra':'Macho')+' · NO FABRICABLE</h3><p>Fondo '+F(q.h)+' · Relieve macho '+F(q.m)+' · Cuello '+F(q.half*2)+' · Boca '+F(q.g*2)+' · Ancho de fondo '+F(2*(q.g+q.h*q.a))+' · Flanco de 14°.</p><p>Holgura por lado '+F(f.low)+' a '+F(f.high)+' mm. '+f.status+'. '+(f.low<0?'Corrección de prueba por evaluar, superar 0.40 mm y medir el juego máximo.':'')+'</p><p>Sobrante '+F(x.excess,6)+' mm³ · Sobrecorte '+F(x.over,6)+' mm³ · Diferencia en ancho '+F(x.worst)+' mm · '+x.where+'. Barrido ideal sin redondeo de talón.</p><p>'+x.stats.formula+' = '+F(x.stats.time)+' min.</p><ul>'+x.errors.map(v=>'<li>'+v+'</li>').join('')+'</ul>'
  $('showH').onclick=()=>showTrial('H');$('showM').onclick=()=>showTrial('M');$('getTrial').onclick=()=>save('Probeta-14-estudio.zip',zip(trialPack(opts,c.w,c.t)))
  $('camVisualTag').scrollIntoView({block:'start'})
 }
 function open(){
  job=activeJob(info())
  const s=job,c=s.book.cfg,f=fitGap(opts)
  for(const [id,flag] of [['modeA',false],['modeAB',true]]){
   $(id).classList.toggle('on',opts.both===flag)
   $(id).onclick=()=>{opts.both=flag;try{localStorage.setItem('cad.cam.10',JSON.stringify(opts))}catch{}choose({stock:s.stock,price:s.price});open()}
  }
  dirty=false;fields();stop();rows=[];rank();show(null)
  $('camDetails').innerHTML=$('camVisualTag').innerHTML=''
  if(!$('camLab').open)$('camLab').showModal()
  $('camLab').scrollTop=0
  $('camIntro').innerHTML=s.rev+' · '+(s.book.openings?'Aberturas incluidas · ':'')+c.w+' × '+c.t+' mm · Mesa '+opts.tableX+' × '+opts.tableY+' · Z '+opts.stroke+' · '+(opts.both?'A y B':'Solo A')+' · Juego '+F(f.low)+' a '+F(f.high)+' mm por lado. '+f.status+'. <b>Estudio sin liberación de corte.</b> La prueba de muesca abierta se calcula aparte y no sustituye las uniones del zome.'
  $('singleStudy').innerHTML=shallowProposal(opts,c.w,c.t)
  const st=stations(1000,c.w,opts)
  $('jigPlan').innerHTML='<p>Carro longitudinal · carrera de corte '+F(st.usable)+' mm, avance '+F(st.advance)+' mm, solape '+opts.overlap+' mm. Para 1 m se requieren '+st.count+' secciones por cara. Reserva '+opts.ear+' mm por extremo. Solo estudio. Verificar paso lateral, gálibo y muescas antes de mover el carro.</p>'
  available=s.book.valid&&!s.guard.profile&&s.mode!=='tri'&&(!s.integrated||s.integrated.complete)&&!s.unapplied
  $('camBarCode').innerHTML=s.book.bars.slice().sort((a,b)=>b.span-a.span).map(b=>'<option value="'+b.code+'">'+b.code+' · '+F(b.span)+' mm</option>').join('')
  if(s.node?.match?.[s.member]&&['crown','detail','foot'].includes(s.mode))$('camBarCode').value=s.node.match[s.member].code
  setEnabled(false)
  if(available)request('check')
  else $('camProgress').textContent='NO FABRICABLE · '+(s.mode==='tri'?'Los marcos son independientes y quedan fuera de esta simulación.':s.mode==='doors'?'Revisa los cruces de los vanos o las medidas pendientes.':'Perfil o dimensiones inválidas. Evité simular una sustitución. Revisa los límites o busca otra combinación.')
 }
 $('makeCam').onclick=$('cncOpen').onclick=open
 $('camLab').onclose=stop;$('camBarCode').onchange=select
 $('camFix').onclick=()=>{$('camLab').close();$('startDesign').click()}
 $('runAudit').onclick=()=>request('check')
 $('simulateAll').onclick=()=>request('batch')
 $('simulateOne').onclick=()=>request('bar',selected().code)
 function trialMode(message){
  stop();$('camProgress').textContent=message+' · Ensayo separado. Para volver al lote, pulsa Revisar accesos.'
  $('camRank').innerHTML=''
  rows=[];setEnabled(false)
 }
 $('testOpen').onclick=()=>{trialMode('Asiento transversal');runSaddle(opts,job.book,show,save)}
 $('tryJoint').onclick=()=>{trialMode('Corredera de 14°');showTrial('H')}
 $('getGuide').onclick=()=>save('Guia-registro-estudio.zip',zip(fixturePack(job.book.cfg.w,opts)))
 $('camStl').onclick=()=>save(selected().code+'-estudio.stl',stlFrom([{arr:selected().surface.arr}]))
 $('camDxf').onclick=()=>{const b=selected(),s=job,p=s.book.placements.find(x=>x.code===b.code);save(p.id+'-marca.dxf',dxf(engrave(p,b,s.config.w).map(a=>['CARA_A_V'+tools[opts.vee].a,a,false])))}
 $('camCSV').onclick=()=>save(info().rev+'-CAM.csv',listCSV(job,rows))
 $('camHTML').onclick=()=>save(info().rev+'-CAM.html',report(job,rows,opts))
 $('camPack').onclick=()=>save(info().rev+'-estudio.zip',pack(job,rows,opts))
 return {assist,material,remember,restore:data=>{opts=clean(data);for(const [id] of extras)$(id).value=Number.isFinite(data?.[id])?data[id]:''},get:()=>({...structuredClone(opts),...Object.fromEntries(extras.map(([id])=>[id,$(id).value===''?null:+$(id).value]))}),refresh(){
  estimate()
  const s=info(),m=materials.find(v=>v[0]===s.sku)
  $('stockLength').value=s.stock;if(document.activeElement!==$('stockPrice'))$('stockPrice').value=s.price??''
  $('resetPrice').hidden=m?.[5]==null
  $('matNote').innerHTML=(m?(m[6]?'<a href="'+m[6]+'" target="_blank" rel="noopener">SKU '+m[0]+'</a> ':'')+m[1]+'. '+m[7]:'Personalizado')+' Medir el lote. Precio de referencia sujeto a tienda.'

  const a=(s.mode==='doors'&&s.budget?s.budget.items.map(x=>x[1]):s.mode==='tri'?s.models.flatMap(m=>m.rails.map(p=>p.len)):s.book.bars.map(b=>b.span)).sort((a,b)=>a-b)
  const max=a.at(-1)
  const results=$('stepStock')?.querySelector('summary output')
  if(results&&!s.integrated?.plans.length&&s.mode!=='tri'&&s.geomOK){
   const {boards:n,p,ear}=metrics(s.book,null,s.stock,s.kerf,s.trim,s.bedMM,opts,s.price)
   $('nums').innerHTML=p?[[n,'Polines'],[F(100*p.eff,1)+' %','Uso con reservas'],[F(p.tail/1000,3)+' m','Sobrantes']].map(([x,y])=>'<div><b>'+x+'</b><small>'+y+'</small></div>').join(''):''
   $('balance').textContent=p?F(p.wood/1000,3)+' m en brutos con '+ear+' mm por extremo, '+F(p.kerf/1000,3)+' m en cortes, '+F(2*s.trim*n/1000,3)+' m en saneado. '+p.bins.filter(b=>b.rest>0&&b.rest<300).length+' retazos menores de 300 mm. Uso en sólidos teóricos '+F(100*s.book.check.volume/(n*s.stock*s.book.cfg.w*s.book.cfg.t),2)+' %.':'Revisa el largo y las reservas de la cuna.'
   results.textContent=n?n+' polines':'Revisar'
   $('buyPreview').textContent=results.textContent
  }
  $('stockBrief').innerHTML='<div class="camStats">'+card('Más corta',F(a[0],1)+' mm')+card('Más larga',F(max,1)+' mm')+card('Mesa por cara',stations(max,s.config.w,opts).count+' secciones')+card('Batea útil',max>s.bedMM?'Excede':F(s.bedMM)+' mm')+'</div><div class="camFlag">'+(s.integrated&&!s.integrated.complete?'Propuesta en conflicto':s.guard.profile?'Vista auxiliar · perfil inválido':max>1000?'Excede 1 m por '+F(max-1000)+' mm':'Encastres en estudio · Sin liberar')+'</div>'
  $('camBrief').innerHTML=describe(info,opts)
  if(s.cam&&s.mode!=='tri'&&s.book.valid&&!s.guard.profile){
   const gap=Math.max(0,s.config.t-(opts.both?44:22))
   $('camBrief').insertAdjacentHTML('afterbegin','<div class="xyzReport"><b>CNC de 3 ejes · '+(opts.both?'A + B':'solo cara A')+'</b><p>Husillo vertical. '+(gap?'Para un corte pasante faltarían '+F(gap)+' mm de alcance con el límite de 22 mm por cara. ':'Revisa las zonas ocultas y los radios. ')+(opts.bridge==null?'Gálibo pendiente de medición.':'')+'</p><p>Revisa el acceso pieza por pieza y la propuesta de unión superficial.</p></div>')
  }
 }}
}
