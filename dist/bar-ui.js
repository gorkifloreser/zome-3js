import {localHub} from './hub-network.js'
import {vertexId} from './precision.js'
import {hubAt} from './strut.js'
import {stlFrom,zip} from './workshop.js'
const F=(x,n=3)=>Number(x.toFixed(n))||0, deg=a=>F(a*180/Math.PI)
const $=id=>document.getElementById(id)
const port=e=>e.r.ports.find(f=>f.arm.id===e.arm.id)
const id=e=>e.node+' / '+e.port
const csv=rows=>'\ufeff'+rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')
export function barFiles(book,net){
 const {w,t,n}=book.cfg,files={},blocked=[]
 const rows=[['Pieza','Familia','Exterior_mm','Ancho_mm','Grosor_mm','Entre_ejes_mm','Tramo_recto_mm',...['E1','E2'].flatMap(e=>['Nudo','Entrada','Inclinacion_deg','Alabeo_local_deg','Desfase_ranura_deg'].map(s=>e+'_'+s)),'Estado']]
 const discs=[['Nudo','Plantilla','Diametro_mm','Circunferencia_mm','Grosor_mm','Cavidades','Estado']]
 const strips=[['Nudo_tipo','Cantidad_nudos','Tira','Largo_mm','Ancho_mm','Espesor_mm','Orientacion_deg','Borde_inferior_mm','Borde_superior_mm','Centro_mm','Junta_despues_mm','Reserva_extremo_mm']]
 // One reference mesh per family. Matrices are column-major, Y up, metres.
 const model={asset:{version:'2.0',generator:'Caduaño · estudio'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],bufferViews:[],accessors:[],buffers:[],materials:[[.86,.46,.16],[.08,.50,.46]].map(rgb=>({pbrMetallicRoughness:{baseColorFactor:[...rgb,1],metallicFactor:0,roughnessFactor:.85},doubleSided:true}))}
 let offset=0
 const chunks=[],meshes=new Map()
 function geometry(name,arr,material){
  files['STL_mm/'+name+'.stl']=stlFrom([{arr}])
  // Weld exactly the vertices paired by auditMesh. Indexing keeps each
  // physical piece editable as one shell in Blender, not loose triangles.
  const ids=new Map(),pos=[],idx=new Uint32Array(arr.length/3)
  const min=[Infinity,Infinity,Infinity],max=min.map(v=>-v)
  for(let i=0;i<arr.length;i+=3){
   const xyz=[arr[i],arr[i+1],arr[i+2]],key=xyz.map(x=>Math.round(x*1e6)).join(',')
   if(!ids.has(key)){
    ids.set(key,ids.size)
    xyz.forEach((v,j)=>{
     const x=Math.fround(v/1000)
     pos.push(x);min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x)
    })
   }
   idx[i/3]=ids.get(key)
  }
  function append(bytes,target,attr){
   const id=model.bufferViews.length
   chunks.push(bytes)
   model.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.byteLength,target})
   model.accessors.push({bufferView:id,...attr})
   offset+=bytes.byteLength
   return id
  }
  const POSITION=append(new Float32Array(pos),34962,{componentType:5126,count:ids.size,type:'VEC3',min,max})
  const indices=append(idx,34963,{componentType:5125,count:idx.length,type:'SCALAR'})
  meshes.set(name,model.meshes.length)
  model.meshes.push({name,primitives:[{attributes:{POSITION},indices,material}]})
 }
 function instance(key,name,m){
  const matrix=m.toArray()
  for(let i=12;i<15;i++)matrix[i]/=1000
  model.scenes[0].nodes.push(model.nodes.length)
  model.nodes.push({name,mesh:meshes.get(key),matrix})
 }
 for(const b of net.parts.values())if(b.ok)geometry(b.code,b.surface.arr,0)
 for(const {edge,bar:b,ends,matrix} of net.links.byId.values()){
  rows.push([edge.id,b.code,b.ok?F(b.span):'',w,t,F(b.L),b.ok?F(b.web):'',...ends.flatMap(e=>[e.node,e.port,deg(e.arm.tilt),deg(e.arm.roll),deg(port(e).delta)]),b.ok?'Estudio':b.error])
  if(b.ok)instance(b.code,edge.id,matrix)
  else blocked.push([edge.id,b.error])
 }
 for(const r of net.all.cases){
  const count=r.stock.count,width=r.w*count,pad=r.stock.pad??15,base=r.stock.y-width/2,length=Math.ceil(r.stock.L+2*pad)
  for(let i=0;i<count;i++){
   const lo=base+i*r.w,hi=lo+r.w,center=(lo+hi)/2
   strips.push([vertexId(r.k,0,n),r.k?n:1,i+1,length,r.w,t,deg(r.stock.a),F(lo,2),F(hi,2),F(center,2),i<count-1?F(hi,2):'',pad])
  }
  const key='Disco-N'+String(r.k).padStart(2,'0')
  let issue=''
  try{geometry(key,localHub(net,r).arr,1)}catch(e){issue=e.message}
  for(let i=0;i<(r.k?n:1);i++){
   const tag=vertexId(r.k,i,n)
   discs.push([tag,key,2*r.R,F(2*Math.PI*r.R),t,r.ports.length,issue||'Estudio'])
   if(!issue)instance(key,tag,hubAt(r,n,i))
   else blocked.push([tag,issue])
  }
 }
 if(offset){
  const bin=new Uint8Array(offset)
  let pos=0
  for(const chunk of chunks){bin.set(new Uint8Array(chunk.buffer),pos);pos+=chunk.byteLength}
  model.buffers.push({uri:'mallas.bin',byteLength:offset})
  files['mallas.bin']=bin
  files[blocked.length?'parcial.gltf':'zome.gltf']=JSON.stringify(model)
 }
 files['barras.csv']=csv(rows);files['discos.csv']=csv(discs);files['tiras-nucleos.csv']=csv(strips)
 files['estudio.json']=JSON.stringify({uso:'Retícula íntegra sin vanos. Geometría de estudio. Sin autorización de mecanizado o de obra. Extrae la carpeta para abrir el glTF y conserva mallas.bin junto a él.',unidades:'STL y CSV en mm. glTF en metros, eje Y arriba.',seccion:[w,t],discos:net.all.cases.map(r=>({nudo:vertexId(r.k,0,n),diametro:2*r.R,alto:t,circunferencia:2*Math.PI*r.R,tiras:r.stock.count,cantidad:r.k?n:1})),muescas:net.all.cases[0].p,omitidas:blocked},null,2)
 return files
}
export function installBars({change,save}){
 $('detail').insertAdjacentHTML('afterend','<button id="strut" hidden>Barras</button>')
 $('networkNote').insertAdjacentHTML('afterend',`
 <div id="barBox" hidden>
  <div id="barControl" hidden>
   <div class="barRow"><label>Familia · largo exterior<select id="barCode"></select></label><label>Copia<select id="barCopy"></select></label></div>
   <div id="barFocus" role="group" aria-label="Encuadre"><button data-side="E1">E1</button><button data-side="both">Completa</button><button data-side="E2">E2</button></div>
   <label class="barPair"><input id="barPair" type="checkbox"> Mostrar ambos núcleos</label>
   <div id="barEnds"></div>
   <button id="barSTL">Descargar barra STL · estudio</button>
  </div>
  <button id="barWhole">Ver barra completa</button>
  <details><summary>Archivos de la retícula</summary><p>Sin aberturas. Incluye los discos, las barras y sus dos extremos. Las piezas en conflicto se identifican en las tablas y quedan fuera del 3D. Sin autorización para cortar.</p><button id="barZip">Descargar ZIP · glTF, STL y CSV</button><p id="barSaved" role="status"></p></details>
 </div>`)
 let live
 $('strut').onclick=()=>change({focus:'both'},true)
 $('barWhole').onclick=()=>change(live?.v.selected?{family:live.v.selected.bar.code,copy:live.v.selected.edge.i,focus:'both'}:{focus:'both'},true)
 $('barCode').onchange=()=>change({family:$('barCode').value,focus:'both'})
 $('barCopy').onchange=()=>change({copy:+$('barCopy').value})
 $('barPair').onchange=()=>change({hubs:$('barPair').checked})
 $('barFocus').onclick=e=>{if(e.target.dataset.side)change({focus:e.target.dataset.side})}
 $('barSTL').onclick=()=>{const p=live?.v.selected;if(p?.bar.ok)save('Estudio-'+p.edge.id+'.stl',stlFrom([{arr:p.bar.surface.arr}]))}
 $('barZip').onclick=()=>{
  if(!live)return
  try{
   const files=barFiles(live.book,live.net)
   save('Caduano-Hub-Strut-estudio.zip',zip(files))
   const count=JSON.parse(files['estudio.json']).omitidas.length
   $('barSaved').textContent=count?count+' piezas bloqueadas y omitidas.':'Estudio sin vanos preparado.'
  }catch(e){$('barSaved').textContent=e.message}
 }
 function options(el,entries,val){
  el.replaceChildren(...entries.map(([v,label])=>new Option(label,v)))
  el.value=val
 }
 return (book,net,v,state)=>{
  live=net&&v?{book,net,v}:null
  $('barBox').hidden=!live
  $('barSaved').textContent=''
  if(!live)return
  $('barControl').hidden=!v.solo
  $('barWhole').hidden=v.solo
  if(!v.solo)return
  const {edge,bar,ends}=v.selected
  state.family=bar.code
  const list=net.links.byCode.get(bar.code)
  state.copy=list.indexOf(v.selected)
  options($('barCode'),[...net.parts.values()].map(b=>[b.code,b.code+' · '+(b.ok?F(b.span)+' mm':'conflicto')]),state.family)
  options($('barCopy'),list.map((p,i)=>[i,String(i+1).padStart(2,'0')]),state.copy)
  $('barPair').checked=state.hubs
  $('barPair').disabled=$('barSTL').disabled=!bar.ok
  for(const b of $('barFocus').children){
   b.disabled=!bar.ok
   b.setAttribute('aria-pressed',String(b.dataset.side===state.focus))
  }
  const size=bar.ok?F(bar.span)+' × '+book.cfg.w+' × '+book.cfg.t+' mm':'Sin sólido'
  $('barEnds').innerHTML='<strong>'+edge.id+' · '+size+'</strong>'+(bar.ok?'<div>Entre ejes '+F(bar.L)+' mm · tramo sin tallar '+F(bar.web)+' mm</div>':'')+
   '<table><thead><tr><th>Extremo y ranura</th><th>Incl.</th><th>Giro</th><th>Desfase</th></tr></thead><tbody>'+ends.map((e,i)=>'<tr><td>E'+(1+i)+' · '+id(e)+'</td><td>'+deg(e.arm.tilt)+'°</td><td>'+deg(e.arm.roll)+'°</td><td>'+deg(port(e).delta)+'°</td></tr>').join('')+'</tbody></table>'+
   '<p>Inclinación respecto al plano del disco, giro local de la sección y desplazamiento angular de la ranura. Son ángulos del modelo.</p>'
  $('dimline').hidden=false
  $('dimline').textContent=edge.id+' · '+size
  $('keys').textContent='E1 · '+id(ends[0])+'   /   E2 · '+id(ends[1])
  $('tag').textContent=bar.ok?(state.focus==='both'?'Barra completa':'Detalle '+state.focus)+(state.hubs?' · dos núcleos':''):'Eje de referencia · conflicto'
 }
}
