import {F} from './cam-core.js'
const by=id=>document.getElementById('hub'+id)
const value=n=>F(n,2)
const place=k=>k?'N'+String(k).padStart(2,'0'):'Cima'
export const controls=`<details id="hubTests"><summary>Simulación CNC · 3 ejes</summary>
<p>Prueba la fresa plana en los alojamientos y compara las puntas sobre mesa y en cuna inclinada.</p>
<div class="ariTwin"><label>Caras de la barra<select id="hubSides"><option value="2">A + B · volteo</option><option value="1">Solo A</option></select></label><label>Malla de cálculo<select id="hubGrid"><option value="0.5">0.50 mm</option><option value="0.25">0.25 mm</option></select></label></div>
<div class="ariButtons"><button id="hubRun">Este nudo</button><button id="hubBatch">Todo el zome</button></div>
<div id="hubProgress" role="status"></div><div id="hubResults"></div><button id="hubExport" hidden>Descargar auditoría · JSON</button>
<details><summary>Alcance de la prueba</summary><p>Se proyectan rayos verticales sobre cada malla. Se calculan los puntos accesibles con la envolvente plana de la 46315-K en pasadas virtuales de hasta 3 mm. En cada posición el corte se limita por el material vecino. El barrido muestreado da una estimación optimista del acceso. La desviación vertical real en aristas carece de cota submilimétrica.</p>
<p>El perímetro del núcleo se supone recortado. Se estudian las cavidades por la cara exterior y cada extremo por separado desde 6 mm antes de la punta hasta 12 mm después de la transición a ancho completo. El cálculo de altura usa la pieza entera y sus reservas. La cuna orienta el eje Z del nudo hacia el husillo. Las dos caras son un supuesto de comparación local independiente del CNC del lote.</p>
<p>El cálculo no incluye acabado de bola, orden de entradas, velocidad, flexión, trayectoria del portaherramientas, colisiones con prensas ni ensayo de inserción. Los puntos sin visibilidad, el giro entre extremos y las tablas que no caben requieren rediseño. Los vanos se excluyen de este estudio.</p></details></details>`
function table(headers,rows){
 return '<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
}
function show(report){
 const {cam,bars,results,res}=report
 const tips=results.flatMap(x=>x.arms),pockets=results.filter(x=>x.pocket)
 const short=bars.filter(b=>!b.usable),tall=bars.filter(b=>b.z>cam.stroke)
 const counts=key=>tips.filter(x=>x[key].access).length
 const rate=p=>p.access?'Sí':'<span class="conflict">Falla</span>'
 const mm=v=>value(v)+' mm'
 const mark=pockets[0]?.mark
 const header='<p class="conflict"><b>Estudio sin autorización de corte</b></p><p>Acceso vertical en '+pockets.filter(r=>r.pocket.access).length+' de '+results.length+' núcleos. Caben en planta '+results.filter(x=>x.check?.fits).length+' de '+results.length+' bloques.</p><p>Extremos accesibles en plano '+counts('flat')+'/'+tips.length+' · en cuna '+counts('jig')+'/'+tips.length+'. Se comprueba cada extremo aislado, sin garantizar el ajuste.</p>'
 const row=(x)=>[place(x.level),x.pocket?rate(x.pocket):'—',x.check?.fits?'Sí':'Revisar',x.pocket?value(x.pocket.excess):'—']
 const pocketsHTML=table(['Nudo','Acceso','Mesa','Resta mm³'],results.map(row))
 const barsHTML='<p>'+short.length+' de '+bars.length+' familias sin resolver. En '+tall.length+' familias el alto inclinado supera '+mm(cam.stroke)+'.</p><details><summary>Barras completas</summary>'+table(['Familia','Exterior','Giro °','Alto'],bars.map(b=>[b.code,b.usable?value(b.span):'—',value(b.roll),b.z==null?'Bloqueada':b.z>cam.stroke?'<span class="conflict">'+value(b.z)+'</span>':value(b.z)]))+'<p>Largo exterior y proyección vertical en mm. La proyección incluye '+mm(cam.ear)+' de reserva por extremo. La altura se compara con el recorrido Z como aviso. El paso real bajo el puente '+(cam.bridge?'es de '+mm(cam.bridge):'está pendiente')+'. Falta sumar la cuna, medir el paso real y comprobar sujeciones.</p></details>'
 const label=mark?'<p>Para el grabado de identificación, la V '+mark.bit+' a '+mm(mark.depth)+' deja un trazo teórico de '+mm(mark.width)+'. Hay zona para la etiqueta en '+pockets.filter(v=>v.mark.ok).length+' núcleos y '+bars.filter(b=>b.mark.ok).length+' familias de barras. Solo se revisó el espacio.</p>':''
 const cells=[]
 for(const x of results){
  if(x.pocket)cells.push([place(x.level)+' · núcleo',x.pocket])
  for(const a of x.arms)for(const key of ['flat','jig'])cells.push([place(x.level)+' · '+a.id+' · '+(key==='flat'?'plana':'cuna'),a[key]])
 }
 by('Results').innerHTML=header+pocketsHTML+barsHTML+label+results.filter(r=>r.reason).map(r=>'<p>'+place(r.level)+' · '+r.reason+'</p>').join('')+
 (cells.length?'<label>Ver pasadas y residuo<select id="hubPath">'+cells.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('')+'</select></label><div id="hubLayers"></div>':'')+
 '<p>Restan volúmenes de desbaste sin retirar. Malla de '+mm(res)+', semidiagonal XY ≤ '+F(res/Math.SQRT2,3)+' mm. El muestreo puede omitir detalles menores a una celda. Sin validación de resistencia ni de cierre.</p>'
 if(!cells.length)return
 function layers(){
  const data=cells[+by('Path').value][1],peak=Math.max(1,...data.layers.map(x=>x.mm3))
  by('Layers').innerHTML='<p>Quedan '+value(data.excess)+' mm³ de '+value(data.target)+' mm³ por retirar. Exceso de corte muestreado '+F(data.over,3)+' mm³. Diferencia máxima en una columna '+mm(data.worst)+' en XY local ('+data.where.map(value).join(', ')+'). '+data.unreachable+' columnas sin alcance.</p>'+
  table(['Cara','Z máx.','Retirado · mm³'],data.layers.map(x=>[x.face,value(x.maxDepth),'<div class="layerBar" style="--len:'+100*x.mm3/peak+'%">'+value(x.mm3)+'</div>']))
 }
 by('Path').onchange=layers;layers()
}
export function installAudit(context,save){
 let worker
 function cancel(){
  worker?.terminate();worker=null
  by('Results').replaceChildren();by('Progress').textContent='';by('Export').hidden=true
 }
 function run(batch){
  cancel()
  const {book,r,cam:config}=context()
  if(!r){by('Progress').textContent='Corrige los parámetros del nudo.';return}
  const cam={...config,both:by('Sides').value==='2'},res=+by('Grid').value
  const report={cfg:book.cfg,p:r.p,cam,res,results:[],use:'Estudio geométrico de extremos independientes. Sin código G.'}
  by('Tests').open=true
  by('Progress').textContent='Calculando acceso y material retirado…'
  by('Tests').scrollIntoView({block:'nearest'})
  const task=new Worker(new URL('./hub-worker.js',import.meta.url),{type:'module'})
  worker=task
  const fail=msg=>{if(task===worker){cancel();by('Progress').textContent=msg}}
  task.onerror=e=>fail(e.message||'No se pudo simular este nudo.')
  task.onmessage=({data})=>{
   if(worker!==task)return
   if(data.error)return fail(data.error)
   if(data.bars){report.bars=data.bars;report.count=data.count}
   if(data.result){
    report.results.push(data.result)
    by('Progress').textContent='Nudos simulados · '+report.results.length+' / '+report.count
   }
   if(data.done){
    task.terminate();worker=null
    show(report)
    by('Export').hidden=false
    by('Export').onclick=()=>save('CNC-'+r.p.shape+'-'+(batch?'lote':place(r.k))+'.json',JSON.stringify(report,null,2))
   }
  }
  task.postMessage({cfg:book.cfg,cam,p:r.p,res,k:batch?null:r.k})
 }
 by('Run').onclick=()=>run(false);by('Batch').onclick=()=>run(true)
 by('Sides').onchange=by('Grid').onchange=cancel
 return {cancel,run}
}
