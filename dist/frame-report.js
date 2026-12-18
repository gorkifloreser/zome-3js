import * as T from './three.js'
import {normalChecks} from './manufacture.js'
import {openingBudget,frameCSV,nodeCSV} from './frances.js'
import {rays,F,stations,defaults} from './cam-core.js'
import {csv,table} from './cam-report.js'
import {stlFrom,dxf} from './workshop.js'
import {heightOf,matrixFor} from './precision.js'

// Use the same graph and solids as the viewport. No separate frame or
// substitute end cuts are generated for the files.
export function openingFiles(s,v,meshes=true){
 if(!v?.complete||!v.plans.length||!s.book.valid||s.guard?.profile)throw Error('Revisa la geometría antes de exportar.')
 const o={...defaults,...s.cam},b=s.book,c=b.cfg,q=openingBudget(b,v,s.stock,s.kerf,s.trim,o.ear),p=q.p
 const items=q.items.map(([id,l,type])=>({id,l,type})).sort((x,y)=>y.l-x.l)
 const files={
  'nudos-y-piezas.csv':frameCSV(b,v),'polines-con-reserva.csv':q.boardsCSV,'restos.csv':q.remnantCSV,'vertices.csv':nodeCSV(v),
  'contactos.csv':csv([['pieza','nudo','vecina','angulo_3d','inclinacion_bisectriz_A_B','inclinacion_bisectriz_costado','componente_axial','estado'],...normalChecks(v)]),
  'aberturas.csv':csv([['id','nombre','rumbo_grados','bases','nivel','izquierda','derecha','distancia_entre_ejes_mm','elevacion_mm','barras_retiradas'],...v.plans.flatMap(d=>d.rows.map(r=>[d.key,d.name,F(d.bearing,5),d.bays,r.level,r.a,r.b,F(r.span,5),F(r.level*c.H/c.m,5),d.hits.join(' ')]))]),
  'largos.csv':csv([['pieza','largo_exterior_mm','ancho_mm','espesor_mm','reserva_por_punta_mm','secciones_por_cara','pasa_1_m','cabe_en_batea'],...items.map(({id,l})=>[id,F(l,5),c.w,c.t,o.ear,stations(l,c.w,o).count,l<=1000?'sí':'no',l<=s.bedMM?'sí':'no'])])
 }
 const checks=[['id','nivel','inicio','fin','exterior_mm','nudo_E1_libre','nudo_E2_libre','sombra_vertical_mm','profundidad_A_B_mm','xy_mm','secciones_por_cara','estado','observaciones']]
 const memo=new Map()
 for(const e of [...v.posts,...v.horizontals]){
  const x=e.bar,arr=x.surface.arr,st=stations(x.span,c.w,o)
  const key=JSON.stringify([e.code,x.start.cad,x.finish.cad])
  if(!memo.has(key))memo.set(key,x.span<=2000?rays(arr,x.span,c.w,c.t).stats:null)
  const g=memo.get(key),issues=['Revisar montaje, contacto, tolerancia y trayectoria']
  if(!g)issues.push('Dividir el análisis vertical por longitud')
  if(g?.shadow>1e-5)issues.push('Sombra en '+g.hidden)
  if(g?.max>22)issues.push('Profundidad mayor a 22 mm por cara')
  if(!o.both&&g?.below>1e-5)issues.push('Cara inferior oculta en '+g.back)
  if(st.count>3)issues.push('Más de tres secciones')
  if(e.span>1000)issues.push('Excede 1 m')
  checks.push([e.id,e.level,e.from,e.to,F(e.span,5),x.start.exposed?.join(' '),x.finish.exposed?.join(' '),F(g?.shadow),F(g?.max),g?.where,st.count,'NO LIBERADO',issues.join(' / ')])
  if(meshes){
   const path=(e.type==='Vertical'?'verticales/':'horizontales/')+e.id
   files[path+'.stl']=stlFrom([{arr}])
   for(const [id,end] of [['E1',x.start],['E2',x.finish]])files[path+'-'+id+'.dxf']=dxf([['PERFIL_'+id,end.cad,false]])
  }
 }
 files['accesos-bordes.csv']=csv(checks)
 files['milanos.csv']=csv([['nudo','pieza_a','pieza_b','angulo_3d_deg','perfil_deg','cuello_mm','cabeza_mm','radio_min_mm','contacto_muestreado_min_mm','diferencia_proyeccion_mm'],...v.seams.map(r=>[r.id,r.a,r.b,F(r.real*180/Math.PI,6),F(r.angle*180/Math.PI,6),F(r.key.throat),F(r.key.head),F(r.key.minR),F(r.contact,6),F(r.delta,9)])])
 if(meshes){
  const up=new T.Matrix4().makeRotationX(Math.PI/2)
  files['zome-con-aberturas-estudio.stl']=stlFrom(v.all.map(e=>({arr:e.bar.surface.arr,matrix:up.clone().multiply(e.matrix||matrixFor(e.bar,c,e.i))})))
  for(const e of v.all)if(v.rework.has(e.id)&&!e.owners)files['extremos-revisados/'+e.id+'.stl']=stlFrom([{arr:e.bar.surface.arr}])
 }
 const gaps=v.plans.map(d=>[d.name,F(d.bearing,2)+'°',d.bays,d.fromLevel+' – '+d.atLevel,F(d.width/10,2),F(d.topWidth/10,2),F(d.height/10,2),d.hits.length])
 const report=`<!doctype html><html lang="es"><meta charset="utf-8"><meta name=viewport content="width=device-width,initial-scale=1"><title>Caduaño · Aberturas</title><style>body{font:15px/1.5 system-ui;color:#173740;max-width:1050px;margin:auto;padding:3%}h1{border-top:6px solid #b3562c;padding-top:15px}h2{margin-top:27px;color:#17655c}td,th{padding:6px 10px;text-align:left;border-bottom:1px solid #ddd}table{width:100%;font-size:14px}th{background:#e7f4ee}b{color:#9a4317}.camScroll{overflow:auto}button{padding:8px 14px}@media print{button{display:none}body,table{font-size:10pt}.camScroll{overflow:visible}tr{break-inside:avoid}}</style>
 <h1>Caduaño · Aberturas en la retícula</h1><b>Geometría de estudio · No liberar al taller</b>
 <p>${s.rev} · Ø base ${F(b.dim.base/1000,3)} m · ${F(heightOf(c)/1000,4)} m de alto · ${c.n} lados · ${c.m-c.top} niveles · ${c.braced?'Triángulos':'Rombos'} · Giro extra 0°</p>
 <button onclick="print()">Imprimir</button><h2>Huecos entre nudos</h2>
 ${table(['Abertura','Rumbo','Bases','Niveles','Abajo cm','Arriba cm','Alto cm','Retiradas'],gaps)}
 <p>Medidas entre ejes. Montantes a plomo por niveles. Las puertas parten de la base. En ventanas se promedian los anclajes de los dos aros en planta. Se recalculan los nudos contiguos y sus bisectrices. Desplome de ejes en el modelo ${F(v.audit.plumb,6)} mm. Consulta aberturas.csv para la distancia en cada fila. La luz libre real depende de las secciones y el acabado.</p>
 <p>Se retiran ${v.removed.size} barras enteras y se agregan ${v.posts.length} tramos verticales y ${v.fresh.length-v.posts.length} horizontales. Quedan ${items.length} piezas de ${c.w} × ${c.t} mm, con ${v.rework.size} revisadas en los extremos. ${v.audit.shared} nudos de borde comparten posición. Desviación máxima de ejes en el modelo ${v.audit.gap.toExponential(2)} mm.</p>
 <h2>Material y transporte</h2>
 <p>${p?p.bins.length+' polines de '+s.stock+' mm, con '+o.ear+' mm de reserva por extremo. '+q.reused+' tramos nuevos aprovechan remanentes y se agregan '+q.additional+' polines. '+(s.price!=null?'Estimación de madera de $'+F(p.bins.length*s.price,2)+' MXN. ':'')+'Retazos '+F(p.tail/1000,3)+' m. Corte '+F(p.kerf/1000,3)+' m. Saneado '+F(2*s.trim*p.bins.length/1000,3)+' m. Falta asignar retazos y viruta.':'Reparto pendiente. Comprueba las medidas de compra y las reservas.'}</p>
 <p>Longitudes exteriores de ${F(items.at(-1).l)} a ${F(items[0].l)} mm. ${q.blocked.length} exceden 1 m. ${items.filter(x=>x.l>s.bedMM).length} exceden los ${F(s.bedMM)} mm de batea útil.</p>
 <h2>Montantes y horizontales de borde</h2>
 ${table(['Tramo','Nivel','Desde','Hasta','Exterior mm','Profundidad A/B mm','XY mm'],checks.slice(1).map(r=>[...r.slice(0,5),r[8],r[9]]))}
 <p>STL en mm, conjunto con Z hacia arriba y piezas en coordenadas locales. Los DXF son proyecciones por extremo, sin compensación de fresa. Milanos.csv registra cada pareja local. El CSV de contactos compara ejes y bisectrices. La exploración vertical usa un paso de hasta 0.5 mm, con hasta 0.354 mm de incertidumbre de localización XY. Puede perder detalles finos y variar hasta el espesor completo en Z junto a un salto. Límite de estudio de 22 mm por cara.</p>
 <h2>Antes de fabricar</h2>
 <p>${v.pending.join(' ')} Faltan pruebas de interferencia, mecanizado, cierre y estabilidad con las aberturas. El conjunto conserva cuerpos independientes. No se ha generado código G.</p></html>`
 files['informe-aberturas.html']=report
 return files
}
