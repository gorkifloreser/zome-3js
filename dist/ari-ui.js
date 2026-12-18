import {pairOptions} from './common-axis.js'
import {activeJob} from './production.js'
import {designSeat,locateSeat,dovetail,referenceBit} from './ari.js'
import {seatView} from './ari-view.js'
import {stlFrom,zip} from './workshop.js'
import {F} from './cam-core.js'
const $=id=>document.getElementById('ari'+id)
const opt=(v,label)=>'<option value="'+v+'">'+label+'</option>'
const options=[['pair','Ensamble'],['profile','Corte'],['socket','Hembra'],['tongue','Macho'],['node','Nudo'],['zome','Zome'],['tools','Fresas']]
const status=(ok,t)=>'<li class="'+(ok?'dimOK':'dimWarn')+'">'+t+'</li>'
const mm=n=>F(n,2)+' mm'
const body=`
<div class="ariTop"><div><div class="ariOver">CADUAÑO &nbsp; / &nbsp; PROBETA 3D</div><h2>Milano con asiento</h2></div><button id="ariClose">Cerrar</button></div>
<div class="ariLayout">
<div id="ariDisplay">
<div id="ariModes">${options.map(([v,n])=>'<button data-mode="'+v+'">'+n+'</button>').join('')}</div>
<div class="ariStage">
<div id="ariLegend"></div>
<canvas id="ariView" aria-label="Encastre 3D giratorio. Arrastra para rotar y usa los controles de zoom."></canvas>
<div class="ariZoom"><button id="ariPlus" aria-label="Acercar">+</button><button id="ariMinus" aria-label="Alejar">−</button><button id="ariHome" aria-label="Restablecer vista">⟲</button></div>
<div id="ariCaption"></div></div>
<div id="ariMovement">
<label for="ariSlide">Separación lateral <output id="ariValue"></output></label>
<input type="range" id="ariSlide" min="0" max="100" step="1" value="72">
<div><button id="ariPlay">Ensamblar</button><button id="ariSplit">Separar</button><button id="ariCut">Ver corte</button></div>
</div>
<div id="ariReadout"></div>
</div>
<div id="ariOptions">
<div class="ariOver" id="ariRev"></div>
<div class="ariTwin"><label>Nudo<select id="ariNode"></select></label><label>Ángulo<select id="ariAngle"><option value="model">Del modelo</option><option value="square">Prueba a 90°</option></select></label></div>
<label>Barras del zome<select id="ariPair"></select></label>
<label>Madera de la probeta<select id="ariMix"></select></label>
<div class="ariTwin"><label>Profundidad · mm<input type="number" id="ariDepth" min="10" max="12.7" value="12" step="any" required></label><label>Cuello · mm<input id="ariNeck" type="number" min="10" max="35" step="any" required></label>
<label>Juego/lado · mm<input type="number" id="ariGap" min="0" max="1.5" step="any" required></label><label>Fondo libre · mm<input type="number" id="ariFloor" value="0.4" min="0" max="1" step="any" required></label></div>
<label>Sección del encastre<select id="ariRound"><option value="yes">Objetivo redondeado · R3.2</option><option value="no">Pasada recta ideal · 14°</option></select></label>
<div id="ariResult" role="status"></div>
<div class="ariButtons"><button id="ariFix"></button><button id="ariFit">Probar juego de 0.45 mm</button><button id="ariReset">Restablecer</button></div>
<details id="ariReview"><summary>Controles geométricos</summary><ul id="ariChecks"></ul></details>
<details id="ariKit"><summary>Fresas y acceso en la máquina</summary>
<p><a target="_blank" rel="noopener" href="https://toolstoday.com/v-8456-45804.html">Amana 45804 · 14°</a>. Diámetro y altura de corte de 12.7 mm. La ranura requiere entrada lateral. El asiento apoya en ambos lados del cuello.</p>
<p><a target="_blank" rel="noopener" href="${referenceBit.url}">SpeTool W04022 · referencia</a>. Filo helicoidal de 50.8 mm, largo total de 101.6 mm y vástago de 6.35 mm. Solo hace cortes de pared recta. Se mantiene fuera de las seis fresas autorizadas y del CAM.</p>
<p id="ariTravel"></p>
<p>Para tallar el macho por la testa hace falta sujetar la barra con el extremo hacia el husillo y compensar el ángulo. Verifica en el equipo el paso bajo la mesa, la salida de herramienta y la mordaza. <a href="https://www.youtube.com/watch?v=dzxl7lVNp30&amp;t=137s" target="_blank" rel="noopener">Ver el montaje de Walter Mason</a>.</p></details>
<details><summary>Alcance de esta propuesta</summary>
<p>Probeta inspirada en un milano con asiento plano. La hembra continúa a los dos lados del nudo para recibir el macho. Este cambio de longitud queda limitado a la muestra. Se alinean los dos ejes en el plano del cruce. Falta resolver el giro de cada barra, su otro extremo y la trayectoria entre las barras vecinas.</p>
<p>La entrada y la salida siguen el mismo eje. Falta bloquear la salida lateral y probar el conjunto ante tracción, cortante, rajado y humedad. La retención indicada es una medida geométrica. Se requiere cálculo estructural y ensayo físico antes de fabricar.</p>
<p>El ensayo de juego de 0.45 mm suma 0.05 mm a los dos errores de 0.2 mm. Reduce el enganche y aún falta comprobar la holgura admisible. El contorno redondeado usa cuerdas de hasta 2° con error de arco inferior a 0.0005 mm. La pasada recta representa los flancos teóricos de una fresa ideal. No incluye simulación de portaherramientas, flexión ni colisiones.</p></details>
<button id="ariSave">Descargar probeta · STL y datos</button>
<p class="ariNote">Estudio local. Se conserva el lote del zome. Sin código G ni autorización de obra.</p>
</div></div>`
export function installSeat(info,save){
 const dialog=document.createElement('dialog')
 dialog.id='seatLab';dialog.setAttribute('aria-label','Milano con asiento');dialog.innerHTML=body;document.body.append(dialog)
 let mode='pair',pairs,book,cam,view,model,pair,context,frame,original
 const selectMode=value=>{
  mode=value
  for(const b of $('Modes').children){b.classList.toggle('picked',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode))}
  if(value==='tools')$('Kit').open=true
  draw()
 }
 const cancel=()=>cancelAnimationFrame(frame)
 const draw=()=>{
  cancel()
  const sep=+$('Slide').value,isPair=mode==='pair',tool=mode==='tools'
  $('Movement').hidden=!isPair
  $('Readout').hidden=tool
  if(!model){view?.set(null);$('Legend').textContent='';$('Caption').textContent='Revisa los valores de la probeta';return}
  const {p,marks:m,Hw,Ht}=model
  $('Legend').innerHTML=tool?'<span>45804</span><b>46315-K</b><em>W04022</em>':'<span>Hembra · '+Hw+' × '+Ht+'</span><b>Macho · '+p.w+' × '+p.t+'</b>'
  $('Caption').textContent=({pair:sep?'Arrastra para girar · rueda para acercar':'Posición de contacto nominal',profile:'Sección transversal · '+mm(p.depth)+' de profundidad',socket:'Ranura abierta · entrada por el canto',tongue:'Testa · hombros de '+mm(m.shoulder),node:'Probeta sobre los ejes del nudo · otras barras en gris',zome:'Ejes originales · par resaltado en '+pair.id,tools:'Envolventes a escala · la fresa larga es de referencia'})[mode]
  $('Value').textContent=mm(m.span*sep/100)
  $('Play').disabled=sep===0;$('Split').disabled=sep===100
  view.set({r:model,pair,context,mode,sep,cam})
 }
 function update(){
  const custom=$('Angle').value==='square'
  for(const b of $('Modes').children)if(['zome','node'].includes(b.dataset.mode))b.disabled=custom
  if(custom&&['zome','node'].includes(mode))selectMode('pair')
  pair=pairs[Number($('Pair').value)]
  try{
   if(!pair)throw Error('No hay dos barras seleccionables en este nudo.')
   const angle=custom?90:pair.angle
   const r=designSeat({angle,t:book.cfg.t,w:book.cfg.w,mixed:$('Mix').value==='mix',round:$('Round').value==='yes',
     depth:$('Depth').valueAsNumber,neck:$('Neck').valueAsNumber,gap:$('Gap').valueAsNumber,floor:$('Floor').valueAsNumber})
   const {marks:m,p}=r
   context=locateSeat(book,pair,r);model=r
   $('Readout').innerHTML=[['Cruce',F(angle,2)+'°'],['Pared bajo ranura',mm(m.wall)],['Enganche por lado',mm(m.capture)]].map(([s,v])=>'<div>'+s+'<strong>'+v+'</strong></div>').join('')
   const messages=[]
   if(m.stockMargin<0)messages.push('El macho rebasa la madera en '+mm(-m.stockMargin)+'.')
   if(m.h<10)messages.push('Saliente de '+mm(m.h)+', inferior al mínimo de 10 mm.')
   if(m.wall<12)messages.push('La pared queda por debajo de 12 mm.')
   if(m.cut<0)messages.push('Faltan '+mm(-m.cut)+' para alojar el diámetro de la fresa al fondo.')
   if(m.capture<=0)messages.push('El perfil puede salir por la boca.')
   if(!p.round)messages.push('La pasada recta deja aristas interiores sin el radio exigido.')
   if(m.low< -1e-8)messages.push('Puede trabarse con ±0.2 mm por pieza.')
   if(p.round)messages.push('El filo recto de 14° por sí solo no reproduce los radios.')
   $('Result').innerHTML='<b>Probeta · corte bloqueado</b>'+messages.map(x=>'<div>'+x+'</div>').join('')
   const next=Math.ceil(m.minNeck+.4)
   $('Fit').hidden=m.low>=-1e-8
   $('Fix').hidden=m.cut>=0||next>35
   $('Fix').textContent='Probar cuello de '+next+' mm'
   $('Fix').onclick=()=>{$('Neck').value=next;update()}
   $('Checks').innerHTML=[
    status(m.cut>=0,'Fondo plano de '+mm(m.floorWidth)+' para fresa Ø '+mm(dovetail.d)+'.'),
    status(p.round,'Radio objetivo de 3.2 mm. Perfil visible de '+(p.round?'3.2':'0')+' mm.'),
    status(m.shoulder>=10,'Ancho de cada hombro de '+mm(m.shoulder)+'. Revisar si es inferior a 10 mm.'),
    status(m.stockMargin>=0,'Margen del macho dentro de la sección de '+mm(m.stockMargin)+'.'),
    status(m.h>=10,'Saliente de '+mm(m.h)+' con mínimo de 10 mm.'),
    status(m.wall>=12,'Pared de '+mm(m.wall)+' con mínimo de 12 mm.'),
    status(m.low>=-1e-8,'Juego lateral de '+mm(m.low)+' a '+mm(m.high)+' con errores opuestos. Falta validar el juego máximo.'),
    status(m.capture>.4,'Cabeza de '+mm(m.head)+' y garganta de '+mm(m.throat)+'. El enganche puede perder hasta 0.4 mm por lado.'),
    status(m.mixSide===0,'Apoyo nominal de '+F(m.support,1)+' mm². El macho sobresale '+mm(m.mixSide)+' por lado en el sentido de entrada.'),
    status(false,'Macho inclinado '+F(m.tilt,2)+'° respecto a la perpendicular. Desnivel de testa de '+mm(m.slopeSpan)+'. Revisar montaje.'),
    status(false,'Salida lateral libre. Falta el cierre del nudo completo.')
   ].join('')
   $('Travel').textContent='Mesa de '+cam.tableX+' × '+cam.tableY+' mm y recorrido Z de '+cam.stroke+' mm. El espesor de '+p.t+' mm '+(p.t>22?'supera':'respeta')+' el límite de 22 mm por cara para un perfil pasante en una sola puesta. El recorrido Z no acredita el gálibo.'
   $('Save').disabled=m.stockMargin<0
  }catch(e){
   model=null;$('Save').disabled=true;$('Fit').hidden=$('Fix').hidden=true
   for(const id of ['Checks','Readout','Travel'])$(id).textContent=''
   $('Result').textContent=e.message
  }
  draw()
 }
 function selectNode(){
  const list=pairs.map((p,i)=>({p,i})).filter(x=>x.p.id===$('Node').value)
  $('Pair').innerHTML=list.map(({p,i})=>opt(i,p.a+' / '+p.b+' · '+F(p.angle,1)+'°')).join('')
  const first=list.find(x=>x.p.angle>45&&x.p.angle<135)??list[0]
  if(first)$('Pair').value=first.i
  update()
 }
 function restore(){
  for(const [id,v] of Object.entries({Neck:original,Depth:12,Floor:.4,Gap:cam.gap,Round:'yes',Mix:'base',Slide:100,Angle:'model'}))$(id).value=v
  update();selectMode('pair');view.home()
 }
 function open(){
  const state=info(),job=activeJob(state);book=job.book;cam=state.cam
  pairs=pairOptions(book)
  const nodes=[...new Set(pairs.map(p=>p.id))].sort()
  const foot='N'+String(book.cfg.m).padStart(2,'0')+'-01'
  const vanos=book.openings&&pairs.find(p=>/^V[PV]/.test(p.a)||/^V[PV]/.test(p.b))
  $('Rev').textContent=(state.integrated&&!state.integrated.complete?'Retícula base':'Estudio')+' · '+state.rev
  $('Node').innerHTML=nodes.map(n=>opt(n,n)).join('')
  const active='N'+String(state.k).padStart(2,'0')+'-01'
  $('Node').value=vanos?.id||(state.mode!=='full'&&nodes.includes(active)?active:nodes.includes(foot)?foot:nodes[0])
  const {w,t,neck}=book.cfg
  original=neck>=10&&neck<=35?neck:13
  $('Mix').innerHTML=opt('base','Ambas de '+w+' × '+t+' mm')+opt('mix','Hembra 75 × 75 · macho '+w+' × '+t+' mm')
  dialog.showModal();dialog.querySelector('.ariLayout').scrollTop=0;dialog.scrollTop=0;$('Options').scrollTop=0
  view??=seatView($('View'))
  selectNode();restore()
 }
 $('Close').onclick=()=>dialog.close()
 dialog.onclose=()=>{cancel();view?.set(null)}
 $('Node').onchange=selectNode
 for(const k of ['Pair','Angle','Mix','Round'])$(k).onchange=update
 for(const k of ['Depth','Neck','Gap','Floor'])$(k).oninput=update
 for(const b of $('Modes').children)b.onclick=()=>selectMode(b.dataset.mode)
 $('Fit').onclick=()=>{$('Gap').value=.45;update()}
 $('Reset').onclick=restore;$('Slide').oninput=draw
 $('Plus').onclick=()=>view.scale(1.24);$('Minus').onclick=()=>view.scale(1/1.24);$('Home').onclick=()=>view.home()
 $('Cut').onclick=()=>selectMode('profile')
 function animate(to){
  cancel()
  const from=+$('Slide').value,start=performance.now()
  const tick=now=>{
   const f=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-start)/850)
   $('Slide').value=Math.round(from+(to-from)*f*f*(3-2*f));draw()
   if(f<1)frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
 }
 $('Play').onclick=()=>animate(0);$('Split').onclick=()=>animate(100)
 $('Save').onclick=()=>{
  if(!model||model.marks.stockMargin<0)return
  const ref={unidades:'mm',estado:'Estudio bloqueado para corte',nudo:pair.id,barras:[pair.a,pair.b],cruceOriginal:pair.angle,
    configuracion:model.p,medidas:model.marks,control:$('Checks').innerText,resultado:$('Result').innerText}
  save('Estudio-asiento-'+pair.id+'.zip',zip({'hembra.stl':stlFrom([{arr:model.prismH}]),'macho.stl':stlFrom([{arr:model.prismM}]),
   'ensamble.json':JSON.stringify(ref,null,2),'LEEME.txt':'Probeta digital local en mm. Cargar ambos STL sin recentrar para ver el asiento. Deslizar el macho en Z. Sin validación de acceso, giro, bloqueo, resistencia ni trayectorias de corte. No mecanizar.'}))
 }
 for(const id of ['seatOpen','seatCam'])document.getElementById(id).onclick=open
 return open
}
