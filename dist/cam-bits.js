import * as T from './three.js'
import {tools,F} from './cam-core.js'
import {radiusAt} from './cam-sim.js'
import {stlFrom,zip} from './workshop.js'
const {PI,sin,cos,tan}=Math
export function section(k,o){
 const x=tools[k],points=[],push=z=>points.push([radiusAt(x,z,o),z])
 push(0)
 if(k===1)push(7)
 if(x.kind==='ball'){
  const a=o.cone*PI/180
  for(let i=1;i<=48;i++)push(x.d/2*(1-cos((PI/2-a)*i/48)))
  const u=x.d/2*(1-sin(a))+(x.shank/2-x.d/2*cos(a))/tan(a)
  if(u<x.h-1e-6)push(u)
 }
 if(x.kind==='v'&&x.d/2/tan(x.a*PI/360)<x.h-1e-7)push(x.d/2/tan(x.a*PI/360))
 push(x.h)
 if(Math.abs(points.at(-1)[0]-x.shank/2)>1e-6)points.push([x.shank/2,x.h])
 points.push([x.shank/2,x.L])
 return points
}
// Revolve the very same radius function used for material removal. Single
// shared poles, sharp shoulders, no duplicate seam or zero-area triangles.
export function bitGeometry(k,o){
 const s=section(k,o),n=160,verts=[],idx=[],rings=[]
 if(s[0][0])s.unshift([0,0])
 s.push([0,tools[k].L])
 for(const [r,z] of s){
  const ring=[]
  for(let j=0;j<(r>1e-8?n:1);j++){
   const a=2*PI*j/n;ring.push(verts.length/3);verts.push(r*cos(a),r*sin(a),z)
  }
  if(rings.length){
   const l=rings.at(-1)
   for(let i=0;i<n;i++){
    const a=l[i%l.length],b=l[(i+1)%l.length],c=ring[(i+1)%ring.length],d=ring[i%ring.length]
    if(a!==b)idx.push(a,b,c)
    if(c!==d)idx.push(a,c,d)
   }
  }
  rings.push(ring)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals()
 return g
}
export function toolFiles(o){
 const out={}
 tools.forEach((x,i)=>{const g=bitGeometry(i,o);out['F'+(i+1)+'-'+x.id.replaceAll(' ','-')+'.stl']=stlFrom([{g}]);g.dispose()})
 out['herramientas.json']=JSON.stringify({unidades:'mm',eje:'Z+ desde la punta',envolventes:tools.map((x,i)=>({...x,perfil_radio_altura:section(i,o),salida:o.reach[i]})),semianguloJenny:o.cone},null,2)
 out['LEEME.txt']='Envolventes de revolución ideales para verificar escala y forma. No son réplicas de la hélice, soldadura, cuello o portaherramientas. Las dimensiones no descritas entre filo y vástago requieren medición. El diámetro de la Jenny está limitado al vástago. La compresión cambia a 7 mm. Verificar la salida real y las tolerancias. No usar como herramienta de producción.'
 return out
}
export function bitViewer(canvas,info,save){
 let yaw=.4,tilt=.18,zoom=1,sel=5,start=null,gl,scene,camera,group
 const $=id=>document.getElementById(id)
 function softwareView(){
  const ctx=canvas.getContext('2d'),W=canvas.width=2*canvas.clientWidth,H=canvas.height=2*canvas.clientHeight
  const scale=zoom*(sel<0?Math.min(W/185,H/94):Math.min(W/44,H/(tools[sel].L*1.27)))
  ctx.fillStyle='#112b39';ctx.fillRect(0,0,W,H)
  const cs=cos(tilt),sn=sin(tilt),o=info()
  tools.forEach((x,k)=>{
   if(sel>=0&&sel!==k)return
   const cx=W/2+(sel<0?(k-2.5)*W/6:0),bottom=H/2+scale*(sel<0?38:x.L/2)*cs
   const pts=section(k,o),body=[]
   const project=(r,z,a)=>[cx+scale*r*cos(a+yaw),bottom+scale*(-z*cs+r*sin(a+yaw)*sn),z*sn+r*sin(a+yaw)*cs]
   const ring=(r,z)=>Array.from({length:72},(_,i)=>project(r,z,i*PI/36))
   function patch(p,col){
    body.push([p.reduce((a,b)=>a+b[2],0)/p.length,p,col])
   }
   for(let i=0;i<pts.length;i++){
    const [r,z]=pts[i],q=ring(r,z)
    if(!i||i===pts.length-1)patch(q,i?'#879aa3':'#f2bd75')
    if(!i)continue
    const a=ring(...pts[i-1])
    for(let j=0;j<72;j++){
     const u=(j+1)%72,b=sin(j*PI/36+yaw+.62),lum=32+24*Math.max(0,b)+26*Math.max(0,b)**18
     patch([a[j],a[u],q[u],q[j]],'hsl('+(z>x.h?'204 16%':k===1&&z<=7||k===2?'170 54%':k<2?'257 55%':'34 76%')+' '+lum+'%)')
    }
   }
   body.sort((a,b)=>a[0]-b[0])
   for(const [,ps,col] of body){
    ctx.beginPath();ps.forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath()
    ctx.strokeStyle=ctx.fillStyle=col;ctx.lineWidth=.85;ctx.fill();ctx.stroke()
   }
   if(o.nut&&o.nutH&&o.reach[k]){
    ctx.fillStyle='#55d9cb77';ctx.fillRect(cx-o.nut*scale/2,bottom-scale*(o.reach[k]+o.nutH)*cs,o.nut*scale,o.nutH*scale*cs)
   }
   ctx.textAlign='center';ctx.fillStyle='#e4f9f9';ctx.font='bold 24px system-ui';ctx.fillText('F'+(k+1),cx,H-17)
  })
 }
 function draw(){
  if(!gl){softwareView();return}
  const W=canvas.clientWidth,H=canvas.clientHeight
  if(!W||!H)return
  const s=(sel<0?Math.max(45,91*H/W):Math.max(tools[sel].L*.61,19*H/W))/zoom
  Object.assign(camera,{left:-s*W/H,right:s*W/H,bottom:-s,top:s})
  camera.position.set(0,0,400);camera.lookAt(0,0,0);camera.updateProjectionMatrix()
  group.rotation.set(tilt,yaw,0)
  gl.setSize(W,H,false);gl.render(scene,camera)
 }
 function show(i){
  sel=i;zoom=1;tilt=.18;yaw=sel<0?0:.35
  const o=info(),x=tools[i]
  $('bitIndex').value=i
  $('bitFacts').innerHTML=x?'<b>F'+(i+1)+' · '+x.id+'</b> · Ø '+x.d+' · Filo '+x.h+' · Vástago '+x.shank+' · Largo '+x.L+' mm. '+['Dos filos ascendentes.','Dos filos, transición de compresión a 7 mm.','Punta esférica R1.5875. Semiángulo usado '+o.cone+'° por confirmar.','V de 90°. Solo grabado.','V de 60°.','14° por cara. Ø al final del filo '+F(2*radiusAt(x,x.h,o),4)+' mm.'][i]+' Salida del portaherramientas '+F(o.reach[i])+' mm.':'De izquierda a derecha, F1 a F6 en la misma escala.'
  $('bitSTL').disabled=!x
  if(!gl){
   if(!canvas.getContext('webgl2')){softwareView();return}
   gl=new T.WebGLRenderer({canvas,antialias:true});gl.setPixelRatio(Math.min(devicePixelRatio,2))
   scene=new T.Scene();scene.background=new T.Color(0x112b39);camera=new T.OrthographicCamera(-1,1,1,-1,.01,1000)
   scene.add(new T.HemisphereLight(0xfff8e5,0xb3d7ee,1.5))
   for(const [x,y,z,p] of [[4,6,2,2],[-4,1,3,1.6],[2,3,-4,2.6]]){let l=new T.DirectionalLight(0xfff4e4,p);l.position.set(x,y,z);scene.add(l)}
  }
  if(group){scene.remove(group);group.traverse(z=>{z.geometry?.dispose();z.material?.dispose()})}
  group=new T.Group();scene.add(group)
  tools.forEach((x,k)=>{
   if(i>=0&&i!==k)return
   const g=bitGeometry(k,o).toNonIndexed(),arr=g.attributes.position,col=[]
   for(let j=0;j<arr.count;j+=3){
    const z=(arr.getZ(j)+arr.getZ(j+1)+arr.getZ(j+2))/3
    const c=new T.Color(z>x.h?0xa2b1bb:k===1&&z<7?0x60d3c1:k===0||k===1?0x9a7dd4:k===2?0x64cbbd:0xe4ad6a)
    for(let l=0;l<3;l++)col.push(c.r,c.g,c.b)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals()
   const item=new T.Group()
   const bit=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,metalness:.48,roughness:.26}))
   item.add(bit)
   if(o.reach[k]&&o.nut&&o.nutH){
    const nut=new T.Mesh(new T.CylinderGeometry(o.nut/2,o.nut/2,o.nutH,48),new T.MeshStandardMaterial({transparent:true,opacity:.47,color:0x5ee7d5}))
    nut.rotation.x=PI/2;nut.position.z=o.reach[k]+o.nutH/2;item.add(nut)
   }
   item.rotation.x=-PI/2;item.position.set(i<0?30*(k-2.5):0,i<0?-38:-x.L/2,0);group.add(item)
  })
  draw()
 }
 canvas.onpointerdown=e=>{start=e;canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{if(start){yaw+=(e.clientX-start.clientX)*.009;tilt+=(e.clientY-start.clientY)*.009;start=e;draw()}}
 canvas.onlostpointercapture=()=>start=null
 canvas.onwheel=e=>{e.preventDefault();zoom=Math.min(4,Math.max(.3,zoom*Math.exp(-e.deltaY*.001)));draw()}
 $('bitIndex').onchange=()=>show(+$('bitIndex').value)
 $('bitPack').onclick=()=>save('Fresas-Caduano-3D.zip',zip(toolFiles(info())))
 $('bitSTL').onclick=()=>save('F'+(sel+1)+'-perfil.stl',stlFrom([{g:bitGeometry(sel,info())}]))
 return show
}
