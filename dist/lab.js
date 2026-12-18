import {optimize} from './optimizer.js'
import {heightOf} from './precision.js'
import {machineStats,screen,frameScreen,readMachine,machines} from './cnc.js'
import {catalog3D,restrictions,instanceID,singleFile,assemblyGLB,exchangePack} from './exchange.js'
import {stressCases,stressCSV} from './effort.js'
import {scenario} from './workshop.js'
import {bedLimit} from './bed.js'
const $=id=>document.getElementById(id)
const bar=(headers,rows)=>'<table><thead><tr>'+headers.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.map(v=>'<tr>'+v.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
const fmt=(n,d=2)=>Number(n).toFixed(d),metres=n=>fmt(n/1000,5),money=c=>c===null?'Sin precio':(c/100).toLocaleString('es-MX',{style:'currency',currency:'MXN'})
const tile=(v,label)=>'<div><b>'+v+'</b>'+label+'</div>'
const setOptions=(id,opts,key)=>{$(id).innerHTML=opts.map(([v,s])=>'<option value="'+v+'">'+s+'</option>').join('');$(id).value=String(key)}
function installCAD(info,save,transport){
 $('cadClose').onclick=()=>$('cadDialog').close()
 $('cadOpen').onclick=()=>{
  const s=info(),issue=restrictions(s),tr=s.mode==='tri'
  $('cadDialog').showModal();$('cadDialog').scrollTop=0
  $('cadFields').hidden=!!issue
  $('cadMessage').textContent=''
  $('cadStatus').textContent=issue
  if(issue)return
  try{
   const parts=catalog3D(s),mp=readMachine(),rows=tr?frameScreen(s.models,s.config,mp):screen(s.book,mp),a=machineStats(rows)
   const cargo=bedLimit(s,transport.get())
   const note='CNC · '+a.flagged+' de '+a.ends+' extremos distintos con conflicto. '+(rows.some(r=>r.pending.some(v=>v!=='plantilla'))?'Datos de máquina incompletos. ':'')+(cargo.qty?cargo.qty+' piezas exceden el largo útil de la batea. ':'')+'Solo estudio. Cero desperdicio, puesta en máquina, ensamble y seguridad pendientes.'
   $('cadStatus').innerHTML='<p>'+s.rev+' · '+parts.length+' familias · '+parts.reduce((n,p)=>n+p.n,0)+' posiciones</p><p class=alert>'+note+'</p>'
   const focus=tr?s.sel*3:Math.max(0,parts.findIndex(p=>p.code===s.node?.match[s.member]?.code))
   setOptions('cadPart',parts.map((p,i)=>[i,p.code+' × '+p.n+' · '+fmt(p.span,3)+' mm']),s.mode==='full'?0:focus)
   const formats=[['step','STEP · sólido'],['obj','OBJ · malla'],['stl','STL · impresión'],['front','DXF · cara exterior'],['back','DXF · cara interior']]
   if(!tr)formats.push(['E1','DXF · extremo 1'],['E2','DXF · extremo 2'])
   setOptions('cadFormat',formats,'step')
   const copies=()=>{const p=parts[+$('cadPart').value];setOptions('cadCopy',Array.from({length:p.n},(_,i)=>[i,instanceID(p,i)]),0)}
   $('cadPart').onchange=copies;copies()
   for(const key of ['cadOne','cadKit','cadAll','cadAssembly'])$(key).onclick=()=>{
    try{
     const part=parts[+$('cadPart').value],q=+$('cadCopy').value,id=instanceID(part,q),kind=$('cadFormat').value
     const filename=s.rev+'-'+id,base=s.rev+(tr?'-marcos':'-zome')
     if(key==='cadOne')save(filename+(['step','obj','stl'].includes(kind)?'.'+kind:'-'+kind+'.dxf'),singleFile(part,id,kind))
     if(key==='cadKit')save(filename+'.zip',exchangePack(s,parts,part,q,note))
     if(key==='cadAll')save(base+'-CAD.zip',exchangePack(s,parts,null,0,note))
     if(key==='cadAssembly')save(base+'.glb',assemblyGLB(parts))
     $('cadMessage').textContent='Archivo preparado para descargar.'
    }catch(e){$('cadMessage').textContent='No se generó el archivo. '+e.message}
   }
  }catch(e){$('cadFields').hidden=true;$('cadStatus').textContent=e.message}
 }
}
function installTests(info,save){
 function clear(){$('stressResult').textContent='';$('stressDownload').hidden=true}
 $('action').oninput=clear
 $('stressButton').onclick=()=>{
  clear()
  const s=info(),data=scenario(),run=stressCases(s,data,$('action').value===''?NaN:+$('action').value)
  if(!run.ok){$('stressResult').textContent=run.reason;return}
  $('stressResult').innerHTML='<p>'+fmt(run.total,1)+' kg de masa supuesta · '+run.loaded+' nudos con fuerza adicional · '+s.rev+'</p><div class=scroll>'+
   bar(['Escenario','Máx. tracción, kN','Barra','Máx. compresión, kN','Barra'],run.cases.map((r,i)=>[run.labels[i],fmt(r.tension,4),r.pulled,fmt(r.compression,4),r.pressed]))+
   '</div><p>Se muestra una posición si hay empate. La diferencia máxima frente al equilibrio por niveles bajo peso propio y recubrimientos es '+run.diff.toExponential(2)+' kN. Duplicar la carga es una comparación matemática. No establece una carga admisible.</p>'
  $('stressDownload').hidden=false
  $('stressDownload').onclick=()=>save(s.rev+'-esfuerzos.csv',stressCSV(s,run,data))
 }
}
const label=r=>(r.top?'Óculo N'+r.top:'Punta')+' · '+Math.round(r.c.twist*180/Math.PI)+'°'
const mark=r=>r.gold==='hor'?'φ H':'φ V'
function resultsCSV(r,o){
 const cols=['revision','seleccion','diametro_m','altura_m','base_m','phi','lados','niveles','aro_superior','cantidad_piezas','tablones','compra_con_extras','total_mxn','fuera_de_piezas_L','merma_pct','sobrantes_mm','corte_mm','saneado_mm','uso_lineal_pct','max_pieza_mm','batea_util_mm','viajes_estimados','masa_kg','carga_disponible_kg','extremos_revisados','oblicuos','altura_con_plantilla_mm','puente_original_mm','reserva_mm','paso_mm','filo_mm','diametro_fresa_mm','radio_min_mm','espesor_mm','ancho_mm','cuello_mm','saliente_mm','apertura_pct','giro_grados','minimo_teorico_tablones','oculo_libre_mm','max_abs_4_casos_kN','comparacion_axial','estado']
 return [cols,...r.rows.map(p=>[p.rev,p===r.best?'menor_material':'alternativa',metres(p.D),metres(p.H),metres(p.base),p.gold,p.n,p.m,p.top,p.qty,p.count,p.ordered,p.cost===null?'':fmt(p.cost/100),fmt(p.waste,4),fmt(p.rate*100,3),fmt(p.tail),fmt(p.kerf),fmt(p.trim),fmt(p.linear*100,3),fmt(p.longest,5),fmt(10*(o.bed.length-o.bed.margin)),p.trips,fmt(p.kg),o.bed.payload??'',p.ends,p.oblique,fmt(p.rise,4),o.machine.space+o.clear,o.clear,fmt(p.pass,4),o.machine.flute,o.machine.diameter,fmt(p.radius,4),p.c.t,p.c.w,p.c.neck,p.c.depth,fmt(p.c.flare*100),Math.round(p.c.twist*180/Math.PI),p.lower,fmt(p.opening,3),p.stable?fmt(p.peak,5):'',p.stable?'calculable':'bloqueada','ESTUDIO_SIN_LIBERACION'])].map(x=>x.join(',')).join('\r\n')
}
export function installLab(info,save,transport,pricing,apply){
 installCAD(info,save,transport);installTests(info,save)
 let seq=0,cost,old,history=null
 const reset=()=>{seq++;$('optResults').hidden=true;$('optProgress').textContent='';$('optRun').disabled=false}
 const choices=['optMin','optMax','optGold','optFirst','optLast','optPeak','optPrice','optClear','optJig','optRings']
 for(const id of choices)$(id).oninput=reset
 function settings(){
  const s=info(),c=s.config,bed=transport.get(),mp=readMachine(),tip=$('optPeak').value
  const clear=$('optClear').value===''?NaN:+$('optClear').value
  if(!(clear>=0&&clear<mp.space))throw Error('Revisa la altura libre en CNC y la reserva bajo el puente.')
  const gold=$('optGold').value,rings=$('optRings').value==='two'?[...new Set([1,2,c.top||1])]:[c.top||1]
  return {bed,machine:{...mp,space:mp.space-clear},clear,jigs:$('optJig').value==='angle',price:$('optPrice').value,spares:cost?.spares||'0',fees:cost?.fees||'0',
   low:+$('optMin').value*1000,high:+$('optMax').value*1000,first:+$('optFirst').value,last:+$('optLast').value,
   gold:gold==='both'?['hor','ver']:[gold],tops:tip==='same'?[c.top]:tip==='tip'?[0]:tip==='open'?rings:[0,...rings]}
 }
 function context(){
  const s=info(),c=s.config,b=transport.get(),mp=readMachine(),machine=machines[+$('machine').value||0].name
  $('optCurrent').textContent='Actual · Ø '+metres(c.D)+' × '+metres(heightOf(c))+' m · '+c.n+' lados · '+c.t+' × '+c.w+' mm · '+(s.geomOK&&s.guard.ok&&s.packing?s.packing.bins.length+' tablones':'despiece sin resolver')+'. Batea útil '+fmt(b.length-b.margin)+' cm, viajes libres. '+machine+' · puente '+mp.space+' mm · fresa Ø '+mp.diameter+' mm. '+(cost?.spares||'0')+' tablones extra y '+(cost?.fees||'0')+' MXN adicionales.'
 }
 function display(r,o){
  const {stats:a,best,rows}=r
  const detail=a.total+' combinaciones de proporción, niveles y remate. Descartadas por geometría o tablón '+a.geometry+', por CNC '+a.cnc+', por largo de batea '+a.bed+' y por acomodo '+a.load+'. '+a.sampled+' variantes evaluadas en los intervalos posibles, '+a.accepted+' pasaron el primer filtro y '+rows.length+' se muestran tras recalcularlos en 3D.'
  $('optProgress').textContent=best?detail:detail+' Sin opciones para estos límites. '+(a.cnc?'Comprueba puente, filo y plantillas. Un óculo puede evitar el conflicto de la punta. ':'')+(a.load||a.bed?'Reduce el diámetro o revisa el espacio medido. ':'')+'Prueba otro intervalo sin descartar los controles.'
  if(!best)return
  $('optResults').hidden=false
  const first=rows.indexOf(best)
  const grade=p=>p===best?'Menor compra':p===r.checked?'Con cálculo axial':p.distance===Math.min(...rows.map(v=>v.distance))?'Más cercana':p.rate===Math.min(...rows.map(v=>v.rate))?'Menor merma %':'Alternativa'
  setOptions('optChoice',rows.map((p,i)=>[i,(i+1)+'. Ø '+metres(p.D)+' · '+p.count+' tablones · '+grade(p)]),first)
  function select(i){
   const p=rows[i]
   $('optChoice').value=String(i)
   const delta=old-p.count
   $('optCard').innerHTML='<div class=cap>'+grade(p)+' · '+label(p)+' · '+mark(p)+' · '+p.rev+'</div>'+
    '<h3>Ø '+metres(p.D)+' × '+metres(p.H)+' m</h3><div class=buyTiles>'+
    tile(p.count,'Tablones de 10 pies')+tile(money(p.cost),'Compra en MXN')+tile(fmt(p.longest/10)+' cm','Mayor largo · '+p.code)+tile(fmt(p.waste,1)+' L','Fuera de las piezas')+'</div>'+
    '<p>'+p.n+' lados · '+(p.m-p.top)+' niveles activos de '+p.m+' · Ø base '+metres(p.base)+' m'+(p.top?' · hueco libre ≈ '+fmt(p.opening/1000,3)+' m':'')+' · '+p.qty+' piezas. '+(old&&delta?Math.abs(delta)+' tablones '+(delta>0?'menos':'más')+' que el modelo de partida.':'')+'</p>'+
    '<p>'+(p.count===p.lower?'El plan alcanza el mínimo de '+p.lower+' tablones para esta lista de largos y sus cortes de separación, sin anidar encastres.':'Cota inferior para este despiece · '+p.lower+' tablones. El plan usa '+p.count+'.')+'</p>'+
    '<div class=lossbar><div style="width:'+100*(1-p.rate)+'%"></div></div><p>'+fmt(100*(1-p.rate))+' % del volumen queda en las piezas · '+fmt(p.rate*100)+' % fuera. Uso lineal '+fmt(p.linear*100)+' %. Cero desperdicio pendiente.</p>'+
    '<p>Batea · '+p.trips+(p.trips===1?' viaje estimado':' viajes estimados')+' · '+fmt(p.kg,1)+' kg en total'+(o.bed.payload?'':' · peso permitido pendiente')+'.</p>'+
    '<p>CNC · '+p.ends+' extremos distintos revisados, '+p.oblique+' oblicuos. Altura con plantilla '+fmt(p.rise)+' mm, paso '+fmt(p.pass)+' mm. Falta simular en CAM y validar en madera.</p>'+
    '<p class="caution">'+(p.stable?'Pico axial de los cuatro casos de referencia · '+fmt(p.peak,2)+' kN. Demanda ideal con base fija y uniones articuladas. Resistencia y montaje sin verificar.':'Cargas · '+p.concern)+' No apto para construir.</p>'
   $('optList').innerHTML=bar(['Selección','Ø m','Altura m','Remate','Niveles','Tablones','Fuera, L','Largo máx.','MXN','Pico de referencia'],rows.map((x,k)=>['<button type=button data-i="'+k+'" aria-pressed="'+(i===k)+'">'+(k+1)+' · '+grade(x)+'</button>',metres(x.D),metres(x.H),label(x)+' · '+mark(x),x.m-x.top,x.count,fmt(x.waste,1),fmt(x.longest/10)+' cm',money(x.cost),x.stable?fmt(x.peak)+' kN':'Bloqueado']))
   $('optList').querySelectorAll('tbody tr').forEach((tr,j)=>{tr.classList.toggle('chosen',i===j);tr.dataset.row=j;tr.onclick=()=>select(j)})
   $('optFacts').textContent='Orden de menor a mayor diámetro. Esta opción deja '+fmt(p.tail/1000,3)+' m de retazos, '+fmt(p.kerf/1000,3)+' m de cortes y '+fmt(p.trim/1000,3)+' m de saneado. El volumen fuera de las piezas incluye el perfilado. Compra con reservas · '+p.ordered+' tablones. Estudio sin autorización para fabricar.'
   $('optUse').onclick=()=>{
    const q=apply(p)
    if(q.rev!==p.rev||!q.guard.ok||!q.geomOK||q.packing?.bins.length!==p.count){$('optProgress').textContent='La nueva geometría cambió al recalcular. Revisa las medidas antes de elegir.';return}
    if(history)history.applied=q.rev
    pricing.restore({price:o.price,spares:o.spares,fees:o.fees})
    $('optDialog').close()
    $('winner').textContent='Aplicado · '+label(p)+' · '+p.count+' tablones · '+fmt(100*p.rate)+' % fuera de las piezas. '+(p.stable?'Resistencia pendiente. ':p.concern+' ')+'Guárdalo en Mis modelos para conservarlo.'
    $('winner').hidden=false
   }
  }
  $('optBest').onclick=()=>select(first)
  $('optChecked').hidden=!r.checked||r.checked===best
  $('optChecked').onclick=()=>{if(r.checked)select(rows.indexOf(r.checked))}
  $('optChoice').onchange=()=>select(+$('optChoice').value)
  $('optExport').onclick=()=>save(info().rev+'-comparacion.csv',resultsCSV(r,o))
  select(sameOrBest())
  function sameOrBest(){const i=rows.findIndex(v=>v.rev===info().rev);return history?.applied===info().rev&&i>=0?i:first}
 }
 $('optRun').onclick=async()=>{
  reset();const token=seq
  $('optRun').disabled=true
  try{
   const o=settings(),s=info()
   const result=await optimize(s,o,(index,total,a)=>{
    if(token!==seq)return false
    $('optProgress').textContent=index<total?'Comparando '+(index+1)+' de '+total+' configuraciones…':'Recalculando los finalistas en 3D · '+a.checked+' revisados…'
    return true
   })
   if(token===seq&&result){history={result,o,saw:s.kerf,trim:s.trim,key:JSON.stringify(o),rev:s.rev,fields:choices.map(id=>$(id).value)};display(result,o)}
  }catch(e){if(token===seq)$('optProgress').textContent=e.message}
  finally{if(token===seq)$('optRun').disabled=false}
 }
 $('optClose').onclick=()=>{seq++;$('optDialog').close()}
 $('optDialog').onclose=()=>{seq++}
 for(const [button,door,target] of [['optBed','bedDialog','bedOpen'],['optCnc','cnc','cncOpen']])$(button).onclick=()=>{
  reset();history=null
  $(door).addEventListener?.('close',context,{once:true})
  $(target).onclick()
 }
 $('compare').onclick=()=>{
  reset()
  const s=info(),c=s.config
  old=s.geomOK&&s.guard.ok&&s.packing?s.packing.bins.length:null
  cost=pricing.capture()
  const recent=history?.rev===s.rev||history?.applied===s.rev
  if(recent)choices.forEach((id,i)=>$(id).value=history.fields[i])
  else{
   $('optMin').value=3;$('optMax').value=+(minMax(c.D*1.2/1000)).toFixed(5)
   $('optFirst').value=3;$('optLast').value=Math.min(31,Math.max(11,c.m+1))
   $('optPeak').value=c.top?'same':'both';$('optGold').value=heightOf(c)/c.D>1?'ver':'hor'
   $('optRings').value=c.top?'first':'two';$('optClear').value=10;$('optJig').value='angle'
  }
  $('optPrice').value=cost?.price||(recent?history.o.price:'')
  context();$('optDialog').showModal();$('optDialog').scrollTop=0
  try{if(recent&&history.key===JSON.stringify(settings())&&history.saw===s.kerf&&history.trim===s.trim)display(history.result,history.o)}catch{}
 }
}
function minMax(v){return Math.min(30,Math.max(4.5,v))}
