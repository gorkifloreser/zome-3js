import {fixturePlan} from './reserves.js'
import {used,deg} from './math.js'
import {heightOf,blank} from './precision.js'

const f=(v,d=3)=>v.toFixed(d)
const metres=v=>f(v/1000,5)+' m'
const cash=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:2})
const money=cents=>cash.format(cents/100)
const near=(a,b)=>Math.abs(a-b)<1e-5
const sum=(rows,key)=>rows.reduce((total,row)=>total+row[key],0)
const seq=n=>String(n).padStart(2,'0')
const csv=rows=>'\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')
const mismatch='El reparto de tablones no coincide con el inventario o las medidas. No hay un total fiable para cotizar.'

// Do not round the model or pack it a second time. Match each reserved blank
// in the current layout to exactly one position in the full STL inventory.
export function purchase(s){
 const {book,stock,trim,kerf,rev,guard}=s
 const openings=!!(s.mode==='doors'&&s.doorCount)
 const reserve=!!s.cam&&s.mode!=='tri'
 const ear=reserve?s.cam.ear??0:0
 const p=openings?s.budget?.p:reserve?fixturePlan(book,stock,kerf,trim,ear):s.packing
 const types=openings||reserve?[...new Set(p?.bins.flatMap(b=>b.items)??[])]:s.types
 const c=book.cfg,frames=s.mode==='tri',nominal=s.sku?'Polín '+s.sku:(s.section??(c.t===89?89:38))===89?'4×4':'2×4'
 const model=openings?'Aberturas sobre '+(c.braced?'triángulos':'rombos'):frames?'Marcos independientes':c.braced?'Zome triangulado':'Zome de rombos'
 const ref=rev+(openings?'-V':frames?'-M':'-Z')+' · '+nominal
 const dims=nominal+' · '+c.t+' × '+c.w+' × '+stock+' mm'
 const geometry=model+' · '+c.n+' lados · '+(c.m-(c.top||0))+' niveles activos de '+c.m+' · '+(c.top?'Óculo N'+c.top:'Punta')+
  ' · Ø máximo '+metres(c.D)+' · Ø base '+metres(book.dim.base)+' · Altura '+metres(heightOf(c))
 const fail=error=>({ok:false,ref,geometry,error})
 if(s.unapplied)return fail('Hay medidas sin aplicar. Corrige el diámetro o la altura antes de cotizar.')
 if(openings&&!s.integrated?.complete)return fail('Corrige las aberturas en el paso 2 antes de calcular las piezas.')
 if(guard.ok&&!p&&reserve)return fail('Alguna reserva de sujeción supera el polín disponible o falta una medida de corte. Revisa el paso 3.')
 if(!guard.ok||!p)return fail((guard.text||'Revisa el ancho de corte y el saneado.')+' No se permiten empalmes. Ajusta el modelo antes de cotizar.')
 if(!s.geomOK)return fail(frames?'Hay marcos en los que no caben los perfiles. Ajusta el diámetro o la sección.':'Hay errores en los encastres o la geometría. Corrige el modelo antes de cotizar.')
 const families=[],queues=new Map(),seen=new Set()
 const add=(item,code,axis,span,ids,detail={})=>{
  if(!queues.has(item))queues.set(item,[])
  const family={code,axis,span,reserve:blank(span+2*ear),qty:ids.length,...detail}
  families.push(family)
  for(const pos of ids)queues.get(item).push({...pos,...family})
 }
 if(openings){
  const map=new Map(s.integrated.all.map(e=>[e.id,e]))
  for(const item of types){
   const e=map.get(item.name)
   if(!e)return fail(mismatch)
   add(item,e.id,e.L,e.span,[{id:e.id,from:e.from,to:e.to}],{start:e.bar.allow1,end:e.bar.allow2})
  }
 }else if(frames){
  // Each panel has a base plus two sides of equal length. The profiles
  // of the two sides keep their own identities, even in a shared bin.
  s.models.forEach((panel,i)=>panel.rails.forEach((rail,j)=>{
   const code='Marco'+(i+1)+'-'+'ABC'[j]
   const ids=Array.from({length:c.n},(_,q)=>({id:code+'-'+seq(q+1)}))
   add(types[2*i+(j===0?0:1)],code,null,rail.len,ids,{bevel:deg(rail.bevel),start:deg(rail.a),end:deg(rail.b)})
  }))
 }else{
  const byCode=new Map(types.map(item=>[item.name,item]))
  const positions=new Map(book.bars.map(b=>[b.code,[]]))
  for(const {code,id,from,to} of book.placements){
   if(!positions.has(code))return fail(mismatch)
   positions.get(code).push({id,from,to})
  }
  for(const bar of book.bars){
   const ids=positions.get(bar.code)
   if(ids.length!==bar.qty)return fail(mismatch)
   add(byCode.get(bar.code),bar.code,bar.L,bar.span,ids,{start:bar.allow1,end:bar.allow2})
  }
 }
 if(!types.length||types.some(v=>queues.get(v)?.length!==v.q)||queues.size!==types.length)return fail(mismatch)
 for(const queue of queues.values())queue.reverse()
 const boards=[],patterns=new Map()
 for(const bin of p.bins){
  const pieces=[]
  for(const item of bin.items){
   const part=queues.get(item)?.pop()
   if(!part||seen.has(part.id)||!near(part.reserve,used(item,c.D))||part.reserve<=0)return fail(mismatch)
   seen.add(part.id)
   pieces.push(part)
  }
  const wood=sum(pieces,'reserve'),total=wood+2*trim+bin.loss+bin.rest
  const gap=stock-2*trim-wood-(pieces.length-1)*kerf
  if(!pieces.length||!near(total,stock)||gap< -1e-6||!near(bin.rest,Math.max(0,gap-kerf))||bin.loss<0)return fail(mismatch)
  const key=pieces.map(part=>part.code).join(' + ')
  if(!patterns.has(key))patterns.set(key,{id:'P'+seq(patterns.size+1),key,count:0,wood,loss:bin.loss,tail:bin.rest})
  const pattern=patterns.get(key)
  pattern.count++
  boards.push({id:'T'+String(boards.length+1).padStart(3,'0'),pieces,pattern:pattern.id,wood,loss:bin.loss,tail:bin.rest})
 }
 const count=sum(families,'qty'),total=stock*boards.length
 if(!count||seen.size!==count||count!==(openings?s.integrated.all.length:frames?3*c.n*s.models.length:book.placements.length)||
  !near(sum(boards,'wood'),p.wood)||!near(sum(boards,'loss'),p.kerf)||!near(sum(boards,'tail'),p.tail)||
  !near(p.wood+p.kerf+p.tail+2*trim*boards.length,total))return fail(mismatch)
 const profile={wide:'Milano ancha',straight:'Lengüeta recta',compact:'Milano compacta'}[c.profile]
 const design='Corte de la forma '+f(c.cut??.5,5)+' · Giro por nivel '+f(deg(c.twist||0),2)+'°'+
  (reserve?' · Reserva de sujeción '+ear+' mm por extremo':'')+(frames?' · Tres piezas por marco':profile?' · '+profile+' · Cuello '+c.neck+' mm · Saliente '+c.depth+' mm':'')
 return {ok:true,ref,rev,geometry,design,frames,nominal,dims,t:c.t,w:c.w,stock,trim,kerf,
  top:c.top,count,boards,families,patterns:[...patterns.values()],total,wood:p.wood,loss:p.kerf,tail:p.tail,short:p.short??p.bins.filter(b=>b.rest>0&&b.rest<300).length,
  openings,ear,volume:openings?s.integrated.all.reduce((v,e)=>v+e.bar.volume,0):s.vol,stage:s.stage>=0,model}
}

