import * as T from './three.js'
import {prism,referenceBit} from './ari.js'
import {bitGeometry} from './cam-bits.js'
const V=(...p)=>new T.Vector3(...p)
const amber=0xf2aa5c,teal=0x55c9bd
export function seatView(canvas){
 const camera=new T.OrthographicCamera(-1,1,1,-1,.01,200000)
 let yaw=.81,pitch=.31,zoom=1,state=null,start=null,gl,ctx
 const scene=new T.Scene()
 if(canvas.getContext('webgl2',{alpha:true,antialias:true})){
  gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  gl.setPixelRatio(Math.min(2,window.devicePixelRatio||1))
 }else ctx=canvas.getContext('2d')
 const light=new T.DirectionalLight(0xfff6ec,2.24)
 light.position.set(4,7,4)
 scene.add(light,new T.HemisphereLight(0xfffefa,0xe7f7ff,1.68))
 const group=new T.Group()
 scene.add(group)
 function reset(){
  zoom=1
  ;[yaw,pitch]=({profile:[0,0],tools:[0,.1],zome:[.38,.45],socket:[.48,.8],tongue:[.62,-.63],node:[.34,.27]})[state?.mode]||[.91,.38]
  if(state?.mode==='zome'){
   const at=state.context.origin.clone().applyMatrix4(state.context.world)
   yaw=Math.atan2(at.x,at.z)-.25
  }
 }
 function clear(){
  group.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
  group.clear()
 }
 function make(g,c,pos=V(),edges=true){
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.85}))
  if(edges)m.add(new T.LineSegments(new T.EdgesGeometry(g,15),new T.LineBasicMaterial({color:0x142b33,transparent:true,opacity:.6})))
  m.position.copy(pos);group.add(m)
  return m
 }
 const solid=(a,c,z)=>{
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals()
  return make(g,c,V(0,0,z))
 }
 function rod(a,b,color,width){
  const d=b.clone().sub(a)
  const m=make(new T.CylinderGeometry(width,width,d.length(),6),color,a.clone().lerp(b,.5),false)
  m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())
 }
 function rebuild(){
  clear()
  if(!state)return
  const {r,context,pair,mode,sep,cam}=state
  const whole=mode==='zome',cut=mode==='profile'
  if(whole||mode==='node'){
   for(const line of context.lines){
    if(!whole&&!line.touch)continue
    const h=line.id===pair.a,m=line.id===pair.b
    const A=line.a.clone(),B=line.b.clone()
    if(!whole){
     const crop=p=>p.sub(context.origin).clampLength(0,126).add(context.origin)
     crop(A);crop(B)
    }
    rod(A,B,h?teal:m?amber:0x70939a,whole?(h||m?42:10):1.45)
   }
   if(whole)make(new T.SphereGeometry(90,14,12),0xfff2ca,context.origin,false)
  }
  if(mode==='tools'){
   for(const [x,i] of [[-32,5],[0,0]]){
    const m=make(bitGeometry(i,cam),i?teal:amber,V(x,0,0),false)
    m.rotation.x=-Math.PI/2
   }
   const b=referenceBit
   make(new T.CylinderGeometry(b.d/2,b.d/2,b.h,48),0xff8855,V(32,b.h/2,0),false)
   make(new T.CylinderGeometry(b.shank/2,b.shank/2,b.L-b.h,48),0xc8dfe7,V(32,(b.L+b.h)/2,0),false)
  }else if(!whole){
   const distance=mode==='pair'?r.marks.span*sep/200:0
   if(mode!=='tongue')solid(cut?prism(r.H,r.Hw,true):r.prismH,teal,-distance)
   if(mode!=='socket')solid(cut?prism(r.M,r.p.w,true):r.prismM,amber,distance)
  }
  if(whole)group.quaternion.setFromRotationMatrix(context.world)
  else group.quaternion.identity()
  draw()
 }
 // Orthographic fit uses the projected vertices, including skew stock.
 function draw(){
  const W=canvas.clientWidth,H=canvas.clientHeight
  if(!W||!H||!state)return
  const {mode,r}=state
  const view=V(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw))
  const right=V(0,1,0).cross(view).normalize(),up=view.clone().cross(right)
  group.updateMatrixWorld(true)
  const box=new T.Box2(),p=V()
  group.traverse(o=>{
   if(!o.isMesh)return
   const attr=o.geometry.attributes.position
   for(let i=0;i<attr.count;i++){
    p.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld)
    box.expandByPoint(new T.Vector2(p.dot(right),p.dot(up)))
   }
  })
  let mid=box.getCenter(new T.Vector2()),size=box.getSize(new T.Vector2())
  const A=W/H
  if(mode==='profile'&&yaw===0&&pitch===0){
   mid.set(0,-r.p.depth/2)
   size.set(Math.max(53,r.p.neck+22),r.p.depth+19)
  }
  const h=Math.max(size.x/A,size.y)*.58/zoom
  Object.assign(camera,{left:mid.x-h*A,right:mid.x+h*A,top:mid.y+h,bottom:mid.y-h})
  camera.position.copy(view).multiplyScalar(80000);camera.lookAt(0,0,0)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  if(gl){gl.setSize(W,H,false);gl.render(scene,camera)}
  else raster(ctx,canvas,W,H,group,camera,light,view)
 }
 function scale(d){zoom=Math.max(.4,Math.min(7,zoom*d));draw()}
 canvas.onpointerdown=e=>{start=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
  if(!start)return
  yaw-=(e.clientX-start[0])*.009;pitch=Math.min(1.56,Math.max(-1.56,pitch+(e.clientY-start[1])*.008))
  start=[e.clientX,e.clientY];draw()
 }
 canvas.onlostpointercapture=()=>start=null
 canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0015))}
 const resize=new ResizeObserver(draw);resize.observe(canvas)
 return {scale,home:()=>{reset();draw()},set(s){
  const changed=state?.mode!==s?.mode
  state=s
  if(changed)reset()
  rebuild()
 }}
}
// Same projected mesh in browsers without WebGL2.
function raster(ctx,canvas,W,H,group,camera,light,view){
 canvas.width=2*W;canvas.height=2*H;ctx.scale(2,2)
 const triangles=[],sun=light.position.clone().normalize()
 group.traverse(o=>{
  if(!o.isMesh)return
  const a=o.geometry.attributes.position,idx=o.geometry.index
  for(let i=0;i<(idx?.count??a.count);i+=3){
   const pts=[0,1,2].map(j=>V().fromBufferAttribute(a,idx?idx.getX(i+j):i+j).applyMatrix4(o.matrixWorld))
   const [u,v,w]=pts,n=v.clone().sub(u).cross(w.clone().sub(u)).normalize()
   if(n.dot(view)<=0)continue
   const color=o.material.color.clone().multiplyScalar(.54+.72*Math.max(0,n.dot(sun))).getStyle()
   pts.forEach(q=>q.project(camera))
   triangles.push({pts,z:u.z+v.z+w.z,color})
  }
 })
 for(const {pts,color} of triangles.sort((a,b)=>b.z-a.z)){
  ctx.beginPath()
  for(const q of pts)ctx.lineTo((1+q.x)*W/2,(1-q.y)*H/2)
  ctx.closePath();ctx.strokeStyle=ctx.fillStyle=color;ctx.lineWidth=.65;ctx.fill();ctx.stroke()
 }
}
