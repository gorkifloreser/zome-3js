import {fixturePlan} from './reserves.js'
import {sides,levels,cuts} from './layout-config.js'
import * as T from './three.js'
const $=s=>document.querySelector('#'+s),c=document.querySelector('canvas'),V=(...a)=>new T.Vector3(...a),pi=Math.PI,scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,150000)
let yaw=.38,pitch=.36,zoom=1,span,target,rows,gl,ctx
if(c.getContext('webgl2',{alpha:true,antialias:true})){gl=new T.WebGLRenderer({canvas:c,alpha:true,antialias:true});gl.setPixelRatio(Math.min(2,devicePixelRatio))}else ctx=c.getContext('2d')
const light=new T.DirectionalLight(0xfff2df,2.05);light.position.set(4,7,3)
function add(g,color,pos,opacity=1){let m=new T.Mesh(g,new T.MeshStandardMaterial({color,side:T.DoubleSide,transparent:opacity<1,opacity,roughness:.86}));m.position.copy(pos);scene.add(m);return m}
function timber(a,b,w,h,col){
 let v=b.clone().sub(a),x=v.clone().normalize(),z=x.clone().cross(V(0,1,0)).normalize(),y=z.clone().cross(x)
 let m=add(new T.BoxGeometry(v.length(),h,w),col,a.clone().lerp(b,.5));m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
 let edges=new T.LineSegments(new T.EdgesGeometry(m.geometry),new T.LineBasicMaterial({color:0x613a1e,transparent:true,opacity:.42}));m.add(edges)
}
function draw(){
 let W=c.clientWidth,H=c.clientHeight,A=W/H,s=span/zoom*Math.max(.69,.61/A)
 if(networkState?.solo&&barView.focus==='both')s=Math.max(w,span*Math.max(.29,.59/A))/zoom
 Object.assign(cam,{left:-s*A,right:s*A,top:s,bottom:-s})
 cam.position.copy(target).addScaledVector(V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)),70000)
 if(insideView&&mode==='doors'){
  const d=activePlan()
  if(d){target=d.radial.clone().multiplyScalar(d.radius).add(V(0,d.sill+d.height/2,0));cam.position.set(0,target.y,0);cam.near=.01;cam.far=d.radius*1.8}
 }else {cam.near=.01;cam.far=150000}
 compass();cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 if(gl){gl.setSize(W,H,false);gl.render(scene,cam);return}
 if(networkState){
  scene.updateMatrixWorld()
  depthRender(ctx,c,W,H,scene,cam,light,cam.position.clone().sub(target).normalize())
  return
 }
 c.width=W*2;c.height=H*2;ctx.scale(2,2);scene.updateMatrixWorld()
 let list=[],project=p=>{p.project(cam);return [(1+p.x)*W/2,(1-p.y)*H/2,p.z]}
 scene.traverse(o=>{if(!o.isMesh&&!o.isLineSegments)return
 let g=o.geometry,idx=g.index,attr=g.attributes.position,step=o.isMesh?3:2
 for(let i=0;i<(idx?.count||attr.count);i+=step){
 let ps=Array.from({length:step},(_,j)=>V().fromBufferAttribute(attr,idx?idx.getX(i+j):i+j).applyMatrix4(o.matrixWorld))
 let col=o.material.color.clone()
 if(step===3){let normal=ps[1].clone().sub(ps[0]).cross(ps[2].clone().sub(ps[0])).normalize();if(normal.dot(cam.position.clone().sub(target))<0)normal.negate();col.multiplyScalar(.53+.67*Math.max(0,normal.dot(light.position.clone().normalize())))}
 let p=ps.map(project);list.push([p.reduce((s,q)=>s+q[2],0)/step,p,col.getStyle(),o.material.opacity])
 }})
 for(let [,p,col,alpha] of list.sort((a,b)=>b[0]-a[0])){ctx.globalAlpha=alpha;ctx.beginPath();ctx.moveTo(...p[0]);ctx.lineTo(...p[1]);if(p.length===3){ctx.lineTo(...p[2]);ctx.closePath();ctx.fillStyle=col;ctx.fill()}ctx.strokeStyle=col;ctx.lineWidth=.65;ctx.stroke()}
}
let prev;c.onpointerdown=e=>{prev=e;c.setPointerCapture(e.pointerId)};c.onpointermove=e=>{if(!prev)return;yaw-=(e.clientX-prev.clientX)*.009;pitch=Math.max(-1.56,Math.min(1.57,pitch+(e.clientY-prev.clientY)*.008));prev=e;draw()};c.onlostpointercapture=()=>prev=null
function scale(f){zoom=Math.max(.45,Math.min(4,zoom*f));draw()}
c.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0015))};$('plus').onclick=()=>scale(1.2);$('minus').onclick=()=>scale(1/1.2);$('home').onclick=reset
function save(name,body){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'application/octet-stream'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
import {frameBook,sizes,woodGuard,used,plan,fit,phi,layout,panel,deg} from './math.js'
import {installReview} from './review.js'
import {jointBounds,boundary} from './bounds.js'
import {installBed} from './bed.js'
import {installLab} from './lab.js'
import {dimensions,network} from './precision.js'
import {installCNC} from './cnc.js'
import {openingFiles} from './frame-report.js'
import {zip} from './workshop.js'
import {moduleSize,limitFor,nodeCSV,frameStudy,frameCSV,openingBudget,entrySpec,windowDefaults} from './frances.js'
import {bearings} from './portals.js'
import {installation} from './loads.js'
import {pieceBook,activeNodes,heightOf,nodeSamples,signature,station,matrixFor,assembleBottom,makeMesh,orderTypes,spread,point} from './precision.js'
import {install,zipStudy,dxf,stlFrom} from './workshop.js'
import {installPurchase} from './purchase.js'
import {installModels,captureFields,applyFields} from './models.js'
import {installHub} from './hub-ui.js'
import {installSeat} from './ari-ui.js'
import {installCam} from './cam-ui.js'
import {defaultStock} from './cam-core.js'
import {currentNetwork,networkView} from './hub-network.js'
import {depthRender} from './ari-view.js'
import {installBars} from './bar-ui.js'
let barView={family:'Z04C',copy:0,hubs:false,focus:'both'},syncBars
let hubProfile={},hubPanel=0
let openSeat,openHub,withHubs=false,networkState=null,hubFailure=''
let stock=10*12*25.4,cell,sku='',price=null
const colors=[0xf4ac60,0x60bcb6,0xd9744e,0xffda9c,0x93b2db,0xc896ad],names=['A','B','C','D']
const num=id=>+$(id).value,f=(x,k=2)=>x.toFixed(k),angle=x=>f(deg(x),3)+'°',m=x=>f(x/1000,5)+' m',clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const fill=(id,opts,val)=>{$(id).innerHTML=opts.map(([v,s])=>'<option value="'+v+'">'+s+'</option>').join('');$(id).value=val}
fill('n',sides.map(x=>[x,x]),16)
fill('layers',levels.map(x=>[x,x]),10)
const table=(head,rows)=>'<tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')
let braced=true,mode='full',gold='hor',D=6000,ratio=1/phi,n=16,l=8,k=0,t=38,w=89,all=[],single=false,sel=0,parts=[],node,models,types,packing,geomOK,vol,minimum,fitmsg='',kerf,trim
const dirIds=['east','north','west','south']
let integrated,budget,frontSlice=false,windows=structuredClone(windowDefaults),insideView=false
let chosen=[0],specs=dirIds.map((_,dir)=>entrySpec(true,dir)),edit=0,reveal=false,turn=0,plans=[],intersections=new Map()
let fitProfile,guard,sky=false,top=0,ring=1,cut=.625,stage=-1,partial=false,steps=[]
let isolated=false,member=0,book,config,rev,baseTri=false,art=[],lastK=4,cacheKey='',triangleIssue=false
const local=()=>mode!=='strut'&&mode!=='full'&&mode!=='tri'&&mode!=='rim'&&mode!=='doors'&&!baseTri
const info=()=>({withHubs,hubProfile,barView,cam:cell?.get(),turn,windows,specs,gold,integrated,sku,price,chosen,budget,bedMM:cell?(transport.get().length-transport.get().margin)*10:1450,book,packing,kerf,trim,stock,rev,k,mode,node,config,guard,models,all,geomOK,sel,member,baseTri,doorCount:chosen.length+windows.dirs.length,types,vol,stage,section:num('section')||38,unapplied:!$('dimError').hidden})
const color=i=>colors[i%colors.length]
const pal=i=>'<i style="background:#'+color(i).toString(16)+'"></i>'+book.nodes[k].arms[i].id
function compute(){
 n=num('n');l=num('layers')
 if(cell){
  n=sides.includes(n)?n:16;ring=1
  l=(levels.includes(l)?l:7)+Number(sky)
  $('n').value=n;$('layers').value=l-Number(sky)
 }
 t=clamp(num('thick'),30,105);w=clamp(num('width'),75,105)
 ring=clamp(ring,1,l-1);top=sky?ring:0
 k=mode==='crown'||mode==='rim'?top:mode==='foot'?l:clamp(k,Math.max(1,top),l-1)
 if(stage>=0)stage=clamp(stage,0,l-top)
 if(gold!=='free')ratio=gold==='hor'?1/phi:phi
 config={braced,n,m:l,D,H:D*ratio*l/(l-top),top,twist:0,cut,t,w,depth:num('depth'),neck:num('neck'),radius:4,flare:$('joint').value==='straight'?0:(num('flarePct')||32)/100,profile:$('joint').value}
 rev=signature(config)
 if(cacheKey!==rev){
  const c={...config,gain:dimensions(config).gain}
  fitProfile=jointBounds({...network(c),cfg:c})
  book=pieceBook(fitProfile.ok?config:{...config,neck:13,depth:12,flare:.32})
  if(!fitProfile.ok){book.valid=false;book.check.ok=false}
  cacheKey=rev
 }
 config={...config,gain:book.dim.gain}
 normalizeOpenings()
 if(mode==='doors'){
  integrated=frameStudy(book,chosen.map(i=>specs[i]),windows,turn);plans=integrated.plans
  integrated.drawn=new Set(integrated.all.filter(e=>e.matrix).map(e=>e.id))
  intersections=new Map([...integrated.removed].map(k=>[k,true]))
  if(!integrated.complete||!activePlan()){frontSlice=closeView=axesView=insideView=reveal=railOnly=false}
  if(!integrated.complete||!activePlan()?.nodes?.includes(starID))starView=false
  if(!activePlan()?.parts?.some(e=>e.id===railKey)&&!starView)railOnly=false
 }else{integrated=null;budget=null;railOnly=false}
 if(stage>=0)steps=installation(book,clamp(num("density")||500,1,1500))
 node=nodeSamples(book,k);member=clamp(member,0,node.parts.length-1)
 types=orderTypes(book)
 minimum=Math.max(...book.bars.map(b=>D*(b.L-b.web+1)/b.L))
 geomOK=book.valid;vol=book.check.volume;triangleIssue=false
 if(mode==='tri'){
  ;({types,models,all}=frameBook(config))
  sel=clamp(sel,0,models.length-1)
  minimum=D*(w+1)/Math.min(...models.map(p=>p.rin))
  geomOK=models.every(p=>p.ok)
  if(!models[sel].ok){const first=models.findIndex(p=>p.ok);if(first>=0)sel=first;else single=false}
  vol=models.reduce((s,p)=>s+n*p.rails.reduce((q,r)=>q+r.vol,0),0)
 }
 kerf=$('kerf').value===''?NaN:num('kerf');trim=$('trim').value===''?NaN:num('trim')
 guard=woodGuard(types,D,stock,trim,kerf)
 if(mode!=='tri'&&!fitProfile.ok)guard={...guard,ok:false,profile:true,text:fitProfile.at+' · '+fitProfile.why+'. Vista auxiliar con perfil de referencia. '+guard.text}
 budget=integrated?.complete&&plans.length?openingBudget(book,integrated,stock,kerf,trim,cell?.get().ear??0):null
 packing=kerf>=.1&&kerf<=30&&trim>=0&&trim<=200?plan(types,D,stock,kerf,trim):null
}
function clear(){
 scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});scene.clear();scene.add(light,new T.HemisphereLight(0xfffaff,0xb7a38a,1.65))
}
function mesh(g,col,at,edges=true){
 let b=add(g,col,at)
 if(edges)b.add(new T.LineSegments(new T.EdgesGeometry(g,28),new T.LineBasicMaterial({color:0x442f1c,transparent:true,opacity:.51})))
 return b
}
let starView=false,starID=''
let axesView=false,focusKey='',activeTab='Zome',hasLayout=false,closeView=false,railOnly=false,railKey=''
const activePlan=()=>plans.find(x=>x.key===focusKey)||(activeTab==='Zome'?plans[0]:plans.find(x=>x.screen===(activeTab==='Ventanas')))
const jointID=()=>activePlan()?.nodes?.includes(starID)?starID:activePlan()?.nodes?.[0]
const starParts=()=>integrated?.stars.get(jointID())||[]
const selectable=()=>starView?starParts():activePlan()?.parts||[]
const activeRail=()=>selectable().find(e=>e.id===railKey)||selectable().find(e=>e.type==='Vertical')||selectable()[0]
function inspectJamb(solo=false){
 if(!integrated?.complete||!jointID())return
 starView=true;starID=jointID();railOnly=solo;axesView=insideView=reveal=false
 railKey=activeRail()?.id||''
 $('railDetails').open=true
 $('e').value=solo?0:35
 zoom=1;yaw=solo?.12:pi-activePlan().azi*pi/180+.12;pitch=solo?.3:.13
 render();portalUI()
}
function drawStar(sep){
 const box=new T.Box3(),org=integrated.coords.get(jointID()),pieces=starParts()
 const reach=Math.max(...pieces.map(e=>e.L))*.18+Math.max(w,t)
 pieces.forEach((e,i)=>{
  const mat=e.matrix||matrixFor(e.bar,config,e.i)
  const delta=(e.from===jointID()?e.p:e.a).clone().sub(org).normalize()
  const lift=delta.multiplyScalar(sep*reach*($('explodeAll').checked||e===activeRail()?1:0))
  const g=makeMesh(e.bar.surface.arr).applyMatrix4(mat).translate(-org.x,-org.y,-org.z)
  g.computeBoundingBox();box.union(g.boundingBox.clone().translate(lift))
  mesh(g,color(i),lift)
 })
 box.getCenter(target);span=1.07*Math.max(...box.getSize(V()).toArray())
}
function normalizeOpenings(){
 specs=specs.map((d,dir)=>({dir,...moduleSize(config,d)}))
 windows={dirs:windows.dirs,...moduleSize(config,windows,true)}
}
function faceOpening(near=false){
 starView=false
 const q=activePlan()
 if(!q||!integrated?.complete)return
 insideView=false;closeView=near;frontSlice=true;railOnly=false
 yaw=pi-q.azi*pi/180;pitch=0;zoom=1;render();portalUI()
}
function completeView(){
 starID='';starView=false
 insideView=frontSlice=reveal=closeView=axesView=railOnly=false;focusKey='';railKey=''
}
function step(id){
 if(!cell||!$(id))return
 for(const group of document.querySelectorAll('.guideStep'))group.open=group.id===id
 document.querySelector('aside').scrollTop=0
}
function openFrameTab(tab,focus){
 activeTab=tab;completeView();hasLayout=true
 focusKey=focus||(tab==='Ventanas'?'V'+((windows.dirs[0]??0)+1):'P'+((chosen[0]??0)+1))
 switchTo('doors')
 if(tab!=='Zome'){
  step('stepVanos')
  if(tab==='Ventanas')$('winControls').scrollIntoView({block:'nearest'})
  if(plans.some(x=>x.key===focusKey))faceOpening()
 }else if(activePlan()){yaw=pi-activePlan().azi*pi/180+.22;pitch=.24;draw()}
}
function renderAxes(){
 const group=activePlan()
 const drawAxis=(a,b,color,thick)=>{
  const vector=b.clone().sub(a),len=vector.length()
  if(!len)return
  const o=add(new T.CylinderGeometry(thick,thick,len,6),color,a.clone().lerp(b,.5))
  o.quaternion.setFromUnitVectors(V(0,1,0),vector.normalize())
 }
 const show=(a,b)=>!frontSlice||!group||Math.max(a.dot(group.radial),b.dot(group.radial))>0
 for(const e of [...integrated.intact,...integrated.fresh])if(show(e.a,e.p)){
  const frame=e.id===railKey
  if(!e.owners){
   const g=new T.BufferGeometry().setFromPoints([e.a,e.p])
   scene.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0x7fabb2})))
  }else drawAxis(e.a,e.p,frame?0xffc06c:0x5fcec0,w*(frame?.18:.10))
 }
 for(const node of integrated.audit.nodes)if(show(node.at,node.at)){
  add(new T.SphereGeometry(Math.max(w*.32,D*.004),9,6),node.shared?0xfff5d2:0xff6e55,node.at)
 }
}
function openingControls(){
 const z=integrated,p=activePlan(),q=budget,usable=z.complete&&plans.length>0
 $('fitSummary').innerHTML=!z.complete?'<div class=camStop>'+z.conflicts[0]+' Se conserva el zome íntegro.</div>':!p?'<p>Selecciona un rumbo para ver el hueco.</p>':
  '<div class=fitStats><b>'+p.name+' · '+f(p.bearing,1)+'°</b><span>'+p.bays+(p.bays===1?' base':' bases')+' · nivel '+p.fromLevel+' al '+p.atLevel+'</span>'+
  '<p>Alto '+f(p.height/10,1)+' cm · ancho entre ejes '+f(p.width/10,1)+' cm abajo y '+f(p.topWidth/10,1)+' cm arriba.</p><p>'+p.posts.length+' tramos verticales · '+p.horizontals.length+' horizontales · '+p.hits.length+' retiradas. Desplome entre ejes '+f(z.audit.plumb,5)+' mm.</p></div>'
 if(!z.complete&&sku===defaultStock[0]&&z.conflicts.some(x=>x.includes('contacto insuficiente'))){
  const choice=document.createElement('button')
  choice.textContent='Cambiar a 75 × 75 mm y recalcular el vano'
  choice.onclick=()=>{$('section').value=75;$('section').oninput()}
  $('fitSummary').append(choice)
 }
 $('apertureTools').hidden=!usable||!p
 $('vanosFiles').hidden=!plans.length
 $('frameState').textContent=!usable?'Corrige los cruces en el paso 2 antes de exportar.':
  z.all.length+' piezas en el modelo · '+z.removed.size+' retiradas · '+z.posts.length+' verticales · '+(z.fresh.length-z.posts.length)+' horizontales añadidos · '+z.rework.size+' barras de borde revisadas. '+z.audit.shared+' nudos compartidos. Diferencia máxima entre ejes '+f(z.audit.gap,6)+' mm.'
 $('doorLimit').textContent=z.complete?'Estudio sin liberar. '+z.pending.join(' '):z.conflicts[0]
 for(const id of ['frameList','verticesCSV','getFrames','frameBoards'])$(id).disabled=!usable||!book.valid||guard.profile||id==='frameBoards'&&!q?.p
 if(!usable||!p)return
 fill('focusFrame',plans.map(d=>[d.key,d.name+' · '+f(d.bearing,1)+'°']),p.key)
 $('axesView').classList.toggle('on',axesView);$('axesView').textContent=axesView?'Madera':'Ver ejes'
 $('slice').textContent=frontSlice?'Ver todo':'Frontal'
 $('lookAt').textContent=closeView?'Alejar':'Acercar'
 $('showBars').classList.toggle('on',reveal);$('showGap').classList.toggle('on',!reveal&&!railOnly)
 const e=activeRail()
 $('railDetails').hidden=!e
 if(e){
  fill('jambNode',p.rows.flatMap(r=>[[r.a,'N'+r.level+' · Izquierdo · '+r.a],[r.b,'N'+r.level+' · Derecho · '+r.b]]),jointID())
  $('jambStudy').textContent=starView&&!railOnly?'Volver al vano':'Aislar nudo'
  $('jambPiece').textContent=railOnly?'Ver nudo':'Ver polín'
  fill('railId',selectable().map((x,i)=>[x.id,(starView?String.fromCharCode(65+i)+' · ':'')+(x.type==='Vertical'?'Vertical N'+(x.level-1)+'–'+x.level+' · ':'')+(x.owners?.find(j=>j.key===p.key)?.role||'Vecina')+' · '+x.id]),e.id)
  $('railView').textContent=railOnly?(starView?'Ver nudo':'Volver al vano'):'Aislar pieza'
  $('railStl').disabled=!book.valid||guard.profile||!e.bar.valid
  $('railSummary').innerHTML='<p>'+e.from+' a '+e.to+' · '+(e.type?'Añadir':'Reutilizar posición')+'</p><p>'+f(e.L,3)+' mm entre ejes · '+f(e.span,3)+' mm exteriores. '+w+' × '+t+' mm.</p><p>'+[e.bar.start,e.bar.finish].map((d,i)=>'E'+(i+1)+' · '+((d.retained?.length??2)+' contactos · '+(d.retained||[d.arm.left,d.arm.right]).map(a=>angle(a.real)).join(' y '))).join(' / ')+'</p>'
 }
 $('doorTable').innerHTML='<details><summary>Cotas por nivel</summary><table>'+table(['Nivel','Entre nudos','Ancho, cm'],p.rows.map(x=>[x.level,x.a+' / '+x.b,f(x.span/10,1)]))+'</table><p>Distancia recta entre los ejes de los nudos. Las puertas se aploman en la base. Las ventanas equilibran el desplazamiento entre los aros inferior y superior. Mide la luz real antes de pedir la carpintería.</p></details>'
}
function render(){
 clear();let sep=num('e')/100
 $('eo').value=Math.round(sep*100)+' %'
 target=V();parts=[];art=[]
 networkState=null;hubFailure=''
 if(withHubs&&!starView&&!railOnly&&!axesView&&!reveal){
  try{
   const net=currentNetwork(book,hubProfile.gap??cell.get().gap,hubProfile)
   networkState=networkView({book,net,k,mode,sep,member,isolated,barView,baseTri,panel:hubPanel,mesh,spread:$('explodeAll').checked,openings:integrated,frontSlice,focus:activePlan()})
   ;({target,span}=networkState)
   if(mode==='doors'&&closeView&&activePlan()){
    const p=activePlan()
    target=p.radial.clone().multiplyScalar(p.radius).add(V(0,p.sill+p.height/2,0))
    span=Math.max(...p.rows.map(x=>x.span+2*w),p.height+2*w)*1.2
   }
   draw();return
   }catch(e){hubFailure=e.message;clear();span=D;target=V();draw();return}
 }
 if(mode==='doors'&&railOnly&&activeRail()){
  const b=activeRail().bar
  mesh(makeMesh(b.surface.arr).translate(-b.span/2,-w/2,-t/2),colors[1],V())
  span=b.span*1.02
 }else if(mode==='doors'&&starView&&activeRail()){
  drawStar(sep)
 }else if(local()){
  const N=book.nodes[k]
  const localAxes=new T.Matrix4().makeBasis(N.X,N.Y,N.N).transpose().multiply(new T.Matrix4().makeTranslation(...N.O.clone().negate().toArray()))
  parts=node.match.map((b,i)=>{
   let a=N.arms[i]
   let sector=k===0?i:b.a===a?0:-b.di
   let matrix=localAxes.clone().multiply(matrixFor(b,config,sector))
   return {g:makeMesh(b.surface.arr).applyMatrix4(matrix),b,code:b.code}
  })
  if(isolated){
   let b=parts[member].b
   let g=makeMesh(b.surface.arr).translate(-b.span/2,-w/2,-t/2)
   mesh(g,color(member),V())
   span=b.span*1.04
  }else{
   let box=new T.Box3()
   parts.forEach((p,i)=>{
    let lift=i===member?sep*(node.ht+node.length*.36):0
    const push=cell&&$('explodeAll').checked?V(N.arms[i].u.x,N.arms[i].u.y,0).multiplyScalar(sep*(node.ht+node.length*.39)):V(0,0,lift)
    p.g.computeBoundingBox();box.union(p.g.boundingBox.clone().translate(push))
    mesh(p.g,color(i),push)
   })
   box.getCenter(target);span=1.03*Math.max(...box.getSize(V()).toArray())
  }
 }else if(mode==='rim'){
  let b=book.bars.find(b=>b.a.k===top&&b.b.k===top)
  let box=new T.Box3()
  for(let i=0;i<n;i++){
   let g=makeMesh(b.surface.arr).applyMatrix4(matrixFor(b,config,i))
   g.computeBoundingBox();box.union(g.boundingBox)
   art.push({g,code:b.code});mesh(g,i===0?colors[0]:i%2?0x64cabb:0x439c93,V())
  }
  box.getCenter(target);span=Math.max(...box.getSize(V()).toArray())*1.02
 }else if(baseTri){
  let box=new T.Box3()
  let rot=new T.Matrix4().makeRotationY(-(l-1)*(pi/n+config.twist))
  for(let [b,i] of assembleBottom(book)){
   let matrix=rot.clone().multiply(matrixFor(b,config,i))
   let g=makeMesh(b.surface.arr).applyMatrix4(matrix)
   g.computeBoundingBox();box.union(g.boundingBox)
   art.push({g,code:b.code})
  }
  box.getCenter(target);span=1.18*Math.max(...box.getSize(V()).toArray())
  art.forEach(({g},i)=>mesh(g,color(i),V((i===0?1:i===1?-1:0)*span*.13*sep,(i===2?-1:0)*span*.12*sep,0)))
 }else if(mode==='tri'&&single&&models[sel].ok){
  parts=models[sel].rails
  let h=parts[1].front[1].y,b=parts[0].len
  target.y=h*.44;span=Math.max(h,b)*1.12
  parts.forEach((r,i)=>mesh(r.g,colors[i],V(-r.y.x,-r.y.y,0).multiplyScalar(($('explodeAll').checked||i===(num('which')||0))?.14*sep*span:0)))
 }else{
  let h=D*ratio
  target=V(0,h*.49,0);span=Math.max(D,h*1.04)
  if(mode==='doors'&&integrated?.complete&&plans.length){
   const a=activePlan()
   if(closeView){
    target=a.radial.clone().multiplyScalar(a.radius).add(V(0,a.sill+a.height/2,0))
    span=Math.max(...a.rows.map(x=>x.span+2*w),a.height+2*w)*1.12
   }else{
    const maxH=Math.max(h,...plans.map(d=>d.sill+d.height+w))
    target.y=maxH/2
    span=frontSlice?Math.max(D*.89,maxH*1.03):Math.max(span,maxH*1.08,D+w*2)
   }
  }
  if(mode==='doors'&&axesView&&!reveal&&integrated){renderAxes()}
  else if(mode==='tri'){
   parts=models[sel].rails
   
   for(let a of all){
    let idx=a.idx,g=models[idx]
    if(!g.ok){
     const q=a.pts.map(q=>q.v)
     for(let i=0;i<3;i++)timber(q[i],q[(i+1)%3],w*.12,w*.12,0xf47d65)
     continue
    }
    g.rails.forEach((r,i)=>{
     let b=mesh(r.g,idx===sel?i===0?0x67d8c4:i===1?0x3fada4:0x328e8b:i?0xe5aa6b:0xba7644,V(),false)
     b.applyMatrix4(a.frame);b.position.addScaledVector(a.z,sep*D*.07);if($('explodeAll').checked||i===(num('which')||0))b.position.addScaledVector(V(-r.y.x,-r.y.y,0).transformDirection(a.frame),sep*.14*g.rails[0].len)
    })
   }
  }else{
   if(mode==='doors'&&!reveal&&integrated?.complete){
    const q=activePlan()
    for(const e of integrated.all){
     if(!e.matrix)continue
     if(frontSlice&&q&&Math.max(e.a.dot(q.radial),e.p.dot(q.radial))<=1e-6)continue
     const col=e.owners?(e.id===railKey&&$('railDetails').open?0xff9850:0x5cd2bd):e.code==='BASE'?0xb37340:e.code.startsWith('H')?0x4bbfae:e.code.endsWith('C')?0xe0a05d:0xf1c380
     if(gl||e.type==='Vertical'||e.owners&&closeView)mesh(makeMesh(e.bar.surface.arr),col,V(),!!e.owners).applyMatrix4(e.matrix)
     else timber(e.a,e.p,t,w,col)
    }
   }
   for(let b of book.bars){
    let step=stage>=0?steps[stage]:null
    if(step&&(b.a.k<step.k||partial&&step.k>0&&stage>0&&b.a.k===step.k&&b.b.k===step.k))continue
    let g=b.valid&&gl?makeMesh(b.surface.arr):null
    const col=step?(step.k===b.a.k?0xf39b46:0x76b4b6):top&&b.a.k===top&&b.b.k===top?0xff894f:b.code.startsWith('H')?0x4bbfae:b.code==='BASE'?0xb37340:b.code.endsWith('C')?0xe0a05d:0xf1c380
    for(let i=0;i<n;i++){
     if(mode==='doors'&&frontSlice&&plans.length){
      const q=activePlan()
      const e=book.placements.find(x=>x.code===b.code&&x.i===i)
      if(e&&Math.max(e.a.dot(q.radial),e.p.dot(q.radial))<=0)continue
     }
     const found=mode==='doors'&&(reveal||integrated.complete)&&intersections.get(b.code+'-'+String(i+1).padStart(2,'0'))
     if(mode==='doors'&&!reveal&&integrated.complete&&(found||integrated.drawn.has(b.code+'-'+String(i+1).padStart(2,'0'))))continue
     if(g)mesh(g,found?0xf1422f:col,V(),false).applyMatrix4(matrixFor(b,config,i))
     else timber(point(b.a.k,i,n,D,config.H,l,config.twist,config.cut,config.gain),point(b.b.k,i+b.di,n,D,config.H,l,config.twist,config.cut,config.gain),t,w,found?0xf1422f:col)
    }
   }
  }
  let grid=new T.GridHelper(3*D,48,0x7aa2ae,0x7394a3);grid.material.transparent=true;grid.material.opacity=.16;grid.position.y=-60;scene.add(grid)
 }
 draw()
}
function ui(){
 const j=local(),tr=mode==='tri',H=D*ratio,N=book.nodes[k],count=N.arms.length
 for(let id of ['full','detail','tri','crown','foot'])$(id).classList.toggle('on',id===mode)
 for(let id of ['hor','ver','free'])$(id).classList.toggle('on',gold===id)
 $('explodeAll').parentElement.hidden=false
 $('pull').hidden=mode==='full'||mode==='rim'||mode==='doors'||(tr&&!models[sel].ok)||(j&&isolated)
 $('panel').hidden=!tr;$('vertex').hidden=tr||mode==='full'||mode==='rim';$('shell').hidden=mode!=='full'
 $('join').hidden=tr||mode==='rim'
 $('baseTabs').hidden=mode!=='foot'
 $('atBase').classList.toggle('on',!baseTri);$('bottom').classList.toggle('on',baseTri)
 $('kicker').textContent=tr?'Alternativa independiente':rev+' · '+(braced?'Triangulado':'Rombos')
 $('head').textContent=stage>=0?'Armado desde la base':mode==='rim'?'Ombligo al cielo':baseTri?'Triángulo de base':j?station(book,k)+' · '+count+' piezas':tr?'Paneles triangulares':'Geometría del zome'
 $('real').textContent='Sección · '+t+' × '+w+' × '+f(stock,0)+' mm · Corregir'
 syncDimensions()
 $('formula').textContent=gold==='hor'?'Ø = φ × altura · φ ≈ 1.618034':gold==='ver'?'Altura = φ × Ø · φ ≈ 1.618034':'Diámetro y altura independientes'
 $('gold').textContent=gold==='free'?'Libre':'φ'
 $('winner').hidden=true
 $('depthMM').value=num('depth');$('neckMM').value=num('neck')
 $('flarePct').disabled=config.profile==='straight'
 $('marginText').textContent=fitProfile.ok?'Menor reserva geométrica del encastre · '+f(fitProfile.margin,3)+' mm en '+fitProfile.at+'. No representa una resistencia.':fitProfile.at+' · '+fitProfile.why+'. Cambia las medidas.'
 $('jointLimits').textContent=''
 $('probe').disabled=!fitProfile.ok
 $('dep').value=num('depth')+' mm';$('neo').value=num('neck')+' mm'
 $('mode').textContent=n+' lados · '+(l-top)+' niveles activos'
 $('keys').innerHTML=j&&k!==0?N.arms.map((p,i)=>'<span>'+pal(i)+' · '+node.match[i].code+'</span>').join(''):baseTri?art.map((b,i)=>'<span><i style="background:#'+color(i).toString(16)+'"></i>'+b.code+'</span>').join(''):tr&&single&&models[sel].ok?parts.map((r,i)=>'<span>'+names[i]+' · '+r.name+'</span>').join(''):''
 $('tag').textContent=j?(k?'Nudo '+k+' · '+count+' extremos':'Corona completa · '+n+' extremos Z01'):baseTri?'Dos diagonales + anillo':tr&&single&&!networkState&&models[sel].ok?'Panel '+(sel+1)+' · '+f(models[sel].rails[0].len,1)+' mm de base':'Ø '+m(D)+' × '+m(H)
 fill('k',activeNodes(book).map(v=>[v.k,station(book,v.k)]),k)
 $('angles').innerHTML=baseTri?table(['Barra','Entre ejes','Exterior'],assembleBottom(book).map(([b])=>b).map(b=>[b.code,f(b.L,3),f(b.span,3)])):table(['Piezas','Ángulo 3D','Proyección'],node.seams.slice(0,k?count:1).map((s,i)=>[pal(i)+' / '+pal((i+1)%count),angle(s.real),angle(s.angle)]))
 $('memberRow').hidden=!j
 fill('member',node.match.map((b,i)=>[i,N.arms[i].id+' · '+b.code]),member)
 $('isolate').textContent=isolated?'Ver nudo':'Aislar'
 const b=node.match[member]
 $('barlen').textContent='Eje '+f(b.L,3)+' mm · exterior '+f(b.span,3)+' mm'
 $('dimline').hidden=!j
 $('dimline').innerHTML='<span style="color:#'+color(member).toString(16)+'">'+N.arms[member].id+' · '+b.code+'</span> &nbsp; '+f(b.span,3)+' × '+w+' × '+t+' mm'
 if(j&&isolated){$('keys').innerHTML='';$('tag').textContent='E1 · N'+b.a.k+' '+b.a.id+'    /    E2 · N'+b.b.k+' '+b.b.id}

 $('report').textContent=baseTri?'Longitudes en mm. Los dos extremos son solidarios al mismo tablón.':(node.valid?'':'Geometría en revisión. ')+(k===0?n+' sectores de '+angle(N.seams[0].angle)+' en planta. ':'')+b.code+' · '+f(b.span,3)+' mm exteriores. Ejes de inserción separados '+angle(spread(b,book))+ (spread(b,book)>1e-6?' Con ambos nudos fijos, las dos guías no admiten un único deslizamiento recto.':'.')
 $('counts').textContent=book.placements.length+' barras · '+book.bars.length+' familias · '+(l-top)+' franjas. '+(gl&&book.valid?'Perfiles completos.':'Vista simplificada de ejes.')
 $('system').hidden=tr;$('diamonds').classList.toggle('on',!braced);$('triangulated').classList.toggle('on',braced);$('overlay').textContent=braced?(l-(top||1))+' aros superiores · '+n*(l-(top||1))+' barras H incluidas. Las diagonales cambian al modificar el sistema.':'Sin aros intermedios. Los rombos articulados son inestables.'
 if(tr){
  $('family').innerHTML=models.map((v,i)=>'<option value="'+i+'" '+(v.ok?'':'disabled')+'>B'+v.f.k+' '+v.f.side+(v.ok?'':' · No cabe')+'</option>').join('')
  $('family').value=sel
  $('single').textContent=single?'Ver todos':'Aislar';$('single').disabled=!models[sel].ok
  let a=models[sel].rails
  $('info').textContent=(models[sel].ok?'B'+models[sel].f.k+models[sel].f.side+' · Base '+f(a[0].len,3)+' mm · laterales '+f(a[1].len,3)+' mm. Bisel lateral '+angle(a[1].bevel)+'. '+n+' marcos. '+(single?'Los encastres se ven en los tres vértices.':'Familia en turquesa. Aísla para ver cada encastre.'):'Ninguna familia cabe con la sección actual.')
  $('frameFix').hidden=geomOK
  $('frameIssue').hidden=geomOK
  $('frameIssue').textContent=models.filter(p=>!p.ok).length+' familias en coral no admiten el perfil. Se muestran sus ejes. '+(minimum>D?'Por ancho, Ø mínimo estimado '+f(minimum/1000,3)+' m. ':'Revisa los biseles y el giro. ')+fitmsg
  $('frameFix').disabled=minimum>30000||minimum<=D
 }
 const key=N.seams[0].key
 $('rec').textContent=({wide:'Primera candidata para probar. Cuello ancho, menos hombro. Resistencia sin verificar.',compact:'Conserva más hombro a costa del cuello. Mayor atención a la raíz del encastre.',straight:'Menos favorable al jalón. No tiene ensanchamiento que retenga la pieza.'})[config.profile]+' El mazo no bloquea la salida.'
 $('keyval').textContent=!fitProfile.ok?'Perfil solicitado fuera de los bordes. Se muestra solo una referencia.':'Perfil actual · Cuello redondeado '+f(key.throat)+' mm · cabeza '+f(key.head)+' mm · radio mínimo '+f(key.minR)+' mm.'
 $('fitmsg').textContent=fitmsg
 $('buyPreview').textContent=mode==='doors'&&chosen.length?'Ver límites ↗':geomOK&&guard.ok&&packing?packing.bins.length+' tablones ↗':'Revisar ↗'
 $('nums').innerHTML=packing?[[packing.bins.length,'Tablones'],[f(100*packing.eff)+' %','Uso lineal'],[f(packing.tail/1000,3)+' m','Sobrantes']].map(([v,s])=>'<div><b>'+v+'</b><small>'+s+'</small></div>').join(''):''
 $('status').textContent='Fabricación bloqueada · Cero desperdicio pendiente. '+(!geomOK?'Revisar geometría. ':tr?'Falta unir marcos.':'Cierre y resistencia sin validar. Usa solo maquetas.')
 $('ret').hidden=!packing
 $('balance').textContent=packing?m(packing.wood)+' en envolventes, '+m(packing.kerf)+' en cortes, '+m(2*trim*packing.bins.length)+' en saneado. '+packing.short+' retazos menores de 300 mm. '+(geomOK?'Uso volumétrico estimado tras perfilar '+f(100*vol/(packing.bins.length*stock*t*w))+' %. ':'')+(tr?'Marcos independientes.':'Reserva redondeada hacia arriba a 0.1 mm. Sin extras de sujeción ni anclajes.'):'Revisa corte y saneado. Alguna pieza puede superar el largo disponible.'
 $('check').textContent='Longitud de ejes y posición de extremos verificadas con coordenadas independientes. Largos exteriores incluyen los perfiles. Ángulos locales en grados, sin capacidad certificada.'
 $('levels').innerHTML='<table>'+table(['Nivel','Piezas','Perfil local'],activeNodes(book).map(x=>[station(book,x.k),x.arms.length,x.valid?'Sin cruce':'Revisar']))+'</table>'
 let idx=j?member:num('which')||0
 fill('which',parts.map((p,i)=>[i,j?N.arms[i].id+' · '+node.match[i].code:names[i]+' · '+p.name]),Math.min(idx,parts.length-1))
 for(let id of ['choice','dxf','stl'])$(id).hidden=mode==='full'||mode==='rim'||baseTri
 for(let id of ['set','dxf','stl'])$(id).disabled=j?!node.valid:!geomOK
 $('set').textContent=mode==='full'||(tr&&!single)?'STL 1:50':'STL conjunto'
 $('exportnote').textContent=j?'STL de barra completa, en mm. El conjunto contiene todas las barras de este nudo en su posición real. DXF con ambas proyecciones en capas separadas y origen local de cada extremo.':tr?'STL del marco y DXF de ambas caras. Modelos independientes del zome de rombos.':baseTri?'Tres barras locales completas, en posición de ensamble.':'Maqueta de cuerpos independientes. Revisar unión de sólidos y soportes.'
 $('fullPack').hidden=tr;$('fullPack').disabled=!book.valid
 $('loadOpen').hidden=tr
 shapeUI(tr)
 $('clear').parentElement.hidden=tr
 workshop()
 portalUI()
 transport.alert();cell?.refresh()
 if(cell)syncSystem()
}
function syncSystem(){
 document.body.classList.toggle('hubSystem',withHubs)
 $('systemDirect').setAttribute('aria-pressed',String(!withHubs))
 $('systemHub').setAttribute('aria-pressed',String(withHubs))
 $('networkNote').hidden=!withHubs
 $('hubPanelBox').hidden=!withHubs||mode!=='tri'
 $('networkCheck').hidden=!withHubs
 $('strut').hidden=!withHubs
 $('strut').classList.toggle('on',mode==='strut')
 if(!withHubs||!networkState)syncBars()
 if(mode==='strut'){$('vertex').hidden=true;$('pull').hidden=true}
 if(!withHubs)return
 const v=networkState
 if(!v){
  $('hubPanelBox').hidden=true
  $('networkNote').textContent=hubFailure||'Esta vista auxiliar pertenece a la unión directa. Vuelve a Zome para ver los núcleos.'
  $('tag').textContent=hubFailure?'Geometría bloqueada':'Referencia de unión directa · sin núcleos'
  return
 }
 const net=currentNetwork(book,hubProfile.gap??cell.get().gap,hubProfile),r=v.hub
 $('kicker').textContent='HUB & STRUT · ESTUDIO 3D'
 $('crown').classList.toggle('on',mode==='rim'||mode==='crown')
 const size='Ø '+w+' mm · circunferencia '+f(Math.PI*w,2)+' mm · alto '+t+' mm'
 const caption=v.disks+' núcleos · '+v.lines+' barras'+(v.blocked?' · '+v.blocked+' sin encastre':'')
 const warning=v.err||(net.overlap?net.overlap+' barras sin resolver en la retícula. Los ejes coral señalan conflictos.':'Cierre, CNC y resistencia pendientes.')
 $('networkNote').textContent='Un disco por retazo de polín. '+size+'. '+warning
 $('counts').textContent=caption+' · '+book.bars.length+' familias de referencia. Sin despiece de producción.'
 $('tag').textContent=v.detail?(k?'Núcleo '+k:'Corona')+' · Ø '+w+' mm · '+v.lines+' barras'+(v.blocked?' · conflicto':''):caption
 $('report').textContent='Extremos tallados en el mismo polín. Los ángulos de la tabla corresponden a los ejes originales.'
 const b=v.selected?.bar
 $('barlen').textContent=b?.ok?b.code+' · exterior '+f(b.span,3)+' × '+w+' × '+t+' mm':b?.error||''
 $('dimline').hidden=true
 $('stepStock').querySelector('summary output').textContent='Sin cotizar'
 $('stepCheck').querySelector('summary output').textContent='Núcleos'
 $('isolate').textContent=isolated?'Ver nudo':'Aislar barra'
 if(v.solo){
  $('head').textContent=b.ok?'Barra completa':'Barra en revisión'
  $('pull').hidden=!barView.hubs||!b.ok
  $('explodeAll').parentElement.hidden=true
 }
 syncBars(book,net,v,barView)
 if(mode==='rim')$('ringText').textContent=caption+' · '+size+'. Selecciona un nudo para ver sus ranuras.'
 if(v.face){
  const {face,panels}=v
  hubPanel=panels.indexOf(face)
  $('pull').hidden=false
  $('panel').hidden=true
  fill('networkPanel',panels.map((p,i)=>[i,p.label]),hubPanel)
  $('keys').textContent=face.edges.map(x=>x.code).join(' · ')
  const refs=face.edges.map(x=>net.parts.get(x.code))
  $('networkNote').textContent=size+'. Largos exteriores en mm. '+refs.map(b=>b.code+' '+(b.ok?f(b.span,2):'bloqueada')).join(' · ')+'. '+warning
  $('tag').textContent=caption+' · '+face.label
 }
 if(baseTri)$('angles').innerHTML=table(['Triángulo','Componentes'],[['Base','3 barras y 3 núcleos']])
}
function chooseSystem(on){
 withHubs=on
 if(!on&&mode==='strut'||stage>=0){switchTo('full');return}
 isolated=false;starView=railOnly=axesView=reveal=false
 update();reset()
}
function update(){compute();render();ui()}
function reset(){if(mode==='doors'&&starView){inspectJamb(railOnly);return}if(cell&&mode==='doors'&&activeTab!=='Zome'&&integrated?.complete&&activePlan()){axesView=reveal=false;faceOpening();return}if(cell&&mode==='doors'&&(insideView||frontSlice||closeView||railOnly)){completeView();render();ui()}insideView=false;yaw=mode==='doors'?pi/2-.25:mode==='crown'||baseTri?0:.32;pitch=mode==='doors'?.30:mode==='rim'?1:mode==='crown'&&!top?-.65:baseTri?.12:mode==='full'?(top?.53:.16):.32;if(networkState?.solo||isolated&&local()){yaw=.07;pitch=.31}if(mode==='tri'&&single){yaw=.07;pitch=.14}zoom=1;$('view').selectedIndex=0;draw()}
function switchTo(id,level){
 stage=-1;partial=false;mode=id;single=!!cell&&id==='tri';if(single)sel=0;starView=railOnly=false;isolated=false;member=0;baseTri=false;fitmsg='';$('e').value=0
 if(id==='strut')$('explodeAll').checked=true
 if(id==='detail')k=level??clamp(lastK,1,l-1)
 if(id==='foot')k=l
 if(id==='crown')k=top
 if(single){$('e').value=45;$('explodeAll').checked=true}
 update();reset();if(id!=='doors')step('stepBase');document.querySelector('aside').scrollTop=0
}
for(let id of ['detail','full','tri','crown','foot'])$(id).onclick=()=>{
 if(cell&&id==='full'&&hasLayout&&(chosen.length||windows.dirs.length))return openFrameTab('Zome')
 switchTo(id==='crown'&&sky?'rim':id)
}
$('k').oninput=()=>{let v=num('k');if(v>0&&v<l)lastK=v;switchTo(v===top?'crown':v===l?'foot':'detail',v)}
for(let id of ['bottom','atBase'])$(id).onclick=()=>{baseTri=id==='bottom';$('e').value=0;update();reset()}
for(let id of ['hor','ver','free'])$(id).onclick=()=>{gold=id;fitmsg='';update()}
$('e').oninput=render
$('isolate').onclick=()=>{barView.focus='both';isolated=!isolated;$('e').value=0;render();ui();reset()}
$('member').onchange=()=>{member=num('member');render();ui();if(isolated)reset()}
$('which').onchange=()=>{if(local()){member=num('which');render();ui()}}
$('frameFix').onclick=()=>{D=Math.ceil(minimum*1.005);D=Math.min(30000,D);fitmsg='Se conserva la proporción.';sel=0;update();reset()}
$('single').onclick=()=>{single=!single;update();reset()}
$('front').onclick=()=>{pitch=yaw=0;zoom=1;draw()}
$('view').onchange=()=>{let i=$('view').selectedIndex;reset();$('view').selectedIndex=i;if(i){yaw=0;pitch=i===1?pi/2-.00001:0;draw()}}
for(let id of ['diamonds','triangulated'])$(id).onclick=()=>{braced=id==='triangulated';fitmsg='';update()}
for(let id of ['n','section','layers','depth','neck','family','kerf','trim','d','h','joint','width','thick'])$(id)[['width','thick'].includes(id)?'onchange':'oninput']=()=>{
 if(cell&&id==='layers'&&book){
  const oldBase=book.dim.base,active=num('layers')
  if(!preserveBase(oldBase,active+Number(sky),cut)){
   $('layers').value=l-top;$('dimError').hidden=false;$('dimError').textContent='Este número de niveles cambia la curva fuera de los límites. Ajusta primero el diámetro o el corte.';return
  }
 }
 if(id==='section'&&cell){;({stock,price,sku}=cell.material(num('section')))}else if(id==='section'){$('thick').value=num('section');$('width').value=89}
 if(id==='width'||id==='thick')$(id).value=clamp(num(id),+$(id).min,+$(id).max)
 if(id==='family')sel=num('family')
 if(id==='joint'){$('flarePct').value=32;$('depth').value=$('joint').value==='compact'?12:14;$('neck').value=$('joint').value==='compact'?13:20}
 if(id==='d'||id==='h'){const v=clamp(num(id),+$(id).min,+$(id).max);applyDimensions(id,v);return}
 fitmsg='';update()
}
for(const id of ['depth','neck','flarePct']){
 const el=$(id==='flarePct'?id:id+'MM')
 el.onchange=()=>{
  const val=+el.value
  const hi=id==='flarePct'?200:3048
  if(!(val>=.1&&val<=hi)){
   $('jointLimits').textContent='Fuera de rango. Indica entre 0.1 y '+hi+'. Se conserva el valor anterior.'
   el.value=id==='flarePct'?Math.round((config.flare||.32)*1000)/10:num(id)
   return
  }
  if(id!=='flarePct')$(id).max=Math.max(id==='depth'?45:65,val)
  $(id).value=Math.round(val*10)/10
  fitmsg='';update()
 }
}
$('seekJoint').onclick=()=>{
 const b={...book,cfg:config}
 const neck=boundary(b,'neck',3048),depth=boundary(b,'depth',3048)
 $('jointLimits').textContent='Cuello hasta '+f(neck,1)+' mm con el saliente actual. Saliente hasta '+f(depth,1)+' mm con el cuello actual. Son límites por separado, con paso de 0.1 mm. Aún hay que verificar la fresa, el contacto y la resistencia.'
}
$('opt').onclick=()=>{
 if(!Number.isFinite(kerf+trim)||kerf<.1||kerf>30||trim<0||trim>200){$('fitmsg').textContent='Corrige el corte o saneado.';return}
 let best=fit(types,D,stock,kerf,trim,minimum)
 if(best){fitmsg='De Ø '+m(D)+' a '+m(best.D)+'. Mejor uso lineal encontrado en ±10 %. Se conserva la proporción.';D=best.D}
 else fitmsg='No se encontró un ajuste compatible en ±10 %. Prueba otro diámetro.'
 update()
}
$('guide').onclick=()=>document.querySelector('dialog').showModal();$('close').onclick=()=>document.querySelector('dialog').close()
function slug(){return rev+'-'+mode+'-'+(mode==='tri'?sel+1:baseTri?'triangulo':k)}
function stl(one){
 if(!guard.ok&&(one||!(mode==='full'||mode==='tri'&&!single)))return
 let id=num('which'),s=[]
 if(one)s.push(local()?{arr:parts[id].b.surface.arr}:{g:parts[id].g})
 else if(local())s=parts
 else if(baseTri||mode==='rim')s=art
 else if(mode==='tri'&&single)s=parts
 else if(mode==='tri')for(let a of all){
  let matrix=new T.Matrix4().makeRotationX(pi/2).multiply(new T.Matrix4().makeScale(.02,.02,.02)).multiply(a.frame)
  for(let r of models[a.idx].rails)s.push({g:r.g,matrix})
 }else for(let b of book.bars)for(let i=0;i<n;i++)s.push({arr:b.surface.arr,matrix:new T.Matrix4().makeRotationX(pi/2).multiply(new T.Matrix4().makeScale(.02,.02,.02)).multiply(matrixFor(b,config,i))})
 save(slug()+(one?'-'+(local()?book.nodes[k].arms[id].id:names[id]):'-conjunto')+'.stl',stlFrom(s))
}
$('stl').onclick=()=>stl(true);$('set').onclick=()=>stl(false)
$('dxf').onclick=()=>{
 if(!guard.ok)return
 let i=num('which'),p=parts[i]
 save(slug()+'-'+(local()?book.nodes[k].arms[i].id:names[i])+'-estudio.dxf',dxf(local()?[['ORIGEN_E1',p.b.start.cad,false],['ORIGEN_E2',p.b.finish.cad,false]]:[['FRENTE',p.flat,true],['REVERSO',p.back,true]]))
}
$('csv').onclick=()=>save(slug()+'.csv',(mode==='tri'?['familia,pieza,tipo,largo_mm,bisel_grados,angulo_interior_ini,angulo_interior_fin,cantidad',...models.flatMap((p,i)=>p.rails.map((r,j)=>[i+1,names[j],r.name,r.len,deg(r.bevel),deg(r.a),deg(r.b),n]))]:['nivel,pieza,vecina,x_mm,y_mm,z_mm,long_eje_mm,angulo_3D,proyeccion,inclinacion,giro_seccion,contacto_min_muestreado_mm,perfil_local',...activeNodes(book).flatMap(p=>p.seams.map((s,j)=>[p.k,s.a,s.b,...p.arms[j].v,p.arms[j].L,deg(s.real),deg(s.angle),deg(p.arms[j].tilt),deg(p.arms[j].roll),s.contact,p.valid]))]).join('\n'))
$('ret').onclick=()=>{
 const ear=mode==='tri'?0:cell?.get().ear??0
 const p=mode==='tri'?packing:fixturePlan(book,stock,kerf,trim,ear)
 if(!p)return
 save(slug()+'-estimacion.csv',['tablon,largo_mm,tipos,brutos_con_reserva_mm,reserva_por_extremo_mm,corte_mm,saneado_mm,sobrante_mm,destino',...p.bins.map((b,i)=>[i+1,stock,b.items.map(x=>x.name).join('+'),b.items.map(x=>f(used(x,D),5)).join('+'),ear,b.loss,trim*2,b.rest,'pendiente'])].join('\n'))
}
function workshop(){
 let N=book.nodes[k],rise=0,pass=0
 for(let [i,a] of N.arms.entries()){
  const b=node.match[i],size=b.span*Math.abs(a.e.dot(N.N))+w*Math.abs(a.B.dot(N.N))+t*Math.abs(a.Z.dot(N.N))
  rise=Math.max(rise,size);pass=Math.max(pass,t/Math.abs(a.Z.dot(N.N)))
 }
 const limit=2*Math.min(...N.seams.map(s=>s.key.minR))
 $('clear').textContent=station(book,k)+' · La barra completa inclinada ocupa hasta '+f(rise,1)+' mm sin plantilla. Paso local máximo teórico por espesor '+f(pass,1)+' mm. Ø de fresa por radio ≤ '+f(limit)+' mm. La corona requiere revisión aparte. Estimación para el nudo, sin validar el CAM.'
 $('test').textContent=num('height')<=0||num('tool')<=0||num('bit')<=0||num('fixture')<0?'Capacidad pendiente de confirmar.':num('height')<=rise+num('fixture')||num('tool')<pass||num('bit')>limit+1e-7?'Las capacidades ingresadas no cubren esta orientación.':'Cabe en la envolvente teórica. Validar portaherramientas, fijación y trayectoria.'
}
for(let id of ['height','tool','bit','fixture'])$(id).oninput=workshop
$('back').onclick=()=>$('board').close()
// Keep model dimensions in millimetres. A displayed value is never read
// back into the untouched dimension, even after an optimizer adjustment.
function syncDimensions(){
 const H=D*ratio,free=gold==='free'
 Object.assign($('d'),{min:free?Math.max(3000,H/1.7):3000,max:free?Math.min(30000,H/.2):30000,value:D})
 Object.assign($('h'),{min:free ? .2*D : 3000*ratio,max:free?1.7*D:30000*ratio,value:H})
 $('metres').value=f(D/1000,5);$('heightMetres').value=f(H/1000,5)
 $('dimError').hidden=true
}
function applyDimensions(id,v){
 if(gold==='free'){
  const h=id==='h'?v:D*ratio
  if(id==='d')D=v
  ratio=clamp(h/D,.2,1.7)
 }else D=clamp(id==='d'?v:v/ratio,3000,30000)
 fitmsg='';update()
}
function typedDimension(id){
 const read=(field,value)=>{
  const raw=String($(field).value).trim().replace(',','.')
  if(raw===f(value/1000,5))return value
  if(!/^(?:\d+(?:\.\d{0,5})?|\.\d{1,5})$/.test(raw))return NaN
  return Math.round(Number(raw)*1e5)/100
 }
 const d=read('metres',D),h=read('heightMetres',D*ratio)
 function error(msg){$('dimError').hidden=false;$('dimError').textContent=msg+' El modelo conserva las medidas anteriores. Esc para restaurar.'}
 if(gold==='free'?!Number.isFinite(d+h):!Number.isFinite(id==='d'?d:h))return error('Escribe metros con hasta cinco decimales.')
 if((gold==='free'||id==='d')&&(d<3000||d>30000))return error('El diámetro debe estar entre 3 y 30 m.')
 if(gold==='free'){
  if(h<.2*d-.005||h>1.7*d+.005)return error('Para ese diámetro la altura debe estar entre '+m(.2*d)+' y '+m(1.7*d)+'. Puedes editar ambas medidas.')
  D=d;ratio=clamp(h/d,.2,1.7);fitmsg='';update();return
 }
 if(id==='h'&&(h<3000*ratio-.005||h>30000*ratio+.005))return error('Con esta proporción la altura debe estar entre '+m(3000*ratio)+' y '+m(30000*ratio)+'.')
 applyDimensions(id,id==='d'?d:h)
}
for(const [field,id] of [['metres','d'],['heightMetres','h']]){
 $(field).onchange=()=>typedDimension(id)
 $(field).onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();typedDimension(id)}
  if(e.key==='Escape'){e.preventDefault();syncDimensions()}
 }
}
$('big').onclick=()=>{
 const h=D*ratio
 if(gold==='free')ratio=clamp(h/30000,.4,1.7)
 D=30000;fitmsg=gold==='free'&&h<12000?'Para 30 m de diámetro, el mínimo de altura es 12 m. Se ajustó la altura.':'';update()
}
function shapeUI(tr){
 $('woodAlert').hidden=guard.ok;$('stockflag').hidden=guard.ok
 $('stockflag').textContent=guard.profile?'Encastre fuera de la madera':'Polín · Tamaño real bloqueado'
 $('woodAlert').innerHTML=(guard.profile?'<b>Encastre fuera de material</b> ':'<b>Fuera de material · polín</b> ')+guard.text+'<br>STL 1:1, DXF y ZIP bloqueados.'+(guard.qty?'<details><summary>Ver las familias</summary>'+guard.long.map(x=>x.name+' × '+x.qty+' · '+f(x.len,1)+' mm').join('<br>')+'</details>':'')
 if(!guard.ok){
  for(let id of ['dxf','stl','fullPack'])$(id).disabled=true
  if(mode!=='full'&&!(tr&&!single))$('set').disabled=true
 }
 if(guard.profile)for(const id of ['set','sheet','ret','csv'])$(id).disabled=true
 else for(const id of ['sheet','ret','csv'])$(id).disabled=false
 $('measure').disabled=tr||guard.profile;$('forces').disabled=false
 const rim=mode==='rim',show=stage>=0
 $('shapeTools').hidden=tr;$('ringInfo').hidden=!rim
 $('bulk').disabled=!guard.ok||(tr?!geomOK:!book.valid)
 $('bulk').textContent=tr?'STL de marcos':'STL de estudio'
 $('mount').classList.toggle('on',show)
 $('crown').textContent=sky?'Óculo':'Corona'
 $('crown').classList.toggle('on',rim||mode==='crown')
 $('peak').classList.toggle('on',!sky);$('sky').classList.toggle('on',sky)
 $('skySettings').hidden=!sky
 $('cutBox').hidden=show
 $('assembly').hidden=!show
 $('system').hidden=tr||show
 $('cut').value=cut
 $('cutVal').value=f(cut,4)
 $('half').classList.toggle('on',cut===.5)
 $('drop').classList.toggle('on',cut>.5)
 $('polar').textContent='Corte '+f(cut,4)+' · '+(Math.abs(cut-l/n)<1e-7?'Coincide con la malla rómbica polar.':'Malla adaptada a los niveles elegidos.')+' Se ajusta la altura para conservar la proporción elegida.'
 fill('skyLevel',Array.from({length:l-1},(_,i)=>[i+1,'N'+(i+1)]),ring)
 if(book.sky){
  const h=book.sky
  $('skySize').textContent='Paso libre '+(book.valid?'≈ '+f(h.clear/1000,3)+' m':'pendiente')+' · Ø entre vértices '+f(h.diameter/1000,3)+' m. Sin palma. El hueco no garantiza ventilación.'
  const hoop=book.bars.find(b=>b.a.k===top&&b.b.k===top)
  $('ringText').textContent=n+' barras '+hoop.code+' de '+f(hoop.span,3)+' mm exteriores cada una. Distancia entre lados opuestos por eje '+f(h.flats,2)+' mm. Altura al eje '+m(heightOf(config))+'.'
  if(rim){
   $('tag').textContent='Aro N'+top+' · '+n+' piezas · '+(book.valid?'Luz ≈ '+f(h.clear,1)+' mm':'Revisión pendiente')
   $('exportnote').textContent='El conjunto reúne todos los tramos del aro superior en su posición nominal.'
  }
 }
 const scale=72/Math.max(D,heightOf(config))
 const half=(side)=>activeNodes(book).map(({k,O})=>[46+side*book.dim.radii[k]*scale,77-O.y*scale])
 const pts=half(1).reverse().concat(half(-1))
 $('outline').innerHTML='<svg viewBox="0 0 92 82" aria-label="Perfil entre ejes"><path d="M1 78H91 M46 3V78" stroke="#98aab0" stroke-dasharray="3 2"/><polyline fill="#c6e2dc" stroke="#286862" stroke-width="2" points="'+pts.map(p=>p.join(',')).join(' ')+'"/><path d="M'+pts[0].join(' ')+'L'+pts.at(-1).join(' ')+'" stroke="#b7562b" stroke-width="3"/></svg><div><b>Base '+f(book.dim.base/1000,3)+' m</b>Ø máx. '+f(D/1000,3)+' m · N'+book.dim.maxAt+'<br>Altura '+f(heightOf(config)/1000,3)+' m</div>'
 if(show){
  const s=steps[stage],last=stage===steps.length-1,canSplit=stage>0&&s.k>0
  $('stepLabel').textContent='ETAPA '+(stage+1)+' DE '+steps.length
  $('step').max=steps.length-1;$('step').value=stage
  $('prev').disabled=stage===0;$('next').disabled=last
  $('partial').hidden=!canSplit
  $('before').classList.toggle('on',partial);$('after').classList.toggle('on',!partial)
  const early=partial&&canSplit,qty=s.qty-(early?n:0),modes=early?s.before:s.after
  const title=stage===0?'Anillo de base':(s.k===0?'Punta':s.k===top?'Borde del óculo':'Nivel '+s.k)
  $('course').textContent=title+' · '+qty+' barras'
  $('tag').textContent=title+' · '+qty+' de '+book.placements.length+' barras'
  $('keys').innerHTML='<span><i style="background:#f39b46"></i> Etapa actual</span><span><i style="background:#76b4b6"></i> Anteriores</span>'
  const set=s.codes.filter(code=>!early||!code.startsWith('H'))
  $('stageInfo').innerHTML='<p><b>'+set.join(' + ')+'</b> · '+n+' de cada familia. Altura '+f(s.height/1000,3)+' m.</p><div class=tilegrid><div><b>'+modes+'</b>Movimientos libres</div><div><b>'+(early?'—':f(s.outward,3))+'</b>Empuje por apoyo, kN</div></div><p class=alert>'+(stage===0?'Se suponen los '+n+' apoyos ya inmóviles. Falta definir cómo se ancla la base.':modes?'Movimiento posible con barras articuladas. Etapa inestable en este modelo.':'Sin mecanismo detectado a primer orden. Verificar rigidez y estabilidad temporal.')+'</p><p>'+(early?'Esqueleto sin el aro de esta fila. Fuerzas sin determinar.':f(s.mass,1)+' kg de madera estimada. Empuje positivo hacia fuera. Valor negativo hacia dentro. Solo peso propio.')+'</p>'
 }
}
function jump(v,part=false){
 stage=clamp(v,0,l-top);partial=part&&stage>0&&stage<l-top+1
 update()
}
$('mount').onclick=()=>{
 if(stage>=0){switchTo('full');return}
 braced=true;switchTo('full');jump(0);pitch=.45;draw()
}
$('endStage').onclick=()=>switchTo('full')
$('step').oninput=()=>jump(num('step'))
$('next').onclick=()=>jump(stage+1)
$('prev').onclick=()=>jump(stage-1)
$('before').onclick=()=>jump(stage,true)
$('after').onclick=()=>jump(stage)
$('stageDetail').onclick=()=>$('forces').onclick()
$('stagesCSV').onclick=()=>save(rev+'-etapas.csv',['nudo,alt_mm,nuevas,acumulado,movimientos_antes,movimientos_despues,kg_madera,empuje_por_apoyo_kN,vertical_por_apoyo_kN',...steps.map(s=>[s.k,s.height,s.codes.join('+'),s.qty,s.before,s.after,s.mass,s.outward,s.vertical].join(','))].join('\n'))
$('sky').onclick=()=>{sky=true;switchTo(cell&&mode==='doors'?'doors':'full')}
$('peak').onclick=()=>{sky=false;switchTo(cell&&mode==='doors'?'doors':'full')}
$('skyLevel').onchange=()=>{ring=num('skyLevel');switchTo(mode==='rim'?'rim':'full')}
$('seeRim').onclick=()=>switchTo('rim')
$('seeNode').onclick=()=>switchTo('crown')
$('cut').oninput=()=>{
 if(cell&&!preserveBase(book.dim.base,l,num('cut'))){$('cut').value=cut;return}
 cut=num('cut');fitmsg='';update()
}
function preserveBase(base,m,value){
 const next=base/dimensions({m,top:Number(sky),D:1,cut:value}).base,h=D*ratio
 if(next>30000+1e-6||next<3000-1e-6||gold==='free'&&(h/next<.2||h/next>1.7))return false
 D=next;if(gold==='free')ratio=h/D
 return true
}
function snapped(v){
 const levels=clamp(Math.round(n*v),3,n-1)
 if(cell){
  const next=v===.5||v===cuts.drop?v:levels/n
  if(!preserveBase(book.dim.base,l,next)){$('polar').textContent='Esta curva rebasa los límites de diámetro o altura. Prueba una base menor.';$('polar').parentElement.open=true;return}
  cut=next
 }else{$('layers').value=levels;cut=levels/n}
 fitmsg=''
 update()
}
$('half').onclick=()=>snapped(.5)
$('drop').onclick=()=>snapped(.6875)
$('snap').onclick=()=>snapped(cut)

