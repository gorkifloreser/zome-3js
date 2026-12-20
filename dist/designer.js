import {levels,sides,shell,cuts,kind} from './layout-config.js'
import {baseFit,moduleSize} from './frances.js'
import {F,defaultStock} from './cam-core.js'
const $=id=>document.getElementById(id)
const option=(key,txt=key)=>'<option value="'+key+'">'+txt+'</option>'
const select=(id,name,options)=>'<label>'+name+'<select id="'+id+'">'+options+'</select></label>'
const dirNames=['Oriente','Norte','Poniente','Sur']
const names=p=>p==='entry'?dirNames:[...dirNames,'Noreste','Noroeste','Sureste','Suroeste']
const marks=(prefix,label)=>'<div class="dirs" role="group" aria-label="'+label+'">'+names(prefix).map((s,i)=>'<label><input type="checkbox" id="'+prefix+i+'"><span>'+s+'</span></label>').join('')+'</div>'
const bayOptions=option(1,'1 base')+option(2,'2 bases')+option(3,'3 bases')
const fieldset=(id,name)=>'<fieldset class="aperture"><legend>'+name+' <output id="'+id+'Sum"></output></legend>'+marks(id,name)+
 '<div class="camFields arcFields" id="'+id+'Fields">'+select(id+'Bays','Ancho',bayOptions)+select(id+'Level','Alto en niveles','')+(id==='light'?select('sillLevel','Inicia en nivel',''):'<label class=keep><input type=checkbox id="entryBase" checked> Conservar aro del piso</label>')+'</div><p class=moduleNote id="'+id+'Width"></p></fieldset>'
