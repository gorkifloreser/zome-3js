import assert from 'node:assert/strict'
import {meshOverlap3D} from './mesh-overlap.mjs'
import * as T from '../dist/three.js'
import {pieceBook} from '../dist/precision.js'
import {shell} from '../dist/layout-config.js'
import {hubAt} from '../dist/strut.js'
import {review} from '../dist/hub.js'
import {currentNetwork,localHub,networkView} from '../dist/hub-network.js'
import {assembledHub} from '../dist/hub-ui.js'
import {perpendicularSeat} from '../dist/perpendicular.js'
import {perpendicularCncPlan} from '../dist/cnc-joint.js'
import {barFiles} from '../dist/bar-ui.js'
import {barAudit,hubAudit} from '../dist/hub-sim.js'
import {defaults} from '../dist/cam-core.js'
const make=options=>pieceBook(shell({base:5000,height:2000,sky:true,w:90,t:39,...options}).cfg)
const b=make(),net=currentNetwork(b,.15)
const {n,w,t}=b.cfg, files=barFiles(b,net),scene=JSON.parse(files['zome.gltf'])
const {max,min,sin,cos,abs}=Math
assert.equal(scene.nodes.length,480)
assert.equal(scene.meshes.length,30)
assert('tiras-nucleos.csv' in files,'El ZIP completo debe incluir el despiece de núcleos laminados')
assert.equal(files['tiras-nucleos.csv'].split('\r\n').length,net.all.cases.reduce((s,r)=>s+r.stock.count,0)+1)
assert(files['tiras-nucleos.csv'].includes('"N01-01","16"'),'El cutlist debe multiplicar los nudos de cada órbita')
const exportMeta=JSON.parse(files['estudio.json'])
assert.equal(exportMeta.discos.find(x=>x.nudo==='N01-01').cantidad,16)
assert.equal(scene.buffers[0].byteLength,files['mallas.bin'].length)
assert.equal(files['barras.csv'].split('\r\n').length,353)
assert.equal(files['discos.csv'].split('\r\n').length,129)
assert.equal(net.links.byPort.size,704)
const saved=new Map(scene.nodes.map(o=>[o.name,o]))
assert.equal(saved.size,480)
let error=0,ports=0,clearance=Infinity
// Independently map both ridges of every machined end from the exported
// assembly matrix back to its socket. No reliance on the screen axes.
for(const {bar,ends,edge} of net.links.byId.values()){
 const {matrix,mesh}=saved.get(edge.id)
 assert.equal(scene.meshes[mesh].name,bar.code)
 const world=new T.Matrix4().fromArray(matrix)
 for(const i of [12,13,14])world.elements[i]*=1000
 assert(abs(world.determinant()-1)<1e-8)
 for(const [j,e] of ends.entries()){
  const cut=j?bar.finish:bar.start
  const f=e.r.ports.find(x=>x.arm.id===e.port)
  const h=hubAt(e.r,n,e.sector).invert().multiply(world)
  for(const [i,line] of cut.sections.entries())for(const q of line){
   const [x,y]=cut.outline[i]
   const p=new T.Vector3((j?bar.L-q.x:q.x)-bar.start.minX,(j?-q.y:q.y)+w/2,q.z+t/2)
   assert(p.x>=-1e-7&&p.x<=bar.span+1e-7&&p.y>=-1e-7&&p.y<=w+1e-7&&p.z>=-1e-7&&p.z<=t+1e-7)
   const z=f.floor(x,y)+p.z/(cos(f.arm.tilt)*cos(f.arm.roll))
   const ideal=new T.Vector3(x*cos(f.dir)-y*sin(f.dir),x*sin(f.dir)+y*cos(f.dir),z)
   error=max(error,p.applyMatrix4(h).distanceTo(ideal))
  }
  ports++
 }
}
assert(error<1e-6,'Error de coincidencia '+error)
assert.equal(ports,704)
for(const r of net.all.cases){
 const {tails}=assembledHub(r,net.links,n)
 const proj=(arr,angle)=>{
  let lo=Infinity,hi=-Infinity
  for(let i=0;i<arr.length;i+=3){
   const coord=arr[i+1]*cos(angle)-arr[i]*sin(angle)
   lo=min(lo,coord);hi=max(hi,coord)
  }
  return [lo,hi]
 }
 // Check projected separation for every pair of solids incident to each node.
 for(const [i,u] of tails.entries())for(const v of tails.slice(i+1)){
  const angle=(u.f.dir+v.f.dir)/2+(v.f.dir<u.f.dir?Math.PI:0)
  clearance=min(clearance,proj(v.arr,angle)[0]-proj(u.arr,angle)[1])
 }
}
assert(clearance>=1-1e-6)

