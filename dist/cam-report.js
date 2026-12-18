import {accessTotals} from './production.js'
import {fixturePlan} from './reserves.js'
import {toolFiles} from './cam-bits.js'
import {stations,tools,F,fitGap,rays,audit,materials} from './cam-core.js'
import {engrave,neighbors,coupon} from './cam-design.js'
import {simulate,trial} from './cam-sim.js'
import {zip,stlFrom,dxf,familyCSV} from './workshop.js'
import {heightOf} from './precision.js'
import {purchase,boardsCSV} from './purchase.js'
export function inspect(s,b,o,run,visual=false){
 const {book,stock,bedMM}=s,{w,t}=book.cfg
 const g=b.span<=3000&&b.span>0?rays(b.surface.arr,b.span,w,t):null
 const r=audit(b,book,o,stock,bedMM,g)
 if(run&&g&&b.span<=r.s.cap&&book.valid){
  const p=book.placements.find(q=>q.code===b.code)
  const x=simulate(b,g,o,p,visual)
  r.sim=x
  r.issues.push(...x.c.bad.map(a=>'R9 · '+a+' → Reubicar la prensa y revisar los enlaces.'))
  r.warn.push(...x.c.unknown.map(a=>'R7/9 · '+a))
  if(x.worst>.2)r.issues.push('R1/3 · Diferencia de espesor '+F(x.worst)+' mm en XY '+x.where+' → Revisar el acceso y el relieve de ambas caras.')
 }
 if(r.issues.length||r.warn.length)r.status='NO FABRICABLE'
 return r
}
export const csv=rows=>'\ufeff'+rows.map(r=>r.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n')
const A=end=>end.angles.map(x=>F(x,5)).join(' / ')
export function listCSV(s,rows){
 const headers=['pieza','familia','cantidad','largo_mm','ancho_mm','espesor_mm','nudo_A','vecinas_A','izq_der_inclinacion_giro_A_grados','union_A','nudo_B','vecinas_B','izq_der_inclinacion_giro_B_grados','union_B','puestas','cara_y_giro','largo_con_sacrificio_mm','fresas_por_seccion','min_referencia_familia','formula_mm_div_mm_min','sobra_mm3','exceso_de_corte_mm3','error_espesor_max_mm','ubicacion_xy_mm','estado','incidencias','pendientes']
 const data=[]
 for(const p of s.book.placements){
  const r=rows.find(x=>x.code===p.code)
  if(!r)continue
  const [v1,v2]=neighbors(s.book,p),x=r.sim,name='Estudio '+s.book.cfg.profile+' pasante'
  data.push([p.id,p.code,1,F(r.L,6),r.w,r.t,p.from,v1,A(r.ends[0]),name,p.to,v2,A(r.ends[1]),name,r.s.passes.length,r.s.passes.join(' / '),F(r.s.blank),x?.stats.stations,F(x?.stats.time),x?.stats.formula,F(x?.excess,5),F(x?.over,5),F(x?.worst),x?.where,r.status,r.issues.join(' | '),r.warn.join(' | ')])
 }
 return csv([headers,...data])
}
export function fixturePack(w,o){
 const S=stations(1000,w,o),lines=[]
 const box=(x,y,l,h,layer)=>lines.push([layer,[[x,y],[x+l,y],[x+l,y+h],[x,y+h]],true])
 const circle=(x,y,r,layer)=>lines.push([layer,Array.from({length:72},(_,i)=>[x+r*Math.cos(i*Math.PI/36),y+r*Math.sin(i*Math.PI/36)]),true])
 const W=w+145
 box(-10-o.ear,0,1020+2*o.ear,W,'CARRO')
 box(-o.ear,72.5,1000+2*o.ear,w,'STOCK_1000')
 box(-10-o.ear,72.5,10,w,'TOPE_E1')
 box(-o.ear,60.5,1000+2*o.ear,12,'DATUM')
 for(const [i,start] of S.starts.entries()){
  circle(60+start,10,4.05,'POSICION')
  circle(90+start,W-40+i*12,3.2,'CONTROL_'+(1+i))
 }
 if(o.ear>=40)for(const [x,y,r] of [[-26,14,4.2],[1023,w-24,5.2]]){
  circle(x,72.5+y,r,'TESTIGO_A')
  circle(x,72.5+w-y,r-.2,'LLAVE_B')
 }
 return {'carro-estudio-1000.dxf':dxf(lines),'LEEME.txt':recipe+' Mesa '+o.tableX+' × '+o.tableY+' mm. Solo para L=1000, ajustar E2 a cada largo. Extremos de '+o.ear+' mm. Con menos de 40 mm faltan las llaves. Ensayar el paso bajo puente y la salida lateral sin motor. Solo las dos envolventes de referencia tienen diseño de fixture detallado. Vuelve a proyectar llaves y guías para otros tamaños. Sin liberación.'}
}
export function trialPack(o,w,t){
 const q=coupon(o,w,t),out={}
 for(const sex of ['H','M']){
  const x=trial(o,w,t,sex)
  out[sex+'-retazo-estudio.stl']=stlFrom([{g:sex==='H'?q.female:q.male}])
  out[sex+'-simulacion.json']=JSON.stringify({stats:x.stats,etapas:x.visual.labels,incidencias:x.errors,exceso:x.excess,sobrecorte:x.over},null,2)
 }
 out['LEEME.txt']='PROBETA DIGITAL BLOQUEADA. Dos retazos de '+q.L+' × '+w+' × '+t+' mm. Cola lateral de 14°, H '+q.h+' mm, M '+q.m+' mm, cuello '+o.root+' mm. Holgura por flanco '+o.gap+' mm. '+fitGap(o).status+'. Evaluar radios y sujeción. No reproduce la corona, no es un fichero de máquina.'
 return out
}
export const table=(h,rows)=>'<div class="camScroll"><table><thead><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
export const recipe='E1 a la izquierda. Mueve el carro paralelo a X sin girarlo. Encaja el índice I y la llave de estación K. Para B, gira el polín una vez sobre su eje largo. E1 sigue a la izquierda. Comprueba las cavidades de la cara A contra las llaves de la cuna, vuelve a tocar Z y recorre las mismas estaciones. Los 30 mm por borde limitan la ventana de corte. Confirmar apoyo fuera de la mesa y gálibo real.'
export const notes='Las cotas se dan en mm. El modelo conserva la geometría del zome. Las ranuras heredadas son pasantes y la corredera de prueba es independiente. Los rayos verticales registran intervalos de material en A y B cada ≤0.5 mm. Error de ubicación XY por muestreo ≤0.354 mm. En discontinuidades se puede omitir un detalle subcelda y el error vertical puede alcanzar todo el espesor. Los volúmenes son sumas discretas y la diferencia máxima es el espesor de diferencia simétrica por columna, no una tolerancia de mecanizado. Incluye el grabado como trazo muestreado. Se utiliza la primera instancia por familia. Cambiar dígitos varía distancia y tiempo. La probeta usa cortes Z cada ≤0.1 mm con incertidumbre de posición ≤0.05 mm. La comprobación de colisiones usa cajas conservadoras, no incluye deflexión ni el entorno completo de la máquina. Tiempos de recorrido en minutos, distancia de cada fresa dividida entre su avance más movimiento Z y enlaces en vacío. Retirada virtual de 3 mm, sin cambios de herramienta, aceleración ni tiempo de registro. Solo simulación. No liberar código G ni uso estructural.'
export function catalog(){
 return table(['Herramienta','Operación','Ø','Filo','Ángulo','Vástago','Total'],tools.map((x,i)=>['<a target="_blank" rel="noopener" href="'+x.url+'">F'+(i+1)+' · '+x.id+'</a>',x.name,x.d,x.h,x.a?x.a+'°':'Plana',x.shank,x.L]))+'<p>Jenny · <a href="https://www.cadencemfgdesign.com/product-page/8676309-lb-the-little-b" target="_blank" rel="noopener">Ficha complementaria de Cadence</a>. Verificar semiángulo. 45718 solo para grabado decorativo. No usar para formar ingletes estructurales.</p>'
}
export function detail(r){
 const x=r.sim,g=r.g
 return '<p><b>'+r.code+' · '+r.qty+' × '+F(r.L)+' × '+r.w+' × '+r.t+' mm</b> · '+r.status+'</p><p>'+r.s.passes.join(' → ')+' · Stock mm '+F(r.s.blank)+' · Límites de acabado '+r.s.marks.map(v=>F(v)).join(' / ')+' · Desfase geométrico '+F(r.s.err)+' · Cota por eje con errores '+F(r.s.reg)+' · Altura apilada '+F(r.stack)+'</p>'+
 table(['Extremo','Izq. / der. / inclinación / giro °','R de perfil','Cuello','Hombro'],r.ends.map(p=>[p.label+' · N'+p.k+' '+p.id,A(p),F(p.radius),F(p.neck),F(p.land)]))+
 (g?'<p>'+g.N+' rayos · Sombra máxima '+F(g.shadow)+' mm · Profundidad exigida '+F(g.max)+' mm en '+g.where+' · Arista más delgada '+F(g.thin,5)+' mm.</p>':'')+
 (x?'<p><strong>Sobra '+F(x.excess/1000)+' cm³ · Sobrecorte '+F(x.over/1000,7)+' cm³ · Diferencia '+F(x.worst)+' mm en '+x.where+'</strong></p><p>'+x.stats.stations+'<br>'+x.stats.count+' tramos · '+x.stats.formula+' = '+F(x.stats.time)+' min'+(x.stats.missing.length?' · Completar '+x.stats.missing.join(', '):'')+'</p>':'<p>Remoción pendiente.</p>')+
 '<ul>'+r.issues.map(x=>'<li>'+x+'</li>').join('')+'</ul><p>'+r.warn.join(' ')+'</p>'
}
export function accessSummary(rows,t){
 if(!rows.length)return ''
 const a=accessTotals(rows)
 const left=Math.max(0,t-44)
 return '<div class="xyzReport"><b>Router de 3 ejes · husillo vertical</b><p>Solo cara A · '+a.one+' de '+a.qty+' piezas pasan el filtro de acceso. Con un volteo manual · '+a.two+' de '+a.qty+'.</p><p>'+a.under+' con caras ocultas desde arriba. '+a.through+' con cortes pasantes.'+(a.unsampled?' '+a.unsampled+' sin muestrear.':'')+'</p>'+
 (a.through&&left?'<p>En los cortes pasantes quedan al menos '+F(left)+' mm sin alcanzar incluso con A y B ('+F(t)+' − 2 × 22). No se autoriza profundizar la fresa.</p>':'')+
 '<p>Prueba geométrica de visibilidad y profundidad. Requiere comprobar diámetros, prensas y montaje. Los desplazamientos por secciones son lineales.</p></div>'
}
export function totals(rows){
 let pending=false,n=0,qty=0
 for(const r of rows){qty+=r.qty;if(!r.sim?.stats.time)pending=true;else n+=r.qty*r.sim.stats.time}
 return qty+' barras · '+rows.length+' familias · '+rows.filter(x=>x.status==='FABRICABLE').length+' familias fabricables · Tiempo de referencia '+(pending?'pendiente de simulación o avances':F(n/60,2)+' h')
}
function stockWithEars(s,o){
 if(s.book.openings)return s.budget?.p||null
 return fixturePlan(s.book,s.stock,s.kerf,s.trim,o.ear)
}
// Independent, one-face machining experiment. The structural solids stay unchanged.
export function shallowProposal(o,w,t){
 const q=coupon(o,w,t)
 const mouth=2*q.g,base=mouth+2*q.h*q.a,wall=(w-base)/2,back=t-q.h
 const limit=Math.max(0,Math.min(12.7,22,t-12,((w-24)/2-q.g)/q.a))
 q.male.dispose();q.female.dispose()
 const section=q.errors.length?'':`<svg role="img" aria-label="Sección transversal de la probeta hembra. La ranura se abre hacia la cara A y se ensancha en el fondo." viewBox="-1 -1 ${w+2} ${t+2}" style="max-height:134px;width:100%;margin:8px auto;display:block"><polygon points="${q.femalePts.map(([x,y])=>[x,t-y].join(',')).join(' ')}" fill="#f1c68a" stroke="#744221" stroke-width=".5"/><path d="M ${w/2} 0 v ${q.h}" stroke="#115954" stroke-width=".6" stroke-dasharray="1,1"/></svg>`
 return `<section><h3>Propuesta para una sola cara · 14°</h3><p>Ensayo en dos retazos de ${q.L} × ${w} × ${t} mm. La fresa entra por el extremo abierto, con el husillo vertical. Se mantiene el nudo original en el modelo.</p>${section}
 <p>Ranura de ${F(q.h)} mm de profundidad. Boca de ${F(mouth)} mm y fondo de ${F(base)} mm de ancho. Quedan ${F(wall)} mm a cada lado y ${F(back)} mm debajo.</p>
 <p>El límite geométrico por pared de 12 mm y altura de filo es ${F(limit)} mm. ${q.errors.join('. ')} Faltan el alivio del talón, la comprobación de la cuna, el cierre del nudo y la resistencia. Sin autorización de corte.</p></section>`
}
export function report(s,rows,o){
 const c=s.book.cfg,p=stockWithEars(s,o),f=fitGap(o),src=materials.find(a=>a[0]===s.sku),money=s.price
 const bars=[...rows].sort((a,b)=>b.L-a.L)
 return '<!DOCTYPE html><html lang="es"><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>Caduaño · Estudio CAM</title><style>body{font:15px/1.5 system-ui;color:#18313d;max-width:1050px;padding:3%;margin:auto}h1,h2{line-height:1.1}h2,a{color:#156057}header{border-top:7px solid #b1552a}b,li{color:#933e18}td,th{padding:6px 10px;border-bottom:1px solid #ccc;text-align:left}th{background:#e5f1ee}section{border-top:2px solid #214958;margin-top:20px;break-inside:avoid}.camScroll{overflow:auto}table{font-size:14px;width:100%}pre{white-space:pre-wrap}@media print{body,table{font-size:10pt}.camScroll{overflow:visible}button{display:none}}</style><header><p>CADUAÑO &nbsp; / &nbsp; INGENIERÍA DE MANUFACTURA &nbsp; / &nbsp; '+s.rev+'</p><h1>Revisión del zome · 3 ejes</h1><b>NO FABRICABLE · Estudio previo a cualquier corte</b><p>'+totals(rows)+'</p><button onclick="print()">Imprimir o guardar PDF</button></header>'+
 accessSummary(rows,c.t)+'<h2>Modelo evaluado</h2><p>Zócalo Ø '+F(s.book.dim.base)+' · Altura '+F(heightOf(c))+' · '+c.n+' lados · '+(c.m-c.top)+' niveles activos · '+(c.top?'Óculo libre estimado '+F(s.book.sky.clear):'Punta')+' · '+c.w+' × '+c.t+' × '+s.stock+' mm · Batea útil '+F(s.bedMM)+' mm · Mesa '+o.tableX+' × '+o.tableY+' · Z '+o.stroke+' · '+(o.both?'A + B':'Solo A')+'.</p>'+
 (p?'<p>'+p.bins.length+' polines con '+o.ear+' mm por extremo · '+(src?src[0]:'')+' · '+(money!=null?'$'+F(p.bins.length*money,2)+' MXN a $'+F(money,2)+' c/u':'Precio pendiente')+' · '+F(p.eff*100,2)+' % lineal incluidas reservas · '+F(s.book.check.volume*100/(c.w*c.t*p.bins.length*s.stock),2)+' % en sólidos teóricos antes de grabar. Retazos '+F(p.tail)+' mm, ancho de corte acumulado '+F(p.kerf)+' mm, saneado '+F(s.trim*2*p.bins.length)+' mm. Cero desperdicio pendiente. Confirmar grado y precio. '+(src?.[6]?'<a href="'+src[6]+'">Ficha de compra</a>':'')+'</p>':'')+
 '<p>Se conservan pendientes la resistencia del pino de cimbra, el armado, el viento, el sismo, las cargas, el fuego y la aptitud para temazcal. '+(s.book.openings?'Se ha descontado el material de los vanos. Se evalúan aparte los perfiles de borde.':'Retícula de referencia sin vanos.')+' Sin autorización de producción.</p>'+
 table(['Familia','Cantidad','Largo','Puestas','Batea','Sobra cm³','Δ mm','Min/pza'],bars.map(r=>[r.code,r.qty,F(r.L),r.s.passes.length,r.L>s.bedMM?'Excede':'Cabe',F(r.sim?.excess/1000),F(r.sim?.worst),F(r.sim?.stats.time)]))+
 shallowProposal(o,c.w,c.t)+'<h2>Acción propuesta</h2><p>Mantener los ejes. Ensayar primero en dos recortes una corredera lateral de 14° con acceso abierto. La ranura no debe atravesar la barra. Revisar la retención y la inserción del último elemento antes de rediseñar el vértice. Juego por flanco '+F(f.low)+' a '+F(f.high)+' mm. '+f.status+'.</p>'+
 ['H','M'].map(sex=>{const q=trial(o,c.w,c.t,sex);return '<p>Probeta '+sex+' · '+q.stats.formula+' · Sobra '+F(q.excess)+' mm³ · Exceso de corte '+F(q.over)+' mm³ · '+q.errors.join(' ')+'</p>'}).join('')+
 '<h2>Kit autorizado y registro</h2>'+catalog()+'<p>'+recipe+'</p><p>'+notes+'</p><pre>'+JSON.stringify(o,null,1)+'</pre><h2>Resultados por familia</h2>'+bars.map(r=>'<section>'+detail(r)+'</section>').join('')+'</html>'
}
export function pack(s,rows,o){
 const {w,t}=s.book.cfg,files={'informe.html':report(s,rows,o),'piezas.csv':listCSV(s,rows),'angulos.csv':familyCSV(s),'parametros.json':JSON.stringify({config:s.book.cfg,aberturas:s.layout||null,o},null,2)}
 const q=purchase(s)
 if(q.ok)files['reparto-calculadora.csv']=boardsCSV(q)
 const a=stockWithEars(s,o)
 if(a)files['compra-con-reservas.csv']=csv([['polin','familias','corte_mm','resto_mm','sacrificio_por_extremo_mm'],...a.bins.map((r,i)=>[i+1,r.items.map(x=>x.name).join(' / '),F(r.loss),F(r.rest),o.ear])])
 for(const [key,p] of [['fresas',toolFiles(o)],['guia',fixturePack(w,o)],['probeta',trialPack(o,w,t)]])for(const [k,v] of Object.entries(p))files[key+'/'+k]=v
 for(const b of s.book.bars)files['estudio/'+b.code+'.stl']=stlFrom([{arr:b.surface.arr}])
 for(const p of s.book.placements){
  const paths=engrave(p,s.book.bars.find(b=>b.code===p.code),w)
  if(paths.length)files['grabado/'+p.id+'.dxf']=dxf(paths.map(path=>['CARA_A_V'+tools[o.vee].a,path,false]))
 }
 return zip(files)
}