// Monetary inputs are converted to integer centavos before multiplication.
function cents(raw){
 const match=String(raw).trim().match(/^(\d+)(?:[.,](\d{1,2}))?$/)
 if(!match)return null
 const v=Number(match[1])*100+Number((match[2]||'').padEnd(2,'0'))
 return Number.isSafeInteger(v)?v:null
}
export function quote(required,price='',extra='0',fees='0'){
 const unit=String(price).trim()===''?null:cents(price)
 const spares=String(extra).trim()||'0',other=cents(String(fees).trim()||'0')
 if(!/^\d+$/.test(spares)||!Number.isSafeInteger(required+Number(spares)))return {error:'Usa un número entero de tablones extra, desde cero.'}
 if(other===null||unit===null&&String(price).trim()!=='')return {error:'Escribe importes positivos o cero, sin separador de miles y con hasta dos decimales.'}
 const qty=required+Number(spares)
 const wood=unit===null?null:qty*unit,total=wood===null?null:wood+other
 if(total!==null&&!Number.isSafeInteger(total))return {error:'El importe supera el límite de cálculo exacto en centavos.'}
 return {required,qty,spares:Number(spares),unit,wood,other,total}
}
export function familiesCSV(r){
 return csv([['revision','modelo','nominal','espesor_mm','ancho_mm','familia','piezas','eje_mm','exterior_mm','reserva_por_pieza_mm','reserva_total_mm',
  ...(r.frames?['angulo_inicial_deg','angulo_final_deg','bisel_deg']:['exceso_inicio_mm','exceso_fin_mm']),'estado'],
 ...r.families.map(b=>[r.rev,r.model,r.nominal,r.t,r.w,b.code,b.qty,b.axis==null?'':f(b.axis,6),f(b.span,6),f(b.reserve,1),f(b.qty*b.reserve,1),
  f(b.start,6),f(b.end,6),...(r.frames?[f(b.bevel,6)]:[]),'ESTUDIO'])])
}
export function boardsCSV(r){
 return csv([['revision','modelo','nominal','espesor_mm','ancho_mm','largo_mm','tablon','patron','piezas_en_orden','reservas_mm_en_orden','reserva_total_mm','kerf_nominal_mm','cortes_total_mm','saneado_por_punta_mm','sobrante_mm','destino','estado'],
 ...r.boards.map(b=>[r.rev,r.model,r.nominal,r.t,r.w,r.stock,b.id,b.pattern,b.pieces.map(p=>p.id).join(' | '),b.pieces.map(p=>f(p.reserve,1)).join(' | '),
  f(b.wood,1),r.kerf,f(b.loss,5),r.trim,f(b.tail,5),b.tail>1e-6?'PENDIENTE':'','ESTUDIO'])])
}

