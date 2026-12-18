// Rebuild reference packages into scratch. No workshop files are released.
import {mkdirSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {jointBounds} from '../dist/bounds.js'
import {pieceBook,orderTypes,signature} from '../dist/precision.js'
import {deg,phi,frameBook,plan,woodGuard} from '../dist/math.js'
import {stressCases,stressCSV} from '../dist/effort.js'
import {example,gravity} from '../dist/loads.js'
import {machines,machineStats,screen,frameScreen} from '../dist/cnc.js'
import {restrictions,catalog3D,assemblyGLB,exchangePack,instanceID,indexed} from '../dist/exchange.js'
const root=process.argv[2]||'/tmp/zome-qa'
mkdirSync(root,{recursive:true})
const presets=[
 ['captura',{D:4542.65,H:2194}],['inicial',{}],['cuadrada',{t:89}],
 ['marcos',{},'tri'],['piloto',{m:8,top:1,twist:Math.PI/30,D:3400}],
 ['abierto',{top:1,profile:'straight',flare:0}],['rombos',{braced:false,neck:13,depth:12,profile:'compact'}],
 ['grande',{D:30000,m:20,n:32}],['exceso',{D:30000}],['perfil',{D:4542.65,H:2194,t:89}],
 ['puerta',{},'doors']]
if(process.argv.includes('--extras'))presets.splice(0,presets.length,
 ['ahorro',{D:3048.84,m:6,top:2,twist:4*Math.PI/180}],
 ['variable',{D:5000,m:8,neck:16.4,depth:12.7,flare:.64}],
 ['mayor',{D:5000,m:8,neck:23.6,depth:14.2,flare:.28}])
const cases=[]
for(const [label,settings,mode='full'] of presets){
 const cfg={braced:true,n:16,m:10,D:6000,cut:.625,top:0,twist:0,t:38,w:89,depth:14,neck:20,radius:4,flare:.32,profile:'wide',...settings}
 const {D,m,n,top}=cfg
 cfg.H??=D*(1/phi)*m/(m-top)
 const book=pieceBook(cfg),fr=mode==='tri'?frameBook(book.cfg):null
 const types=fr?.types||orderTypes(book),guard=woodGuard(types,D,3048,0,6)
 const s={config:book.cfg,mode,rev:signature(cfg),doorCount:mode==='doors'?1:0,book,types,guard,stock:3048,kerf:6,trim:0,packing:plan(types,D,3048,6,0),
  geomOK:fr?fr.models.every(p=>p.ok):book.valid,vol:fr?fr.models.reduce((sum,p)=>sum+n*p.rails.reduce((a,b)=>a+b.vol,0),0):book.check.volume,...(fr||{})}
 if(['exceso','perfil','puerta'].includes(label)){
  assert(restrictions(s));assert.throws(()=>catalog3D(s));console.log(label,'blocked OK');continue
 }
 const mp={...machines[0],diameter:6,flute:60,fixture:15,margin:20}
 const rows=fr?frameScreen(fr.models,cfg,mp):screen(book,mp)
 const cnc=machineStats(rows)
 if(!fr)assert(jointBounds(book).ok,label)
 const parts=catalog3D(s)
 assert.equal(parts.length,fr?fr.models.length*3:book.bars.length)
 const trial=stressCases(s,example)
 const dir=root+'/'+label
 mkdirSync(dir,{recursive:true})
 const save=(name,data)=>writeFileSync(dir+'/'+name,data)
 save('Conjunto.glb',assemblyGLB(parts))
 const expected=[]
 for(const part of parts){
  const code=part.code,mesh=indexed(part)
  assert.equal(part.n,n)
  if(!fr)for(let i=0;i<n;i++)assert.equal(book.placements[expected.length*n+i].id,instanceID(part,i))
  expected.push({code,span:part.span,box:mesh.dimensions,num_vertices:mesh.vertices.length/3,faces:mesh.indices.length/3,volume:mesh.volume})
 }
 const data={label,rev:s.rev,cfg:book.cfg,frames:!!fr,cnc,expected,qty:parts.length*n}
 save('manifest.json',JSON.stringify(data))
 if(trial.ok){
  assert(trial.diff<1e-6)
  const g=gravity(book,example)
  const fixture={cfg:book.cfg,dead:g.table.map(e=>e.dead),edges:book.placements.map(e=>[e.id,e.from,e.to,e.a.toArray(),e.p.toArray()]),cases:trial.cases.map(c=>c.axial)}
  save('effort.json',JSON.stringify(fixture))
  save('Esfuerzos.csv',stressCSV(s,trial,example))
 }
 const result=await exchangePack(s,parts,null,0,'Revisión digital · '+cnc.flagged+' de '+cnc.ends+' extremos con conflicto en el equipo de ejemplo. Verificar cada puesta en CAM antes de encargar.')
 save('CAD.zip',new Uint8Array(await result.arrayBuffer()))
 const sample=await exchangePack(s,parts,parts[0],n-1)
 save('muestra.zip',new Uint8Array(await sample.arrayBuffer()))
 console.log(label,s.rev,expected.length,data.qty,'CNC',cnc.flagged,'/',cnc.ends,trial.ok?trial.diff:trial.reason)
 cases.push(data)
}
writeFileSync(root+'/manifest.json',JSON.stringify(cases))
