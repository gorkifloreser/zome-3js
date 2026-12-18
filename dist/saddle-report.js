import {pairOptions,pairView,assembled,faceSurvey} from './common-axis.js'
import {F} from './cam-core.js'
import {testSaddle,sampleView,saddleSpec} from './saddle.js'
import {csv,table} from './cam-report.js'
import {zip,stlFrom} from './workshop.js'
const mm=x=>F(x,5)
const $=id=>document.getElementById(id)
function findings(r,o){
 const {H,M,par:p,history,pair}=r
 const tests=r.checks.filter(q=>q.ok).length
 const tested=H.N+M.N,passed=tested-H.out-M.out
 const pct=passed===tested?'100':F(Math.floor(10000*passed/tested)/100,2)
 const ok=r.checks.every(x=>x.ok)
 const ang=p.unit==='deg',totalA=H.angles.length+M.angles.length
 const bound=Math.max(H.range.worst,M.range.worst)
 return `<div class="${ok?'xyzReport':'camStop'}"><strong>${ok?'Perfil y controles geométricos dentro del objetivo':'Sin validar · revisa los controles de la probeta'}</strong>
 <p>${passed} / ${tested} muestras dentro de ±${p.limit} mm · ${pct} % del perfil en Z. ${ang?(totalA-H.badAngles-M.badAngles)+' / '+totalA+' ángulos dentro de ±'+p.tol+'°.':''}</p>
 <p>${tests} de ${r.checks.length} comprobaciones. El porcentaje solo mide el perfil nominal simulado. Faltan mediciones físicas. El nudo múltiple y la producción siguen bloqueados.</p></div>
 <h3>Tu tolerancia · ±${p.tol}${ang?'°':' mm'}</h3>
 <p>Rampa de ${mm(p.run)} mm. Pendientes máximas del cajeado y del resalte de ${mm(p.angle)}° y ${mm(Math.atan(Math.PI*p.h/(2*p.run))*180/Math.PI)}°. ${p.fixed?'Se conservó la holgura elegida.':'La holgura se optimizó solo para esta probeta.'}</p>
 ${table(['Perfil','Error Z máx.','Cota Z mm','Error angular','Q inicial mm','Cota angular'],[H,M].map(a=>[a.kind,mm(a.worst)+' mm',mm(a.range.worst),mm(a.angular)+'°',mm(a.angleAt),mm(a.boundAngle)+'°']))}
 <p>La cota incluye lo que puede pasar entre muestras. ${!H.verified||!M.verified?'El barrido no demuestra el límite pedido. Se deja como estudio. ':''}Con ±0.20 mm adicionales de máquina por cara, la cota en Z sube a ${mm(bound+.2)} mm. ${ang?'La cota angular sube a '+mm(2*(bound+.2)/p.span*180/Math.PI)+'° en 5 mm. ':''}Mide el retazo antes de extrapolar al lote.</p>
 ${ok?'':'<ul class="camStop">'+r.checks.filter(q=>!q.ok).map(q=>'<li>'+q.text+'</li>').join('')+'</ul>'}
 <h3>Línea compartida · ${p.angle3?F(p.angle3,4)+'° de cruce':'paralelos'}</h3>
 ${r.selected?`<p>${r.selected.id} · H ${r.selected.a} + M ${r.selected.b}. Sus caras de referencia difieren ${F(r.selected.off,4)}°. La alternativa requiere reorientar las secciones ${F(r.selected.turns[0],3)}° y ${F(r.selected.turns[1],3)}° alrededor de sus ejes para enfrentar las caras. ${r.selected.reverse?'La referencia longitudinal de M apunta en sentido inverso respecto al nudo. Se conserva la identidad de cada barra.':''}</p>
 <p>Dirección común en el espacio · (${r.selected.axis.map(mm).join(', ')}). Direcciones de la recta en las dos caras XY · ${r.selected.heading.map(x=>F(x,4)+'°').join(' y ')} respecto a +X. Error de reconstrucción en ${p.w} mm · ${r.selected.error.toExponential(2)} mm. Se comprueba la línea de diseño sin considerar los errores de la máquina.</p>`:''}
 <p>En mesa, cada pieza se coloca con su cara A arriba. Las pasadas rectas se desvían ${mm(p.delta)}° de la transversal y el husillo permanece vertical. Se programan en el plano XY. El perfil se mide en Q, perpendicular a la línea, desde el extremo de la proyección. Los avances se prolongan 5 mm sobre la reserva al salir por una punta.</p>
 <p class="camStop">Propuesta fuera del zome. Los ejes de los retazos quedan a ${mm(p.t-p.h)} mm de distancia normal. Para llevarlos al mismo plano por media madera se necesitarían ${mm(p.t/2)} mm por cara. ${p.t>44?'Rebasa el límite de 22 mm.':'Revisar la geometría, las paredes y las trayectorias.'} La trayectoria de las dos caras no comprueba la retención ni el encuentro completo.</p>
 <p>Sección rectangular bruta restante en el cajeado · ${mm(p.w*(p.t-p.h-p.seat))} mm² (${F(100*(p.t-p.h-p.seat)/p.t,1)} %). Para igual ancho y flexión sobre ese canto, la relación de módulos resistentes de secciones rectangulares es ${F(100*((p.t-p.h-p.seat)/p.t)**2,1)} %. Es un indicador geométrico conservador sin concentración de esfuerzos. No expresa capacidad de carga.</p>
 ${r.survey?`<h3>Una sola cara en los dos extremos</h3><p>Se revisaron ${r.survey.count} pares no paralelos de tu modelo. En ${r.survey.valid} de ${r.survey.total} barras existe al menos una pareja de encuentros con planos compatibles dentro de tu límite. Quedan ${r.survey.total-r.survey.valid-r.survey.missing} fuera y ${r.survey.missing} sin par evaluable. El CSV identifica cada barra.</p><p>Se fija el primer plano y se busca la menor diferencia angular θ con un plano en el otro extremo. Se mide el desvío a media anchura como (ancho/2) × sen θ. Es una condición local optimista. No verifica que las elecciones de vecinos sean simultáneas, que haya contacto útil o que el conjunto cierre.</p>`:''}
 <details><summary>Cómo se obtiene la recta sin perforar la unión</summary><p>Con ejes unitarios u y v saliendo del nudo, elige el signo de v para usar el ángulo agudo. La normal N es el producto cruz normalizado de ambas direcciones. Q es la bisectriz normalizada de u y v con ese signo. La dirección de las pasadas es N × Q. Cada pieza recibe la proyección de la misma recta en su propio sistema XY. Al enfrentar las piezas se invierte la normal de M. Para 0° se usa el eje transversal. El ángulo en planta es independiente de la inclinación del filo.</p>
 <p>En un nudo múltiple, un solo polín puede necesitar dos orientaciones distintas de la cara de trabajo en sus extremos. Antes de integrarlo hace falta comprobar el resto de los encuentros, el orden de inserción, el apoyo, la extracción y la solicitación de la madera perpendicular a la veta.</p></details>
 <h3>Ensayo de asiento transversal</h3><p>Dos retazos de ${p.body} × ${p.w} × ${p.t} mm más ${o.ear} mm por punta. Una cara A en cada uno. Se enfrenta el resalte al hueco tras el fresado. Quedan dos hombros de apoyo. Esta pareja permite deslizamiento lateral y separación normal. Por sí sola no retiene la cubierta frente a succión.</p>
 <p>Resalte de ${F(p.h)} mm, plano de ${F(2*p.c)} mm y rampas de ${p.run} mm. Cajeado de ${F(p.h+p.seat)} mm. Radio de curvatura mínimo teórico ${F(r.radius,3)} mm.</p>
 ${table(['Prueba','Paso mm','Holgura por lado','Error máx. mm','Fuera de ±'+p.limit,'Elevación por desfase mm','Cota Z mm','Error angular','Tol. perfil'],history.map((a,i)=>[i+1+' · '+(a.finish?'Acabado':'Desbaste'),F(a.pitch),F(a.gap),mm(a.worst),a.out,mm(a.seatLoss),mm(a.bound),mm(a.angular)+'°',a.verified?'Sí':'Revisar']))}
 <p>Juego en Q con ±0.20 mm por eje en cada mitad · ${F(r.fit.low)} a ${F(r.fit.high)} mm. El ajuste pertenece solo al ensayo. Conservamos la holgura global.</p>
 <p>El encaje 3D muestra el primer contacto del perfil muestreado. El relieve del acabado separa las caras hasta ${mm(Math.max(0,-pair.nominal))} mm en posición nominal. Para medirlo, compara ambos perfiles en el mismo valor Q.</p>
 <p>Con desplazamientos hasta ±${mm(pair.dxLimit)} mm en Q (redondeo hacia arriba desde ±${mm(p.offset)} mm), el asiento necesita hasta ${mm(pair.seatLoss)} mm de separación adicional en el barrido. Con el peor error adicional en Z de ambas caras, el desajuste puede alcanzar ${mm(pair.adverseLift)} mm. No se garantiza cierre al ras.</p>
 ${table(['Retazo','Sobra mm³','Sobrecorte mm³','Δ máx. mm','Q mm','Pasadas','Min'],[H,M].map(a=>[a.kind,mm(a.left),mm(a.over),mm(a.worst),mm(a.at),a.time.count,F(a.time.time)]))}
 <details><summary>Ver comprobaciones y datos pendientes</summary><ul>${r.checks.map(q=>'<li>'+(q.ok?'✓ ':'Revisar · ')+q.text+'</li>').join('')}</ul><h4>Falta validar</h4><ul>${[...r.wait,...H.bad,...M.bad].map(s=>'<li>'+s+'</li>').join('')}</ul>
 <p>Desbaste por niveles de hasta 3 mm con 46315-K. Acabado esférico con Little B Jenny, semiángulo usado ${F(o.cone)}°. Pasadas rectas en XY desde el exterior, sin volteo. No se usan otras fresas. Tiempo en minutos por suma de distancias en mm divididas entre avances en mm/min. H · ${H.time.formula}. M · ${M.time.formula}. Sin avance medido se deja pendiente.</p>
 <p>Perfil constante a lo largo de la línea común. Barrido de flauta y cono, muestreado cada ${F(H.dx)} mm en Q, incertidumbre de ubicación ±${F(H.dx/2)} mm. Rayos independientes sobre la malla cada 0.5 mm como máximo. Además, cada intervalo de 0.01 mm acota el perfil continuo usando los extremos del objetivo y los radios mínimo y máximo de cada pasada. Para ángulos se mide la secante sobre 5 mm horizontales, sin confundirla con el ángulo de la fresa. Su cota de error en radianes es 2 veces la cota en Z entre 5 mm. El límite general de ±0.20 mm se mantiene aunque se elija una tolerancia mayor. Las cotas representan el barrido matemático ideal. Sin flexión, humedad, holgura del husillo o astillado. Archivos de estudio sin código G.</p><p>Fichas de referencia · <a href="https://toolstoday.com/v-13780-46315-k.html" rel="noopener" target="_blank">46315-K</a> · <a href="https://www.cadencemfgdesign.com/product-page/8676309-lb-the-little-b" rel="noopener" target="_blank">Little B Jenny</a> · <a href="https://twotrees3d.com/collections/cnc-router-for-woodworking/products/99-new-twotrees-ttc6050-cnc-router-machine-final-sale-with-warranty" rel="noopener" target="_blank">TTC6050</a> · <a href="https://twotrees3d.com/collections/4-axis-cnc-router/products/twotrees-ttc450-ultra-cnc-router-machine-4th-axis-end-mills" rel="noopener" target="_blank">TTC450 Ultra</a>.</p></details>`
}
function download(r,o){
 const files={'estudio.html':'<!doctype html><meta charset="utf-8"><title>Asiento · estudio</title><style>body{max-width:890px;font:16px/1.55 system-ui;margin:4% auto}td,th{padding:4px 10px;border-bottom:1px solid #dedede}strong{color:#12635f}</style><h1>Probeta de una cara · sin liberar</h1>'+findings(r,o),
 'parametros.json':JSON.stringify({ensayo:r.par,pareja:r.selected,maquina:o,pruebas:r.history},null,2)}
 if(r.survey)files['dos-extremos.csv']=csv([['barra','E1','E2','vecino_E1','vecino_E2','giro_min_grados','desvio_borde_mm','plano'],...r.survey.rows])
 for(const a of [r.H,r.M]){
  if(r.selected)files[a.kind+'-en-pareja.stl']=stlFrom([{arr:assembled(a.arr,r.selected,r.par,a.kind==='M',Math.max(0,-r.pair.nominal))}])
  files[a.kind+'-objetivo.stl']=stlFrom([{arr:a.target}])
  files[a.kind+'-simulado.stl']=stlFrom([{arr:a.arr}])
  files[a.kind+'-angulos.csv']=csv([['Q_inicial_mm','objetivo_grados','simulado_grados','error_grados'],...a.angles.map(row=>row.map(mm))])
  files[a.kind+'-perfil.csv']=csv([['q_mm','objetivo_mm','retirado_mm','restante_menos_objetivo_mm'],...Array.from(a.actual,(d,i)=>[mm(i*a.dx),mm(a.ideal[i]),mm(d),mm(a.ideal[i]-d)])])
 }
 return zip(files)
}
const storage='cad.asiento.14'
export function runSaddle(o,book,show,save){
 const c=book.cfg
 const pairs=pairOptions(book),nodes=[...new Set(pairs.map(p=>p.id))].sort()
 const example=pairs.find(p=>/^V[PV]/.test(p.a)||/^V[PV]/.test(p.b))||pairs.find(p=>p.id==='N'+String(c.m).padStart(2,'0')+'-01')||pairs[0]
 const option=(v,text)=>'<option value="'+v+'">'+text+'</option>' 
 const host=$('camVisualTag')
 host.innerHTML=`<h3>Muesca abierta · ensayo independiente</h3>
 <div class="camFields"><label>Nudo 3D<select id="sNode">${nodes.map(x=>option(x,x)).join('')}${option('manual','Otro ángulo')}</select></label><label id="sNames">Polines H y M<select id="sPair"></select></label><label>Cruce en grados<input id="sCross" type="number" step="any" min="0" max="180"></label></div>
 <small>Se toma el ángulo del modelo para dos retazos independientes. Se conserva el zome original. Para la prueba recta usa Otro ángulo y escribe 0°.</small>
 <div class="camFields" id="limits14">
 <label>Definir rampa por<select id="sSize"><option value="mm">Longitud · mm</option><option value="deg">Pendiente máx. · °</option></select></label>
 <label><span id="sLabel">Largo · mm</span><input type="number" id="sValue" step="any" min="0" required></label>
 <label>Controlar error de<select id="sUnit"><option value="mm">Perfil · mm</option><option value="deg">Ángulo · °</option></select></label>
 <label><span id="sTolLabel">Tolerancia ± mm</span><input type="number" id="sTol" step="any" min="0" required></label>
 </div>
 <small>El ángulo define la pendiente máxima del cajeado curvo respecto a la cara superior. El error angular se evalúa sobre 5 mm de recorrido. Se conserva el límite de ±0.20 mm en Z.</small>
 <div class="camBar"><label><input type="checkbox" id="sFixed"> Fijar holgura del taller (${o.gap} mm por lado)</label>
 <button class="primary" id="sRun">Simular con mis límites</button><button id="sReset">Restablecer</button></div>
 <div role="status" id="sState"></div><div id="sChoose" class="camBar"></div>`
 let r
 function setPair(){
  const n=$('sNode').value,custom=n==='manual'
  $('sNames').hidden=custom;$('sCross').readOnly=!custom
  $('sPair').innerHTML=pairs.map((p,i)=>p.id===n?option(i,p.a+' / '+p.b):'').join('')
  if(example?.id===n)$('sPair').value=pairs.indexOf(example)
  $('sCross').value=custom?0:pairs[+$('sPair').value].angle
 }
 $('sNode').value=example?.id||'manual';setPair()
 function clear(){
   r=null;show(null);$('sChoose').innerHTML=$('camDetails').innerHTML=''
 }
 function choose(a){
  $('sChoose').innerHTML='<button id="testPocket">H · Cajeado</button><button id="testLand">M · Resalte</button><button id="testPair">Ver encaje</button><button id="testFiles">Estudio STL y CSV</button>'
  $('camDetails').innerHTML=findings(r,o)
  $('testPocket').classList.toggle('on',a===r.H);$('testLand').classList.toggle('on',a===r.M)
  $('testPocket').onclick=()=>choose(r.H);$('testLand').onclick=()=>choose(r.M)
  $('testFiles').onclick=()=>save('Asiento-de-estudio.zip',download(r,o))
  $('testPair').onclick=()=>choose(null);$('testPair').classList.toggle('on',!a)
  show(a?sampleView(a,r.par):pairView(r))
 }
 const read=()=>({size:$('sSize').value,unit:$('sUnit').value,value:$('sValue').valueAsNumber,tol:$('sTol').valueAsNumber,fixed:$('sFixed').checked})
 const labels=()=>{
  $('sLabel').textContent=$('sSize').value==='mm'?'Largo · mm':'Pendiente · °'
  $('sTolLabel').textContent='Tolerancia ± '+($('sUnit').value==='mm'?'mm':'°')
 }
 const note=$('sState')
 function run(){
  clear()
  try{
   const q=read()
   if($('sCross').value==='')throw Error('Escribe un ángulo de cruce.')
   r=testSaddle(o,c.w,c.t,{...q,cross:$('sCross').valueAsNumber})
   r.selected=$('sNode').value==='manual'?null:pairs[+$('sPair').value]
   r.survey=faceSurvey(book,pairs,r.par)
   const ok=r.checks.every(x=>x.ok)
   note.className=ok?'xyzReport':'camStop'
   note.textContent=(ok?'Dentro del objetivo geométrico':'Revisar · fuera del objetivo o sin demostrar')+' · '+r.history.length+' pruebas · rampa '+mm(r.par.run)+' mm · pendiente '+mm(r.par.angle)+'° · paso final '+r.step+' mm · juego '+r.par.gap+' mm/lado. Desfase de ejes de '+mm(r.par.t-r.par.h)+' mm. Una cara en ambos extremos · '+r.survey.valid+'/'+r.survey.total+' compatibles por plano. Sin autorización estructural.'
   choose(null)
   try{localStorage.setItem(storage,JSON.stringify(q))}catch{}
  }catch(e){note.className='camStop';note.textContent=e.message}
 }
 function load(q){
  $('sSize').value=q?.size==='deg'?'deg':'mm';$('sUnit').value=q?.unit==='deg'?'deg':'mm'
  $('sValue').value=q?.value??Math.ceil(Math.PI*Math.sqrt((Math.min(12,o.tail-.6)+.6)*5/2))
  $('sTol').value=q?.tol??.2;$('sFixed').checked=!!q?.fixed;labels();run()
 }
 function change(e){
  clear()
  const q=read()
  if(e.target.id==='sSize'&&q.value>0){
    const D=Math.PI*(Math.min(12,o.tail-.6)+.6)/2
    $('sValue').value=F(q.size==='deg'?Math.atan(D/q.value)*180/Math.PI:D/Math.tan(q.value*Math.PI/180),8)
  }
  if(e.target.id==='sUnit')$('sTol').value=''
  labels()
  note.className='camStop'
  try{const p=saddleSpec(o,read());note.textContent='Rampa de '+mm(p.run)+' mm · '+mm(p.angle)+'°. Pulsa Simular para comprobar tus límites.'}
  catch(e){note.textContent=e.message}
 }
 $('sNode').onchange=e=>{setPair();change(e)}
 $('sPair').onchange=e=>{$('sCross').value=pairs[+$('sPair').value].angle;change(e)}
 $('sCross').oninput=change
 $('limits14').oninput=change;$('sFixed').onchange=change
 $('sRun').onclick=run;$('sReset').onclick=()=>load(null)
 let q
 try{q=JSON.parse(localStorage.getItem(storage))}catch{}
 load(q);host.scrollIntoView({block:'start'})
}