const table=(headers,rows)=>'<div class="scroll"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+
 rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const tiles=rows=>'<div class="buyTiles">'+rows.map(([n,label])=>'<div><b>'+n+'</b><span>'+label+'</span></div>').join('')+'</div>'
const warning='Solo para cotizar. Cero desperdicio pendiente. Faltan validar el aprovechamiento de residuos, el mecanizado, el cierre con mazo y la resistencia estructural antes de comprar el lote o fabricar.'
function summary(r){
 return tiles([[r.boards.length,'Polines de compra'],[r.count,'Piezas terminadas'],[r.families.length,'Familias de piezas'],[f(r.total/1000)+' m','Madera del plan']])+
  '<p class="request"><strong>'+r.dims+'</strong> · Espesor × ancho × largo. '+(r.openings?'Incluye los montantes y horizontales de borde y descuenta las barras retiradas.':r.frames?'Incluye los tres lados de cada marco. Su unión sigue pendiente.':'Incluye la base y '+(r.top?'el aro superior.':'la punta.'))+' Sin hojas de puerta ni ventanas. '+(r.stage?'Se cotizan todas las etapas.':'')+'</p>'
}
function costs(q){
 if(q.error)return '<p class="invalid">'+q.error+'</p>'
 const quantity=q.qty+' tablones'+(q.spares?' ('+q.required+' del plan + '+q.spares+' extra)':'')
 if(q.total===null)return '<strong>'+quantity+'</strong><span>Escribe el precio por tablón para calcular el total'+(q.other?' con '+money(q.other)+' de otros gastos':'')+'.</span>'
 return '<div><span>'+quantity+' × '+money(q.unit)+'</span><strong>Madera '+money(q.wood)+' · Otros '+money(q.other)+'</strong></div><div><span>Total estimado · MXN</span><b>'+money(q.total)+'</b></div>'
}
function criteria(r){
 const rows=[
  'Pide '+r.nominal+'. Mide la sección cepillada de '+r.t+' × '+r.w+' mm y los '+r.stock+' mm de largo. Confirma con el proveedor la sección real y el precio final por tablón completo.',
  'Exige especie y grado estructural identificables. Acuerda humedad, tratamiento para exterior y tolerancias con el taller y el responsable estructural. Revisa alabeo, grietas, pudrición y nudos en los encastres.',
  'El cálculo supone tablones rectos y utilizables, sin defectos que obliguen a descartar tramos. Cada pieza sale de un solo tablón, sin empalmes. Añade repuestos solo si los necesitas.',
  'Se descuentan '+r.trim+' mm por punta y '+r.kerf+' mm entre piezas. Quedan '+f(r.stock-2*r.trim,3)+' mm útiles por tablón antes de separar piezas. El corte final consume como máximo el remanente. Confirma los márgenes de sujeción y saneado antes de encargar.',
  'Se comparan asignaciones por largo y disponibilidad. El conteo es exacto para este reparto. Podría existir otro con menos tablones.',
  'El precio cubre la madera del modelo indicado y las partidas que agregues. No incluye por defecto cimentación, anclajes, puertas, refuerzos adicionales, palma, bajareque, tratamiento, flete, CNC ni mano de obra.'
 ]
 return '<h3>Criterios de compra</h3><ol>'+rows.map(x=>'<li>'+x+'</li>').join('')+'</ol>'
}
function balance(r){
 const raw=r.total*r.w*r.t,cut=r.boards.length*2*r.trim
 const removed=r.wood*r.w*r.t-r.volume
 const notes=Number.isFinite(removed)&&removed>=0?' Tras perfilar queda un '+f(100*r.volume/raw,2)+' % del volumen de compra en las piezas. El perfilado y el redondeo de reservas dejan unos '+f(removed/1e6,2)+' L adicionales por asignar.':''
 return '<h3>Destino de la madera · '+f(100*r.wood/r.total,2)+' % de uso lineal</h3>'+
  tiles([[f(r.wood/1000,4)+' m','Reservas de piezas'],[f(r.loss/1000,4)+' m','Cortes'],[f(cut/1000,4)+' m','Saneado'],[f(r.tail/1000,4)+' m','Retazos']])+
  '<p>Balance de '+r.boards.length+' tablones, sin repuestos. Hay '+r.short+' retazos de menos de 300 mm. El uso lineal incluye madera que quitará el router.'+notes+'</p>'
}
function measures(r){
 return '<h3>Medidas por familia · mm</h3><p>El exterior incluye ambos encastres. Reserva es el largo por pieza antes de perfilar, redondeado hacia arriba a 0.1 mm. '+(r.frames?'Cada marco conserva sus lados A, B y C.':'El eje une los centros de los nudos. Conserva los códigos aunque dos largos coincidan.')+' Las cifras describen el modelo y no garantizan esa precisión en madera.</p>'+
 table(['Familia','Cantidad',...(r.frames?[]:['Eje']),'Exterior','Reserva','Reserva total'],
  r.families.map(b=>[b.code,b.qty,...(r.frames?[]:[f(b.axis)]),f(b.span),f(b.reserve,1),f(b.qty*b.reserve,1)]))
}
function layouts(r){
 return '<h3>Distribución por tablón · mm</h3><p>Cada fila representa un reparto que se repite en la cantidad de tablones indicada. El CSV de tablones identifica cada pieza por el mismo código de su STL.</p>'+
 table(['Patrón','Tablones','Familias en orden','Reservado','Cortes','Retazo'],r.patterns.map(p=>[p.id,p.count,p.key,f(p.wood,1),f(p.loss),f(p.tail)]))
}
function boardView(r,index){
 const b=r.boards[index]
 const section=(len,kind)=>'<span class="'+kind+'" style="width:'+100*len/r.stock+'%"></span>'
 let strip=section(r.trim,'waste')
 b.pieces.forEach((p,i)=>{
  strip+=section(p.reserve,'piece tone'+i%2)
  strip+=section(i===b.pieces.length-1?Math.max(0,b.loss-i*r.kerf):r.kerf,'waste')
 })
 strip+=section(b.tail,'remnant')+section(r.trim,'waste')
 return '<div class="timberStrip" aria-hidden="true">'+strip+'</div><p>'+b.pieces.map(p=>'<span class="partTag">'+p.id+' · '+f(p.reserve,1)+' mm</span>').join(' ')+
  '</p><p>'+b.pattern+' · Cortes '+f(b.loss)+' mm · Saneado '+f(2*r.trim)+' mm · Retazo '+f(b.tail)+' mm</p>'
}
// Embed the same centavo arithmetic and messages as the site. The initial
// form values all come from normalized numbers, never from raw user input.
function offlineCalculator(q){
 const initial=q.unit===null?'':f(q.unit/100,2)
 return '<form id="offline" hidden><label>Precio por tablón · MXN <input id="price" inputmode="decimal" placeholder="Ej. 250.00" value="'+initial+'"></label>'+
  '<label>Tablones extra <input id="extra" inputmode="numeric" value="'+q.spares+'"></label>'+
  '<label>Otros gastos · MXN <input id="fees" inputmode="decimal" value="'+f(q.other/100,2)+'"></label></form>'+
  '<div class="costs" id="result" aria-live="polite">'+costs(q)+'</div>'+
  '<script>const cash=new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN",minimumFractionDigits:2}),money='+money.toString()+';'+
  cents.toString()+';'+quote.toString()+';'+costs.toString()+';'+
  'const get=id=>document.getElementById(id),form=get("offline");form.hidden=false;form.onsubmit=e=>e.preventDefault();'+
  'form.oninput=()=>{get("result").innerHTML=costs(quote('+q.required+',get("price").value,get("extra").value,get("fees").value))};</script>'
}
function boardRegister(r){
 return '<details><summary>Ver las piezas asignadas a cada tablón</summary>'+
  table(['Tablón','Patrón','Identificadores de las piezas','Retazo en mm'],r.boards.map(b=>[b.id,b.pattern,b.pieces.map(p=>p.id).join(' · '),f(b.tail)]))+'</details>'
}
export function reportHTML(r,q){
 return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Zome Caduaño · Madera · '+r.rev+'</title><style>'+
 'form:not([hidden]){display:flex;gap:12px;flex-wrap:wrap;margin:18px 0 12px}label{flex:1;min-width:165px;font-weight:600}input{display:block;box-sizing:border-box;font:16px system-ui;border:1px solid #9ab6ac;border-radius:6px;width:100%;padding:9px;margin-top:4px;color:#163b37}summary{cursor:pointer;margin:18px 0;font-weight:600}.invalid{color:#8a3217}.buyTiles div:first-child{background:#17544f;color:white}.costs{background:#f3f8f6}.costs b{color:#9b4119}h3,p.request{break-after:avoid}.scroll + details{margin-top:22px}@media print{form:not([hidden]){display:none}.buyTiles div:first-child{color:#163b37;background:white}}'+
 'body{max-width:970px;margin:2rem auto;padding:0 4%;font:15px/1.45 system-ui;color:#19383c}h1{letter-spacing:-.05em;margin:8px 0}h3{margin:1.5em 0 .5em;color:#275e55;break-after:avoid}small{color:#994119;letter-spacing:.06em}.buyTiles,.costs{display:flex;gap:8px;flex-wrap:wrap}.buyTiles div,.costs{padding:12px;border:1px solid #abc7bf}.buyTiles div{flex:1;min-width:112px}b{display:block;font-size:1.35em}.costs{justify-content:space-between;align-items:center}.costs span,.costs strong{display:block}.alert{border-left:3px solid #b7572a;padding:6px 14px;color:#924324}li{margin-bottom:.4em}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:13px;text-align:right;font-variant-numeric:tabular-nums}td,th{padding:5px;border-bottom:1px solid #c9ded8}tr{break-inside:avoid}td:first-child,th:first-child{text-align:left}@media print{@page{margin:14mm}body{margin:0;padding:0;font-size:10pt}table{font-size:8.5pt}.scroll{overflow:visible}.buyTiles,.costs{break-inside:avoid}.buyTiles div{min-width:0}td,th{padding:3px}}</style></head><body>'+
 '<small>ZOME CADUAÑO / '+r.ref+'</small><h1>Presupuesto de madera</h1><p>'+r.geometry+'<br>'+r.design+'</p>'+summary(r)+
 offlineCalculator(q)+'<p class="alert">'+warning+'</p><p>Otros gastos agrupa los importes ingresados para taller, cuna y gastos adicionales. Puedes modificar la suma en esta copia.</p>'+criteria(r)+balance(r)+measures(r)+layouts(r)+boardRegister(r)+
 '<p>'+r.ref+' · Presupuesto de estudio. Usa las fichas de esta misma revisión.</p></body></html>'
}

