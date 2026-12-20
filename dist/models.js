import {validBed} from './bed.js'
import {quote} from './purchase.js'
import {phi} from './math.js'

const storageKey='caduano.modelos.v1'
const $=id=>document.getElementById(id)
const esc=text=>String(text).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))
const range=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max
const int=(n,min,max)=>Number.isInteger(n)&&range(n,min,max)
const scalar=['kerf','trim','bedL','bedW','bridge','travel','flute','jig','border','cutter','palm','wall','density','bands','height','fixture','tool','bit']
export function captureFields(){
 const values=Object.fromEntries(scalar.map(id=>[id,String($(id).value??'')]))
 return {...values,machine:+$('machine').value||0,gap:+$('gap').value||.15,separate:!!$('separate').checked}
}
export function applyFields(record,selectMachine){
 const {fields:v}=record
 $('machine').value=v.machine
 selectMachine()
 const levels=record.m-Math.max(0,(record.sky?record.ring:0)-1)
 $('bands').innerHTML=Array.from({length:levels},(_,i)=>'<option>'+i+'</option>').join('')
 for(const key of scalar)$(key).value=v[key]
 $('gap').value=String(v.gap).slice(1)
 $('separate').checked=v.separate
}
export function validateModel(item){
 if(!item||item.format!=='zome-caduano/1'||typeof item.name!=='string'||!item.name.trim()||item.name.length>80||
  !Number.isSafeInteger(item.saved)||!range(item.saved,0,8640000000000000))return false
 const x=item.data
 if(!x||!/^C5-[0-9A-F]{8}$/.test(x.rev)||!int(x.n,8,32)||x.n%2||!int(x.m,3,32)||
   !range(x.D,3000,30000)||!range(x.ratio,.2,1.7)||!['hor','ver','free'].includes(x.gold)||
   x.gold==='hor'&&Math.abs(x.ratio-1/phi)>1e-9||x.gold==='ver'&&Math.abs(x.ratio-phi)>1e-9||
   !range(x.cut,.1,1-1/32)||![0,2,4,6].includes(x.spin)||!int(x.ring,1,x.m-1)||
   ![38,89,75,32,39,101].includes(x.section)||x.stock!==undefined&&!range(x.stock,300,6000)||x.price!=null&&!range(x.price,0,100000)||x.sku&&!/^(manual|562394|211898|105038|926942)$/.test(x.sku)||!range(x.t,30,105)||!range(x.w,75,105)||
   !['wide','compact','straight'].includes(x.joint)||!range(x.neck,.1,3048)||!range(x.depth,.1,3048)||
   x.flarePct!==undefined&&!range(x.flarePct,.1,200)||x.bed!==undefined&&!validBed(x.bed)||
   !['full','crown','foot','rim','detail','tri','doors','strut'].includes(x.mode)||x.mode==='strut'&&x.withHubs!==true||x.mode==='rim'&&!x.sky||
   !int(x.k,0,x.m)||!int(x.sel,0,64)||!int(x.stage,-1,x.m)||!range(x.turn,-180,180)||
   !['braced','sky','partial','baseTri','single','reveal'].every(k=>typeof x[k]==='boolean'))return false
 if(x.apertures===2){
  const module=d=>d&&int(d.bays,1,3)&&int(d.levels,1,31)
  const dirs=(a,n)=>Array.isArray(a)&&new Set(a).size===a.length&&a.every(i=>int(i,0,n-1))
  if(x.spin!==0||!dirs(x.chosen,4)||!Array.isArray(x.specs)||x.specs.length!==4||
    !x.specs.every((d,i)=>module(d)&&d.dir===i&&typeof d.keepBase==='boolean')||
    !module(x.windows)||!int(x.windows.fromLevel,1,30)||x.windows.angle!==0||!dirs(x.windows.dirs,8))return false
 }else{
 if(!Array.isArray(x.chosen)||x.chosen.length>4||new Set(x.chosen).size!==x.chosen.length||
   !x.chosen.every(i=>int(i,0,3))||!Array.isArray(x.specs)||x.specs.length!==4||
   !x.specs.every((d,i)=>d&&d.dir===i&&['std','small','custom'].includes(d.preset)&&
   ['width','height','leafW','leafH'].every(k=>range(d[k],100,5500))))return false
 if(x.specs.some(d=>d.style!==undefined&&(!['rect','arch','fan'].includes(d.style)||!range(d.rise,1,2750)||!range(d.swing,0,110))))return false
 const w=x.windows
 const isFit=v=>(v.atLevel==null||int(v.atLevel,1,31))&&(v.fromLevel==null||int(v.fromLevel,0,30))&&(v.auto===undefined||typeof v.auto==='boolean')&&(v.bays===undefined||v.bays===1||v.bays===2)
 if(!x.specs.every(isFit)||w&&(!isFit(w)||w.style!==undefined&&!['arch','rect'].includes(w.style)||!Array.isArray(w.dirs)||new Set(w.dirs).size!==w.dirs.length))return false
 if(w&&(!Array.isArray(w.dirs)||w.dirs.length>8||w.dirs.some(v=>!int(v,0,7))||!range(w.sill,0,5000)||!range(w.rise,10,2000)||!range(w.w,300,4000)||!range(w.h,300,4000)||!range(w.angle,-180,180)||!range(w.swing,0,110)))return false
 }
 const v=x.fields
 if(!v||!int(v.machine,0,3)||![.1,.15,.2,.3].includes(v.gap)||typeof v.separate!=='boolean'||
  !scalar.every(k=>typeof v[k]==='string'&&v[k].length<=32&&(v[k]===''||Number.isFinite(Number(v[k])))))return false
 if(x.cost!==null){
  const q=x.cost
  if(!q||!['price','spares','fees'].every(k=>typeof q[k]==='string'&&q[k].length<=40)||quote(1,q.price,q.spares,q.fees).error)return false
 }
 return true
}
function describe(x){
 const d=x.mode==='tri'?'Marcos':x.braced?'Triangulado':'Rombos'
 return 'Ø '+(x.D/1000).toFixed(5)+' m × '+(x.D*x.ratio/1000).toFixed(5)+' m de alto · '+x.n+' lados · '+
  (x.m-(x.sky?x.ring:0))+' niveles · '+x.w+' × '+x.t+' mm'+' · '+d+' · '+(x.sky?'Óculo N'+x.ring:'Punta')+
  (x.mode==='doors'?' · Puertas '+x.chosen.length+' · Ventanas '+(x.windows?.dirs?.length||0):'')+' · '+x.rev
}
export function installModels(capture,apply,save){
 let list=[],pending=null,available=true
 function note(msg='',bad=false){
  $('modelMessage').textContent=msg
  $('modelMessage').classList.toggle('invalid',bad)
 }
 function read(){
  try{
   const items=JSON.parse(localStorage.getItem(storageKey)||'[]')
   if(!Array.isArray(items)||!items.every(validateModel))throw Error()
   list=items;available=true
  }catch{available=false}
 }
 function write(next){
  if(!available){note('No se puede acceder al almacenamiento local. Descarga una copia JSON del diseño actual.',true);return false}
  try{
   if(localStorage.getItem(storageKey)!==null&&JSON.stringify(JSON.parse(localStorage.getItem(storageKey)))!==JSON.stringify(list)){
    read();render();note('La lista cambió en otra pestaña. Revísala y vuelve a intentar.',true);return false
   }
   localStorage.setItem(storageKey,JSON.stringify(next))
   list=next;render();return true
  }catch{note('No se pudo guardar en este navegador. Descarga el diseño actual en JSON.',true);return false}
 }
 const selected=()=>list[+$('savedModels').value]
 function describeSaved(){
  pending=null;$('deleteConfirm').hidden=true
  const item=selected()
  $('storedSpec').textContent=item?describe(item.data)+' · '+new Date(item.saved).toLocaleString('es-MX'):''
 }
 function render(){
  $('libraryOpen').textContent='Mis modelos'+(list.length?' ('+list.length+')':'')
  $('storedPanel').hidden=!list.length;$('emptyShelf').hidden=!!list.length
  $('savedModels').innerHTML=list.map((x,i)=>'<option value="'+i+'">'+esc(x.name)+'</option>').join('')
  $('savedModels').value=0
  describeSaved()
 }
 function open(browse){
  read();render()
  const data=capture()
  $('currentSpec').textContent=data?describe(data):'Aplica las medidas pendientes antes de guardar.'
  $('saveNamed').disabled=$('exportNow').disabled=!data
  $('modelName').value=''
  note(available?'':'Almacenamiento local no disponible. Puedes descargar y abrir copias JSON.',!available)
  $('modelsDialog').showModal();$('modelsDialog').scrollTop=0
  $(browse&&list.length?'savedModels':'modelName').focus?.()
 }
 function current(){
  const data=capture()
  if(!data)return null
  const name=$('modelName').value.trim()||'Zome '+(data.D/1000).toFixed(3)+' m · '+data.rev
  const item={format:'zome-caduano/1',name,saved:Date.now(),data}
  if(!validateModel(item)){note('Revisa las medidas y los campos del modelo antes de guardar.',true);return null}
  return item
 }
 function insert(item){
  const original=item.name
  for(let i=2;list.some(x=>x.name===item.name);i++){
   const suffix=' ('+i+')'
   item.name=original.slice(0,80-suffix.length)+suffix
  }
  return write([item,...list])
 }
 function load(item){
  if(!validateModel(item)){note('Este archivo no corresponde a un modelo válido de Zome Caduaño.',true);return}
  if(item.data.n>16){note('Este diseño anterior supera 16 lados. Puedes exportarlo sin cambiarlo. El visor admite hasta 16 lados.',true);return}
  const before=capture()
  try{
   const after=apply(item.data)
   if(after!==item.data.rev&&!item.data.spin)throw Error()
   const reset=item.data.spin||item.data.windows?.angle
   $('activeModel').textContent='Abierto · '+item.name+(reset?' · Giro extra ajustado a 0°. El original sigue guardado.':'')+(item.data.apertures!==2&&item.data.mode==='doors'?' · Vanos anteriores adaptados a bases y niveles. Revisa el paso 2.':'')+' · Guarda otra copia para conservar cambios.'
   $('activeModel').hidden=false;$('modelsDialog').close()
  }catch{
   if(before)apply(before)
   note('La revisión recuperada no coincide con el modelo. Se canceló la apertura.',true)
  }
 }
 function backup(item){if(item)save('Caduano-'+item.data.rev+'-'+item.saved+'.json',JSON.stringify(item,null,2))}
 $('saveOpen').onclick=()=>open(false)
 $('libraryOpen').onclick=()=>open(true)
 $('modelsClose').onclick=()=>$('modelsDialog').close()
 $('saveNamed').onclick=()=>{
  const item=current()
  if(item&&insert(item))note('Guardado · '+item.name+'. Puedes abrirlo desde Mis modelos.')
 }
 $('modelName').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('saveNamed').onclick()}}
 $('savedModels').onchange=describeSaved
 $('loadModel').onclick=()=>load(selected())
 $('exportSaved').onclick=()=>backup(selected())
 $('exportNow').onclick=()=>backup(current())
 $('deleteModel').onclick=()=>{
  pending=selected()
  if(!pending)return
  $('deleteQuestion').textContent='¿Eliminar «'+pending.name+'» de este navegador?'
  $('deleteConfirm').hidden=false
 }
 $('cancelDelete').onclick=describeSaved
 $('confirmDelete').onclick=()=>{
  if(pending&&pending===selected()&&write(list.filter(x=>x!==pending)))note('Se eliminó el modelo guardado.')
 }
 $('importModel').onclick=()=>$('importFile').click()
 $('importFile').onchange=async()=>{
  const file=$('importFile').files?.[0]
  if(!file)return
  try{
   if(file.size>65536)throw Error()
   const item=JSON.parse(await file.text())
   if(!validateModel(item))throw Error()
   if(!available){load(item);return}
   if(insert(item))note('Importado · '+item.name+'. Pulsa Abrir para verlo.')
  }catch{note('Elige un archivo JSON válido descargado desde Mis modelos.',true)}
  finally{$('importFile').value=''}
 }
 read();render()
}