// Explicit regression: a six-strut node must assemble all six real bars,
// with closed hub/stock meshes and no silently omitted connection.
const six=net.all.cases.find(r=>r.ports.length===6)
assert(six,'Falta un nudo de seis barras en la retícula de prueba')
const sixAssembly=assembledHub(six,net.links,n)
assert.equal(sixAssembly.tails.length,6)
assert.equal(sixAssembly.blocked.length,0)

assert(sixAssembly.audit.every(x=>x.ok),'El nudo de seis barras contiene una malla abierta')

// 3D collision regression on the complete six-port hub: the receiver core
// and every full-length strut are now checked as actual closed triangle
// meshes in one shared node frame. This is stronger than projected spacing.
const collisionProbe=[0,0,0,4,0,0,0,4,0]
const crossingProbe=[1,-1,-1,1,3,1,1,3,-1]
assert.equal(meshOverlap3D(collisionProbe,crossingProbe).intersects,true,
 'El detector debe reconocer triángulos que se cruzan transversalmente')
assert.equal(meshOverlap3D(collisionProbe,[10,0,0,14,0,0,10,4,0]).intersects,false,
 'El detector no debe marcar triángulos separados')
const sixSolids=sixAssembly.tails.map(t=>({
 name:'strut '+t.code,arr:t.arr,nodes:[six.k,t.f.arm.to]
}));
const collisions=[];
for(let i=0;i<sixSolids.length;i++)for(let j=i+1;j<sixSolids.length;j++){
 const a=sixSolids[i],b=sixSolids[j];
 // Connections sharing a node intentionally meet at the dovetail interface.
 if(a.nodes.some(k=>b.nodes.includes(k)))continue;
 const hit=meshOverlap3D(a.arr,b.arr);
 if(hit.intersects)collisions.push({a:a.name,b:b.name,...hit});
}
assert.deepEqual(collisions,[],
 'Interferencia entre struts sin nudo compartido: '+JSON.stringify(collisions.slice(0,5)))


// Preserve the full 16-port crown refusal test separately from the
// single-port perpendicular coupon. A single test coupon does not imply
// that a 16-way hub blank is manufacturable as one body.
const apexBook=make({sky:false}),apexNetwork=currentNetwork(apexBook,.15)
const apex=apexNetwork.all.cases.find(r=>r.k===0)
assert.equal(apex.ports.length,16)
assert.equal(apex.reason,'','La corona de 16 entradas debe auto-dimensionar su núcleo en vez de bloquear los puertos')
assert(apex.R>45,'El núcleo de 16 puertos debe crecer por encima del diámetro de un solo polín')
assert(apex.stock.count>=2,'El núcleo mayor debe indicar sus tiras laminadas')
const crownAssembly=assembledHub(apex,apexNetwork.links,n)
assert.equal(crownAssembly.tails.length,16)
assert.equal(crownAssembly.blocked.length,0,'La corona no puede omitir barras')
assert(crownAssembly.audit.every(x=>x.ok),'El núcleo de 16 puertos debe producir una malla cerrada')
assert(crownAssembly.tails.every(x=>x.arr.every(Number.isFinite)),'La corona contiene barras con coordenadas no finitas')
const crownProjection=(arr,angle)=>{
 let lo=Infinity,hi=-Infinity
 for(let i=0;i<arr.length;i+=3){
  const q=arr[i+1]*cos(angle)-arr[i]*sin(angle)
  lo=min(lo,q);hi=max(hi,q)
 }
 return [lo,hi]
}
let crownClearance=Infinity
for(const [i,u] of crownAssembly.tails.entries())for(const v of crownAssembly.tails.slice(i+1)){
 const angle=(u.f.dir+v.f.dir)/2+(v.f.dir<u.f.dir?Math.PI:0)
 crownClearance=min(crownClearance,crownProjection(v.arr,angle)[0]-crownProjection(u.arr,angle)[1])
}
assert(crownClearance>=1-1e-6,'Las 16 barras de la corona deben conservar al menos 1 mm de separación proyectada')
assert(apex.web>=12-1e-6&&apex.wall>=12,'El núcleo de corona debe conservar pared y tabiques mínimos')
const crownBlank=review(apex,{...defaults,tableX:600,tableY:500})
assert(crownBlank.fits,'El blank laminado de la corona debe caber en la mesa CNC')
assert.equal(crownBlank.bonds.length,0,'Ninguna línea de pegado debe cruzar una cola de milano')
assert(crownBlank.length<=600&&crownBlank.width<=500,'El blank laminado debe respetar la mesa de 600 × 500 mm')
const crownCnc=hubAudit(apex,defaults,.5)
assert(crownCnc.pocket?.access,'La corona debe admitir acceso vertical de fresa en todos sus alojamientos')
assert.equal(crownCnc.arms.length,16,'La auditoría de la corona debe incluir sus 16 extremos')
assert(crownCnc.arms.every(x=>x.jig.access),'Los 16 extremos deben admitir puesta XYZ en cuna fija')
assert(crownCnc.check.fits&&crownCnc.check.bonds.length===0,'La auditoría CNC debe respetar mesa y juntas de laminado')
const crownEdges=apexNetwork.links.byCode.get('Z01')
assert.equal(crownEdges.length,16)
assert(crownEdges.every(x=>x.bar.ok),'Las 16 barras de la corona deben quedar ensambladas')
const crownFiles=barFiles(apexBook,apexNetwork)
assert('zome.gltf' in crownFiles&&!('parcial.gltf' in crownFiles),'La corona completa debe exportarse, no como modelo parcial')
assert.equal(JSON.parse(crownFiles['estudio.json']).omitidas.length,0)

