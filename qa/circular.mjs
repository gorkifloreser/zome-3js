import assert from 'node:assert/strict'
import * as T from '../dist/three.js'
import {shell} from '../dist/layout-config.js'
import {pieceBook} from '../dist/precision.js'
import {review,hubSolids,flankMargin,survey} from '../dist/hub.js'
import {currentNetwork,networkView,triangles} from '../dist/hub-network.js'
import {defaults} from '../dist/cam-core.js'
import {barAudit,hubAudit} from '../dist/hub-sim.js'
import {buildCncProcessPlan} from '../dist/hub-report.js'

const build=opts=>pieceBook(shell({w:90,t:39,base:5000,height:2000,sky:true,...opts}).cfg)
const b=build({}),net=currentNetwork(b,.15)
const cam={...defaults,both:true,tableX:600,tableY:500,stroke:100}
assert.equal(net.count,128)
assert.equal(net.overlap,0)
assert.deepEqual(net.all.bars.filter(x=>x.space<0).map(b=>b.code),[])
const r=net.all.cases[3], q=review(r,cam)
assert.equal(2*r.R,90)
assert.equal(q.length,120)
assert.equal(q.width,90)
assert.equal(q.clearance,-.25)
assert.equal(q.bonds.length,0)
assert.equal(r.ports.length,6)
assert(Math.abs(r.round.sag-2.496)<.01)
assert.deepEqual(net.all.cases.filter(x=>!review(x,cam).fits).map(x=>x.k),[])
const wideNeck=currentNetwork(b,.15,{neck:30}).all.cases[3]
assert.equal(wideNeck.p.neck,30)
assert(wideNeck.R>45,'Un cuello ancho debe aumentar el núcleo en lugar de invadir puertos')
assert.throws(()=>currentNetwork(b,.15,{neck:43}),/entre 10 y 42/,
 'Los parámetros fuera de rango deben bloquearse antes del cálculo')
assert.throws(()=>currentNetwork(b,.15,{neck:42,maxHubRadius:45}),/No cabe/,
 'El auto-dimensionado debe bloquear una geometría válida si su radio máximo es insuficiente')
assert.equal(currentNetwork(b,.15,{neck:13}).all.cases[3].p.neck,13)
assert.equal(currentNetwork(b,.15).all.cases[3].p.neck,12)
const view=(book,mode,k,extra={})=>{
 const scene=new T.Scene()
 const mesh=(g,col)=>{const o=new T.Mesh(g,new T.MeshStandardMaterial({color:col}));scene.add(o);return o}
 const v=networkView({book,net:currentNetwork(book,.15),mode,k,mesh,sep:.55,member:0,spread:true,...extra})
 assert(v.target.toArray().every(Number.isFinite)&&Number.isFinite(v.span)&&v.span>0)
 if(v.blocked)assert(v.err)
 else assert.equal(v.err,'')
 assert.equal(scene.children.length,v.disks+v.lines+v.blocked)
 assert(scene.children.every(o=>o.matrixWorld.elements.every(Number.isFinite)))
 if(mode==='full')assert.equal(v.blocked,currentNetwork(book,.15).overlap)
 if(mode==='crown'){assert.equal(v.blocked,0);assert.equal(v.lines,16)}
 return [v.disks,v.lines+v.blocked]
}
assert.deepEqual(view(b,'full',4),[128,352])
assert.deepEqual(view(b,'detail',4),[1,6])
assert.deepEqual(view(b,'detail',4,{isolated:true}),[0,1])
assert.deepEqual(view(b,'rim',1),[16,16])
assert.deepEqual(view(b,'foot',8),[1,4])
assert.deepEqual(view(b,'foot',8,{baseTri:true}),[3,3])
assert.deepEqual(view(build({sky:false}),'crown',0),[1,16])
assert.deepEqual(view(build({braced:false}),'detail',4),[1,4])
for(const cfg of [{},{sky:false},{n:12,active:4},{n:8,active:10},{w:75,t:75},{braced:false}]){
 const book=build(cfg)
 const old=book.bars.map(b=>b.L)
 assert.deepEqual(view(book,'full',1),[currentNetwork(book,.15).count,book.placements.length])
 for(const [panel,t] of triangles(book).entries()){
  assert.equal(new Set(t.edges.flatMap(e=>[e.from,e.to])).size,3)
  assert.deepEqual(view(book,'tri',1,{panel}),[3,3])
 }
 assert.deepEqual(old,book.bars.map(b=>b.L))
}
let meshes=0
for(const gap of [0,.15,.45]){
 for(const h of survey(b,{shape:'round',gap}).cases){
  assert(h.wall>=12&&h.web>=12)
  assert(Math.abs(flankMargin(h)-gap)<1e-7)
  const s=hubSolids(h)
  assert(s.audit.every(m=>m.ok&&m.volume>0))
  meshes+=s.audit.length
 }
}
const bars=barAudit(b,net.all,cam)
assert.equal(bars.filter(b=>b.usable).length,22)
assert.equal(bars.filter(b=>b.z>cam.stroke).length,14)
const results=net.all.cases.map(h=>hubAudit(h,cam,.5))
const process=buildCncProcessPlan({cam,bars,results})
assert.equal(process.machine.axes,3)
assert.equal(process.machine.fourthAxis,false)
assert.equal(process.results.hubs.faceAccess,8)
assert.equal(process.results.strutEnds.cradleAccess,44)
assert.equal(process.results.bars.total,22)
assert.equal(process.results.bars.fitHeightAndSpan,8)
assert.equal(process.status,'BLOQUEADO')
assert(process.setups.every(x=>x.axisMotion.includes('XYZ')))
const seamPlan=buildCncProcessPlan({cam,bars:[],results:[{pocket:{access:true},check:{fits:true,bonds:['T01']},arms:[]}]})
assert.equal(seamPlan.status,'BLOQUEADO','Una unión de pegado no debe atravesar un alojamiento')
assert.equal(seamPlan.results.hubs.seamBlocked,1)
assert(seamPlan.issues.some(x=>x.includes('pegado')))
assert.equal(process.undercutPolicy.allowed,'Solo cola de milano de 14° con 45804, máximo 12.2 mm de profundidad de ensayo.')
const tips=results.flatMap(x=>x.arms)
assert.equal(results.filter(x=>x.pocket?.access).length,8)
assert.equal(tips.length,44)
assert.equal(tips.filter(x=>x.flat.access).length,0)
assert.equal(tips.filter(x=>x.jig.access).length,44)
for(const m of results.map(x=>x.pocket).concat(tips.flatMap(x=>[x.flat,x.jig]))){
 assert(m.xyBound<=.5/Math.SQRT2+1e-7)
 assert(m.layers.every(l=>l.maxDepth<=22.0001&&l.mm3>0))
 assert(m.over<.1)
 assert(Math.abs(m.target-m.excess+m.over-m.layers.reduce((s,l)=>s+l.mm3,0))<.2)
}
assert(results[3].pocket.excess>0)
assert(!hubAudit(r,{...cam,both:false},.5).arms.some(x=>x.jig.access))
assert.throws(()=>hubAudit(r,cam,.8),/resolución/)
console.log({meshes,discos:net.count,barras:b.placements.length,nudos:results.length,extremos:tips.length,solapes:net.overlap})

