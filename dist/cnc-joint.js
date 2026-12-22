// Fixed-axis 3D setup plan for the perpendicular hub/strut coupon.
// Machine Z is aligned to the receiver's open face for the hub, and to
// the tenon end face for the strut. Every setup is static: XYZ only.
import * as T from './three.js'
import {tools,defaults} from './cam-core.js'

const V=(...a)=>new T.Vector3(...a)
const abs=Math.abs
const tool=id=>tools.find(x=>x.id===id)
const finite=n=>Number.isFinite(n)

function bounds(arr){
 const min=V(Infinity,Infinity,Infinity),max=V(-Infinity,-Infinity,-Infinity),p=V()
 for(let i=0;i<arr.length;i+=3){
  p.fromArray(arr,i)
  min.min(p);max.max(p)
 }
 const size=max.clone().sub(min)
 return {min:min.toArray(),max:max.toArray(),size:size.toArray()}
}
function orient(arr,matrix){
 const out=new Float64Array(arr.length),p=V()
 for(let i=0;i<arr.length;i+=3)p.fromArray(arr,i).applyMatrix4(matrix).toArray(out,i)
 const box=bounds(out)
 for(let i=0;i<out.length;i+=3){
  out[i]-=box.min[0];out[i+1]-=box.min[1];out[i+2]-=box.min[2]
 }
 return {arr:out,bounds:box}
}
function fitsFootprint(size,cam){
 const [x,y]=size,[X,Y]=[cam.tableX,cam.tableY]
 return x<=X+1e-7&&y<=Y+1e-7||y<=X+1e-7&&x<=Y+1e-7
}

// Both coupon solids are built with their full 90 mm face in the XY
// table plane and the real 39 mm section thickness on machine Z.
// The open dovetail profile is machined from face A and then from B,
// with a manual 180° flip. No fourth axis or angled spindle is required.
const receiverToMachine=new T.Matrix4()
const strutToMachine=new T.Matrix4()

export function perpendicularMachineMeshes(model){
 if(!model?.prismH||!model?.prismM)throw Error('Faltan los sólidos del hub y del strut.')
 const receiverSource=model.prismHLocal??model.prismH
 const strutSource=model.prismMLocal??model.prismM
 return {
  receiver:orient(receiverSource,receiverToMachine),
  strut:orient(strutSource,strutToMachine),
  matrices:{
   receiver:receiverToMachine.toArray(),
   strut:strutToMachine.toArray()
  }
 }
}