// A perpendicular port is a single receiver/strut coupon oriented to the
// actual 3D axis of the selected Zome arm, not a flattened generic demo.
function checkPerpendicular(node,arm,sideCount){
 const joint=perpendicularSeat(node,arm,sideCount)
 const axis=new T.Vector3(...joint.frame.axis)
 const faceNormal=new T.Vector3(...joint.frame.seatNormal)
 assert.equal(joint.joint.angle,90)
 assert.equal(joint.marks.tilt,0)
 assert(abs(joint.marks.slopeSpan)<1e-8)
 assert(axis.dot(faceNormal)>1-1e-10,'La cara del hub no quedó perpendicular al eje del strut')
 assert(joint.frame.orthogonalityError<1e-7)
 assert(abs(joint.frame.determinant-1)<1e-7)
 assert(joint.audit.every(x=>x.ok&&x.open===0&&x.volume>0))
 for(const mesh of [joint.prismH,joint.prismM])assert(mesh.every(Number.isFinite))
 const plan=perpendicularCncPlan(joint,defaults)
 assert.equal(plan.machine.axes,3)
 assert.equal(plan.machine.fourthAxis,false)
 assert.equal(plan.gcodeGenerated,false)
 assert.equal(plan.tools.dovetail.anglePerSide,14)
 assert(plan.setups.every(s=>s.axisMotion.includes('XYZ')))
 assert(plan.stock.receiver.footprint.every(Number.isFinite))
 assert(plan.stock.strut.footprint.every(Number.isFinite))
 assert.equal(plan.checks.find(x=>x.id==='angle').ok,true)
 return {joint,plan}
}
const typicalPerpendicular=checkPerpendicular(six,six.ports[0].arm,n)
assert.equal(typicalPerpendicular.plan.geometryPass,true,'La sección 90 × 39 debe admitir la puesta XYZ de prueba')
assert.equal(typicalPerpendicular.plan.machine.toolAxis,'Z fijo durante cada operación')
for(const port of six.ports.slice(1))checkPerpendicular(six,port.arm,n)
const four=net.all.cases.find(r=>r.ports.length===4)
assert(four,'Falta un nudo de cuatro barras para la prueba perpendicular')
checkPerpendicular(four,four.ports[0].arm,n)
const apexNode=apexBook.nodes.find(node=>node.k===0)
const apexPortCase={k:0,node:apexNode,w:apexBook.cfg.w,t:apexBook.cfg.t,p:{gap:.45}}
checkPerpendicular(apexPortCase,apexNode.arms[0],n)
for(const [sectionW,sectionT] of [[89,38],[89,89],[75,75],[100,50],[30,105]]){
 const sizedBook=make({w:sectionW,t:sectionT})
 const node=sizedBook.nodes.find(x=>x.arms.length===6)
 assert(node,'Falta el marco de seis brazos para la sección '+sectionW+' × '+sectionT)
 const sizedNode={k:node.k,node,w:sectionW,t:sectionT,p:{gap:.45}}
 const sized=checkPerpendicular(sizedNode,node.arms[0],n)
 if(sectionW===89&&sectionT===89){
  assert.equal(sized.plan.geometryPass,false)
  assert(sized.plan.checks.find(x=>x.id==='receiver-z').ok===false,'El 4×4 debe bloquearse cuando el fixture supera Z=100 mm')
 }
 if(sectionW===30&&sectionT===105){
  assert.equal(sized.plan.geometryPass,false)
  assert(sized.plan.checks.find(x=>x.id==='shoulder').ok===false,'La sección estrecha no conserva el hombro mínimo')
 }
 if(sectionW===89&&sectionT===89){
  assert(sized.plan.checks.find(x=>x.id==='two-face-depth').ok===false,'Un espesor 89 mm exige más de 22 mm por cara')
 }
}