export function workshopCosts(v){
 const value=id=>v?.[id]??0
 const fixed=Math.round(value('extraFixture')*100)+Math.round(value('extraOther')*100)
 const labor=Math.round(Math.round(value('extraCam')*100)*value('extraHours'))
 return fixed+labor
}
export function installPurchase(info,save,setPrice){
 const $=id=>document.getElementById(id)
 const prices=new Map(),options=new Map()
 function keys(r){
  const key='zome.precio.'+r.nominal+'.'+r.t+'x'+r.w+'x'+r.stock
  const base='Caduano-'+r.rev+'-'+(r.openings?'aberturas':r.frames?'marcos':'zome')+'-'+r.nominal.replace('×','x')+'-K'+r.kerf+'-S'+r.trim
  return {key,base}
 }
 function costInputs(r){
  const {key,base}=keys(r),previous=options.get(base)
  let input=prices.get(key)
  if(input===undefined)try{input=localStorage.getItem(key)}catch{}
  return {price:info().cam?String(info().price??''):input||'',spares:previous?.spares||'0',fees:previous?.fees||'0'}
 }
 $('buyClose').onclick=()=>$('buy').close()
 $('buyOpen').onclick=()=>{
  const r=purchase(info())
  $('buyRev').textContent=r.ref
  $('buySpec').textContent=r.geometry
  $('buyBlock').hidden=r.ok
  $('buyBody').hidden=!r.ok
  $('buyBlock').textContent=r.error||''
  $('buy').showModal()
  $('buy').scrollTop=0
  if(!r.ok)return
  $('buySummary').innerHTML=summary(r)
  $('buyAdvice').innerHTML='<p class="alert">'+warning+'</p><p>'+r.design+'</p>'+criteria(r)+balance(r)
  $('boardPick').innerHTML=r.boards.map((b,i)=>'<option value="'+i+'">'+b.id+'</option>').join('')
  $('boardPick').value='0'
  $('buyDetails').innerHTML='<details open><summary>Despiece de '+r.count+' piezas</summary>'+measures(r)+'</details><details><summary>'+r.patterns.length+' patrones de reparto</summary>'+layouts(r)+'</details>'
  $('boardPick').onchange=()=>{$('boardMap').innerHTML=boardView(r,Number($('boardPick').value)||0)}
  $('boardPick').onchange()
  const {key,base}=keys(r)
  $('priceLabel').textContent='Precio por tablón '+r.nominal+' · MXN'
  const previous=costInputs(r)
  $('unitPrice').value=previous.price
  $('spares').value=previous.spares
  $('otherPrice').value=previous.fees
  const inApp=!!info().cam
  const fields=['extraFixture','extraCam','extraHours','extraOther']
  if(inApp){
   for(const id of fields){
    const field=$('buy'+id)
    field.value=$(id).value
    field.oninput=()=>{$(id).value=field.value;refresh()}
   }
  }
  const refresh=()=>{
   const raw=$('unitPrice').value.trim()
   const q=quote(r.boards.length,raw,$('spares').value,$('otherPrice').value)
   if(inApp){
    if(fields.some(id=>!$('buy'+id).checkValidity()))q.error='Revisa los importes de taller y las horas.'
    else if(!q.error){
     const extra=workshopCosts(info().cam)
     if(q.unit>10000000)q.error='El límite de precio por polín es $100,000 MXN.'
     q.other+=extra
     if(q.total!==null){q.total+=extra;if(!Number.isSafeInteger(q.total))q.error='Total fuera de rango.'}
    }
   }
   $('buyTotal').innerHTML=costs(q)
   $('buyReport').disabled=!!q.error
   if(!q.error){
    if(inApp)setPrice?.(q.unit===null?null:q.unit/100)
    prices.set(key,raw)
    options.set(base,{spares:$('spares').value,fees:$('otherPrice').value})
    try{localStorage.setItem(key,raw)}catch{}
   }
   $('buyReport').onclick=()=>{if(!q.error)save(base+'-reporte.html',reportHTML(r,q))}
  }
  for(const id of ['unitPrice','spares','otherPrice'])$(id).oninput=refresh
  $('buyFamilies').onclick=()=>save(base+'-medidas.csv',familiesCSV(r))
  $('buyBoards').onclick=()=>save(base+'-tablones.csv',boardsCSV(r))
  refresh()
 }
 return {
  capture(){
   const r=purchase(info())
   return r.ok?costInputs(r):null
  },
  restore(saved){
   if(!saved)return
   const r=purchase(info())
   if(!r.ok)return
   const {key,base}=keys(r)
   if(info().cam)setPrice?.(saved.price===''?null:Number(saved.price.replace(',','.')),false)
   prices.set(key,saved.price);options.set(base,{spares:saved.spares,fees:saved.fees})
  }
 }
}
