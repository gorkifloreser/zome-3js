import * as T from './three.js'
import {deg,used} from './math.js'
import {signature,heightOf,activeNodes,spread,blank,station,gauge,gaugeMesh,nodeSamples} from './precision.js'
import {purchase,familiesCSV,boardsCSV,reportHTML,quote} from './purchase.js'
import {rating,readinessPanel} from './rating.js'
import {reference} from './verification.js'
import {gravity,installation} from './loads.js'
const $=id=>document.getElementById(id),F=(v,d=3)=>Number(v.toFixed(d))===0?(0).toFixed(d):v.toFixed(d),A=x=>F(deg(x))+'°',prec=v=>F(v,7)
const table=(head,rows)=>'<div class="scroll"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const tiles=items=>'<div class="tilegrid">'+items.map(([v,h])=>'<div><b>'+v+'</b>'+h+'</div>').join('')+'</div>'
const csv=(a,rows)=>[a,...rows].map(r=>r.join(',')).join('\r\n')
const dir=p=>'N'+p.k+' · '+p.id
export function stlFrom(list){
 const count=list.reduce((s,p)=>s+(p.arr?p.arr.length/9:(p.g.index||p.g.attributes.position).count/3),0)
 const buf=new ArrayBuffer(84+50*count),dv=new DataView(buf);dv.setUint32(80,count,true)
 let pos=84
 const put=v=>{for(let a of v){dv.setFloat32(pos,a,true);pos+=4}}
 const a=new T.Vector3(),b=a.clone(),c=a.clone(),e=a.clone(),n=a.clone()
 for(let {arr,g,matrix} of list){
  const index=g?.index,attr=g?.attributes.position,num=arr?arr.length/3:(index||attr).count
  function load(v,i){
   if(arr)v.fromArray(arr,3*i);else v.fromBufferAttribute(attr,index?index.getX(i):i)
   if(matrix)v.applyMatrix4(matrix)
  }
  for(let i=0;i<num;i+=3){
   load(a,i);load(b,i+1);load(c,i+2)
   put(n.subVectors(b,a).cross(e.subVectors(c,a)).normalize());put(a);put(b);put(c);pos+=2
  }
 }
 return new Uint8Array(buf)
}
export function dxf(shapes){
 let a=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES']
 for(let [layer,path,closed] of shapes){
  a.push(0,'LWPOLYLINE',100,'AcDbEntity',8,layer,100,'AcDbPolyline',90,path.length,70,+closed)
  for(let [x,y,b] of path){a.push(10,F(x,8),20,F(y,8));if(b)a.push(42,F(b,11))}
 }
 a.push(0,'ENDSEC',0,'EOF','');return a.join('\r\n')
}
const encoder=new TextEncoder()
export function zip(files){
 let start=[],dir=[],offset=0,dl=0
 function nums(...entries){
  const bytes=[]
  for(let [size,v] of entries)for(let i=0;i<size;i++)bytes.push(v>>>(8*i)&255)
  return new Uint8Array(bytes)
 }
 for(let [name,content] of Object.entries(files)){
  let fn=encoder.encode(name),body=typeof content==='string'?encoder.encode(content):content
  let crc=-1
  for(let x of body){crc^=x;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  let meta=[[2,20],[2,2048],[2,0],[2,0],[2,33],[4,~crc],[4,body.length],[4,body.length],[2,fn.length],[2,0]]
  let head=nums([4,0x04034b50],...meta),idx=nums([4,0x02014b50],[2,20],...meta,[2,0],[2,0],[2,0],[4,0],[4,offset])
  start.push(head,fn,body);dir.push(idx,fn);offset+=head.length+fn.length+body.length;dl+=idx.length+fn.length
 }
 return new Blob([...start,...dir,nums([4,0x06054b50],[2,0],[2,0],[2,dir.length/2],[2,dir.length/2],[4,dl],[4,offset],[2,0])],{type:'application/zip'})
}
const proj=(p)=>[p.left.real,p.right.real,p.left.angle,p.right.angle,p.left.angle/2,p.right.angle/2,p.tilt,p.roll,p.el,p.az].map(x=>prec(deg(x)))
export function familyCSV({book,rev}){
 const {n,m,w,t,D,H}=book.cfg
 const head=['3d_izq','3d_der','proy_izq','proy_der','bisectriz_izq','bisectriz_der','inclinacion','giro','elevacion','azimut_local']
 return csv(['rev','serie','repeticiones','lados','niveles','diametro_mm','alto_mm','ancho_mm','espesor_mm','de','a','eje_mm','extra_ini_mm','extra_fin_mm','largo_exterior_mm','reserva_mm','entre_normales_deg',...['ini','fin'].flatMap(x=>head.map(t=>x+'_'+t+'_deg')),'estado'],
 book.bars.map(b=>[rev,b.code,b.qty,n,m,prec(D),prec(heightOf(book.cfg)),w,t,dir(b.a),dir(b.b),prec(b.L),prec(b.allow1),prec(b.allow2),prec(b.span),F(blank(b.span),1),prec(deg(spread(b,book))),...proj(b.a),...proj(b.b),b.valid?'ESTUDIO':'REVISAR']))
}
function sketch(b,cfg){
 const W=860,H=229,outline=b.surface.sides.find(s=>s.axis==='z'&&s.sign===1)
 if(!outline)return '<p>Contorno pendiente de revisar.</p>'
 const S=Math.min(730/b.span,102/cfg.w),X=(W-S*b.span)/2,Y=106+S*cfg.w/2
 const xy=([x,y])=>[X+x*S,Y-y*S].join(',')
 const a=X+b.allow1*S,z=a+b.L*S
 return '<div class="bigpic"><svg viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg" font-family="system-ui" font-size="14"><rect width="100%" height="100%" fill="#15313d" rx="8"/><g fill="#e8f0eb" text-anchor="middle"><text x="430" y="24">Largo exterior · '+F(b.span)+' mm</text><path stroke="#d9e7db" d="M'+X+' 31v14m0 -7h'+b.span*S+'m0 -7v14"/><polygon fill="#e8b575" stroke="#fcdba5" points="'+outline.points.map(xy).join(' ')+'"/><path stroke="#92dbcc" stroke-dasharray="5 4" d="M'+a+' 42V184H'+z+'V42"/><text x="430" y="110" fill="#17343c" font-weight="bold">'+b.code+' · CARA EXTERIOR</text><text x="430" y="209">Eje · '+F(b.L)+' mm</text><text x="'+(X-23)+'" y="110">E1</text><text x="'+(W-X+23)+'" y="110">E2</text></g></svg></div>'
}
function sheet(book,b){
 const c=book.cfg
 return '<h3>'+b.code+' · '+b.qty+' repeticiones · '+dir(b.a)+' a '+dir(b.b)+'</h3>'+tiles([[F(b.span)+' mm','Exterior nominal'],[F(blank(b.span),1)+' mm','Reserva lineal'],[F(b.L)+' mm','Entre vértices'],[A(spread(b,book)),'Entre ejes de entrada']])+sketch(b,c)+table(['Referencia','Extremo 1','Extremo 2'],[
  ['Puerto',dir(b.a),dir(b.b)],['Exceso sobre el eje (mm)',F(b.allow1),F(b.allow2)],
  ...[['Apertura 3D izquierda',p=>p.left.real],['Apertura 3D derecha',p=>p.right.real],['Bisectriz proyectada izquierda',p=>p.left.angle/2],['Bisectriz proyectada derecha',p=>p.right.angle/2],['Inclinación local',p=>p.tilt],['Giro de la sección',p=>p.roll],['Elevación sobre horizontal',p=>p.el]].map(([h,g])=>[h,A(g(b.a)),A(g(b.b))])
 ])+'<p>Vista exterior. La longitud total se mide entre los extremos más salientes de ambas caras. Cada extremo se lee desde su nudo hacia la barra. El giro tiene signo según la regla de la mano derecha. Las bisectrices describen el perfil proyectado, no el ajuste de la sierra.</p>'
}
function summary(book,rev){
 const c=book.cfg,q=book.check
 return '<h3>'+rev+' · '+(c.braced?'Triangulado':'Rombos')+' · '+c.n+' lados · '+c.m+' niveles</h3><p>Ø '+F(c.D)+' mm · Altura '+F(heightOf(c))+' mm · Base '+F(book.dim.base)+' mm · Corte '+F(c.cut??.5,4)+' · Giro extra '+A(c.twist||0)+' · '+(book.sky?'Óculo N'+c.top+' · Paso sin revestir ≈ '+F(book.sky.clear)+' mm':'Punta')+' · Sección '+c.t+' × '+c.w+' mm · '+book.placements.length+' barras · '+book.bars.length+' familias.</p><p class=alert>Solo para estudio. '+(book.valid?'Comprobación digital de ejes y mallas completada.':'Hay geometría sin resolver. No usar para fabricación.')+' Sin validación de montaje, fuerzas admisibles ni tolerancias de producción. No cortar la serie.</p><p>Desviación máxima entre extremos y vértices '+q.placement.toExponential(2)+' mm. Diferencia angular entre producto vectorial y ley del coseno '+q.angle.toExponential(2)+'°. Diferencia máxima entre la malla y el largo analítico '+F(q.meshError,5)+' mm. Estas diferencias numéricas no son tolerancias físicas.</p>'
}
function catalog(book){
 return table(['Familia','Cantidad','Inicio','Fin','Eje mm','Exterior mm','Reserva mm','Entrada Δ'],book.bars.map(b=>[b.code,b.qty,dir(b.a),dir(b.b),F(b.L),F(b.span),F(blank(b.span),1),A(spread(b,book))]))
}
const trialGaps=[.1,.2,.3]
function trial(cfg){
 let arr=[]
 trialGaps.forEach((gap,i)=>{
  const q=gauge(cfg,gap)
  if(i===0)arr.push({g:gaugeMesh(q.male,8,q.size+6,0)})
  arr.push({g:gaugeMesh(q.female,8,i*(q.size+6),q.border+cfg.depth+8)})
 })
 return stlFrom(arr)
}
function forceCSV(data){
 return csv(['nivel','nudos','peso_local_kN','n_arriba','comp_sup_D_kN','comp_sup_C_kN','n_abajo','comp_inf_D_kN','comp_inf_C_kN','aro_tension_positiva_kN','reaccion_vertical_kN','reaccion_radial_kN','reaccion_resultante_kN'],data.table.map(r=>[r.k,r.count,r.dead,r.upCount,r.up[0]||0,r.up[1]||0,r.belowCount,r.low[0]||0,r.low[1]||0,r.hoop,r.vertical,r.horizontal,r.reaction]))
}
export function scenario(){
 const read=id=>Math.min(+$(id).max,Math.max(+$(id).min,+$(id).value))
 return {palm:read('palm'),density:read('density'),wall:read('wall'),separate:$('separate').checked,rows:+$('bands').value}
}
function compare(book,s){
 const ref=reference.cases.find(r=>r.id===signature(book.cfg))
 const same=ref&&s.wall===100&&s.palm===30&&s.density===500&&s.rows===2&&!s.separate
 return '<h3>Contraste independiente · SciPy y OpenSees '+reference.solver+'</h3><p>'+(ref?
 'Coincide la geometría de referencia. Valor singular mínimo de la matriz de compatibilidad '+ref.sigmaMin.toExponential(3)+'. '+(ref.sigmaMin<1e-7?'Configuración singular o muy sensible. Las fuerzas se muestran como balance simétrico ideal. Se omitió el cálculo de rigidez en este caso.':same?'La diferencia máxima en fuerza axial con OpenSees fue '+ref.maxAxialDiff.toExponential(2)+' kN y en reacción '+ref.maxSupportDiff.toExponential(2)+' kN.':'Las cargas editadas quedan fuera del contraste independiente.'):'Geometría personalizada. Los resultados activos se calculan en el visor. El contraste externo cubre solo casos de referencia.')+'</p><p>Se revisaron '+reference.cases.length+' configuraciones de 16 lados. En '+reference.cases.filter(r=>r.maxAxialDiff!==null).length+' se compararon también fuerzas con un modelo lineal de barras articuladas y rigidez axial uniforme. El umbral numérico de 10⁻⁷ sirve para seleccionar casos de contraste. No es un límite admisible de diseño. <a href="https://openseespydoc.readthedocs.io/en/latest/src/trussEle.html" target="_blank">Elemento usado</a>.</p>'
}
function report(book,g,s){
 let st=g.stability,last=g.table.at(-1),critical=g.table.reduce((a,b)=>Math.abs(a.hoop)>Math.abs(b.hoop)?a:b)
 let stages=installation(book,s.density)
 const axle=(v,k)=>v.length?(v.length===1?(k===0?book.cfg.n+' × ':'')+F(v[0]):v.map(f=>F(f)).join(' / ')):'—'
 return '<h3>Estabilidad con articulaciones ideales</h3>'+tiles([[st.dof,'Grados de libertad'],[st.free,'Modos sin aros interiores'],[st.braced,'Modos con aros']])+
 '<p class=alert>Capacidad admisible sin determinar. '+(st.braced?'El sistema con aros tiene movimientos libres. No asumir estabilidad. Las fuerzas de equilibrio son solo una solución simétrica.':'No se detectan movimientos libres de primer orden al completar los aros y fijar la base. El modelo puede tener muy poca rigidez.')+' '+(book.sky?'El óculo requiere estudiar la deformación del borde y las cargas asimétricas. ':'')+'Faltan ensayos y análisis del montaje.</p>'+
 '<h3>De la base hacia arriba · alternativa triangulada</h3><p>Solo madera, sin palma ni muros. Números de movimientos posibles justo antes y después de añadir cada aro. Para la punta se muestra el estado con las diagonales superiores completas. La base se idealiza fija.</p>'+
 table(['Etapa','Barras','Antes','Después','Masa kg','Empuje kN','Vertical kN'],stages.map(r=>[station(book,r.k),r.qty,r.k===0||r.k===last.k?'—':r.before,r.after,F(r.mass,1),F(r.outward),F(r.vertical)]))+
 '<p>Empuje radial del entramado por apoyo, positivo hacia afuera y negativo hacia dentro. La cimentación ideal aporta la reacción opuesta. Las fuerzas suponen niveles completos y simétricos. Un aro sin cerrar o un sistema con movimiento libre necesita su propio estudio. El modelo no permite concluir que la base sea la unión más débil.</p>'+
 '<h3>Escenario de gravedad · Solo triangulado</h3><p>'+s.rows+' franjas inferiores de bajareque ('+F(g.wallHeight/1000,2)+' m de altura) · '+s.wall+' kg/m² de muro · '+s.palm+' kg/m² de palma · madera '+s.density+' kg/m³. Valores de exploración.'+(s.separate?' El peso del muro va directo al terreno.':' El peso del muro se asigna a la estructura.')+'</p>'+
 tiles([[F(g.total/1000)+' t','Masa sobre el entramado'],[F(g.weight,2)+' kN','Peso total'],[F(last.reaction,2)+' kN','Reacción por apoyo']])+
 '<p>Palma '+F(g.roof,2)+' m² · '+F(g.roofMass,0)+' kg. Bajareque '+F(g.wall,2)+' m² · '+F(g.wallMass,0)+' kg. Madera y aros '+F(g.wood+g.rings,0)+' kg.</p>'+
 '<p>Compresión máxima '+F(g.peak)+' kN por diagonal hacia N'+g.peakAt+'. La mayor fuerza de aro aparece en N'+critical.k+' con '+F(critical.hoop)+' kN. El máximo de fuerza por sí solo no predice la primera falla.</p>'+
 table(['Nivel','Nudos','Local','Superior D / C','Inferior D / C','Aro','Apoyo'],g.table.map(r=>[station(book,r.k),r.count,F(r.dead),axle(r.up,r.k),axle(r.low,r.k),r.k&&r.k<last.k?'2 × '+F(r.hoop):'—',r.vertical?F(r.reaction):'—']))+
 '<p>kN por nudo. Local es el peso asignado al vértice. En diagonales, positivo indica compresión. En los aros, positivo indica tensión. Reacción por apoyo de '+F(last.vertical)+' kN vertical y '+F(last.horizontal)+' kN radial, positivo hacia fuera. La tensión del anillo de base no se determina con todos los apoyos inmóviles.</p>'+
 '<p>Cargas de superficie por tercios de cada triángulo, peso de envolventes de madera por mitades y apoyos con tres traslaciones impedidas. Residuo máximo de equilibrio '+g.maxErr.toExponential(2)+' kN. Faltan especie, grado, defectos, ensayos de uniones, pandeo, flexión, anclajes, viento, sismo, huecos, cargas de uso y combinaciones. No usar para edificar, ocupar ni cargar.</p>'+compare(book,s)
}
const page=(title,content)=>'<!doctype html><html lang="es"><meta charset=utf-8><title>'+title+'</title><style>*{box-sizing:border-box}body{font:15px system-ui;color:#193645;max-width:1100px;margin:24px auto;padding:16px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #cad6d6;padding:6px;text-align:right;font-size:13px}td:first-child,th:first-child{text-align:left}svg{width:100%;max-height:204px}.tilegrid{display:flex;gap:25px}.tilegrid b{display:block;font-size:18px}.alert{background:#fff0dc;color:#82370b;padding:10px}section{break-before:page}h1{font-size:24px}@media print{body{margin:0;padding:0;font-size:11pt}td,th{font-size:9pt}tr{break-inside:avoid}@page{size:A4;margin:14mm}}</style><body><h1>'+title+'</h1>'+content+'</body></html>'
function addPurchase(files,state){
 if(!state.types||!state.guard)return
 const r=purchase(state)
 if(!r.ok)return
 files['Compra/Presupuesto_sin_precios.html']=reportHTML(r,quote(r.boards.length))
 files['Compra/Medidas.csv']=familiesCSV(r)
 files['Compra/Tablones.csv']=boardsCSV(r)
}
export function filesFor(state,scenarioData){
 const {book,rev,packing,trim,kerf}=state,c=book.cfg
 const g=gravity(book,scenarioData)
 let files={
 '00_LEER.html':page('Zome Caduaño · '+rev,summary(book,rev)+
 '<p>Estudio geométrico sin autorización de obra. Las copias se distribuyen por rotación. C y D no son intercambiables. Usa una sola revisión. Los ejes salen del centro teórico de cada vértice. En los STL individuales X recorre el largo, Y el ancho y Z el espesor, con la cara exterior en Z máximo. Los DXF son curvas abiertas en mm vistas desde fuera en el plano perpendicular al eje de entrada. El origen es el vértice y +X apunta hacia la barra. No son trayectorias CAM. Los STL son discretizaciones y no sustituyen el perfil analítico.</p>'+
 '<p>El CSV de posiciones aplica un giro positivo alrededor de Y, de +Z hacia +X. En la corona, T01 corresponde a la primera barra. Cada copia gira un sector. Las etiquetas del segundo extremo se leen desde su propio nudo. Las curvas no incluyen holgura ni compensación de fresa. El cierre global con mazo no está demostrado. La altura efectiva corresponde a physicalHeight. El parámetro H define el polo teórico.</p>'+
 '<p>Calibre plástico a escala 1:1 en una cama. Una lengüeta y tres alojamientos, de izquierda a derecha con 0.10, 0.20 y 0.30 mm de holgura normal. Comienza por el más amplio. No forzar. No extrapolar a madera ni a capacidad mecánica.</p>'+catalog(book)),
 '01_Fichas.html':page('Geometría nominal · '+rev,summary(book,rev)+book.bars.map(b=>'<section>'+sheet(book,b)+'<p>'+rev+' · ESTUDIO · No fabricar en serie.</p></section>').join('')),
 '02_Familias.csv':familyCSV(state),
 '03_Posiciones.csv':csv(['id','tipo','inicio','fin','X1_mm','Y1_vertical_mm','Z1_mm','X2_mm','Y2_vertical_mm','Z2_mm'],book.placements.map(p=>[p.id,p.code,p.from,p.to,...p.a.toArray().map(prec),...p.p.toArray().map(prec)])),
 '04_Nudos.csv':csv(['nivel','piezas','puerto_1','puerto_2','angulo_3D_deg','proyectado_deg','media_proyeccion_deg','contacto_muestreado_mm'],activeNodes(book).flatMap(v=>v.seams.map(s=>[v.k,v.arms.length,s.a,s.b,prec(deg(s.real)),prec(deg(s.angle)),prec(deg(s.angle/2)),prec(s.contact)]))),
 '05_Cargas.html':page('Hipótesis de cargas · '+rev,report(book,g,scenarioData)),
 '06_Demanda_triangulada_kN.csv':forceCSV(g),
 '07_Configuracion.json':JSON.stringify({rev,geometry:c,physicalHeight:heightOf(c),baseDiameter:book.dim.base,sky:book.sky,kerf,trim,stock:state.stock,example:scenarioData,check:book.check,release:false},null,2),
 '08_Calibre_no_estructural_mm.stl':trial(c)
 }
 if(packing)files['09_Balance.csv']=csv(['tablon','familias','largos_mm','corte_mm','saneado_mm','sobrante_mm','destino'],packing.bins.map((b,i)=>[i+1,b.items.map(x=>x.name).join(' + '),b.items.map(x=>F(used(x,c.D),1)).join(' + '),F(b.loss),F(2*trim),F(b.rest),'PENDIENTE']))
 for(let b of book.bars){
  files['STL_mm/'+b.code+'.stl']=stlFrom([{arr:b.surface.arr}])
  files['DXF_proyecciones/'+b.code+'_E1.dxf']=dxf([['PERFIL_E1',b.start.cad,false]])
  files['DXF_proyecciones/'+b.code+'_E2.dxf']=dxf([['PERFIL_E2',b.finish.cad,false]])
 }
 addPurchase(files,state)
 return files
}
export function zipStudy(state,scenarioData){if(!state.packing||!state.book.valid||state.guard?.ok===false)throw Error('Configuración bloqueada');return zip(filesFor(state,scenarioData))}
export function bulkStudy(state){
 const {book,rev,mode,models,guard}=state
 if(!guard.ok||!(mode==='tri'?state.geomOK:book.valid))throw Error('Solo geometría revisada que quepa en el material')
 let files={},index=[]
 if(mode==='tri'){
  models.forEach((f,i)=>f.rails.forEach((r,j)=>{
   const code='Marco'+(i+1)+'-'+['A','B','C'][j]
   let bytes=stlFrom([{g:r.g}])
   for(let q=1;q<=book.cfg.n;q++){
    let id=code+'-'+String(q).padStart(2,'0')
    files['Marcos/'+id+'.stl']=bytes
    index.push([id,code,rev,'','',F(r.len)])
   }
  }))
 }else{
  const byCode=new Map(book.bars.map(b=>[b.code,{bytes:stlFrom([{arr:b.surface.arr}]),b}]))
  for(let p of book.placements){
   const {bytes,b}=byCode.get(p.code)
   const stage=book.cfg.m-b.a.k+1
   files['Etapa_'+String(stage).padStart(2,'0')+'/'+p.id+'.stl']=bytes
   index.push([p.id,p.code,rev,p.from,p.to,F(b.span)])
  }
  files['Familias.csv']=familyCSV(state)
  files['Posiciones.csv']=csv(['id','X1','Y1_vertical','Z1','X2','Y2_vertical','Z2'],book.placements.map(p=>[p.id,...p.a.toArray().map(prec),...p.p.toArray().map(prec)]))
 }
 files['Inventario.csv']=csv(['pieza','familia','revision','desde','hasta','exterior_mm'],index)
 files['LEER.txt']='ZOME CADUAÑO · '+rev+' · '+index.length+' STL en mm.\r\n'+(mode==='tri'?'Marcos independientes. Cada marco comparte un origen de referencia.':'Una pieza local por posición. La cara exterior corresponde a Z máximo. Las repeticiones de cada familia tienen geometría idéntica. El orden de carpetas va de abajo a arriba y no define un orden de inserción seguro.')+'\r\nModelos de estudio sin compensación ni holgura. Sin autorización de obra ni corte en serie. Cierre con mazo, resistencia y cero desperdicio pendientes.'
 files['Configuracion.json']=JSON.stringify({geometry:book.cfg,height:heightOf(book.cfg),mode:mode==='tri'?'marcos':'entramado',stock:state.stock,kerf:state.kerf,trim:state.trim,release:false},null,2)
 addPurchase(files,state)
 return zip(files)
}
export function install(info,save){
 $('bulk').onclick=$('zipAll').onclick=()=>{
  let s=info()
  if(s.guard.ok&&s.geomOK)save('Caduaño-'+s.rev+'-'+(s.mode==='tri'?'Marcos':'Zome')+'-todos-STL.zip',bulkStudy(s))
 }

 scrum(info,save)
 function levels(){
  let {book}=info(),m=book.cfg.m-Math.max(0,(book.cfg.top||0)-1),v=$('bands').value
  $('bands').innerHTML=Array.from({length:m},(_,i)=>'<option>'+i+'</option>').join('')
  $('bands').value=Math.min(m-1,v===''?2:+v)
 }
 function calculate(){
  $('stressResult').textContent='';$('stressDownload').hidden=true
  let {book}=info(),s=scenario(),g=gravity(book,s)
  $('rating').innerHTML=rating(info(),g)
  $('technical').hidden=info().mode==='tri'||info().mode==='doors'&&info().doorCount>0
  $('loads').innerHTML=(book.cfg.braced?'':'<p class=alert>Entramado activo de rombos. Las fuerzas que siguen corresponden a una alternativa con aros adicionales.</p>')+report(book,g,s)
 }
 $('forces').onclick=$('loadOpen').onclick=()=>{levels();calculate();$('analysis').showModal();$('analysis').scrollTop=0}
 $('analysisClose').onclick=()=>$('analysis').close()
 for(let id of ['bands','palm','wall','density','separate'])$(id).oninput=calculate
 $('loadcsv').onclick=()=>{let s=info();save(s.rev+'-triangulado-kN.csv',forceCSV(gravity(s.book,scenario())))}
 function show(i){
  let {book,rev}=info(),b=book.bars[i]
  $('item').value=i
  $('drawing').innerHTML=sheet(book,b)
  $('oneSTL').disabled=!b.valid||!info().guard.ok
  $('records').innerHTML=summary(book,rev)+catalog(book)+'<p>El paquete reúne una barra STL por familia, dos perfiles DXF de estudio por barra, fichas imprimibles, mapa de posiciones, balance, cargas y calibre de prueba. El ZIP está separado de los marcos triangulares independientes.</p><p><a href="Zome.lean" download>Descargar demostraciones de Lean 4</a> · Conteos, distancia y giro. La prueba no incluye resistencia, tolerancias ni fabricación.</p>'
  $('records').querySelectorAll('tbody tr').forEach((r,j)=>{r.dataset.row=j;r.classList.toggle('chosen',j===i);r.onclick=()=>show(j)})
  $('shop').scrollTop=0
 }
 $('measure').onclick=$('sheet').onclick=()=>{
  let {book,rev,node,mode}=info()
  $('item').innerHTML=book.bars.map((b,i)=>'<option value="'+i+'">'+b.code+' · '+dir(b.a)+' / '+dir(b.b)+'</option>').join('')
  $('revision').textContent=rev+' · '+(book.cfg.braced?'Triangulado':'Rombos')
  $('zip').disabled=$('zipAll').disabled=!book.valid||!info().guard.ok
  $('sheetLimit').hidden=info().guard.ok&&book.valid
  $('sheetLimit').textContent=info().guard.text||'Geometría pendiente de revisión. Paquete bloqueado.'
  $('shop').showModal();show(Math.max(0,mode==='rim'?book.bars.findIndex(b=>b.a.k===book.cfg.top&&b.a.k===b.b.k):info().baseTri?book.bars.findIndex(b=>b.code==='BASE'):mode==='full'?0:book.bars.indexOf(node.match[info().member||0])))
 }
 $('item').onchange=()=>show(+$('item').value)
 $('shopClose').onclick=()=>$('shop').close()
 $('oneSTL').onclick=()=>{let s=info(),b=s.book.bars[+$('item').value];if(s.guard.ok&&b.valid)save(s.rev+'-'+b.code+'.stl',stlFrom([{arr:b.surface.arr}]))}
 $('allCSV').onclick=()=>save(info().rev+'-familias.csv','\uFEFF'+familyCSV(info()))
 $('zip').onclick=$('fullPack').onclick=()=>{levels();let s=info();if(s.book.valid&&s.guard.ok)save('Zome-'+s.rev+'-estudio.zip',zipStudy(s,scenario()))}
 $('probe').onclick=()=>{
  let c=info().config
  $('gLabel').textContent=info().rev+' · Una lengüeta y tres alojamientos. Holgura por cara de izquierda a derecha, en mm. Muestras de 8 mm de espesor.'
  let poly=(a,x,y)=>'<polygon transform="translate('+x+' '+y+')" points="'+a.map(p=>p.join(',')).join(' ')+'"/>'
  const Q=gauge(c),cell=Q.size+6,h=Q.border+c.depth+8,ht=h+Q.height+21
  $('gaugeMap').innerHTML='<svg viewBox="0 0 '+(3*cell+2)+' '+ht+'"><g transform="translate(3 '+(ht-3)+') scale(1 -1)" fill="#c67d44">'+poly(Q.male,cell,0)+'<g fill="#23645b">'+trialGaps.map((gap,i)=>poly(gauge(c,gap).female,cell*i,h)).join('')+'</g></g>'+trialGaps.map((g,i)=>'<text x="'+(cell/2+cell*i)+'" text-anchor="middle" y="9" font-size="7">'+F(g,2)+'</text>').join('')+'</svg>'
  $('gauges').showModal()
 }
 $('getGauge').onclick=()=>save(info().rev+'-calibre-1a1.stl',trial(info().config))
 $('gaugeClose').onclick=()=>$('gauges').close()
}
const work=[
 [11,'Lados y niveles fijos','Mantener 16 lados y 7 niveles reales en asistentes, controles y ejemplos.','Verificado'],
 [11,'Marcos de madera','Retirar barras completas. Ajustar el ancho de 95 cm de altura entre nudos y repartir el mismo polín.','Parcial'],
 [11,'Intervención estructural','Verificar nuevos extremos y uniones, anillo inferior y recorrido de cargas. Ensayar una conexión completa.','Bloqueado'],
 [10,'Asistente de zócalo','Comparar diámetros de base, altura, óculo, 16 lados y compra. Ninguna propuesta se aplica automáticamente.','Verificado'],
 [10,'Taller de tres ejes','Rayos A/B, catálogo, registro, perfiles y remoción numérica por familias.','Parcial'],
 [10,'Corredera de 14°','Ensayar radios, holgura, secuencia de cierre y geometría del vértice antes de sustituir barras.','Bloqueado'],
 [10,'Pruebas físicas','Medir lote, puente, avances, salidas, prensas y cabezal. Validar con CAM del taller y revisión estructural.','Pendiente'],
 [1,'Geometría paramétrica','Cruzar ejes XYZ, ángulos, lados y niveles, con ambas proporciones áureas.','Verificado'],
 [1,'Comprobaciones en Lean 4','Identidades de conteo, distancia al cuadrado y giro escalado en coordenadas enteras.','Verificado'],
 [2,'Familias de barras completas','Comparar los dos extremos, el ancho, el giro y la envolvente con las fichas y el ZIP.','Verificado'],
 [2,'Nudos y base','Ver juntos los extremos de la corona, los nudos interiores de tres a seis vías y la base. Aislar un triángulo.','Verificado'],
 [2,'Triangulación','Conservar referencias separadas para rombos, aros H y marcos. Auditar número y posición de cada pieza.','Verificado'],
 [2,'Aprovechamiento de 10 pies','Incluir los extremos al optimizar las dos secciones y desglosar el corte.','Verificado'],
 [3,'Revisión de cargas','Comparar las dos idealizaciones, peso de muros y palma y equilibrio por nivel. Sin dictamen de capacidad.','Verificado'],
 [3,'Prueba de ajuste','Ensayar las tres holguras impresas. Registrar humedad, sección real, fresa, alcance, altura útil, tolerancia y repetibilidad en retazos.','Pendiente'],
 [3,'Cierre sin herrajes','Resolver direcciones de entrada no paralelas y retención al levantamiento. Validar secuencia con mazo.','Bloqueado'],
 [3,'Corona y base','Comparar el vértice común con un anillo de compresión. Verificar apoyos, puerta, arriostramiento y anclajes.','Pendiente'],
 [4,'Resistencia y durabilidad','Ingeniería local, madera clasificada y ensayos. Incluir viento, succión, humedad, fuego, termitas y protección de palma.','Bloqueado'],
 [4,'Cero desperdicio','Conciliar destino real de tablones, piezas, viruta y retazos. Bloquear serie hasta aprobación.','Bloqueado'],
 [5,'Gota y proporción de corte','Separar diámetro máximo, base y altura. Ofrecer ajuste a vértice y opción con óculo.','Verificado'],
 [5,'Armado DIY ascendente','Revisar modos antes y después del cierre y empuje radial. Incluir inventario y todo el lote STL.','Verificado'],
 [5,'Límite de madera','Bloquear tamaño real si alguna reserva supera los 3048 mm menos saneado. Conservar maqueta y estudio.','Verificado'],
 [5,'Control numérico externo','Verificar casos discretos con SVD y fuerzas con OpenSees. Repetir para la configuración definitiva.','Parcial'],
 [6,'Ensayo de cierre solo con mazo','Probar el montaje completo, sin recortes, palancas, adhesivo, herrajes ni ajustes en sitio. Validar la última barra y su retención.','Bloqueado'],
 [6,'Ombligo al cielo','Resolver deformación del borde, empuje por etapa y rigidez. Evaluar calor, vapor, CO, ventilación, evacuación y fuego antes de usar como temazcal.','Bloqueado'],
 [6,'Puertas a los cuatro rumbos','De una a cuatro hojas, medidas comerciales o propias por rumbo. Exportar las barras que cruzan el vano.','Verificado'],
 [6,'Soporte de vanos','Comprobar dinteles, jambas, continuidad de base, refuerzo, evacuación y recálculo.','Bloqueado'],
 [6,'Vista de marcos','Mantener visibles los encastres de cada familia viable y distinguir los que no caben.','Verificado'],
 [6,'Comprobación CNC por extremo','Comparar mesa, altura, inclinación, giro, profundidad y radio. Identificar las puestas pendientes.','Verificado'],
 [6,'Validación en taller','Confirmar la máquina instalada y simular herramienta, portaherramientas, colisiones y fijación para todas las familias.','Bloqueado'],
 [7,'Control por configuración','Comparar envolvente de stock, acceso de fresa, interferencias, giros de entrada, etapas y uso real de madera.','Parcial'],
 [7,'Ensayo de tres piezas','Verificar encastres planos con una sola dirección de entrada y holgura elegida. Validar físicamente.','Parcial'],
 [7,'Semáforo de seguridad','Separar peso estimado de resistencia y mostrar explícitamente las omisiones de huracanes, sismos y montaje.','Verificado'],
 [8,'Medidas manuales','Sincronizar diámetro y altura en metros, deslizadores, proporción libre y las dos orientaciones áureas.','Verificado'],
 [8,'Madera y costos','Cruzar cada ID de pieza con un único tablón. Sumar reservas, corte, saneado y retazos. Calcular en centavos por sección y bloquear vanos incompletos.','Verificado'],
 [8,'Variantes guardadas','Recuperar las dimensiones, forma, puertas, uniones, equipo y costos. Verificar la copia local e importación.','Verificado'],
 [8,'Preparación para obra','Separar avance digital de evidencia de taller. Incluir movimientos antes de la punta y entradas no paralelas.','Verificado'],
 [8,'Prototipo físico a escala real','Documentar en banco una barra con sus dos encuentros reales, tolerancias, humedad y orden de montaje. Probar la extracción y retención bajo supervisión.','Pendiente'],
 [8,'Paso a construcción','Revisión de ingeniería, ensayos, estabilidad temporal, materiales y trazabilidad completa de residuos.','Bloqueado'],
 [9,'Batea y transporte','Comparar el largo completo con la caja cerrada y el margen elegido. Permitir varios viajes, con peso opcional.','Verificado'],
 [9,'Ajuste de perfiles','Revisar el cuello, el saliente y la apertura sobre los dos cantos, a través del espesor y en los arcos. Bloquear excesos.','Verificado'],
 [9,'Selección de alternativas','Filtrar por φ, madera, batea y router. Ordenar los finalistas por tamaño y distinguir menor compra y merma.','Verificado'],
 [9,'Intercambio CAD','Editar sólidos STEP en FreeCAD y mallas en Blender. Verificar las proyecciones y posiciones de once configuraciones de referencia.','Verificado'],
 [9,'Esfuerzo comparativo','Contrastar cuatro hipótesis axiales contra un segundo cálculo numérico en configuraciones de referencia.','Verificado'],
 [9,'Prueba en el taller','Confirmar espacio de plantilla, sujeción, acceso de fresa y portaherramientas. Simular las dos puestas en el CAM local.','Pendiente'],
 [9,'Cierre de balance','Registrar recuperación efectiva de viruta, saneado, cortes y retazos antes de declarar cero desperdicio.','Bloqueado'],
 [10,'Configurador por zócalo','Elegir de 8 a 16 lados pares, niveles activos, altura, forma y rumbos. Conservar los parámetros al comparar.','Verificado'],
 [10,'Vanos sobre la base','Ajustar por bases y niveles. Medir separación y número de conexiones. Conservar la retícula cerrada ante un fallo.','Verificado'],
 [10,'Aprovechar remanentes','Comparar repartos y cruzar los ID de los horizontales con los sobrantes de la estructura.','Verificado'],
 [10,'Uniones en los bordes','Validar el acceso a las caras, el bloqueo, el cierre con mazo y la capacidad de cada nudo en prueba física.','Pendiente'],
 [11,'Acceso por una cara','Separar sombra inferior, profundidad y huecos internos por familia. Contrastar mallas de 0.5 y 0.25 mm.','Verificado'],
 [11,'Prueba adversaria de unión','No liberar el perfil pasante C5, las caras ocultas, el exceso de profundidad ni la interferencia de ajuste.','Bloqueado'],
 [12,'Registro de panel y carro','Comprobar patrones A/B, familias C y D y continuidad por secciones en las dos mesas.','Verificado'],
 [12,'Máquina y repetibilidad','Obtener confirmación de gálibo, paso longitudinal y medir diez ciclos con testigo.','Pendiente'],
 [13,'Configurador y rumbos','Verificar rumbos opuestos, alertas por cruce, altura por niveles y rombos o triángulos.','Verificado'],
 [13,'Prueba de taller','Verificar retención, colisiones, desviación de los testigos, cierre y material antes del lote.','Bloqueado'],
 [16,'Laterales a plomo','Cotas, milanos compartidos, ajuste de las diagonales y aislamiento en puertas y ventanas.','Geometría de estudio'],
 [17,'Paneles y diagnóstico','Separar cada barra y señalar la pieza exacta que limita el diámetro.','Implementado'],
 [19,'Eje compartido','Comparar pares 3D, trayectoria inclinada en XY, tolerancias lineales y angulares y desfase. Pendientes retención y ensayos físicos.','En prueba'],
 [18,'Muesca accesible','Simular el par y validar su trayectoria. Pendientes las pruebas de taller y el cierre del zome.','En prueba'],
 [14,'Aberturas sin marcos','Retirar barras completas, enlazar horizontales entre nudos, conservar o abrir la base y detectar cruces.','Verificado'],
 [14,'Panel de cuatro pasos','Plegar todos los controles. Comprobar selección, costos, guardado y archivos del modelo.','Verificado'],
 [14,'Nudos de borde','Medir el ajuste en madera, revisar montaje, estabilidad del vano y transferencia de cargas.','Bloqueado'],
 [15,'Fresado vertical','Incluir perfiles del borde en rayos por pieza y comparar una cara y dos con reposición manual.','Verificado'],
 [15,'Costos variables','Editar precio por polín, repuestos, cuna, horas y gastos. Comprobar el total con centavos.','Verificado'],
 [15,'Prueba en madera','Validar la unión local, el apoyo, el montaje y la máquina antes de liberar un lote.','Bloqueado'],
 [20,'Milano con asiento','Ver dos piezas en 3D con el cruce del nudo, comparar secciones, comprobar diámetros y ver el deslizamiento.','Implementado'],
 [20,'Prueba de montaje','Validar radio, entrada del cortador, testa, salida lateral, registro, nudo completo y resistencia física antes de modificar el lote.','Bloqueado'],
 [21,'Núcleo de retazos','Comparar planos de entrada, alojamiento abierto, tamaño del bloque y separación entre vecinos por nivel. Exportar el nudo de estudio.','Implementado'],
 [21,'Cierre del núcleo','Resolver levantamiento, juntas de encolado, giro entre extremos y acceso del útil. Probar armado, carga y humedad antes de usar.','Bloqueado'],
 [22,'Hub & Strut circular','Selector de unión, zome completo, base, corona, óculo y detalle de hombros curvos.','Implementado'],
 [22,'Barrido digital','Medir acceso, volumen de desbaste y altura inclinada por familia. Comparar mesa y cuna.','Implementado'],
 [22,'Prueba física','Resolver solapes, bloqueo exterior, cuna, recorrido, portaherramientas y ensayos de resistencia.','Bloqueado'],
 [23,'Disco de un polín','Fijar diámetro al ancho real y altura al grosor. Bloquear perfiles saturados y mostrar la circunferencia.','Implementado'],
 [23,'Barras completas','Aislar E1 y E2 con sus núcleos. Verificar posiciones, secciones y mallas de las copias. Exportar glTF, STL y CSV.','Implementado'],
 [23,'Validación del conjunto','Validar los nudos de los vanos, la corona de 16 entradas, la cuna, las tolerancias y la retención en una prueba física.','Bloqueado']
]
function scrum(info,save){
 $('scrum').onclick=()=>{
  const state=info(),{book,rev,mode}=state
  const familyCount=mode==='tri'?state.models.length*3:book.bars.length
  const tally=work.reduce((a,x)=>{a[x[3]]=(a[x[3]]||0)+1;return a},{})
  const scope=mode==='doors'&&state.doorCount?'Vanos de estudio':familyCount+' familias · '+familyCount*book.cfg.n+' piezas'
  $('sprintLive').innerHTML=readinessPanel(state)+'<p>'+rev+' · '+scope+' · '+work.length+' tareas del proyecto</p><div class="buyTiles">'+Object.entries(tally).map(([name,n])=>'<div><b>'+n+'</b>'+name+'</div>').join('')+'</div><p>El tablero reúne todas las variantes. Las tareas verificadas incluyen funciones de la app. Las notas se guardan por revisión en este navegador.</p>'
  $('sprintItems').innerHTML=work.map(([s,name,test,state],i)=>(work[i-1]?.[0]!==s?'<h3>Sprint '+s+'</h3>':'')+'<div class="task"><div><strong style="font-size:16px;letter-spacing:0">'+name+'</strong><p>'+test+'</p></div><div>'+state+'<br><input style="max-width:100%;padding:7px;width:160px" id="note'+i+'" placeholder="Nota de revisión" aria-label="Nota '+(i+1)+'"></div></div>').join('')
  work.forEach((_,i)=>{
   const el=$('note'+i),key='cad-'+rev+'-'+i
   try{el.value=localStorage.getItem(key)||''}catch{}
   el.onchange=()=>{try{localStorage.setItem(key,el.value)}catch{el.title='Guarda el CSV para conservar la nota'}}
  })
  $('sprintCSV').onclick=()=>save(rev+'-scrum.csv',csv(['sprint','tarea','aceptacion','estado','nota'],work.map((r,i)=>[...r,$('note'+i).value].map(x=>'"'+String(x).replaceAll('"','""')+'"'))))
  $('board').showModal()
 }
}