const bars=barAudit(b,net.all,defaults)
for(const row of bars)assert(abs(row.span-net.parts.get(row.code).span)<1e-7)
for(const [w,t] of [[75,75],[89,38],[90,39],[100,50],[105,30]]){
 const book=make({w,t}),network=currentNetwork(book,.15)
 for(const r of network.all.cases){
  assert.equal(r.R*2,w)
  assert.equal(r.t,t)
  assert.equal(r.stock.count,1)
  assert.equal(r.stock.width,w)
  if(r.reason||r.support<.01)continue
  const {arr}=localHub(network,r)
  let lo=Infinity,hi=-Infinity,rad=0
  for(let i=0;i<arr.length;i+=3){
   rad=max(rad,Math.hypot(arr[i],arr[i+1]))
   lo=min(lo,arr[i+2]);hi=max(hi,arr[i+2])
  }
  assert(abs(hi-lo-t)<1e-7&&abs(2*rad-w)<1e-7)
 }
}
for(const [family,entries] of net.links.byCode){
 for(const focus of ['both','E1','E2']){
  const v=networkView({book:b,net,k:4,mode:'strut',sep:.85,barView:{family,copy:15,hubs:true,focus},mesh:g=>new T.Mesh(g)})
  assert.equal(v.selected,entries[15])
  assert.equal(v.disks,2);assert.equal(v.lines,1)
  assert(v.target.toArray().every(Number.isFinite)&&v.span>0)
  assert(v.selected.bar.web>0&&v.selected.bar.ok)
 }
}
const closed=make({sky:false}),attempt=currentNetwork(closed,.15)
const crown=attempt.all.cases.find(r=>r.k===0)
assert(crown,'Falta el nudo superior sin óculo')
assert.equal(crown.ports.length,16)
assert.equal(crown.reason,'','La corona debe auto-dimensionarse sin solapar alojamientos')
assert(crown.R>45&&crown.stock.count>=2,'La corona debe usar un núcleo laminado de mayor diámetro')
const apexEdges=attempt.links.byCode.get('Z01')
assert.equal(apexEdges.length,16)
assert.equal(new Set(apexEdges.map(x=>x.ends[0].port)).size,16)
assert.deepEqual(apexEdges.map(x=>x.ends[0].port).sort(),
 Array.from({length:16},(_,i)=>'T'+String(i+1).padStart(2,'0')))
assert(apexEdges.every(x=>x.ends[0].node==='CIMA'&&x.bar.ok),
 'Las dieciséis entradas de corona deben tener barras válidas')
assert.equal(attempt.overlap,0,'La corona completa no debe omitir barras por falta de espacio')
const completeCrownFiles=barFiles(closed,attempt)
assert('zome.gltf' in completeCrownFiles&&!('parcial.gltf' in completeCrownFiles))
assert('STL_mm/Z01.stl' in completeCrownFiles&&'STL_mm/Disco-N00.stl' in completeCrownFiles)
assert.equal(JSON.parse(completeCrownFiles['estudio.json']).omitidas.length,0)
assert('tiras-nucleos.csv' in completeCrownFiles)
assert.equal(completeCrownFiles['tiras-nucleos.csv'].split('\r\n').filter(line=>line.startsWith('"CIMA",')).length,apex.stock.count)
console.log({ports,error,clearance,parts:scene.nodes.length,unique:scene.meshes.length})
