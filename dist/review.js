import {readinessPanel} from './rating.js'
import {reference} from './verification.js'
import {spread} from './precision.js'
import {installation} from './loads.js'
import {deg} from './math.js'
import {screen,machineStats,readMachine} from './cnc.js'
import {tabletop,instruction} from './tabletop.js'
import {stlFrom} from './workshop.js'
const $=id=>document.getElementById(id),f=(x,k=2)=>x.toFixed(k)
const reviewed=new Set(['C5-E6FCAEA7','C5-AA3FC6FA','C5-4BCE0432','C5-065E8791','C5-4D393164','C5-AA35B865','C5-5E7B34C3','C5-3CE5076F','C5-615A3CAF'])
export function installReview(info,save,pilot){
 let test,step=0
 function show(){
  const s=info(),{book,rev,guard,packing,stock}=s,c=book.cfg
  $('reviewTitle').textContent=rev+' · '+book.placements.length+' barras · '+book.bars.length+' familias'
  const comparison=reference.cases.find(r=>r.id===rev)
  const rows=screen(book,readMachine()),cnc=machineStats(rows)
  const axes=book.bars.map(b=>deg(spread(b,book)))
  const different=book.bars.reduce((sum,b,i)=>sum+(axes[i]>.000001?b.qty:0),0)
  const stages=installation(book),q=stages.at(-1)
  const v=packing&&book.valid?book.check.volume/(packing.bins.length*stock*c.w*c.t):null
  const checks=[
   ['Geometría 3D',book.valid?'Revisada':'Bloqueada',book.valid?'Mallas cerradas y ejes contrastados. Desviación numérica '+book.check.placement.toExponential(1)+' mm.':'Corregir los perfiles sin contacto, con cruce o sin sección libre.'],
   ['Polín de compra',guard.ok?'Cabe':'Bloqueado',guard.ok?'Mayor reserva de '+f(guard.max.len,1)+' mm en '+guard.max.name+'. Largo útil '+f(guard.net,1)+' mm.':guard.text],
   ['Router de 3 ejes','Bloqueado','Acceso vertical A/B de hasta 22 mm. Perfil pasante de '+c.t+' mm. '+Math.max(0,c.t-44)+' mm centrales fuera de alcance en cortes completos. Revisar sombras y ensayar la corredera en Taller CNC.'],
   ['Interferencia final',reviewed.has(rev)?'Muestra revisada':'Pendiente',reviewed.has(rev)?'Sin intersecciones mayores de 0.01 mm³ en las mallas nominales de esta revisión, comprobadas con Manifold 3D. Se compararon pares por simetría. No incluye trayectorias ni tolerancias.':'Falta la comparación independiente entre todos los sólidos de esta revisión.'],
   ['Estabilidad',c.braced&&q.after===0?'Solo modelo':'Revisar',c.braced?'Movimientos libres de primer orden al terminar '+q.after+'. Máximo antes de cerrar los aros '+Math.max(...stages.map(r=>r.before))+'. La estructura parcial requiere su propio soporte.':'Los rombos sin diagonales de refuerzo no tienen rigidez demostrada.'],
   ['Contraste externo',comparison?'Referencia':'Personalizado',comparison?'Valor singular mínimo '+comparison.sigmaMin.toExponential(2)+'. '+(comparison.maxAxialDiff===null?'Caso singular o muy sensible. No se validaron fuerzas.':'Comparación con OpenSees para los pesos de ejemplo. Diferencia máxima '+comparison.maxAxialDiff.toExponential(2)+' kN en barras.'):'El cálculo del visor sigue activo. No hay contraste independiente para estos parámetros.'],
   ['Solo un mazo','Bloqueado',different+' de '+book.placements.length+' barras tienen guías no paralelas. Ángulo entre entradas de '+f(Math.min(...axes))+'° a '+f(Math.max(...axes))+'°. El cierre con ambos extremos ya guiados no admite una sola traslación recta en esas barras.'],
   ['Cero desperdicio','Bloqueado',v?packing.bins.length+' tablones. '+f(packing.eff*100)+' % lineal y '+f(v*100)+' % de volumen estimado en piezas. Faltan destinos para '+f(packing.tail/1000,3)+' m de retazos, saneado, cortes y viruta.':'No hay balance admisible para esta combinación.'],
   ['Seguridad y uso','Bloqueado','Falta comprobar las conexiones, el camino de las cargas, el terreno, las aberturas y las condiciones de uso.']
  ]
  $('verdict').innerHTML=readinessPanel(s)+'<p class=alert>Solo estudio y prototipos. La revisión se refiere al entramado íntegro, sin abrir puertas. No autoriza la fabricación en serie.</p><div class=checks>'+checks.map(([name,status,text])=>'<div><div class=row><span>'+name+'</span><span class="chip '+(['Cabe','Revisada','Muestra revisada'].includes(status)?'pass':'')+'">'+status+'</span></div><p>'+text+'</p></div>').join('')+'</div>'
  $('review').showModal();$('review').scrollTop=0
 }
 function draw(){
  $('sequence').innerHTML=instruction(test,step)
  $('earlier').disabled=!test.ok||step===0;$('later').disabled=!test.ok||step===3
  $('benchInfo').innerHTML=test.ok?'<p>Escala 1:'+test.scale+' · Huella '+f(test.size[0],1)+' × '+f(test.size[1],1)+' mm · Espesor '+f(test.size[2],2)+' mm. Contornos sin cruce en el plano y tres mallas cerradas.</p>'+(test.lock<=0?'<p class=alert>El juego elimina el enganche geométrico o el perfil es recto. Prueba una holgura menor o una milano.</p>':''):''
  $('printBench').disabled=!test.ok
 }
 function refresh(){test=tabletop(info().book,+$('gap').value);step=0;draw()}
 $('auditOpen').onclick=show
 $('reviewClose').onclick=()=>$('review').close()
 $('pilot').onclick=()=>{$('review').close();pilot();show()}
 for(let [id,target] of [['reviewCNC','cncOpen'],['reviewStats','forces'],['reviewScrum','scrum'],['reviewBuy','buyOpen']])$(id).onclick=()=>{$('review').close();$(target).onclick()}
 $('openBench').onclick=()=>{$('review').close();refresh();$('bench').showModal();$('bench').scrollTop=0}
 $('benchClose').onclick=()=>$('bench').close()
 $('gap').onchange=refresh
 $('earlier').onclick=()=>{step=Math.max(0,step-1);draw()}
 $('later').onclick=()=>{step=Math.min(3,step+1);draw()}
 $('printBench').onclick=()=>{if(test.ok)save(info().rev+'-triangulo-1a'+test.scale+'-'+f(test.gap,2)+'mm.stl',stlFrom(test.rails))}
}
