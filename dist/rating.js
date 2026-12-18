import {kinematics} from './loads.js'
import {spread} from './precision.js'

// The only evidence that can be established by this viewer is digital.
// Workshop notes are not test results or an engineering sign-off.
export function readiness(s,st){
 const {book,guard,mode}=s,c=book.cfg
 const access=mode==='doors'&&s.doorCount>0,frames=mode==='tri'
 let reason=''
 if(s.unapplied)reason='Hay medidas pendientes de aplicar.'
 else if(access)reason='Falta resolver cómo se sostiene la estructura alrededor de las puertas.'
 else if(frames)reason='Los marcos son piezas separadas. Su conexión está pendiente.'
 else if(!book.valid)reason='Se detectaron errores de geometría en los encastres.'
 else if(!guard.ok)reason='Revisa las dimensiones y el corte de los tablones de 10 pies.'
 if(!reason){
  st??=kinematics(c.n,c.H/c.D,c.m,c.top,c.twist,c.cut,c.gain)
  if((c.braced?st.braced:st.free)>0)reason='Aun terminada, la estructura ideal tiene movimientos libres.'
 }
 if(reason)return {level:0,title:'Revisar el diseño',reason}
 const diff=book.bars.reduce((n,b)=>n+(spread(b,book)*180/Math.PI>1e-6?b.qty:0),0)
 const steps=st.stages.slice(1,-1),moving=steps.filter(r=>r.after>0).length
 const build=moving?' En '+moving+' de '+steps.length+' etapas intermedias, el conjunto aún puede moverse después de cerrar el aro.':' Falta verificar la estabilidad durante el armado.'
 const fit=diff?diff+' de '+book.placements.length+' barras tienen entradas no paralelas. Con los dos nudos ya fijos, esas barras no entran con un solo deslizamiento recto.':'El cierre completo con mazo está pendiente de ensayo.'
 return {level:1,title:'Modelo digital',reason:fit+build}
}
export function readinessPanel(s,st){
 const r=readiness(s,st)
 return '<section class="readiness"><div class="score"><strong>'+r.level+' / 5</strong><div><small>Preparación para obra</small><b>'+r.title+'</b></div></div><p>'+r.reason+'</p>'+
 '<p>Obra bloqueada. Esta escala del proyecto mide la evidencia disponible. No expresa un porcentaje de seguridad.</p>'+
 '<details><summary>Qué hace falta para avanzar</summary><ol>'+
 '<li>Modelo digital con medidas compatibles y revisión de estabilidad ideal.</li>'+
 '<li>Pruebas de taller en madera real. Comprobar la máquina y el ajuste de ambos extremos en un ensayo a escala 1:1.</li>'+
 '<li>Demostrar la secuencia de armado, el cierre con mazo y el aprovechamiento total de la madera en un prototipo supervisado con apoyos seguros.</li>'+
 '<li>Ensayos de uniones y revisión estructural local con cargas, viento, sismo, suelo, anclajes y montaje. Revisar fuego, humedad y ventilación según el uso.</li>'+
 '<li>Proyecto final revisado por responsables locales, documentación y autorizaciones aplicables para obra y uso.</li></ol>'+
 '<p>El nivel 0 indica que falta resolver el diseño digital. El visor solo puede acreditar el primer nivel. Las notas de Scrum y las pruebas en Lean no acreditan ensayos físicos.</p></details></section>'
}
const digits=(v,n=2)=>v.toLocaleString('es-MX',{maximumFractionDigits:n,minimumFractionDigits:n})
export function rating(s,g){
 const {book,guard}=s,c=book.cfg
 const doors=s.mode==='doors'&&s.doorCount>0,frames=s.mode==='tri'
 const count=c.braced?g.stability.braced:g.stability.free
 const moves=count>0
 const apex=c.top?'El borde abierto puede deformarse con cargas de un solo lado.':'Falta comprobar que la punta se mantenga unida.'
 const reason=doors?'Las puertas y ventanas cambian la continuidad de las barras. Falta revisar el apoyo de los bordes y la transferencia de cargas.':
  frames?'Se modelaron marcos separados. Falta resolver cómo se conectan y transmiten las cargas.':
  !book.valid?'Se detectaron problemas en los encastres. Tampoco se ha demostrado la resistencia de las piezas.':
  moves?'Con los apoyos fijos, el modelo articulado aún puede cambiar de forma. No se puede confiar en que se sostenga.':
  'El cálculo inicial no detectó movimientos libres en el modelo ideal. Falta saber cuánto peso aguantan la madera, las uniones y los anclajes.'
 const weight=doors||frames?'El cálculo del entramado íntegro no cubre esta variante.':moves?'Puede deformarse incluso antes de colocar la cubierta.':
  'La madera, la palma y el peso de muro asignado suman unos '+digits(g.total/1000)+' t en este ejemplo. La carga máxima que soporta sigue sin conocerse.'
 const rows=[
  ['Peso y cubierta',doors||frames?'Sin evaluar':moves?'Alerta de estabilidad':'Solo peso estimado',weight,doors||frames?'unknown':moves?'red':'amber'],
  ['Huracanes','Sin evaluar','Falta calcular la presión y la succión del viento en el terreno. Hay que verificar que la palma, las uniones y la base resistan el levantamiento.','unknown'],
  ['Sismos','Sin evaluar','Falta estudiar el suelo, el movimiento lateral, las uniones y la cimentación con el peso real de los muros.','unknown'],
  ['Armado con mazo','Pendiente',frames?'Las piezas de un marco pueden estudiarse por separado. El cierre entre marcos sigue abierto.':doors?'Los vanos necesitan una secuencia y apoyos propios.':'Hay que resolver el cierre de las dos puntas de cada barra y sostener las etapas incompletas. '+apex,'amber']
 ]
 return readinessPanel(s,g.stability)+'<div class="decision"><div class="decisionTitle"><span aria-hidden="true"></span>Rojo · No construir ni ocupar todavía</div><p>'+reason+'</p><p><strong>0 de 3 verificaciones de resistencia completas.</strong> El color indica si hay evidencia suficiente para construir. No predice la probabilidad de falla.</p></div><div class=plainRatings>'+rows.map(([title,status,text,tag])=>'<section><div class=row><span>'+title+'</span><span class="signal '+tag+'">'+status+'</span></div><p>'+text+'</p></section>').join('')+'</div>'+
 '<p class=nextCheck><b>¿Qué sí puedes hacer?</b> Probar encastres en una maqueta sin carga. Para pasar a obra se necesitan ensayos con la madera real y una revisión estructural local que incluya el montaje, el viento y el sismo.'+(!guard.ok?' Además, hay piezas o datos de corte fuera del límite del material.':'')+'</p>'+
 '<details><summary>Cómo leer los colores</summary><p>Rojo significa que hay un bloqueo para construir. Ámbar indica una comprobación parcial. Gris significa que el riesgo sigue sin evaluarse. La app no asigna verde con una simulación. Ninguna cifra equivale a una categoría de huracán ni a una magnitud de sismo que el zome pueda soportar.</p><p>Referencias de diseño en México · INEEL y CFE · <a target="_blank" rel="noopener" href="https://cecse.ineel.mx/cursos/CapituloDisenoViento.html">Viento</a> · <a target="_blank" rel="noopener" href="https://cecse.ineel.mx/cursos/fichas/TallerDisenoSismo.pdf">Sismo</a>.</p></details>'
}
