import {fixturePlan} from './reserves.js'
import {F,stations,fitGap,defaults} from './cam-core.js'
import {spread} from './precision.js'
import {openingBudget} from './frances.js'
// Evaluate the proposed *normal* entry on each 3D miter. This tests
// a candidate seating surface, not the strength of an unmodelled groove.
export function normalChecks(v){
 const out=[]
 for(const e of v?.all?.filter(e=>e.ends)||v?.fresh||[])for(const end of e.ends)for(const f of end.incoming){
  const [X,Y,Z]=e.axes
  const deg=x=>Math.acos(Math.min(1,Math.abs(x)))*180/Math.PI
  out.push([e.id,end.id,f.id,F(f.angle,5),F(deg(f.normal.dot(Z)),5),F(deg(f.normal.dot(Y)),5),F(Math.abs(f.normal.dot(X)),6),deg(f.normal.dot(Z))>1e-4?'Acceso normal A/B inclinado':'Comprobar barrido y entrada lateral'])
 }
 return out
}
export function metrics(book,v,stock,kerf,trim,bed,opts=defaults,price=null){
 const o={...defaults,...opts},ear=o.ear
 const ids=new Map(book.bars.map(b=>[b.code,b.span]))
 const q=v?openingBudget(book,v,stock,kerf,trim,ear):null
 const items=q?.items||book.placements.map(e=>[e.id,ids.get(e.code),'Zome'])
 const a=items.map(x=>x[1])
 const p=q?q.p:stock>2*trim&&kerf>=.1&&trim>=0?fixturePlan(book,stock,kerf,trim,ear):null
 const max=Math.max(...a),min=Math.min(...a),qty=a.length
 const byLength=new Map()
 const calc=l=>{if(!byLength.has(l))byLength.set(l,stations(l,book.cfg.w,o));return byLength.get(l)}
 const count=a.reduce((r,l)=>r+calc(l).count,0),fits=test=>a.filter(test).length
 const nPass=count*(o.both?2:1),nOver=fits(l=>l>1000+1e-6)
 const stack=book.cfg.t+o.guide+(o.flat||0)+(o.sideClamp?0:o.clamp)
 const blocked=(v&&!v.complete)||!p||!book.valid||!qty||!Number.isFinite(max)
 const logistics=[fits(l=>l<=1000+1e-6),fits(l=>l<=bed),fits(l=>l+2*ear+2*trim<=stock),fits(l=>l<=calc(l).cap&&calc(l).side<=o.tableY)]
 const f=fitGap(o)
 const angles=book.bars.map(b=>spread(b,book)*180/Math.PI)
 const technical=[
  ['Retícula y vanos',!!(book.valid&&(!v||v.complete))],
  ['Perfil pasante · '+book.cfg.t+' mm frente a '+(o.both?44:22)+' mm de alcance combinado',book.cfg.t>(o.both?44:22)?false:null],
  ['Cierre recto simultáneo',v?null:Math.max(...angles)<1e-6],
  ['Holgura de probeta',f.low<0?false:o.loose==null?null:f.high<=o.loose],
  ['Espacio Z y paso bajo el puente',stack>o.stroke?false:o.bridge==null||o.flat==null?null:stack<=o.bridge],
  ['Fijación y barrido real',null],
  ['Madera medida y revisada',o.stockMeasured&&o.grain&&o.flat!=null?true:null]
 ]
 const log=Math.round(100*logistics.reduce((s,x)=>s+x,0)/Math.max(1,4*qty))
 const tech=technical.filter(x=>x[1]===true).length
 const boards=p?.bins.length??null,total=boards&&price!=null?boards*price:null
 const eff=p?a.reduce((s,x)=>s+x,0)/(stock*boards):0
 const families=new Set(items.map(a=>a[2]==='Zome'?a[0].split('-')[0]:a[0])).size
 const score=(tech/technical.length*.4+log/100*.25+eff*.2+qty/(nPass+families)*.15)*100
 const longest=items.find(x=>x[1]===max)?.[0]
 const problems=[]
 if(nOver)problems.push(nOver+' piezas superan 1 m. '+longest+' mide '+F(max,2)+' mm, excede el límite por '+F(max-1000,2)+' mm.')
 if(!p)problems.push('No se pudo repartir la madera. Revisa largo de compra, saneado y reservas.')
 if(ear<40)problems.push('La guía requiere 40 mm por extremo. Tienes '+ear+' mm.')
 const zone=calc(max)
 if(max>zone.cap)problems.push('El carro cubre '+F(zone.cap)+' mm en tres posiciones. Ajusta el largo o el solape.')
 if(zone.side>o.tableY)problems.push('La cuna ocupa '+F(zone.side)+' mm. Solo hay '+o.tableY+' mm en Y.')
 if(stack>o.stroke)problems.push('Conjunto de '+F(stack)+' mm frente a '+o.stroke+' mm en Z. Revisa la cuna.')
 if(o.bridge!=null&&stack>o.bridge)problems.push('El conjunto supera el puente por '+F(stack-o.bridge)+' mm.')
 return {longest,problems,q,p,qty,min,max,boards,total,ear,nPass,eff,logistics,log,technical,tech,score,stack,families,nOver,count,blocked:!!blocked,
   groups:calc(max).count,filing:!blocked&&!problems.length}
}
export function describe(info,o){
 const s=info(),v=s.integrated?.plans.length?s.integrated:null
 if(!s.book?.valid||s.mode==='tri'||s.guard.profile)return '<p>Vista auxiliar. Revisa el perfil antes de cotizar.</p>'
 if(v&&!v.complete)return '<div class=camStop role=alert>'+v.conflicts[0]+' Se conserva la estructura íntegra.</div>'
 const m=metrics(s.book,v,s.stock,s.kerf,s.trim,s.bedMM,o,s.price)
 if(m.blocked)return '<p>Faltan datos de corte o una reserva es más larga que el polín.</p>'
 const rows=m.technical.map(([k,z])=>'<li>'+k+' · '+(z===null?'pendiente':z?'cumple':'conflicto')+'</li>').join('')
 const checks=normalChecks(v)
 const cash=m.total==null?'Precio pendiente':'$'+m.total.toLocaleString('es-MX')+' MXN'
 return '<div class="resultCNC"><b>Prefactibilidad · Sin liberar</b><p>Técnica '+m.tech+'/7 · Logística '+m.log+' %</p><p>'+m.boards+' polines con reservas · '+cash+'<br>'+m.qty+' piezas · '+m.nPass+' puestas · '+(o.both?m.qty:0)+' volteos</p><details><summary>Qué limita la fabricación</summary><ul>'+rows+'</ul><p>Se comprueban largo de 1 m, batea, compra con reservas y cobertura XY. Cumplen '+m.logistics.join(' / ')+' de '+m.qty+' en cada prueba. No incluye peso ni amarre.</p><p>Altura apilada '+F(m.stack)+' mm. Verifica el paso con la herramienta montada. La carrera Z y el gálibo son medidas distintas.</p><p>'+F(m.eff*100,2)+' % lineal dentro de las piezas. '+F(m.qty*2*m.ear/1000,2)+' m en extremos de sujeción, '+F(m.p.tail/1000,2)+' m de retazos. Faltan destinos de viruta y cortes.</p>'+(checks.length?'<p>'+checks.filter(x=>+x[4]>.0001).length+' de '+checks.length+' bisectrices de ejes están inclinadas respecto a la fresa vertical. Consulta contactos.csv. Este ángulo por sí solo no demuestra acceso al corte.</p>':'')+'<p>Estimación dimensional. La estabilidad, las uniones y la fabricación siguen pendientes.</p></details></div>'
}