export function perpendicularCncPlan(model,cam={}) {
 const c={...defaults,...cam},m=model?.marks,p=model?.p
 if(!m||!p)throw Error('Faltan las medidas de la probeta perpendicular.')
 const machine=perpendicularMachineMeshes(model)
 const receiver=machine.receiver.bounds.size,strut=machine.strut.bounds.size
 const flat=tool('46315-K'),finish=tool('46170-K'),dovetail=tool('45804')
 const fixture=c.guide+(c.clamp||0)+(c.flat||0)
 const checks=[]
 const add=(id,label,ok,actual,limit,detail)=>checks.push({id,label,ok:!!ok,actual,limit,detail})
 add('angle','Ejes receiver / strut a 90°',abs(p.angle-90)<1e-7,p.angle,90,'Ángulo entre los ejes de las dos maderas.')
 add('wall','Pared residual mínima de 12 mm',m.wall>=12,m.wall,12,'Espesor de madera que permanece bajo el alojamiento.')
 add('shoulder','Hombro mínimo de 10 mm',m.shoulder>=10,m.shoulder,10,'Apoyo de cada lado del cuello.')
 add('radius','Radio interior mínimo R3.2',p.round&&m.radius>=3.2,m.radius,3.2,'Radio interior compatible con la fresa recta de Ø6.35.')
 add('root','Ancho de fondo para fresa dovetail Ø12.7',m.cut>=0,m.floorWidth,dovetail?.d??null,'El ancho del fondo debe admitir el diámetro de corte.')
 add('dovetail-depth','Profundidad dentro del filo de 12.7 mm',p.depth<=Math.min(22,(dovetail?.h??0)-.5),p.depth,Math.min(22,(dovetail?.h??0)-.5),'Se conserva 0.5 mm de margen respecto del largo de filo.')
 const faceDepth=p.w/2+.2
 add('two-face-depth','Profundidad por cara para el perfil pasante A/B',faceDepth<=22,faceDepth,22,'Cada cara se mecaniza a mitad de espesor más 0.2 mm de solape; las dos puestas se registran y no deben superar 22 mm.');

 add('dovetail-angle','Único socavado: cola de milano 14°',abs((dovetail?.a??0)-14)<1e-8,(dovetail?.a??null),14,'No se autorizan otros socavados.')
 add('fit-low','Holgura mínima con tolerancia ±0.2 mm/pieza',m.low>=0,m.low,0,'Holgura nominal por lado menos 0.4 mm de acumulación.')
 add('stock','El macho permanece dentro de la sección',m.stockMargin>=0,m.stockMargin,0,'No debe salir del polín real.')
 add('capture','Captura geométrica positiva',m.capture>0,m.capture,0,'No es una calificación de resistencia ni retención estructural.')
 add('rough-pass','Desbaste máximo de 3 mm por pasada',(c.pass?.[0]??3)<=3,c.pass?.[0]??3,3,'Avance escalonado para desbaste.')
 add('receiver-table','Retazo receptor cabe en la mesa',fitsFootprint([receiver[0],receiver[1]],c),[receiver[0],receiver[1]],[c.tableX,c.tableY],'Dimensiones del receptor después de orientar la boca hacia el husillo.')
 add('strut-table','Retazo del strut cabe en la mesa',fitsFootprint([strut[0],strut[1]],c),[strut[0],strut[1]],[c.tableX,c.tableY],'Dimensiones del macho con su eje longitudinal sobre la mesa.')
 add('receiver-z','Gálibo Z del receptor con fixture',receiver[2]+fixture<=c.stroke,receiver[2]+fixture,c.stroke,'Altura de sección más guía, prensa y desnivel.')
 add('strut-z','Gálibo Z del strut con fixture',strut[2]+fixture<=c.stroke,strut[2]+fixture,c.stroke,'Altura de sección más guía, prensa y desnivel.')
 add('mesh','Ambas mallas cerradas',model.audit?.every(x=>x.ok&&x.open===0),model.audit?.map(x=>({open:x.open,volume:x.volume})), 'open=0 y volumen positivo','Auditoría de malla triangular.')

 const issues=checks.filter(x=>!x.ok)
 const pass=issues.length===0
 const passes=Math.min(3,c.pass?.[0]??3)
 return {
  schema:'zome-cnc-3axis-v1',
  status:pass?'GEOMETRÍA_3_EJES_COMPATIBLE':'BLOQUEADO',
  geometryPass:pass,
  machiningAuthorized:false,
  gcodeGenerated:false,
  toolpathCollisionSimulation:false,
  machine:{axes:3,toolAxis:'Z fijo durante cada operación',fourthAxis:false,table:[c.tableX,c.tableY],zStroke:c.stroke,fixtureHeight:fixture},
  units:'mm',
  tools:{
   rough:{id:flat?.id,diameter:flat?.d,fluteLength:flat?.h,maxPass:passes},
   finish:{id:finish?.id,diameter:finish?.d,fluteLength:finish?.h},
   dovetail:{id:dovetail?.id,diameter:dovetail?.d,fluteLength:dovetail?.h,anglePerSide:dovetail?.a,maxDepth:Math.min(22,(dovetail?.h??0)-.5)}
  },
  registration:{datumHoles:2,diameter:6,location:'Caras no estructurales, separadas fuera de hombros y alojamiento',status:'Coordenadas pendientes de resolver con la sujeción real'},
  throughProfile:{sectionThickness:p.w,cutDepthEachFace:faceDepth,overlap:2*faceDepth-p.w,faces:['A','B']},
  setups:[
   {id:'HUB-A',part:'receiver',fixture:'Cuna fija; cara A hacia arriba con dos datums de registro Ø6 mm en zona no estructural',spindleAxis:'Z fijo, normal a la cara A',faceDepth,operations:['46315-K · retirar hasta '+faceDepth.toFixed(2)+' mm en pasadas ≤ '+passes+' mm','45804 · flancos de cola de milano de 14°','46170-K · contorno y acabado de la cavidad'],axisMotion:'XYZ; sin rotación durante el corte'},
   {id:'HUB-B',part:'receiver',fixture:'Volteo manual de 180°; localizar en los mismos dos datums Ø6 mm',spindleAxis:'Z fijo, normal a la cara B',faceDepth,operations:['Repetir la misma cavidad desde B hasta '+faceDepth.toFixed(2)+' mm, con 0.2 mm de encuentro','46170-K · terminar el perímetro exterior y comprobar el paso completo'],axisMotion:'XYZ; volteo manual entre puestas'},
   {id:'STRUT-A',part:'strut',fixture:'Cuna angular fija; cara A hacia arriba, con dos datums Ø6 mm fuera del hombro',spindleAxis:'Z fijo, normal a la cara A',faceDepth,operations:['46315-K · perfilar macho a '+faceDepth.toFixed(2)+' mm por cara, pasadas ≤ '+passes+' mm','45804 · flancos de 14°','46170-K · hombros y contorno'],axisMotion:'XYZ; sin rotación durante el corte'},
   {id:'STRUT-B',part:'strut',fixture:'Volteo manual de 180°; reubicar los mismos datums Ø6 mm',spindleAxis:'Z fijo, normal a la cara B',faceDepth,operations:['Repetir el perfil macho desde B hasta '+faceDepth.toFixed(2)+' mm, con 0.2 mm de encuentro','46170-K · acabar hombros y verificar coincidencia A/B'],axisMotion:'XYZ; volteo manual entre puestas'}
  ],
  stock:{
   receiver:{size:receiver,footprint:[receiver[0],receiver[1]]},
   strut:{size:strut,footprint:[strut[0],strut[1]]}
  },
  checks,issues:issues.map(x=>x.id),
  limitations:[
   'El plan verifica geometría, envolventes de stock y gálibo; no genera código G.',
   'La simulación de colisiones del portaherramientas, tuerca ER11, prensas y topes debe hacerse en CAM con las dimensiones reales.',
   'Confirmar el sentido de veta, calidad y humedad de la madera y una probeta física antes de fabricar piezas estructurales.',
   'La compatibilidad geométrica no equivale a una capacidad de carga.'
  ]
 }
}
