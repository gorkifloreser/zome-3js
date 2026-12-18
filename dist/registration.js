import {stations,F} from './cam-core.js'
import {csv,table} from './cam-report.js'
import {zip,dxf} from './workshop.js'
export function panels(parts,o){
 const W=o.tableX-60,H=o.tableY-60
 const inner=W-72,strips=[],items=[]
 // Fixed grain. Each pocket owns its row and the spacing around it.
 const y=o.w/10,pitch=y+15,cap=Math.floor((H-72+15)/pitch)
 if(!(W>=380&&H>=380&&cap>0&&inner>0&&y>0)||parts.some(q=>!(q[1]>0&&q[1]/10<=inner)))return null
 const placements=parts.map(([id,L])=>({id,L:L/10})).sort((a,b)=>b.L-a.L||a.id.localeCompare(b.id))
 for(const {id,L} of placements){
  let j=strips.findIndex(x=>x+L<=W-36+1e-7)
  if(j<0){j=strips.length;strips.push(36)}
  const x=strips[j],Y=36+j%cap*pitch
  items.push([1+Math.floor(j/cap),id,x,Y,W-x-L,Y,L,y])
  strips[j]+=L+15
 }
 const lower=Math.ceil(placements.reduce((r,x)=>r+x.L+15,0)/((inner+15)*cap))
 const pins=[[W/2,15,6.1,'P1'],[W/2,H-19,6.1,'P2'],[50,15,8.4,'K']]
 return {W,H,items,cap,lower,pins,N:Math.ceil(strips.length/cap)}
}
export function register(s,o) {
 const parts=s.budget?s.budget.items:s.book.placements.map(e=>[e.id,s.book.bars.find(b=>b.code===e.code).span])
 if(!s.book.valid||s.mode==='tri'||s.integrated&&!s.integrated.complete||s.guard.profile||s.unapplied)return {html:'<p>Falta una geometría completa. Regresa al zome y revisa los avisos.</p>'}
 const g=panels(parts,{...o,w:s.config.w})
 if(!g)return {html:'<p>El panel es insuficiente para esta configuración.</p>'}
 const {N,W,H,pins,items,lower}=g
 const L=Math.max(...parts.map(x=>x[1])),q=stations(L,s.config.w,o),groups={},records=[['pieza','cara','estacion','desde_s','hasta_s','acabado_de','acabado_hasta','stock_min','testigo_I_s','testigo_K_s']]
 let total=0
 for(const [id,l] of parts){
  const a=stations(l,s.config.w,o)
  total+=a.passes.length;groups[a.count]=(groups[a.count]||0)+1
  for(const face of o.both?'AB':'A')a.starts.forEach((x,i)=>records.push([id,face,i+1,x,Math.min(x+a.usable,l),a.marks[i-1]||0,a.marks[i]||l,a.blank,x+60,x+90]))
 }
 const sketch=items.filter(a=>a[0]===1).map(([,id,x,y,,,l,w])=>'<rect x="'+x+'" y="'+y+'" width="'+l+'" height="'+w+'" fill="#b75f2c"/>').join('')
 const svg='<svg viewBox="-4 -4 '+(W+8)+' '+(H+8)+'" style="max-height:270px;width:100%" aria-label="Panel 1, cara A"><g transform="translate(0 '+H+') scale(1 -1)"><rect width="'+W+'" height="'+H+'" fill="#e8f1e9" stroke="#226458"/><path d="M'+W/2+' 0V'+H+'" stroke="#227872" stroke-dasharray="5 4"/>'+sketch+pins.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="#0b3543"/>').join('')+'</g></svg>'
 const html='<h3>Maqueta 1:10 · '+N+' paneles</h3><p>Mesa '+o.tableX+' × '+o.tableY+' mm. Panel '+W+' × '+H+' con 30 mm hasta cada borde de mesa y 36 mm de sacrificio. Interior '+(W-72)+' × '+(H-72)+' mm. Separación 15 mm, veta en X. Mínimo por filas '+lower+'.</p>'+svg+
 '<p>Primer panel, cara A. Conserva las pestañas y voltea sobre Y. E1 cambia de lado. x′ = '+W+' − x, y′ = y, z′ = '+F(s.config.t/10)+' − z. La familia conserva su código. Cada DXF ubica reservas rectangulares. Faltan pestañas y contornos definitivos.</p>'+table(['Referencia','A · X, Y','B · X, Y'],pins.map(([x,y,d,name])=>[name,x+', '+y,(W-x)+', '+y]))+
 '<p>P1 circular y P2 ranurado en Y. Traslada la única llave K antes de B. Las reservas dibujadas son rectángulos de estudio.</p><h3>Polín 1:1 · '+(o.both?'A y B':'Solo A')+'</h3>'+
 '<p>'+parts.length+' piezas, '+total+' registros, '+(o.both?parts.length:0)+' volteos. '+Object.entries(groups).map(([a,b])=>b+' con '+a+(a==='1'?' sección':' secciones')).join(' · ')+'.</p>'+
 '<p>Máximo '+F(L)+' mm · stock mínimo '+F(q.blank)+' mm. Fija E1 a la izquierda. Mueve el carro por X sin girarlo entre estaciones. '+(o.both?'En B gira sobre X, mantén E1 y vuelve a medir Z.':'Fija la cara A hacia arriba en todas las estaciones.')+'</p>'+
 table(['Estación','Ventana s, mm','Acabado único, mm'],q.starts.map((x,i)=>[i+1,F(x)+' – '+F(Math.min(L,x+q.usable)),F(q.marks[i-1]||0)+' – '+F(q.marks[i]||L)]))+
 '<p class="camStop">NO FABRICABLE · '+(q.count>3?'Más de tres posiciones. ':'')+(o.ear<40?'Reserva insuficiente para la llave. ':'')+'Verifica paso por X, mesa auxiliar, prensas y puente. La fresa de ¼″ no reproduce la miniatura y las uniones pasantes exceden el alcance del kit.</p>'
 const files=()=>{
  const f={'reservas.csv':csv([['panel','pieza','xA','yA','xB','yB','largo','ancho'],...items]),'carro.csv':csv(records),'registro.html':'<!doctype html><html lang="es"><meta charset=utf-8><title>Registro de estudio</title>'+html+'</html>'}
  for(let n=1;n<=N;n++)for(const side of 'AB'){
   const marks=[]
   const rect=(x,y,l,w,tag)=>marks.push([tag,[[x,y],[x+l,y],[x+l,y+w],[x,y+w]],true])
   rect(0,0,W,H,'PANEL');rect(36,36,W-72,H-72,'SACRIFICIO')
   for(const [panel,id,x,y,X,Y,l,w] of items)if(n===panel)rect(side==='A'?x:X,y,l,w,'RESERVA_NO_CORTAR')
   for(const [x,y,d,tag] of pins)marks.push([tag,Array.from({length:72},(_,i)=>{const a=i*Math.PI/36;return [(side==='A'?x:W-x)+d/2*Math.cos(a),y+d/2*Math.sin(a)+(tag==='P2'?(i<36?1:-1):0)]}),true])
   f['P'+n+'-'+side+'-estudio.dxf']=dxf(marks)
  }
  return zip(f)
 }
 return {html,files}
}