export function designer({modal,button,box,tick,info,numeric,start,stop,apply,money}){
 modal('designer','Diseña tu zome',
 '<div class="connectionChoice" role="group" aria-label="Sistema de unión"><button id="chooseDirect">Colas de milano</button><button id="chooseHub">Hub &amp; Strut</button></div><p id="connectionNote" hidden>Cada disco toma el ancho y el grosor del polín. Puedes explorar las barras completas y ambos encastres. El color coral indica conflictos. El presupuesto y las alternativas del sistema directo no se aplican a esta variante.</p>'+
 '<div class="newlayout"><div><div class="camFields heroFields">'+box('baseM','Diámetro de base · m',5,3,30)+box('highM','Altura · m',2,.6,51)+'</div>'+
 '<div class="camBar optrow">'+tick('wantPhi','Proporción áurea',false)+tick('wantSky','Óculo abierto',true)+'</div>'+
 '<div class="camFields counts">'+select('baseSides','Lados · máx. 16',sides.map(k=>option(k)).join(''))+select('baseLevels','Niveles',levels.map(k=>option(k)).join(''))+'</div></div>'+
 '<section class="curve"><div class="tabs">'+button('formHalf','Mitad')+button('formDrop','Gota')+'</div><div id="shapeSketch"></div><div class="fitrow" id="curveSlide"><label for="baseCut">Corte</label><input type=range min=".1" max=".95" step="any" id="baseCut"><output id="visibleCut"></output></div></section></div>'+
 '<div class="camFields">'+select('lattice','Retícula',option(1,'Triángulos')+option(0,'Rombos'))+select('phiSide','Orientación áurea',option('hor','Horizontal')+option('ver','Vertical'))+box('cutNumber','Corte · fracción',.54,.1,.95)+'</div>'+
 fieldset('entry','Puertas')+fieldset('light','Ventanas')+
 '<div class="optrow camBar">'+button('recommendWindows','Sugerir ventanas')+'<small>Se omiten los rumbos ocupados por puertas. Verifica la separación en 3D.</small></div>'+
 '<div class="camBar">'+tick('compareCurve','Si rebasa 1 m, comparar una gota más suave a igual base o con 0.1 % menos',true)+'</div>'+
 '<div class="designMsg" id="designHint"></div><div id="proposalAlert" role=status></div>'+
 '<div class="camBar confirmRow">'+button('previewLayout','Ver en 3D','dark')+button('recommend','Buscar alternativas')+'</div>'+
 '<div id="optionsList" aria-live="polite"></div><details><summary>Cómo se calcula</summary><p>El diámetro une vértices opuestos de la base. La relación áurea usa el diámetro máximo. Los niveles cuentan las franjas construidas. El óculo excluye la punta. Los rumbos se ajustan al paño más próximo.</p><p>Los vanos se forman retirando barras completas. Los polines de los dos lados se aploman y se ajustan los horizontales y diagonales vecinos. Los anchos se miden entre ejes.</p><p>Primero se excluyen mallas inválidas, vanos desconectados y reservas que exceden la compra. Se prioriza cumplir 1 m, tres estaciones, ancho de mesa y gálibo conocido. Se prioriza dejar 0.40 mm de margen para dos errores de 0.20 mm. Después decide la cercanía a tu diámetro y, a igualdad, el índice de estudio. Se evalúan el tamaño original, −2 %, +1.5 % y reducciones basadas en la pieza exterior más larga, con giro extra de 0°. Si se permite comparar curvas se prueban también cortes de 0.55 o 0.54 a igual base y 0.54 con 0.1 % menos de base, sin modificar tus niveles. Con proporción áurea se recalcula la altura. Se requiere aplicar la propuesta.</p><p>El índice suma 40 % de controles técnicos superados, 25 % de logística, 20 % de uso lineal y 15 % de simplicidad (piezas entre puestas más familias). El desempate favorece menos polines y después menos piezas. La compra incluye los dos extremos de sujeción. El cálculo no certifica resistencia, cero desperdicio ni viabilidad CNC.</p></details>')
 let source,phi='hor',turn=0
 const dlg=$('designer'),out=$('optionsList')
 const val=id=>+$(id).value,check=id=>$(id).checked
 const dirs=prefix=>names(prefix).map((_,i)=>i).filter(i=>check(prefix+i))
 const setDirs=(prefix,ids)=>names(prefix).forEach((_,i)=>$(prefix+i).checked=ids.includes(i))
 function setLevels(active){
  const max=Math.max(2,active-Number(!check('wantSky')))
  for(const [id,n] of [['entryLevel',max],['sillLevel',max-1],['lightLevel',max]]){
   const total=id==='lightLevel'?max-val('sillLevel'):n
   const old=val(id)
   $(id).innerHTML=Array.from({length:total},(_,i)=>option(i+1)).join('')
   $(id).value=Math.max(1,Math.min(total,old))
  }
 }
 function load(s){
  $('baseM').value=F(s.base/1000,5);$('highM').value=F(s.height/1000,5)
  $('baseSides').value=s.n;$('baseLevels').value=s.active;$('baseCut').value=s.cut
  $('wantPhi').checked=s.gold!=='free';phi=s.gold==='ver'?'ver':'hor';$('wantSky').checked=s.sky
  $('lattice').value=Number(s.braced);$('phiSide').value=phi
  $('cutNumber').value=s.cut
  const c={m:s.active+Number(s.sky),top:Number(s.sky),H:s.height*(s.active+Number(s.sky))/s.active}
  const a=moduleSize(c,s.specs[s.chosen[0]??0]),b=moduleSize(c,s.windows,true)
  setLevels(s.active)
  $('entryBays').value=a.bays;$('lightBays').value=b.bays
  $('sillLevel').value=b.fromLevel;setLevels(s.active)
  $('entryLevel').value=a.levels;$('lightLevel').value=b.levels
  $('entryBase').checked=a.keepBase
  setDirs('entry',s.chosen);setDirs('light',s.windows.dirs)
  turn=s.turn;source=s
  refresh()
  requestAnimationFrame(()=>{if(dlg.open)$('baseCut').value=val('cutNumber')})
 }
 let withHubs=false
 function choose(value){
  withHubs=value
  for(const [key,on] of [['chooseDirect',!value],['chooseHub',value]])$(key).setAttribute('aria-pressed',String(on))
  $('connectionNote').hidden=!value
  $('recommend').hidden=value
  out.innerHTML=''
  stop()
 }
 $('chooseDirect').onclick=()=>choose(false)
 $('chooseHub').onclick=()=>choose(true)
 function assist(){
  const s=info(),c=s.config
  choose(!!s.withHubs);dlg.showModal();dlg.scrollTop=0
  load({braced:c.braced,base:s.book.dim.base,height:c.H*(c.m-c.top)/c.m,n:c.n,active:c.m-c.top,cut:c.cut,sky:!!c.top,gold:s.gold,
    turn:s.turn,chosen:s.chosen.slice(),specs:structuredClone(s.specs),windows:structuredClone(s.windows)})
 }
 function read(){
  const s=info(),gold=check('wantPhi')?$('phiSide').value:'free'
  if(!numeric('cutNumber'))throw Error('Revisa el corte.')
  const params={compareCurve:check('compareCurve'),cam:s.cam,price:s.price,braced:!!val('lattice'),profile:s.config.profile,depth:s.config.depth,neck:s.config.neck,flare:s.config.flare,base:numeric('baseM')*1000,height:gold==='free'?numeric('highM')*1000:0,n:val('baseSides'),active:val('baseLevels'),cut:val('cutNumber'),gold,sky:check('wantSky'),w:s.config.w,t:s.config.t,stock:s.stock,kerf:s.kerf,trim:s.trim,bed:s.bedMM,turn}
  const {cfg,dim,h}=shell(params),pitch=h/params.active
  const chosen=dirs('entry'),water=dirs('light')
  const from=val('sillLevel'),levels=val('entryLevel'),height=levels*pitch
  const specs=source.specs.map((d,i)=>({...d,dir:i,levels,bays:val('entryBays'),keepBase:check('entryBase')}))
  const windows={...source.windows,angle:0,dirs:water,bays:val('lightBays'),fromLevel:from,levels:val('lightLevel')}
  const same=chosen.find(i=>water.includes(i))
  if(same!==undefined&&from<levels)throw Error('Puerta y ventana se superponen en '+dirNames[same]+'. Cambia el rumbo o sube la ventana.')
  const doors=chosen.map(i=>specs[i])
  return {params:{...params,windows,doors},cfg,dim,h,layout:{windows,chosen,specs,turn}}
 }
 function refresh(e){
  if(['baseLevels','sillLevel','wantSky'].includes(e?.target.id))setLevels(val('baseLevels'))
  if(e?.target.id==='cutNumber'){
   if($('cutNumber').checkValidity()&&$('cutNumber').value!=='')$('baseCut').value=val('cutNumber')
  }else if(e?.target.id==='baseCut'||!e)$('cutNumber').value=val('baseCut')
  if(e?.target.id!=='baseCut'&&$('cutNumber').value)$('baseCut').value=val('cutNumber')
  $('phiSide').disabled=!check('wantPhi')
  for(const id of ['entry','light'])$(id+'Fields').hidden=!dirs(id).length
  stop();out.innerHTML=''
  $('highM').readOnly=check('wantPhi');$('proposalAlert').textContent=''
  const cut=val('cutNumber')
  $('visibleCut').textContent=F(cut,4)
  for(const [key,on] of [['formHalf',cut===.5],['formDrop',cut>.5]]){
   $(key).classList.toggle('on',on);$(key).setAttribute('aria-pressed',on)
  }
  for(const id of ['entry','light']){
   const amt=dirs(id).length
   $(id+'Sum').textContent=amt||'Sin abrir'
   $(id+'Width').textContent=''
  }
  try{
   const {params:p,cfg:c,dim,h,layout}=read()
   if(check('wantPhi'))$('highM').value=F(h/1000,5)
   for(const id of ['entry','light'])if(dirs(id).length){
    const b=baseFit(p.base,c.n,p.w,val(id+'Bays'))
    const y=id==='entry'?0:val('sillLevel')
    $(id+'Width').textContent='Del nivel '+y+' al '+(y+val(id+'Level'))+' · '+F(b.chord/10,1)+' cm entre ejes en la base · '+F(h*val(id+'Level')/p.active/10,1)+' cm de alto'
   }
   const scale=Math.min(166/c.D,85/h),left=[],right=[],lines=[]
   for(let k=c.top;k<=c.m;k++){
    const y=96-c.H*(1-k/c.m)*scale,r=dim.radii[k]*scale
    left.push((95-r)+','+y);right.push((95+r)+','+y)
    lines.push('<path d="M'+(95-r)+' '+y+'h'+2*r+'"/>')
   }
   $('shapeSketch').innerHTML='<svg viewBox="0 0 190 106" aria-label="Perfil de '+c.n+' lados en '+p.active+' niveles"><path d="M4 96H186" stroke="#95ada6"/><polygon fill="#d2ebe0" points="'+[...left,...right.slice().reverse()].join(' ')+'"/><g fill="none" stroke="#8ebbad" stroke-width=".8">'+lines.join('')+'</g><polyline stroke="#15574d" stroke-width="2.4" fill="none" stroke-linejoin="round" points="'+[...left.reverse(),...right].join(' ')+'"/><path d="M'+left.at(-1)+'L'+right[0]+'" stroke-width="3" stroke="#c75e28"/></svg>'
   const limits=[]
   const edge=p.base*Math.sin(Math.PI/p.n)
   if(edge>1000)limits.push('La base mide '+F(edge,1)+' mm por lado y supera 1 m. Puedes verla en 3D para revisar el conflicto.')
   if(c.cut>.5&&dim.maxAt===c.m)limits.push('La base sigue siendo el aro más ancho. Aumenta el corte para acentuar la gota.')
   $('proposalAlert').textContent=limits.join(' ')
   $('designHint').textContent='Ø máximo '+F(c.D/1000,3)+' m · '+(p.w===defaultStock[2]&&p.t===defaultStock[3]?'2×4 · ':'')+p.w+' × '+p.t+' mm · '+money(info().price)+' por polín'
  }catch(e){$('shapeSketch').innerHTML='';$('designHint').textContent='';$('proposalAlert').textContent=e.message}
 }
 function commit(cfg,gold,layout){dlg.close();apply(cfg,gold,{...layout,withHubs})}
 $('previewLayout').onclick=()=>{try{const {cfg,params,layout}=read();commit(cfg,params.gold,layout)}catch(e){$('proposalAlert').textContent=e.message}}
 const scroll=()=>out.scrollIntoView({block:'nearest'})
 $('recommend').onclick=()=>{
  let params,layout
  try{;({params,layout}=read());if(!(params.kerf>=.1&&params.trim>=0))throw Error('Revisa el saneado y el ancho de corte.')}
  catch(e){$('proposalAlert').textContent=e.message;return}
  out.innerHTML='<p>Revisando medidas, encuentros y consumo de la retícula…</p>';scroll()
  const s=info()
  start({kind:'search',params},e=>{
   if(!e.choices)return
   const a=e.choices
   if(!a.length){
    const edge=params.base*Math.sin(Math.PI/params.n)
    out.innerHTML='<p class="camStop">Ninguna alternativa pasó los filtros. '+(edge>1000?'Cada lado mide '+F(edge,1)+' mm entre ejes. Con '+params.n+' lados, el límite teórico para la base es '+F(1/Math.sin(Math.PI/params.n),3)+' m antes de considerar los extremos.':'Revisa los nudos, las medidas y las piezas fuera de 1 m.')+' Se mantienen tus '+params.active+' niveles. Usa «Ver en 3D» para inspeccionar el modelo.</p>'
    scroll();return
   }
   const shortlist=a.slice(0,6);if(a.some(x=>x.original)&&!shortlist.some(x=>x.original))shortlist.push(a.find(x=>x.original))
   out.innerHTML='<p class="camStop">'+(a[0].filing?'Se encontraron '+a.filter(x=>x.filing).length+' opciones dentro de las medidas. ':'Ninguna opción cabe con estos límites. ')+(a.find(x=>x.original)?.problems?.length?'Tu medida solicitada · '+a.find(x=>x.original).problems.join(' '):'')+' El largo de 1 m, la batea y la cuna se revisan por separado. Falta validar el ensamble y la resistencia.</p>'+shortlist.map((x,i)=>'<div class="optionCam '+(x===a[0]?'bestCam':'')+'"><small>'+(x===a[0]?'PRIMERA OPCIÓN · ':'')+kind(x.cfg.cut)+' · '+x.cfg.n+' lados · '+(x.cfg.m-x.cfg.top)+' niveles · giro '+F(x.cfg.twist*180/Math.PI,1)+'°'+(x.original?' · TU GEOMETRÍA':x.newCurve?' · CAMBIA LA CURVA A '+F(x.cfg.cut,3):' · VARIANTE')+'</small><h3>Ø '+F(x.base/1000)+' × '+F(x.height/1000)+' m · '+x.boards+' polines</h3><p><b>'+(x.filing?'Cumple medidas nominales · CNC pendiente'+(x.max>999.6?' · Margen menor a 0.40 mm. Con ±0.20 mm en cada extremo se puede exceder 1 m.':''):x.problems.join(' '))+'</b><br>Técnica '+x.tech+'/7 · Logística '+x.log+' % · Índice '+F(x.score,1)+'/100 · '+x.nPass+' puestas<br>'+money(s.price==null?null:s.price*x.boards)+' · '+x.qty+' piezas de '+F(x.min,2)+' a '+F(x.max,3)+' mm'+(x.junctions?' · '+x.junctions+' vértices compartidos':'')+'<br>'+F(x.eff*100,2)+' % lineal · '+F(x.tail/1000,2)+' m de retazos · '+(x.max>params.bed?'Excede la batea':'Cabe en la batea')+'</p>'+button('applyCam'+i,'Aplicar esta geometría',x===a[0]?'dark':'')+'</div>').join('')
   shortlist.forEach((x,i)=>$('applyCam'+i).onclick=()=>commit(x.cfg,params.gold,layout))
   out.scrollIntoView({block:'start'})
  },msg=>out.textContent=msg)
 }
 $('recommendWindows').onclick=()=>{
  setDirs('light',[4,1,5,6,3,7].filter(x=>!dirs('entry').includes(x)));refresh()
 }
 dlg.oninput=refresh
 dlg.onclose=stop
 $('formHalf').onclick=()=>{$('baseCut').value=cuts.half;refresh()}
 $('formDrop').onclick=()=>{$('baseCut').value=cuts.drop;refresh()}
 $('startDesign').onclick=$('compare').onclick=assist
 return assist
}