function compass(){
 if(mode!=='doors')return
 const north=integrated?.north??turn
 const svg=bearings.slice(0,4).map(([key,az],i)=>{
  const q=(az+north)*pi/180+yaw
  return '<text fill="'+(chosen.includes(i)?'#ffcc80':'#c0cfda')+'" x="'+(52+Math.sin(q)*38)+'" y="'+(57-Math.cos(q)*38)+'">'+['E','N','O','S'][i]+'</text>'
 }).join('')
 $('compass').innerHTML='<svg viewBox="0 0 104 104" font-size="14" text-anchor="middle" font-weight="bold"><circle cx="52" cy="52" r="51" fill="#0f2936dc"/><circle cx="52" cy="52" r="26" stroke="#739da5" fill="none"/><path d="M52 30L58 55L52 50L46 55Z" fill="#efb678" transform="rotate('+(north+yaw*180/pi)+' 52 52)"/>'+svg+'</svg>'
}
const winIds=['winEast','winNorth','winWest','winSouth','winNE','winNW','winSE','winSW']
function portalUI(){
 const active=mode==='doors',numList=n=>Array.from({length:n},(_,i)=>[i+1,i+1])
 const limit=limitFor(config)
 const d=moduleSize(config,specs[edit]),ws=moduleSize(config,windows,true)
 for(const [id,amount,value] of [['doorBays',3,d.bays],['doorHeight',limit,d.levels],['winBays',3,ws.bays],['winStart',limit-1,ws.fromLevel],['winLevels',limit-ws.fromLevel,ws.levels]])fill(id,numList(amount),value)
 $('winOffset').value=0;$('keepBase').checked=d.keepBase
 $('doorTab').classList.toggle('on',active&&activeTab==='Puertas')
 $('windowTab').classList.toggle('on',active&&activeTab==='Ventanas')
 $('full').classList.toggle('on',mode==='full'||active&&activeTab==='Zome')
 $('portals').classList.toggle('on',active);$('auditOpen').hidden=active||mode==='tri';$('cncOpen').disabled=false
 for(const id of ['doorPanel','compass','doorBadge'])$(id).hidden=!active
 $('vanosFiles').hidden=!active||!plans.length
 $('mount').disabled=active&&!!plans.length
 $('cadOpen').hidden=active&&!!plans.length
 for(const id of ['exports','woodBalance','geomTests','nums','status','opt','fitmsg'])$(id).hidden=active
 $('doorCount').value=chosen.length
 $('doorControls').hidden=!chosen.length
 $('editRow').hidden=$('equal').hidden=chosen.length<2
 $('winFields').hidden=!windows.dirs.length
 fill('editDoor',chosen.map(i=>[i,bearings[i][0]]),edit)
 for(const [ids,on] of [[dirIds,chosen],[winIds,windows.dirs]])ids.forEach((id,i)=>{
  $(id).classList.toggle('on',on.includes(i));$(id).setAttribute?.('aria-pressed',on.includes(i))
 })
 if(cell){
  const summary=(id,txt)=>$(id).querySelector('summary output').textContent=txt
  summary('stepBase',n+' lados · '+(l-top)+' niveles')
  summary('stepVanos',!active&&(chosen.length||windows.dirs.length)?'En pausa':chosen.length+' P · '+windows.dirs.length+' V')
  summary('stepStock',budget?.p?budget.p.bins.length+' polines':active&&plans.length?'Revisar':t+' × '+w+' mm')
  summary('stepCheck',active&&!integrated.complete?'Conflicto':'Estudio')
 }
 if(!active)return
 $('shell').hidden=true;$('system').hidden=!cell;$('vertex').hidden=true;$('join').hidden=false;$('shapeTools').hidden=!cell
 $('kicker').textContent='Aberturas · '+rev
 $('head').textContent=activeTab==='Zome'?'Zome con aberturas':activeTab
 $('bulk').disabled=true;$('forces').disabled=false;$('measure').disabled=true
 $('loadOpen').hidden=true;$('clear').parentElement.hidden=true
 const p=activePlan(),e=activeRail(),ok=integrated.complete
 $('doorBadge').textContent=!ok?'Conflicto · retícula íntegra':railOnly&&e?e.id+' · E1 / E2':!p?'Elige un rumbo para '+(activeTab==='Ventanas'?'la ventana':'la puerta'):reveal?'En rojo · retirar':axesView?'Ejes y nudos':frontSlice?'Vista frontal · '+p.name:'Conjunto · '+chosen.length+' P / '+windows.dirs.length+' V'
 const joint=!!(ok&&p&&starView&&e)
 $('pull').hidden=!joint||railOnly
 $('doorBadge').hidden=joint||railOnly
 $('compass').hidden=railOnly||joint
 $('dimline').hidden=!(joint||railOnly)
 if(e&&(joint||railOnly))$('dimline').textContent=e.id+' · '+f(e.span,3)+' × '+w+' × '+t+' mm'
 $('keys').innerHTML=!ok||!p?'':railOnly&&e?'<span>'+e.from+' / '+e.to+'</span>':frontSlice?'<span>'+p.bays+(p.bays===1?' base':' bases')+' · '+p.levels+(p.levels===1?' nivel':' niveles')+'</span>':''
 $('tag').textContent=!ok?'Ajusta las aberturas en el paso 2':railOnly&&e?f(e.span,3)+' × '+w+' × '+t+' mm · Estudio':!plans.length?'Sin aberturas':integrated.removed.size+' retiradas · '+integrated.posts.length+' tramos verticales'
 if(plans.length)$('buyPreview').textContent=budget?.p?budget.p.bins.length+' polines':'Revisar'
 if(joint&&!railOnly){
  $('tag').textContent='Nudo '+jointID()+' · '+starParts().length+' piezas'
  $('keys').innerHTML=starParts().map((x,i)=>'<span><i style="background:#'+color(i).toString(16)+'"></i>'+String.fromCharCode(65+i)+' · '+x.id+'</span>').join('')
 }
 openingControls()
}
$('portals').onclick=()=>openFrameTab('Puertas')
function refreshHole(tab,key){
 if(!chosen.includes(edit))edit=chosen[0]??0
 if(mode!=='doors')return openFrameTab(tab,key)
 activeTab=tab;hasLayout=true;focusKey=key;reveal=axesView=railOnly=false;railKey=''
 update()
 if(activePlan()&&integrated.complete)faceOpening(closeView);else reset()
}
const doorChanged=()=>refreshHole('Puertas','P'+(edit+1))
const windowChanged=()=>refreshHole('Ventanas',windows.dirs.some(i=>'V'+(i+1)===focusKey)?focusKey:'V'+(windows.dirs[0]+1))
for(const [i,id] of dirIds.entries())$(id).onclick=()=>{
 if(chosen.includes(i))chosen=chosen.filter(x=>x!==i)
 else {chosen.push(i);edit=i}
 if(!chosen.includes(edit))edit=chosen[0]??0
 doorChanged()
}
$('doorCount').onchange=()=>{
 const count=num('doorCount')
 chosen=chosen.slice(0,count)
 for(const i of [0,2,1,3])if(chosen.length<count&&!chosen.includes(i))chosen.push(i)
 edit=chosen[0]??0;doorChanged()
}
$('editDoor').onchange=()=>{edit=num('editDoor');doorChanged()}
$('doorBays').onchange=()=>{specs[edit].bays=num('doorBays');doorChanged()}
$('doorHeight').onchange=()=>{specs[edit].levels=num('doorHeight');doorChanged()}
$('keepBase').onchange=()=>{specs[edit].keepBase=$('keepBase').checked;doorChanged()}
$('equal').onclick=()=>{for(const i of chosen)specs[i]={...specs[edit],dir:i};doorChanged()}
for(const [i,id] of winIds.entries())$(id).onclick=()=>{
 if(windows.dirs.includes(i))windows.dirs=windows.dirs.filter(x=>x!==i)
 else {windows.dirs.push(i);focusKey='V'+(i+1)}
 windowChanged()
}
for(const [id,k] of [['winStart','fromLevel'],['winLevels','levels'],['winBays','bays']])$(id).onchange=()=>{windows[k]=num(id);windowChanged()}
$('showBars').onclick=()=>{reveal=true;starView=axesView=railOnly=false;render();portalUI()}
$('showGap').onclick=()=>{reveal=axesView=railOnly=false;faceOpening(closeView)}

