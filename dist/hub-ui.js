import {controls,installAudit} from './hub-report.js'
import {hubAt,partsFor,connections} from './strut.js'
import {Vector3} from './three.js'
import {roundDefaults,survey,review,hubSolids} from './hub.js'
import {seatView} from './ari-view.js'
import {perpendicularSeat} from './perpendicular.js'
import {perpendicularCncPlan} from './cnc-joint.js'
import {stlFrom,zip} from './workshop.js'
import {F} from './cam-core.js'
const mm=x=>F(x,2)+' mm'
const ang=x=>F(x*180/Math.PI,2)+'°'
const csv=rows=>'\ufeff'+rows.map(row=>row.map(x=>'\"'+String(x).replaceAll('\"','\"\"')+'\"').join(',')).join('\r\n')
const id=k=>k?'N'+String(k).padStart(2,'0'):'Cima'
const modes=[['hub','Barras completas'],['hubPerp','Asiento perpendicular'],['hubDiscs','Discos perpendiculares'],['hubCore','Solo núcleo'],['hubPlan','Planta'],['hubBlank','Retazo']]
const inputs=[['pocket','Vaciado Z · mm',10,12.7],['depth','Entrada radial XY · mm',12,28],['neck','Cuello teórico · mm',10,42],['flare','Ángulo en planta · °',8,22],['gap','Juego nominal · mm',0,1.5]]
const body=`
<div class="ariTop"><div><div class="ariOver">CADUAÑO &nbsp; / &nbsp; NUDO EXPERIMENTAL</div><h2>Núcleo de madera</h2></div><button id="hubClose">Cerrar</button></div>
<div class="ariLayout">
<div id="hubDisplay">
<div id="hubModes"><button id="hubWhole">Zome completo</button>${modes.map(([v,n])=>'<button data-hub="'+v+'">'+n+'</button>').join('')}</div>
<div class="ariStage">
<div id="hubLegend"></div>
<canvas id="hubView" aria-label="Núcleo con alojamientos y barras completas. Arrastra para girar."></canvas>
<div class="ariZoom"><button id="hubPlus" aria-label="Acercar">+</button><button id="hubMinus" aria-label="Alejar">−</button><button id="hubHome" aria-label="Restablecer vista">⟲</button></div>
<div id="hubCaption"></div></div>
<div id="hubMovement">
<label id="hubMoveLabel" for="hubSlide">Separar todas las barras <output id="hubValue"></output></label>
<input type="range" id="hubSlide" min="0" max="100" step="1" value="72">
<div><button id="hubPlay">Encajar</button><button id="hubSplit">Separar</button></div>
</div>
<div id="hubReadout"></div>
</div>
<div id="hubOptions">
<div class="ariOver" id="hubRev"></div>

<label>Nudo de la retícula<select id="hubNode"></select></label>
<div id="hubPerpPick" hidden><label>Barra / puerto del nudo<select id="hubPerpArm"></select></label><div id="hubPerpInfo" role="status"></div></div>
<div class="hubStock" id="hubStock"></div>
<div id="hubResult" role="status"></div>
${controls}
<details open><summary>Comparar niveles</summary><div id="hubTable"></div>
<p>El tramo es la menor distancia entre hombros al usar núcleos en ambos extremos. Un valor negativo indica solape. Cada diámetro coincide con el ancho medido de la madera. Un guion indica que falta resolver el nudo. Todas las cotas de la tabla están en mm.</p></details>
<details><summary>Ajustar la muesca</summary><div class="ariTwin">${inputs.map(([name,n,l,u])=>'<label>'+n+'<input id="hub'+name+'" type="number" min="'+l+'" max="'+u+'" step="any" required></label>').join('')}</div><p>Estudio independiente de los ajustes de producción. El ángulo abre el perfil visto de frente. Los costados son verticales.</p><button id="hubReset">Restablecer</button></details>
<details><summary>Tres ejes y material</summary><div id="hubCNC"></div></details>
<details><summary>Ángulos y entrada por barra</summary><div id="hubList"></div></details>
<details><summary>Qué falta para construir</summary><p>El modo Discos perpendiculares es una referencia visual: disco morado para el hub y disco verde para el extremo del strut, con planos a 90° y una intersección compartida. No representa el volumen final ni un encastre fabricable.</p><p>El modo Asiento perpendicular muestra una sola conexión del nudo por vez: la cara de apoyo del hub queda a 90° del eje real de la barra seleccionada. La probeta se rota al marco local del nudo, sin cambiar la retícula. No representa todavía un cuerpo de hub con todas sus entradas simultáneas.</p><p>Se prueban los ejes de la retícula sin aberturas. Las barras se muestran enteras, con fondos ajustados al giro de ambos apoyos. Los cortes se simulan por extremo. Falta validar la trayectoria de inserción, el cierre del último nudo y la estabilidad del conjunto.</p>
<p>Las colas se insertan desde el exterior. La forma ensanchada limita la salida radial ideal, pero la cara abierta permite levantamiento. Falta resolver la retención, los esfuerzos de succión, cortante y rajado, el sentido de la fibra, la humedad y el adhesivo para madera tratada. Se necesita cálculo y ensayo de un nudo a escala real.</p></details>
<button id="hubSave">Descargar estudio · STL y datos</button>
<div class="ariNote">La retícula conserva sus vértices y cambia el despiece. Sin código G ni autorización de corte u obra.</div>
</div></div>`
function volume(r,hub,q){
 const gross=q.length*q.width*r.t/1e6,net=hub.audit[0].volume/1e6
 return {gross,net,removal:gross-net,yieldPct:100*net/gross}
}
// Display and download rigid, two-ended bars in the same local node frame.
export function assembledHub(r,links,n){
 const hub=hubSolids(r),inverse=hubAt(r,n).invert(),point=new Vector3()
 const blocked=[],tails=[]
 for(const {f} of hub.tails){
  const entry=links.at(r.k,f.arm),{edge,bar}=entry
  if(!bar.ok){blocked.push([edge.id,bar.error]);continue}
  const matrix=inverse.clone().multiply(entry.matrix)
  const source=bar.surface.arr,arr=new Float64Array(source.length)
  for(let i=0;i<arr.length;i+=3)point.fromArray(source,i).applyMatrix4(matrix).toArray(arr,i)
  tails.push({arr,f,code:edge.id,span:bar.span})
 }
 return {...hub,full:true,tails,blocked}
}
export function hubFiles(r,hub,cam,all){
 const control=review(r,cam),count=r.stock.count,width=r.w*count,pad=r.stock.pad??15
 const base=r.stock.y-width/2,length=control.length
 const stripRows=[['Nudo','Tira','Largo_mm','Ancho_mm','Espesor_mm','Orientacion_deg','Borde_inferior_mm','Borde_superior_mm','Centro_mm','Junta_despues_mm','Reserva_extremo_mm']]
 const strips=Array.from({length:count},(_,i)=>{
  const lo=base+i*r.w,hi=lo+r.w,center=(lo+hi)/2,joint=i<count-1?hi:null
  stripRows.push([id(r.k),i+1,length,r.w,r.t,F(r.stock.a*180/Math.PI,2),F(lo,2),F(hi,2),F(center,2),joint==null?'':F(joint,2),pad])
  return {index:i+1,length,width:r.w,thickness:r.t,edgeLow:lo,edgeHigh:hi,center,jointAfter:joint}
 })
 const files={'nucleo.stl':stlFrom([{arr:hub.arr}])}
 for(const x of hub.tails)files[(hub.full?'barra-'+x.code+'-':'extremo-')+x.f.arm.id+'.stl']=stlFrom([{arr:x.arr}])
 files['tiras-nucleo.csv']=csv(stripRows)
 files['estudio.json']=JSON.stringify({omitidas:hub.blocked,largos:hub.full?hub.tails.map(x=>[x.code,x.span]):undefined,circunferencia:r.round?2*Math.PI*r.R:null,blankLaminado:{count,length,width,thickness:r.t,pad,orientationDeg:F(r.stock.a*180/Math.PI,2),bonds:control.bonds,strips},uso:hub.full?'Barras completas y núcleo laminado de estudio en posición local. Sin validación CAM o estructural. Z exterior.':'Probeta digital. Sin validación CAM ni estructural. Muestras parciales en posición local. Z exterior.',unidades:'mm y grados, salvo a en radianes',nudo:id(r.k),diametro:r.round?2*r.R:null,flecha:r.round?.sag,seccion:[r.w,r.t],parametros:r.p,bruto:r.stock,litros:volume(r,hub,control),control,caras:r.ports.map(f=>({barra:f.arm.id,azimut:ang(f.a),inclinacion:ang(f.arm.tilt),vaciadoMin:f.shallow,vaciadoMax:f.deep})),barras:all.bars},null,2)
 files['niveles.csv']=['Nudo,Barras,Ancho_min_mm,Retazos,Largo_retazo_mm,Tramo_min_mm,Giro_max_grados',...all.cases.map(x=>[id(x.k),x.ports.length,x.blank.caliper,x.stock.count,review(x,cam).length,x.space,x.roll].join(','))].join('\r\n')
 return files
}
export function installHub(info,save,whole){
 const $=suffix=>document.getElementById('hub'+suffix)
 const dialog=document.createElement('dialog')
 dialog.id='hubLab';dialog.setAttribute('aria-label','Núcleo de madera');dialog.innerHTML=body;document.body.append(dialog)
 let mode='hub',book,cam,view,r,hub,all,links,perpendicular,perpendicularPlan,perpendicularArm,baseReadout=''
 const audit=installAudit(()=>({book,cam,r:all?r:null}),save)
 function draw(){
  for(const b of $('Modes').children){if(!b.dataset.hub)continue;const on=b.dataset.hub===mode;b.classList.toggle('picked',on);b.setAttribute('aria-pressed',String(on))}
  const sep=+$('Slide').value,blank=mode==='hubBlank',core=mode==='hubCore',perp=mode==='hubPerp',discs=mode==='hubDiscs'
  $('PerpPick').hidden=!perp
  $('Movement').hidden=blank||core||discs
  $('MoveLabel').firstChild.textContent=perp?'Separar strut del asiento ':'Separar todas las barras '
  $('Value').textContent=sep+' %'
  if(perp){
   if(!perpendicular){view.set(null);$('View').hidden=true;$('Save').disabled=true;return}
   $('View').hidden=false
   $('Legend').innerHTML='<span>'+id(r.k)+' · Puerto '+perpendicular.joint.port+'</span><b>Hub / Strut · 90°</b>'
   $('Caption').textContent='Los ejes receiver / strut se cruzan a 90°. La boca del receptor mira a lo largo del eje del strut.'
   const m=perpendicular.marks,warnings=[]
   if(m.stockMargin<0)warnings.push('El macho rebasa la sección de madera.')
   if(m.wall<12)warnings.push('La pared residual es menor de 12 mm.')
   if(m.shoulder<10)warnings.push('El hombro es menor de 10 mm.')
   if(m.cut<0)warnings.push('La fresa Ø12.7 no cabe en el fondo de esta geometría.')
   if(m.low<0)warnings.push('La holgura puede trabarse con el error de ±0.2 mm por pieza.')
   if(m.capture<=0)warnings.push('La cabeza no tiene captura geométrica positiva.')
   $('Save').disabled=!perpendicularPlan?.geometryPass
   const failed=perpendicularPlan?.checks.filter(x=>!x.ok)||[]
   $('PerpInfo').innerHTML='<b>Unión receiver / strut: 90°</b><div>Puerto '+perpendicular.joint.port+' · inclinación real de la retícula '+ang(r.ports.find(x=>x.arm.id===perpendicularArm)?.arm.tilt??0)+'.</div><div>Error de ortogonalidad del marco: '+(Math.asin(perpendicular.frame.orthogonalityError)*1e6).toFixed(3)+' µrad · determinante '+perpendicular.frame.determinant.toFixed(6)+'.</div><div>Pared: '+mm(m.wall)+' · hombro: '+mm(m.shoulder)+' · captura geométrica: '+mm(m.capture)+'.</div><b>Puesta XYZ preliminar: '+(perpendicularPlan?.status??'SIN PLAN')+'</b>'+(failed.length?'<div><b>Bloqueos</b>'+failed.map(x=>'<p>'+x.label+' · '+x.detail+'</p>').join('')+'</div>':'<div>La geometría, sección y envolventes nominales caben en la propuesta XYZ; falta validar la herramienta en CAM.</div>')+'<small>La compatibilidad geométrica no sustituye CAM de herramienta/tuerca/prensas ni prueba física. Una conexión aislada, no un hub multipuerto completo.</small>'
   $('Readout').innerHTML=[[ '90°','Cara hub / eje strut'],[mm(perpendicular.marks.wall),'Pared del receptor'],[mm(perpendicular.marks.capture),'Captura geométrica'],[ang(r.ports.find(x=>x.arm.id===perpendicularArm)?.arm.tilt??0),'Inclinación Zome real']].map(([v,n])=>'<div><strong>'+v+'</strong>'+n+'</div>').join('')
   view.set({mode:'pair',r:perpendicular,sep,separationVector:perpendicular.frame.axis})
   return
  }
  if(discs){
   $('View').hidden=false;$('Save').disabled=true
   $('Legend').innerHTML='<span style="--swatch:#b64bb2">Hub · disco morado</span><b>Strut · disco verde</b>'
   $('Caption').textContent='Referencia conceptual: dos discos circulares perpendiculares que comparten un eje de intersección. No es todavía la geometría mecanizable de la unión.'
   $('Readout').innerHTML=[['90°','Planos perpendiculares'],['Ø 90 mm','Diámetro ilustrativo de ambos discos'],['Conceptual','No exportable como pieza CNC']].map(([v,n])=>'<div><strong>'+v+'</strong>'+n+'</div>').join('')
   view.set({mode:'hubDiscs',r,hub,sep})
   return
  }
  $('Readout').innerHTML=baseReadout
  if(!hub){view.set(null);return}
  $('Legend').innerHTML=blank?'<b>Mismo polín</b><span>Contorno del vaciado</span>':'<span>'+id(r.k)+' · Núcleo</span>'+(core?'':'<b>'+hub.tails.length+' barras completas</b>')
  $('Caption').textContent=blank?'Un solo retazo. El contorno llega a los dos cantos.':core?'Entrada por la cara exterior · Arrastra para ver los fondos inclinados.':'Separación para inspección visual. El movimiento de montaje queda pendiente.'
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
  const currentArm=$('PerpArm').value
  $('PerpArm').innerHTML=r.ports.map(f=>'<option value="'+f.arm.id+'">'+f.arm.id+' · nivel '+f.arm.to+' · '+ang(f.arm.tilt)+'</option>').join('')
  perpendicularArm=r.ports.some(f=>f.arm.id===currentArm)?currentArm:r.ports[0]?.arm.id
  $('PerpArm').value=perpendicularArm??''
  buildPerpendicular()
  const q=review(r,cam),s=r.stock,p=r.p
  $('Table').innerHTML='<table><thead><tr><th>Nudo</th><th>Barras</th><th>Ancho</th><th>Tramo</th></tr></thead><tbody>'+all.cases.map(x=>'<tr class="'+(r===x?'current':'')+'"><td><button data-level="'+x.k+'">'+id(x.k)+'</button></td><td>'+x.ports.length+'</td><td>'+F(x.blank.caliper,1)+'</td><td class="'+(x.space<=0?'conflict':'')+'">'+(x.reason||x.support<.01?'—':F(x.space,1))+'</td></tr>').join('')+'</tbody></table>'
  $('Readout').innerHTML=[[F(r.smallest,2)+'°','Ángulo mín. en planta'],[mm(r.wall),'Fondo residual'],[mm(r.web),'Tabique mín. estimado'],[mm(r.space),'Tramo más corto']].map(([v,n])=>'<div><strong>'+v+'</strong>'+n+'</div>').join('');baseReadout=$('Readout').innerHTML
  $('Stock').innerHTML='<b>Núcleo Ø '+mm(2*r.R)+' × '+mm(r.t)+' de alto</b>Circunferencia '+mm(2*Math.PI*r.R)+' antes del vaciado. Blank de '+q.length+' × '+q.width+' × '+r.t+' mm, formado con '+r.stock.count+' tiras de polín de '+r.w+' mm. Conserva 15 mm de sujeción longitudinal; verifica el ancho útil y las líneas de pegado después de cepillar.'
  const extra=q.bonds.length?' La línea de pegado cruza '+q.bonds.join(', ')+'.':''
  $('Result').innerHTML='<b>'+(r.space<=0?'Solape de '+mm(-r.space):r.support<10||r.grip<=0?'Revisar encastre':'Estudio local · cierre pendiente')+'</b><div>'+(r.space<=0?'Conflicto en '+q.blocking.map(b=>b.code).join(', ')+'. Conservar el aro o estudiar un núcleo compartido.':(r.support<10?'Apoyo mínimo de '+mm(r.support)+'. ':'')+(r.grip<=0?'El ensanche no retiene la cola. ':'')+'La barra puede levantarse por la cara abierta. La diferencia angular entre apoyos llega a '+F(r.roll,2)+'°.')+extra+'</div>'
  $('CNC').innerHTML='<p>'+cam.tableX+' × '+cam.tableY+' mm de mesa. '+(q.fits?'El bloque cabe en planta.':'El bloque supera el área en ambas orientaciones.')+' Verificar prensas, puente, portaherramientas y registro.</p><p>Los arcos circulares del disco se discretizan con error de cuerda ≤ 0.005 mm. Vaciado por una cara hasta '+mm(p.pocket)+' con paredes verticales, fresa recta Ø6.35 y radio de proyecto 3.6 mm. El fondo inclinado requiere acabado 3D. Aquí no se usa la fresa con socavado de 14°.</p><p>'+(q.unreached?'Con dos caras a 22 mm faltan '+mm(q.unreached)+' para atravesar el grosor.':'El perfil exterior requiere dos caras registradas o un corte previo.')+' Las testas inclinadas de las barras necesitan otra verificación de acceso y sujeción. Sin simulación de trayectorias.</p><p>'+ (s.count>1?(q.bonds.length?'Reubicar las juntas de pegado.':'Distancia mínima en planta del pegado a la ranura '+mm(s.margin)+'.')+' Se ensayan orientaciones cada 1° con reservas de 15 mm.':'Una sola tira.')+' No se ha comprobado que existan sobrantes aptos.</p>'
  $('List').innerHTML='<table><tr><th>Barra</th><th>Ranura</th><th>Desfase</th><th>Inclin.</th><th>Fondo mm</th></tr>'+r.ports.map(f=>'<tr><td>'+f.arm.id+'</td><td>'+ang(f.a)+'</td><td>'+ang(f.delta)+'</td><td>'+ang(f.arm.tilt)+'</td><td>'+F(f.shallow,1)+'–'+F(f.deep,1)+'</td></tr>').join('')+'</table><p>Cuello redondeado '+mm(r.male.throat)+' · cabeza '+mm(r.male.head)+' · enganche lateral '+mm(r.grip)+'. Juego transversal en flancos '+mm(q.lateral)+'.</p><p>Con ±0.2 mm por pieza, el juego nominal por lado puede bajar a '+mm(q.clearance)+'. '+(q.clearance<=0?'Puede trabarse.':'Comprobar holgura máxima con una probeta.')+'</p>'
  try{
   hub=assembledHub(r,links,book.cfg.n)
   if(hub.blocked.length)$('Result').textContent+=' '+hub.blocked.length+' barras omitidas por conflicto geométrico. '+hub.blocked[0].join(' · ')
   const v=volume(r,hub,q)
   $('CNC').insertAdjacentHTML('afterbegin','<p><b>Aprovechamiento local · '+F(v.yieldPct,1)+' %</b><br>'+F(v.net,3)+' L en el núcleo de '+F(v.gross,3)+' L de madera. Quedan '+F(v.removal,3)+' L entre recortes y viruta sin destino. Cero desperdicio pendiente.</p>')
   $('View').hidden=false;$('Save').disabled=false;draw()
  }catch(e){error(e);if(mode==='hubPerp')draw()}
 }
 function buildPerpendicular(){
  const port=r?.ports.find(f=>f.arm.id===perpendicularArm)
  if(!port){perpendicular=null;$('PerpInfo').textContent='Este nudo no tiene un puerto seleccionable.';return}
  try{
   perpendicular=perpendicularSeat(r,port.arm,book.cfg.n)
   perpendicularPlan=perpendicularCncPlan(perpendicular,cam)
   $('PerpInfo').textContent='Probeta calculada · revisando las dos puestas XYZ.'
  }catch(e){perpendicular=null;perpendicularPlan=null;$('PerpInfo').textContent='No se pudo generar la probeta: '+e.message}
 }
 function calculate(){
  all=null;r=null;audit.cancel()
  try{all=survey(book,{shape:'round',...Object.fromEntries(inputs.map(([name])=>[name,$(name).valueAsNumber]))});links=connections(book,partsFor(book,all));select()}
  catch(e){
   for(const key of ['Table','Stock','List','CNC','Readout'])$(key).textContent=''
   error(e)
  }
 }
 function reset(profile={}){
  const defaults=roundDefaults(book.cfg.w)
  for(const [name] of inputs)$(name).value=(profile?.single?profile[name]:undefined)??(name==='gap'?cam.gap:defaults[name])
  calculate()
 }
 function open(opts={}){
  const state=info();book=state.book;cam=state.cam
  $('Tests').open=!!opts.audit
  const nodes=book.nodes.filter(n=>n.arms.length)
  $('Node').innerHTML=nodes.map(n=>'<option value="'+n.k+'">'+id(n.k)+' · '+n.arms.length+' barras'+(n.k===book.cfg.m?' · base':n.k===book.cfg.top&&n.k?' · óculo':'')+'</option>').join('')
  $('Node').value=nodes.find(n=>n.k===(['detail','foot','rim','crown'].includes(state.mode)?state.k:state.mode==='strut'?book.bars.find(b=>b.code===state.barView.family)?.a.k:4))?.k??nodes[Math.floor(nodes.length/2)].k
  $('Rev').textContent=book.cfg.n+' lados · '+book.cfg.w+' × '+book.cfg.t+ ' mm · sin vanos'
  mode='hub';$('Slide').value=72
  dialog.showModal();dialog.querySelector('.ariLayout').scrollTop=0;$('Options').scrollTop=0
  view??=seatView($('View'));reset(state.hubProfile) ;view.home()
  if(opts.audit)audit.run(true)
 }
 $('Whole').onclick=()=>{
  const profile=r?.p
  if(!profile){$('Result').textContent='Corrige las medidas del núcleo antes de aplicarlas.';return}
  dialog.close();whole(profile)
 }
 $('Node').onchange=select
 $('PerpArm').onchange=()=>{perpendicularArm=$('PerpArm').value;buildPerpendicular();if(mode==='hubPerp')draw()}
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
 $('Save').onclick=()=>{
  if(mode==='hubPerp'&&perpendicular&&perpendicularPlan?.geometryPass){
   const meta={uso:'Probeta local receiver/strut a 90°. No representa el hub multipuerto completo ni autoriza mecanizado.',unidades:'mm',nudo:id(r.k),barra:perpendicularArm,seccion:[r.w,r.t],anguloEntreEjes:90,inclinacionZome:r.ports.find(x=>x.arm.id===perpendicularArm)?.arm.tilt,marco:perpendicular.frame,medidas:perpendicular.marks}
   const setup=perpendicular.cncMeshes
   save('Estudio-perpendicular-'+id(r.k)+'-'+perpendicularArm+'.zip',zip({'hub-receptor-ensamble.stl':stlFrom([{arr:perpendicular.prismH}]),'strut-macho-ensamble.stl':stlFrom([{arr:perpendicular.prismM}]),'hub-receptor-3axis.stl':stlFrom([{arr:setup.receiver.arr}]),'strut-macho-3axis.stl':stlFrom([{arr:setup.strut.arr}]),'perpendicular.json':JSON.stringify(meta,null,2),'plan-cnc-3-ejes.json':JSON.stringify(perpendicularPlan,null,2),'LEEME.txt':'STL en mm. Los archivos 3axis se orientan con la cara de mecanizado hacia Z+. El receptor y el strut requieren puestas fijas separadas; las rotaciones indicadas son volteos manuales de 180°, nunca un cuarto eje. No contiene trayectorias ni código G. Verificar el modelo real de la fresa, tuerca, husillo, prensas, sujeción y material en CAM. No mecanizar ni construir sin probeta y revisión técnica.'}))
  }else if(hub)save('Estudio-nucleo-'+r.p.shape+'-'+id(r.k)+'.zip',zip(hubFiles(r,hub,cam,all)))
 }
 $('Open').onclick=open;$('Cam').onclick=open
 return open
}
