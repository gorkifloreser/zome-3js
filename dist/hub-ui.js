import {controls,installAudit} from './hub-report.js'
import {hubDefaults,survey,review,hubSolids} from './hub.js'
import {seatView} from './ari-view.js'
import {stlFrom,zip} from './workshop.js'
import {F} from './cam-core.js'
const mm=x=>F(x,2)+' mm'
const ang=x=>F(x*180/Math.PI,2)+'°'
const id=k=>k?'N'+String(k).padStart(2,'0'):'Cima'
const modes=[['hub','Ensamble'],['hubCore','Solo núcleo'],['hubPlan','Planta'],['hubBlank','Retazos']]
const inputs=[['pocket','Vaciado · mm',10,22],['depth','Entrada · mm',12,28],['neck','Cuello teórico · mm',16,42],['flare','Ángulo en planta · °',8,22],['gap','Juego nominal · mm',0,1.5]]
const body=`
<div class="ariTop"><div><div class="ariOver">CADUAÑO &nbsp; / &nbsp; NUDO EXPERIMENTAL</div><h2>Núcleo de madera</h2></div><button id="hubClose">Cerrar</button></div>
<div class="ariLayout">
<div id="hubDisplay">
<div id="hubModes"><button id="hubWhole">Zome completo</button>${modes.map(([v,n])=>'<button data-hub="'+v+'">'+n+'</button>').join('')}</div>
<div class="ariStage">
<div id="hubLegend"></div>
<canvas id="hubView" aria-label="Núcleo con alojamientos y extremos de las barras. Arrastra para girar."></canvas>
<div class="ariZoom"><button id="hubPlus" aria-label="Acercar">+</button><button id="hubMinus" aria-label="Alejar">−</button><button id="hubHome" aria-label="Restablecer vista">⟲</button></div>
<div id="hubCaption"></div></div>
<div id="hubMovement">
<label for="hubSlide">Separar todas las barras <output id="hubValue"></output></label>
<input type="range" id="hubSlide" min="0" max="100" step="1" value="72">
<div><button id="hubPlay">Encajar</button><button id="hubSplit">Separar</button></div>
</div>
<div id="hubReadout"></div>
</div>
<div id="hubOptions">
<div class="ariOver" id="hubRev"></div>
<label>Forma del núcleo<select id="hubShape"><option value="round">Circular · hombros cóncavos</option><option value="polygon">Poligonal · hombros rectos</option></select></label>
<label>Nudo de la retícula<select id="hubNode"></select></label>
<div class="hubStock" id="hubStock"></div>
<div id="hubResult" role="status"></div>
${controls}
<details open><summary>Comparar niveles</summary><div id="hubTable"></div>
<p>El tramo es la menor distancia entre hombros al usar núcleos en ambos extremos. Un valor negativo indica solape. El ancho corresponde al diámetro o a la anchura mínima del polígono antes de sujetarlo. Todas las cotas de la tabla están en mm.</p></details>
<details><summary>Ajustar la muesca</summary><div class="ariTwin">${inputs.map(([name,n,l,u])=>'<label>'+n+'<input id="hub'+name+'" type="number" min="'+l+'" max="'+u+'" step="any" required></label>').join('')}</div><p>Estudio independiente de los ajustes de producción. El ángulo abre el perfil visto de frente. Los costados son verticales.</p><button id="hubReset">Restablecer</button></details>
<details><summary>Tres ejes y material</summary><div id="hubCNC"></div></details>
<details><summary>Ángulos y entrada por barra</summary><div id="hubList"></div></details>
<details><summary>Qué falta para construir</summary><p>Se prueban los ejes de la retícula sin aberturas. Los extremos son muestras cortas con giro local propio. No se simula el cierre de una barra completa, el último nudo ni la estabilidad del conjunto.</p>
<p>Las colas se insertan desde el exterior. La forma ensanchada limita la salida radial ideal, pero la cara abierta permite levantamiento. Falta resolver la retención, los esfuerzos de succión, cortante y rajado, el sentido de la fibra, la humedad y el adhesivo para madera tratada. Se necesita cálculo y ensayo de un nudo a escala real.</p></details>
<button id="hubSave">Descargar estudio · STL y datos</button>
<div class="ariNote">La variante conserva el despiece original. Sin código G ni autorización de corte u obra.</div>
</div></div>`
function volume(r,hub,q){
 const gross=q.length*q.width*r.t/1e6,net=hub.audit[0].volume/1e6
 return {gross,net,removal:gross-net,yieldPct:100*net/gross}
}
export function hubFiles(r,hub,cam,all){
 const files={'nucleo.stl':stlFrom([{arr:hub.arr}])}
 for(const x of hub.tails)files['extremo-'+x.f.arm.id+'.stl']=stlFrom([{arr:x.arr}])
 files['estudio.json']=JSON.stringify({uso:'Probeta digital. Sin validación CAM ni estructural. Muestras parciales en posición local. Z exterior.',unidades:'mm y grados, salvo a en radianes',nudo:id(r.k),diametro:r.round?2*r.R:null,flecha:r.round?.sag,seccion:[r.w,r.t],parametros:r.p,bruto:r.stock,litros:volume(r,hub,review(r,cam)),control:review(r,cam),caras:r.ports.map(f=>({barra:f.arm.id,azimut:ang(f.a),inclinacion:ang(f.arm.tilt),vaciadoMin:f.shallow,vaciadoMax:f.deep})),barras:all.bars},null,2)
 files['niveles.csv']=['Nudo,Barras,Ancho_min_mm,Retazos,Largo_retazo_mm,Tramo_min_mm,Giro_max_grados',...all.cases.map(x=>[id(x.k),x.ports.length,x.blank.caliper,x.stock.count,review(x,cam).length,x.space,x.roll].join(','))].join('\r\n')
 return files
}
export function installHub(info,save,whole){
 const $=suffix=>document.getElementById('hub'+suffix)
 const dialog=document.createElement('dialog')
 dialog.id='hubLab';dialog.setAttribute('aria-label','Núcleo de madera');dialog.innerHTML=body;document.body.append(dialog)
 let mode='hub',book,cam,view,r,hub,all
 const audit=installAudit(()=>({book,cam,r:all?r:null}),save)
 function draw(){
  for(const b of $('Modes').children){if(!b.dataset.hub)continue;const on=b.dataset.hub===mode;b.classList.toggle('picked',on);b.setAttribute('aria-pressed',String(on))}
  const sep=+$('Slide').value,blank=mode==='hubBlank',core=mode==='hubCore'
  $('Movement').hidden=blank||core
  $('Value').textContent=sep+' %'
  if(!hub)return
  $('Legend').innerHTML=blank?'<b>Mismo polín</b><span>Contorno del vaciado</span>':'<span>'+id(r.k)+' · Núcleo</span>'+(core?'':'<b>'+r.ports.length+' extremos de barra</b>')
  $('Caption').textContent=blank?'Madera encolada por los cantos. El trazo incluye la boca de cada alojamiento.':core?'Entrada por la cara exterior · Arrastra para ver los fondos inclinados.':'Primero se levantan las barras. La separación radial sirve para inspeccionar el encastre.'
  view.set({mode,r,hub,sep})
 }
 function error(e){
  view.set(null);hub=null;$('View').hidden=true;$('Save').disabled=true
  $('Caption').textContent=e.message;$('Legend').textContent='Sin geometría válida'
  $('Result').textContent=e.message
 }
 function select(){
  audit.cancel()
  if(!all)return
  r=all.cases.find(x=>x.k===+$('Node').value)
  const q=review(r,cam),s=r.stock,p=r.p
  $('Table').innerHTML='<table><thead><tr><th>Nudo</th><th>Barras</th><th>Ancho</th><th>Tramo</th></tr></thead><tbody>'+all.cases.map(x=>'<tr class="'+(r===x?'current':'')+'"><td><button data-level="'+x.k+'">'+id(x.k)+'</button></td><td>'+x.ports.length+'</td><td>'+F(x.blank.caliper,1)+'</td><td class="'+(x.space<=0?'conflict':'')+'">'+F(x.space,1)+'</td></tr>').join('')+'</tbody></table>'
  $('Readout').innerHTML=[[F(r.smallest,2)+'°','Ángulo mín. en planta'],[mm(r.wall),'Fondo residual'],[mm(r.web),'Tabique mín. estimado'],[mm(r.space),'Tramo más corto']].map(([v,n])=>'<div><strong>'+v+'</strong>'+n+'</div>').join('')
  $('Stock').innerHTML='<b>'+s.count+' retazos de '+q.length+' × '+r.w+' × '+r.t+' mm</b>Bloque de '+q.length+' × '+q.width+' × '+r.t+' mm con 15 mm por borde para sujetar. '+(r.blank.caliper>r.w?'Una sola pieza de '+r.w+' mm de ancho queda corta.':'')
  if(r.round)$('Stock').insertAdjacentHTML('afterbegin','<b>Disco Ø '+mm(2*r.R)+'</b>Flecha del asiento cóncavo '+mm(r.round.sag)+'. ')
  const extra=q.bonds.length?' La línea de pegado cruza '+q.bonds.join(', ')+'.':''
  $('Result').innerHTML='<b>'+(r.space<=0?'Solape de '+mm(-r.space):r.support<10||r.grip<=0?'Revisar encastre':'Estudio local · cierre pendiente')+'</b><div>'+(r.space<=0?'Conflicto en '+q.blocking.map(b=>b.code).join(', ')+'. Conservar el aro o estudiar un núcleo compartido.':(r.support<10?'Apoyo mínimo de '+mm(r.support)+'. ':'')+(r.grip<=0?'El ensanche no retiene la cola. ':'')+'La barra puede levantarse por la cara abierta. El giro entre extremos llega a '+F(r.roll,2)+'°.')+extra+'</div>'
  $('CNC').innerHTML='<p>'+cam.tableX+' × '+cam.tableY+' mm de mesa. '+(q.fits?'El bloque cabe en planta.':'El bloque supera el área en ambas orientaciones.')+' Verificar prensas, puente, portaherramientas y registro.</p><p>Los arcos circulares del disco se discretizan con error de cuerda ≤ 0.005 mm. Vaciado por una cara hasta '+mm(p.pocket)+' con paredes verticales, fresa recta Ø6.35 y radio de proyecto 3.6 mm. El fondo inclinado requiere acabado 3D. Aquí no se usa la fresa con socavado de 14°.</p><p>'+(q.unreached?'Con dos caras a 22 mm faltan '+mm(q.unreached)+' para atravesar el grosor.':'El perfil exterior requiere dos caras registradas o un corte previo.')+' Las testas inclinadas de las barras necesitan otra verificación de acceso y sujeción. Sin simulación de trayectorias.</p><p>'+ (s.count>1?(q.bonds.length?'Reubicar las juntas de pegado.':'Distancia mínima en planta del pegado a la ranura '+mm(s.margin)+'.')+' Se ensayan orientaciones cada 1° con reservas de 15 mm.':'Una sola tira.')+' No se ha comprobado que existan sobrantes aptos.</p>'
  $('List').innerHTML='<table><tr><th>Barra</th><th>Planta</th><th>Inclin.</th><th>Fondo mm</th></tr>'+r.ports.map(f=>'<tr><td>'+f.arm.id+'</td><td>'+ang(f.a)+'</td><td>'+ang(f.arm.tilt)+'</td><td>'+F(f.shallow,1)+'–'+F(f.deep,1)+'</td></tr>').join('')+'</table><p>Cuello redondeado '+mm(r.male.throat)+' · cabeza '+mm(r.male.head)+' · enganche lateral '+mm(r.grip)+'. Juego transversal en flancos '+mm(q.lateral)+'.</p><p>Con ±0.2 mm por pieza, el juego nominal por lado puede bajar a '+mm(q.clearance)+'. '+(q.clearance<=0?'Puede trabarse.':'Comprobar holgura máxima con una probeta.')+'</p>'
  try{
   hub=hubSolids(r)
   const v=volume(r,hub,q)
   $('CNC').insertAdjacentHTML('afterbegin','<p><b>Aprovechamiento local · '+F(v.yieldPct,1)+' %</b><br>'+F(v.net,3)+' L en el núcleo de '+F(v.gross,3)+' L de madera. Quedan '+F(v.removal,3)+' L entre recortes y viruta sin destino. Cero desperdicio pendiente.</p>')
   $('View').hidden=false;$('Save').disabled=false;draw()
  }catch(e){error(e)}
 }
 function calculate(){
  all=null;r=null;audit.cancel()
  $('Whole').textContent=$('Shape').value==='round'?'Zome completo':'Ir al zome circular'
  try{all=survey(book,{shape:$('Shape').value,...Object.fromEntries(inputs.map(([name])=>[name,$(name).valueAsNumber]))});select()}
  catch(e){
   for(const key of ['Table','Stock','List','CNC','Readout'])$(key).textContent=''
   error(e)
  }
 }
 function reset(profile={}){
  for(const [name] of inputs)$(name).value=profile[name]??(name==='gap'?cam.gap:hubDefaults[name])
  calculate()
 }
 function open(opts={}){
  const state=info();book=state.book;cam=state.cam
  $('Shape').value=(opts.round??state.withHubs)?'round':'polygon'
  $('Tests').open=!!opts.audit
  const nodes=book.nodes.filter(n=>n.arms.length)
  $('Node').innerHTML=nodes.map(n=>'<option value="'+n.k+'">'+id(n.k)+' · '+n.arms.length+' barras'+(n.k===book.cfg.m?' · base':n.k===book.cfg.top&&n.k?' · óculo':'')+'</option>').join('')
  $('Node').value=nodes.find(n=>n.k===(['detail','foot','rim','crown'].includes(state.mode)?state.k:4))?.k??nodes[Math.floor(nodes.length/2)].k
  $('Rev').textContent=book.cfg.n+' lados · '+book.cfg.w+' × '+book.cfg.t+ ' mm · sin vanos'
  mode='hub';$('Slide').value=72
  dialog.showModal();dialog.querySelector('.ariLayout').scrollTop=0;$('Options').scrollTop=0
  view??=seatView($('View'));reset($('Shape').value==='round'?state.hubProfile:{}) ;view.home()
  if(opts.audit)audit.run(true)
 }
 $('Shape').onchange=calculate
 $('Whole').onclick=()=>{
  const profile=$('Shape').value==='round'?r?.p:null
  if($('Shape').value==='round'&&!profile){$('Result').textContent='Corrige las medidas del núcleo antes de aplicarlas.';return}
  dialog.close();whole(profile)
 }
 $('Node').onchange=select
 $('Table').onclick=e=>{if(e.target.dataset.level){$('Node').value=e.target.dataset.level;select()}}
 $('Modes').onclick=e=>{if(e.target.dataset.hub){mode=e.target.dataset.hub;draw()}}
 for(const [name] of inputs)$(name).oninput=calculate
 $('Play').onclick=()=>{$('Slide').value=0;draw()}
 $('Split').onclick=()=>{$('Slide').value=100;draw()}
 $('Slide').oninput=draw
 $('Home').onclick=()=>view.home();$('Plus').onclick=()=>view.scale(1.25);$('Minus').onclick=()=>view.scale(.8)
 $('Close').onclick=()=>dialog.close()
 dialog.onclose=()=>{if(!dialog.open){audit.cancel();view?.set(null)}}
 $('Reset').onclick=reset
 $('Save').onclick=()=>{if(hub)save('Estudio-nucleo-'+r.p.shape+'-'+id(r.k)+'.zip',zip(hubFiles(r,hub,cam,all)))}
 $('Open').onclick=open;$('Cam').onclick=open
 return open
}