install(info,save)
const selectMachine=installCNC(info,save)
const pricing=installPurchase(info,save,(v,persist=true)=>{price=v;if(cell){if(persist)cell.remember(v);cell.refresh()}})
const transport=installBed(info,save)
installLab(info,save,transport,pricing,p=>{
 D=p.D;gold=p.gold;ring=p.top||1;sky=p.top>0
 $('layers').value=cell?p.m-p.top:p.m
 switchTo('full')
 return info()
})
function snapshot(){
 if(!$('dimError').hidden)return null
 return {hasLayout,withHubs,hubProfile,hubPanel,barView:{...barView},windows:structuredClone(windows),stock,price,sku,camSettings:cell?.get(),rev,D,ratio,gold,n,m:l,cut,sky,spin:0,ring,braced,mode,k,sel,stage,partial,baseTri,single,
  section:num('section')||38,t,w,depth:config.depth,neck:config.neck,joint:config.profile,apertures:2,flarePct:num("flarePct")||32,bed:transport.get(),
  turn,chosen:[...chosen],specs:specs.map(d=>({...d})),reveal,fields:captureFields(),cost:pricing.capture()}
}
function restoreModel(data){
 withHubs=data.withHubs===true;hubProfile=data.hubProfile?.single?data.hubProfile:{};hubPanel=Number.isInteger(data.hubPanel)?data.hubPanel:0
 const selection=data.barView||{}
 barView={family:typeof selection.family==='string'?selection.family:'Z04C',copy:Number.isInteger(selection.copy)?selection.copy:0,hubs:selection.hubs===true,focus:['E1','E2'].includes(selection.focus)?selection.focus:'both'}
 windows=structuredClone(data.windows||windowDefaults);stock=data.stock??3048;price=data.price??null;sku=data.sku??'';cell?.restore(data.camSettings)
 windows.angle=0
 ;({D,ratio,gold,cut,sky,ring,braced,mode,k,sel,stage,partial,baseTri,single,turn,reveal}=data)
 completeView();hasLayout=mode==='doors'||!!data.hasLayout;activeTab='Zome'
 chosen=data.chosen.slice();specs=data.specs.map(d=>({...d}));edit=chosen[0]??0
 isolated=false;member=0;fitmsg='';lastK=k
 $('depth').max=Math.max(45,data.depth);$('neck').max=Math.max(65,data.neck)
 for(const [id,value] of Object.entries({n:data.n,layers:cell?data.m-(data.sky?data.ring:0):data.m,section:data.section,thick:data.t,width:data.w,depth:data.depth,neck:data.neck,joint:data.joint,e:0}))$(id).value=value
 transport.set(data.bed)
 $('flarePct').value=data.flarePct??32
 applyFields(data,selectMachine)
 update();reset()
 // Check the stored geometry fingerprint before normalizing a legacy rotation.
 if(data.spin&&data.mode!=='tri'&&signature({...config,twist:data.spin*pi/180})!==data.rev)throw Error('Revisión anterior inválida')
 if(rev===data.rev||data.spin)pricing.restore(data.cost)
 document.querySelector('aside').scrollTop=0
 return rev
}
installModels(snapshot,restoreModel,save)
function pilot(){
 stock=3048;sku='';price=null
 $('n').value=16;$('layers').value=8;$('section').value=38;$('thick').value=38;$('width').value=89
 $('neck').value=20;$('depth').value=14;$('flarePct').value=32;$('joint').value='wide'
 $('kerf').value=6;$('trim').value=0
 braced=true;sky=true;ring=1;cut=.625;gold='hor';D=3400
 switchTo('full')
}
installReview(info,save,pilot)
function route(hash){
 for(const d of ['bench','review','cnc','shop','board','gauges','analysis','buy','modelsDialog','optDialog','cadDialog','bedDialog'])if($(d).open)$(d).close()
 const [path,query]=hash.split('?')
 if(query&&['#modelo','#revision','#cargas','#compra','#optimizar','#cad','#batea','#pruebas'].includes(path)){
  const params=new URLSearchParams(query)
  const d=Number(params.get('diametro')),h=Number(params.get('altura'))
  const orientation=params.get('phi'),levels=+params.get('niveles'),first=+params.get('aro')
  if(d>=3&&d<=30&&['hor','ver'].includes(orientation)&&Number.isInteger(levels)&&levels>=3&&levels<=31&&Number.isInteger(first)&&first>=0&&first<levels){
   gold=orientation;D=Math.round(d*1e5)/100;sky=first>0;ring=first||1;$('layers').value=cell?Math.max(3,levels-first):levels
  }else if(d>=3&&d<=30&&h/d>=.2&&h/d<=1.7){
   gold='free';D=Math.round(d*1e5)/100;ratio=Math.round(h*1e5)/100/D
  }else{
   switchTo('full')
   $('dimError').hidden=false;$('dimError').textContent='Medidas del enlace fuera de rango. Se conserva el modelo anterior.'
   return
  }
  hash=path
 }
 if(hash==='#piloto'||hash==='#prueba'){
  pilot()
  if(hash==='#piloto')$('auditOpen').onclick()
  else $('openBench').onclick()
  return
 }
 if(hash==='#ombligo'||hash==='#temazcal'||hash==='#rumbos')sky=true
 if(hash==='#clasico'){$('layers').value=8;cut=.5;sky=false}
 if(hash==='#puertas'||hash==='#rumbos'){
  chosen=hash==='#rumbos'?[0,1,2,3]:[0];edit=0
  switchTo('doors');return
 }
 if(hash==='#barra'){switchTo('strut');return}
 if(hash==='#marcos'){switchTo('tri');return}
 switchTo('full')
 if(hash==='#optimizar')$('compare').onclick()
 if(hash==='#cad')$('cadOpen').onclick()
 if(hash==='#batea')$('bedOpen').onclick()
 if(hash==='#pruebas'){$('forces').onclick();$('stressButton').onclick()}
 if(hash==='#montaje')$('mount').onclick()
 if(hash==='#cnc')$('cncOpen').onclick()
 if(hash==='#cargas')$('forces').onclick()
 if(hash==='#compra')$('buyOpen').onclick()
 if(hash==='#modelos')$('libraryOpen').onclick()
 if(hash==='#revision')$('auditOpen').onclick()
}
function setPreset(size,open=true){
 $('n').value=16;$('layers').value=7;completeView()
 hasLayout=open
 sky=size===5;ring=1;gold=sky?'free':'hor';cut=sky?.54:.5;braced=true;reveal=false;turn=0
 D=size*1000/dimensions({m:7+Number(sky),top:Number(sky),cut,D:1}).base;ratio=sky?2000/D:1/phi
 specs=specs.map(x=>entrySpec(sky,x.dir))
 windows={...windowDefaults,dirs:sky?[]:[1,3]}
 chosen=[0];edit=0;frontSlice=false
 if(open)openFrameTab('Puertas')
}
if(typeof window!=='undefined'){
 cell=installCam(info,save,(q,phiMode,layout)=>{
  withHubs=!!layout.withHubs
  D=q.D;ratio=q.H*(q.m-q.top)/q.m/q.D;sky=!!q.top;ring=q.top||1;cut=q.cut;gold=phiMode;braced=q.braced
  for(const [id,v] of Object.entries({n:q.n,layers:q.m-q.top,neck:q.neck,depth:q.depth,joint:q.profile,flarePct:q.flare*100}))$(id).value=v
  ;({specs,windows,chosen,turn}=structuredClone(layout))
  edit=chosen[0]??0
  hasLayout=!!(chosen.length||windows.dirs.length)
  completeView()
  if(hasLayout)openFrameTab(withHubs?'Zome':chosen.length?'Puertas':'Ventanas')
  else switchTo('full')
 },v=>{stock=v.stock;price=v.price;if(v.priceOnly)cell.refresh();else update()},i=>{
  $(dirIds[i]).onclick()
 })
 openSeat=installSeat(info,save)
 openHub=installHub(info,save,profile=>{
  hubProfile=profile||hubProfile;withHubs=true
  completeView()
  if(hasLayout&&(chosen.length||windows.dirs.length))openFrameTab('Zome')
  else switchTo('full')
 })
 $('camTop').insertAdjacentHTML('beforeend','<div id="connectionBox"><div class="connectionChoice" role="group" aria-label="Sistema de unión actual"><button id="systemDirect">Colas de milano</button><button id="systemHub">Hub &amp; Strut</button></div><label id="hubPanelBox" hidden>Panel de la retícula<select id="networkPanel"></select></label><p id="networkNote" hidden></p><button class="primary" id="networkCheck" hidden>Inspeccionar núcleo y simular CNC</button></div>')
 syncBars=installBars({save,change:(fields,show)=>{
  Object.assign(barView,fields)
  if(show||mode!=='strut'&&(fields.family!==undefined||fields.copy!==undefined)){switchTo('strut');return}
  if(fields.hubs!==undefined)$('e').value=0
  render();ui();reset()
 }})
 $('systemDirect').onclick=()=>chooseSystem(false)
 $('systemHub').onclick=()=>chooseSystem(true)
 $('networkPanel').onchange=()=>{hubPanel=num('networkPanel');update();reset()}
 // The tab strip can wrap when the window is resized or fonts change.
 const strip=document.querySelector('article nav')
 if(strip)new ResizeObserver(()=>{
  strip.parentElement.style.setProperty('--afterTabs',(strip.offsetTop+strip.offsetHeight+10)+'px')
 }).observe(strip)
 $('networkCheck').onclick=()=>openHub({round:true})
 for(const id of ['cncOpen','makeCam','bulk','measure','auditOpen']){
  $(id).addEventListener('click',e=>{
   if(!withHubs)return
   e.preventDefault();e.stopImmediatePropagation()
   openHub({round:true,audit:id!=='bulk'&&id!=='measure'})
  },true)
 }
 $('skyLevel').disabled=true
 $('doorTab').onclick=()=>openFrameTab('Puertas')
 $('windowTab').onclick=()=>openFrameTab('Ventanas')
 $('referenceShell').onclick=()=>{completeView();switchTo('full')}
 $('focusFrame').onchange=()=>{focusKey=$('focusFrame').value;const a=activePlan();if(!a)return;if(!a.screen)edit=a.dir;activeTab=a.screen?'Ventanas':'Puertas';railKey='';faceOpening(closeView)}
 $('axesView').onclick=()=>{axesView=!axesView;reveal=railOnly=false;faceOpening(closeView)}
 $('lookAt').onclick=()=>faceOpening(!closeView)
 $('verticesCSV').onclick=()=>save('Nudos-'+rev+'.csv',nodeCSV(integrated))
 $('n').value=16;$('layers').value=7
 specs=specs.map(x=>entrySpec(true,x.dir))
 $('slice').onclick=()=>{if(!frontSlice||railOnly||starView)return faceOpening();frontSlice=closeView=railOnly=false;pitch=.23;zoom=1;render();portalUI()}
 $('getFrames').onclick=()=>save('Caduano-'+rev+'-aberturas-estudio.zip',zip(openingFiles(info(),integrated)))
 $('frameList').onclick=()=>save('Vanos-'+rev+'.csv',frameCSV(book,integrated))
 $('frameBoards').onclick=()=>save('Polines-vanos-'+rev+'.csv',budget.boardsCSV)
 $('railId').onchange=()=>{railKey=$('railId').value;render();portalUI()}
 $('jambNode').onchange=()=>{starID=$('jambNode').value;railKey='';inspectJamb()}
 $('jambStudy').onclick=()=>{if(starView&&!railOnly)return faceOpening(true);inspectJamb()}
 $('jambPiece').onclick=()=>inspectJamb(!railOnly)
 $('railDetails').ontoggle=()=>{if(mode!=='doors'||!integrated.complete||starView)return;railKey=$('railDetails').open?$('railId').value:'';if(railOnly&&!$('railDetails').open)faceOpening();else render()}
 $('railView').onclick=()=>{
  if(railOnly)return starView?inspectJamb():faceOpening()
  railKey=$('railId').value;railOnly=true;axesView=reveal=false
  yaw=.12;pitch=.33;zoom=1;render();portalUI()
 }
 $('railStl').onclick=()=>{const e=activeRail();if(e?.bar.valid&&integrated.complete)save(rev+'-'+e.id+'-estudio.stl',stlFrom([{arr:e.bar.surface.arr}]))}
 $('explodeAll').onchange=render
 // Every sidebar element has one owner. The tabs move the user to the
 // relevant step without hiding tools or creating duplicate controls.
 const group=(id,title,nodes,open=false)=>{
  const g=document.createElement('details')
  g.id=id;g.className='guideStep';g.name='workflow';g.open=open
  g.innerHTML='<summary>'+title+'<output></output></summary>'
  for(const x of nodes){const el=typeof x==='string'?$(x):x;if(el)g.append(el)}
  return g
 }
 const nav=document.createElement('div');nav.className='guideNav'
 const basics=group('stepBase','1 · Forma y tamaño',['startDesign','connectionBox','kicker','head','vertex','panel','ringInfo','mainCounts','system','shapeTools','ratio','formula','diamRange','d','heightRange','h','dimHelp','dimError','shell','join'],true)
 const gaps=group('stepVanos','2 · Aberturas',['openingIntro','doorPanel'])
 const stockPane=group('stepStock','3 · Madera y costos',['woodAlert','bedAlert','dim','saw','stockPanel','stockBrief','bedOpen','buyOpen','compare','opt','fitmsg','winner','nums','woodBalance'])
 const checks=group('stepCheck','4 · Revisión y archivos',['status','camBrief','vanosFiles','makeCam','regOpen','openBitKit','auditOpen','loadOpen','nodeClearance','geomTests','cadOpen','exports','modelActions','activeModel','scrum','older'])
 nav.append(basics,gaps,stockPane,checks)
 $('camTop').remove();$('labActions').remove()
 const aside=document.querySelector('aside')
 // Preserve dynamically inserted controls under the final disclosure.
 for(const el of [...aside.children])checks.append(el)
 aside.replaceChildren(nav)
 for(const group of nav.children)group.ontoggle=()=>{if(group.open)for(const x of nav.children)if(x!==group)x.open=false}
 $('openBitKit').classList.remove('dark')
 $('stepStock').insertAdjacentHTML('beforeend','<p class="stockScope">El resumen considera las reservas de sujeción. Con aberturas, se descuentan las barras retiradas y se incluyen los verticales y horizontales nuevos.</p>')
 // Initialise new studies once. Opening a saved model restores its own
 // section, price and stock. Tab navigation must not overwrite a selection.
 $('section').value=defaultStock[3]
 ;({stock,price,sku}=cell.material(defaultStock[3]))
 if(!location.hash||['#zome9','#zome10','#paneles','#ensamblado','#barra','#zome-circular','#auditoria-circular','#circular','#hub','#asiento','#muesca','#fresas','#ventanas','#francesas','#cnc','#taller','#inicio','#optimizar','#temazcal','#rumbos','#puertas'].includes(location.hash)){
  for(const [id,v] of Object.entries({n:16,layers:7,depth:10,neck:13,joint:'compact'}))$(id).value=v
  setPreset(5,false);chosen=[];windows.dirs=[]
 }
}
function visit(hash){
 if(!cell)return route(hash)
 for(const v of ['designer','bitsLab','camLab','seatLab','hubLab'])if($(v).open)$(v).close()
 if(['#ensamblado','#barra','#zome-circular','#auditoria-circular','#circular','#hub','#asiento','#paneles'].includes(hash))withHubs=['#barra','#zome-circular','#auditoria-circular','#circular'].includes(hash)
 route(hash)
 if(hash==='#circular'||hash==='#auditoria-circular')openHub({round:true,audit:hash==='#auditoria-circular'})
 if(hash==='#asiento')openSeat()
 if(hash==='#hub')openHub()
 if(hash==='#muesca'){$('makeCam').click();$('testOpen').click()}
 if(hash==='#paneles')switchTo('tri')
 if(hash==='#fresas')$('openBitKit').click()
 if(['#temazcal','#francesas'].includes(hash))setPreset(5)
 if(hash==='#zome9')setPreset(9)
 if(hash==='#ventanas'){setPreset(5,false);chosen=[];windows.dirs=[1];openFrameTab('Ventanas')}
 if(hash==='#puertas'){setPreset(5,false);specs[0].levels=4;openFrameTab('Puertas')}
 if(hash==='#zome10')setPreset(10)
 if(!hash||hash==='#inicio')cell.assist()
 if(hash==='#taller')$('makeCam').click()
}
visit(typeof location==='undefined'?'':location.hash);new ResizeObserver(draw).observe(c)
if(typeof window!=='undefined')window.addEventListener('hashchange',()=>visit(location.hash))
