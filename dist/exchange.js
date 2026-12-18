import {Matrix4, Vector3} from './three.js'
import {barSTEP,railSTEP} from './step.js'
import {auditMesh,blank,matrixFor} from './precision.js'
import {deg} from './math.js'
import {stlFrom,dxf,zip,familyCSV} from './workshop.js'
import {boardsCSV,familiesCSV,purchase} from './purchase.js'
const xyz=(...p)=>new Vector3(...p)
const number=(x,d=8)=>Number(x.toFixed(d))
const encode=x=>new TextEncoder().encode(x)
export const instanceID=(part,i)=>part.code+'-'+String(i+1).padStart(2,'0')
export function restrictions(s){
 if(s.unapplied)return 'Aplica las medidas pendientes antes de exportar.'
 if(s.mode==='doors'&&s.doorCount)return 'Para el modelo con aberturas usa Modelo y reporte ZIP en el paso 4. Este catálogo agrupa las familias del zome íntegro.'
 if(!s.guard.ok||!s.packing)return s.guard.text||'No cabe en la madera elegida.'
 if(!s.geomOK)return 'Se detectaron incidencias en los perfiles. Corrige la geometría para exportar a escala real.'
 return ''
}
function planeInfo(cut){
 const p=cut.arm
 return {node:p.k,port:p.id,tilt_deg:deg(p.tilt),roll_deg:deg(p.roll),profileXYBulge:cut.cad}
}
// A common local frame for STEP, STL, OBJ and the two flat face drawings:
// +X along the bar, +Z toward the exterior. Frame rails have their own base.
export function catalog3D(s){
 const error=restrictions(s)
 if(error)throw Error(error)
 const c=s.book.cfg,n=c.n
 if(s.mode==='tri'){
  const faces=s.models.map(()=>[])
  for(const tile of s.all)faces[tile.idx].push(tile.frame)
  return s.models.flatMap((panel,i)=>panel.rails.map((r,j)=>{
   const code='Marco'+(i+1)+'-'+'ABC'[j],a=r.arr
   const arr=[]
   for(let k=0;k<a.length;k+=3){
    const x=a[k]-r.v.x,y=a[k+1]-r.v.y
    arr.push(x*r.x.x+y*r.x.y,x*r.y.x+y*r.y.y,a[k+2]+c.t)
   }
   const base=new Matrix4().makeBasis(xyz(r.x.x,r.x.y,0),xyz(r.y.x,r.y.y,0),xyz(0,0,1)).setPosition(r.v.x,r.v.y,-c.t)
   if(faces[i].length!==n)throw Error('Número incorrecto de marcos.')
   return {code,n,arr,span:r.len,frame:true,step:id=>railSTEP(r,c,id),front:r.flat,back:r.back,
    angles:{start_deg:deg(r.a),end_deg:deg(r.b),bevel_deg:deg(r.bevel)},matrix:q=>faces[i][q].clone().multiply(base)}
  }))
 }
 return s.book.bars.map(b=>({code:b.code,n,arr:b.surface.arr,span:b.span,frame:false,
  front:b.surface.sides.find(x=>x.axis==='z'&&x.sign===1).points,
  back:b.surface.sides.find(x=>x.axis==='z'&&x.sign===-1).points,
  angles:{E1:planeInfo(b.start),E2:planeInfo(b.finish),axis_mm:b.L,offset_mm:b.allow1},
  step:id=>barSTEP(b,c,id),matrix:q=>matrixFor(b,c,q)}))
}
export function indexed(part){
 if(part.mesh)return part.mesh
 const vertices=[],indices=[],points=new Map(),a=part.arr
 const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x)
 const check=auditMesh(a)
 if(!check.ok||a.length%9)throw Error('Malla sin cierre correcto en '+part.code+'.')
 for(let i=0;i<a.length;i+=3){
  const p=[a[i],a[i+1],a[i+2]],key=p.map(v=>Math.round(v*1e6)).join('/')
  if(!points.has(key)){
   points.set(key,vertices.length/3)
   vertices.push(...p)
   for(let j=0;j<3;j++){min[j]=Math.min(min[j],p[j]);max[j]=Math.max(max[j],p[j])}
  }
  indices.push(points.get(key))
 }
 const dimensions=max.map((v,i)=>v-min[i])
 if(Math.abs(dimensions[0]-part.span)>.04||indices.some((v,i)=>i%3===0&&(v===indices[i+1]||v===indices[i+2]||indices[i+1]===indices[i+2])))throw Error('Malla degenerada o longitud inconsistente en '+part.code+'.')
 return part.mesh={vertices,indices,min,max,dimensions,volume:check.volume}
}
export function obj(part,id){
 const m=indexed(part),arr=['# Zome Caduano | mm | study only','o '+id]
 for(let i=0;i<m.vertices.length;i+=3)arr.push('v '+m.vertices.slice(i,i+3).map(x=>number(x,9)).join(' '))
 arr.push('s off')
 for(let i=0;i<m.indices.length;i+=3)arr.push('f '+m.indices.slice(i,i+3).map(x=>x+1).join(' '))
 return arr.join('\n')+'\n'
}
export function drawing(part,kind){
 if(kind==='front'||kind==='back')return dxf([[kind==='front'?'EXTERIOR':'INTERIOR',part[kind],true]])
 if(!part.frame&&(kind==='E1'||kind==='E2'))return dxf([[kind,part.angles[kind].profileXYBulge,false]])
 throw Error('Proyección no disponible para esta pieza.')
}
export function singleFile(part,id,format){
 indexed(part)
 switch(format){
  case 'step':return part.step(id)
  case 'obj':return obj(part,id)
  case 'stl':return stlFrom([{arr:part.arr}])
  default:return drawing(part,format)
 }
}
// glTF 2.0 binary. Each placement is addressable by its real assembly ID.
// Store one mesh per family and only a transform per repeated instance.
export function assemblyGLB(parts){
 const gltf={asset:{version:'2.0',generator:'Zome Caduano'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],buffers:[],bufferViews:[],accessors:[],
  materials:['Madera','Aros','Base'].map((name,i)=>({name,pbrMetallicRoughness:{baseColorFactor:[[.77,.39,.13,1],[.47,.20,.072,1],[.14,.35,.31,1]][i],metallicFactor:0,roughnessFactor:.76}}))}
 let bytes=0
 const partsBin=[]
 function accessor(array,type,target,bounds={}){
  const bufferView=gltf.bufferViews.length
  gltf.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:array.byteLength,target})
  const size=(array.byteLength+3)&~3
  const data=new Uint8Array(size)
  data.set(new Uint8Array(array.buffer))
  partsBin.push(data);bytes+=size
  return gltf.accessors.push({bufferView,componentType:type==='VEC3'?5126:5123,count:array.length/(type==='VEC3'?3:1),type,...bounds})-1
 }
 for(const p of parts){
  const m=indexed(p)
  if(m.vertices.length/3>65535)throw Error('Exceso de puntos en una malla.')
  const toMetres=x=>Math.fround(x*.001)
  const position=accessor(Float32Array.from(m.vertices,toMetres),'VEC3',34962,{min:m.min.map(toMetres),max:m.max.map(toMetres)})
  const index=accessor(Uint16Array.from(m.indices),'SCALAR',34963)
  const material=p.code==='BASE'?2:p.code.startsWith('H')?1:0
  const mesh=gltf.meshes.push({name:p.code,primitives:[{attributes:{POSITION:position},indices:index,material}]})-1
  for(let i=0;i<p.n;i++){
   const matrix=p.matrix(i).toArray()
   for(const j of [12,13,14])matrix[j]*=.001
   gltf.scenes[0].nodes.push(gltf.nodes.length)
   gltf.nodes.push({name:instanceID(p,i),mesh,matrix,extras:{familia:p.code,largo_mm:p.span}})
  }
 }
 gltf.buffers.push({byteLength:bytes})
 const json=encode(JSON.stringify(gltf)),padded=(json.length+3)&~3
 const result=new Uint8Array(28+padded+bytes),view=new DataView(result.buffer)
 const word=(i,v)=>view.setUint32(i,v,true)
 word(0,0x46546c67);word(4,2);word(8,result.length);word(12,padded);word(16,0x4E4F534A)
 result.fill(32,20,20+padded);result.set(json,20)
 word(20+padded,bytes);word(24+padded,0x004E4942)
 let offset=28+padded
 for(const b of partsBin){result.set(b,offset);offset+=b.length}
 return result
}
export function addFiles(files,part,id,q,rev,dir=''){
 const prefix=dir+id,mesh=indexed(part)
 for(let format of ['step','obj','stl'])files[prefix+'.'+format]=singleFile(part,id,format)
 for(let side of part.frame?['front','back']:['front','back','E1','E2']){
  const suffix=({front:'exterior',back:'interior'})[side]||side
  files[prefix+'_'+suffix+'.dxf']=drawing(part,side)
 }
 files[prefix+'.json']=JSON.stringify({revision:rev,familia:part.code,id,unit:'mm',length:part.span,blank:blank(part.span),mesh_dimensions:mesh.dimensions,mesh_volume:mesh.volume,
  cad:part.angles,matrixColumnMajor:q==null?null:part.matrix(q).toArray(),release:false},null,2)
}
const guide='Coordenadas locales en mm. X recorre la pieza, Y sigue el ancho y Z apunta a la cara exterior. El GLB del conjunto usa metros y el eje Y global vertical. En Blender, importa STL y OBJ con escala 0.001 si una unidad de escena representa un metro. Verifica antes de editar. El GLB comparte una malla por familia. Hazla independiente antes de modificar una sola instancia.\n\n'+
 'STEP contiene un sólido directo sin historial. Las barras del zome conservan curvas analíticas. Los marcos conservan sus perfiles poligonales. OBJ y STL son mallas discretizadas. No partas de la malla para reproducir un radio de diseño.\n\n'+
 'Los dos DXF de caras son contornos 2D separados, con el mismo origen y la misma orientación de referencia, sin voltear. E1 y E2 son curvas abiertas con arcos en el plano local de cada nudo. No se pueden superponer para fabricar la barra. La orientación y el sistema de coordenadas se comprueban en CAD y CAM. La orientación de las piezas repetidas aparece en el GLB y las matrices en posiciones.json.\n\n'+
 'Solo estudio. Sin holgura, compensación de herramienta, trayectorias, código de máquina ni liberación para cortar. Confirmar medidas reales, radio, altura libre, fijación, número de puestas y simulación con portaherramientas y postprocesador del equipo del taller. La resistencia y el montaje con mazo siguen pendientes.'
export function exchangePack(s,parts,selected=null,q=0,notes=''){
 const error=restrictions(s)
 if(error)throw Error(error)
 const files={},r=purchase(s)
 if(!r.ok)throw Error(r.error)
 const positions=[]
 for(const part of selected?[selected]:parts){
  const id=selected?instanceID(part,q):part.code
  addFiles(files,part,id,selected?q:null,s.rev,selected?'':part.code+'/')
  for(let i=selected?q:0;i<(selected?q+1:part.n);i++)positions.push({id:instanceID(part,i),code:part.code,matrixColumnMajor:part.matrix(i).toArray()})
 }
 files['posiciones.json']=JSON.stringify({revision:s.rev,units:'mm',worldUp:'Y',positions})
 files['LEER.txt']='ZOME CADUAÑO · '+s.rev+' · '+positions.length+' posiciones.\n'+notes+'\n\n'+guide
 if(!selected){
  files['Conjunto.glb']=assemblyGLB(parts)
  files['Tablones.csv']=boardsCSV(r);files['Medidas.csv']=familiesCSV(r)
  if(s.mode!=='tri')files['Angulos.csv']=familyCSV(s)
 }
 return zip(files)
}
