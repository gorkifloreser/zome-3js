// ISO 10303-21, AP214, one advanced B-rep solid in millimetres.
// The stock follows +X. The circular fillets in the end view sweep cylinders
// along the node normal. Oblique clipping by the stock gives true ellipses.
import {Vector3 as V} from './three.js'
import {limits} from './precision.js'
const {sin,cos,tan,atan,atan2,abs,hypot,PI}=Math
const vec=(...a)=>new V(...a),delta=(p,q)=>q.clone().sub(p)
const key=p=>p.toArray().map(v=>Math.round(v*1e7)).join('/')
const fmt=x=>{
 if(!Number.isFinite(x))throw Error('Coordenada no finita.')
 return x.toFixed(12).replace(/0+$/,'').replace(/^-0\.$/,'0.')
}
const logical=sign=>sign?'.T.':'.F.'
const xyz=p=>'('+p.toArray().map(fmt).join(',')+')'
class Model {
 constructor(){
  this.rows=[];this.faces=[];this.points=new Map();this.edges=new Map();this.coords=new Map();this.directions=new Map()
 }
 add(entity){
  this.rows.push(entity)
  return '#'+this.rows.length
 }
 point(p){
  const v=xyz(p)
  if(!this.coords.has(v))this.coords.set(v,this.add("CARTESIAN_POINT('',"+v+")"))
  return this.coords.get(v)
 }
 dir(p){
  if(p.length()<1e-12)throw Error('Dirección degenerada.')
  const v=xyz(p.clone().normalize())
  if(!this.directions.has(v))this.directions.set(v,this.add("DIRECTION('',"+v+")"))
  return this.directions.get(v)
 }
 frame(origin,z,x){
  z=z.clone().normalize()
  x=x||vec(...(abs(z.x)<.8?[1,0,0]:[0,1,0]))
  const ref=x.clone().addScaledVector(z,-x.dot(z))
  return this.add("AXIS2_PLACEMENT_3D('',"+this.point(origin)+','+this.dir(z)+','+this.dir(ref)+')')
 }
 plane(origin,z){return this.add("PLANE('',"+this.frame(origin,z)+')')}
 vertex(p){
  const i=key(p)
  if(!this.points.has(i))this.points.set(i,{id:this.add("VERTEX_POINT('',"+this.point(p)+')'),p})
  return this.points.get(i)
 }
 edge(pa,pb,arc){
  const a=this.vertex(pa),b=this.vertex(pb)
  if(a===b)return null
  const id=a.id<b.id?a.id+'/'+b.id:b.id+'/'+a.id
  let edge=this.edges.get(id)
  if(!edge){
   let curve
   if(arc)curve=arc.curve
   else{
    const v=this.add("VECTOR('',"+this.dir(delta(pa,pb))+',1.)')
    curve=this.add("LINE('',"+this.point(pa)+','+v+')')
   }
   const ref=this.add("EDGE_CURVE('',"+[a.id,b.id,curve,logical(!arc||arc.forward)].join(',')+')')
   edge={a,b,ref,used:0}
   this.edges.set(id,edge)
  }else if(edge.a!==b||edge.b!==a||edge.used>1)throw Error('Orientación incompatible en una arista del sólido.')
  edge.used++
  return this.add("ORIENTED_EDGE('',*,*,"+edge.ref+','+logical(edge.a===a)+')')
 }
 face(points,surface,same=true,arcs=[]){
  const cycle=points.map((p,i)=>this.edge(p,points[(i+1)%points.length],arcs[i])).filter(Boolean)
  if(cycle.length<3)throw Error('Cara degenerada.')
  const loop=this.add("EDGE_LOOP('',("+cycle.join(',')+'))')
  const bound=this.add("FACE_OUTER_BOUND('',"+loop+',.T.)')
  this.faces.push(this.add("ADVANCED_FACE('',("+bound+'),'+surface+','+logical(same)+')'))
 }
 finish(label){
  if(!this.faces.length||[...this.edges.values()].some(e=>e.used!==2)||this.points.size-this.edges.size+this.faces.length!==2)
   throw Error('El contorno no cierra un único sólido.')
  const name=label.replace(/[^0-9A-Za-z_-]/g,'_')
  const shell=this.add("CLOSED_SHELL('',("+this.faces.join(',')+'))')
  const solid=this.add("MANIFOLD_SOLID_BREP('"+name+"',"+shell+')')
  const length=this.add('(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))')
  const angle=this.add('(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))')
  const sr=this.add('(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())')
  const tol=this.add("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-07),"+length+",'distance_accuracy_value','model precision')")
  const ctx=this.add("(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT(("+tol+")) GLOBAL_UNIT_ASSIGNED_CONTEXT(("+[length,angle,sr].join(',')+")) REPRESENTATION_CONTEXT('','3D'))")
  const system=this.frame(vec(),vec(0,0,1))
  const representation=this.add("ADVANCED_BREP_SHAPE_REPRESENTATION('',("+system+','+solid+'),'+ctx+')')
  const app=this.add("APPLICATION_CONTEXT('core data for automotive mechanical design processes')")
  this.add("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,"+app+')')
  const pc=this.add("PRODUCT_CONTEXT('',"+app+",'mechanical')")
  const prod=this.add("PRODUCT('"+name+"','"+name+"','Study only',("+pc+'))')
  const prodCtx=this.add("PRODUCT_DEFINITION_CONTEXT('part definition',"+app+",'design')")
  const form=this.add("PRODUCT_DEFINITION_FORMATION('','',"+prod+')')
  const def=this.add("PRODUCT_DEFINITION('design','',"+form+','+prodCtx+')')
  const shape=this.add("PRODUCT_DEFINITION_SHAPE('','',"+def+')')
  this.add('SHAPE_DEFINITION_REPRESENTATION('+shape+','+representation+')')
  this.add("PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,("+prod+'))')
  return "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('Zome Caduano - study only'),'2;1');\nFILE_NAME('"+name+".step','"+new Date().toISOString().slice(0,19)+"',('Zome'),('Caduano'),'Zome','Zome','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n"+
   this.rows.map((line,i)=>'#'+(i+1)+' = '+line+';').join('\n')+'\nENDSEC;\nEND-ISO-10303-21;\n'
 }
}
// Split each analytic segment where the limiting face switches from Z to Y.
// Splitting sampled lines at those points would make gaps in the CAD solid.
function segments(end){
 let out=[]
 const ys=abs(end.arm.roll)<1e-10?[]:[end.turnY,-end.turnY]
 for(let i=0;i<end.cad.length-1;i++){
  const [x,y,b]=end.cad[i],[u,v]=end.cad[i+1],cuts=[0,1]
  let p=t=>[x+(u-x)*t,y+(v-y)*t],circle=null
  if(b){
   const d=(1-b*b)/(4*b),cx=(x+u)/2-(v-y)*d,cy=(y+v)/2+(u-x)*d,r=hypot(x-cx,y-cy)
   const start=atan2(y-cy,x-cx),sweep=4*atan(b)
   if(abs(sweep)>2.05)cuts.push(.5)
   circle={cx,cy,r,sweep}
   p=t=>[cx+r*cos(start+sweep*t),cy+r*sin(start+sweep*t)]
   for(const mark of ys)if(abs(mark-cy)<=r){
    const a=Math.asin((mark-cy)/r)
    for(const z of [a,PI-a])for(const n of [-1,0,1]){
     const t=(z-start+2*PI*n)/sweep
     if(t>1e-9&&t<1-1e-9)cuts.push(t)
    }
   }
  }else if(abs(v-y)>1e-12)for(const mark of ys){
   const t=(mark-y)/(v-y)
   if(t>1e-9&&t<1-1e-9)cuts.push(t)
  }
  cuts.sort((a,b)=>a-b)
  for(let j=1;j<cuts.length;j++)if(cuts[j]-cuts[j-1]>1e-9)
   out.push({a:p(cuts[j-1]),b:p(cuts[j]),mid:p((cuts[j]+cuts[j-1])/2),circle})
 }
 return out
}
function stockPlanes({w,t}){
 return [['y',0,-1],['y',w,1],['z',0,-1],['z',t,1]].map(([axis,pos,s])=>{
  const N=vec();N[axis]=s
  return {N,other:axis==='y'?'z':'y',on:p=>abs(p[axis]-pos)<1e-6}
 })
}
// OpenCascade otherwise refits the UV edge of every oblique cylinder. Its
// default approximation can be looser than the exported edge tolerance.
// u is affine in the ellipse angle and v is a sinusoid. Convert the Taylor
// coefficients of that short span to the Bernstein control polygon.
function uvEdge(model,curve,surface,origin,center,axis,normal,major,r,c,p,q){
 const a=major.clone().normalize(),b=normal.clone().cross(a)
 function param(point){
  const d=delta(origin,point)
  return (atan2(d.dot(b),d.dot(a)*c)+2*PI)%(2*PI)
 }
 const start=param(p),sweep=(param(q)-start+2*PI)%(2*PI)
 if(!(sweep>1e-9&&sweep<3.142))throw Error('Arco fuera del intervalo de la superficie.')
 const n=18,v0=delta(center,origin).dot(axis),h=r*a.dot(axis)/c
 const controls=[]
 for(let i=0;i<=n;i++){
  let v=v0,scale=1
  for(let j=0;j<=i;j++){
   v+=scale*h*cos(start+j*PI/2)
   scale*=sweep*(i-j)/((j+1)*(n-j))
  }
  const u=PI+(i/n-.5)*sweep
  controls.push(model.add("CARTESIAN_POINT('',("+fmt(u)+','+fmt(v)+'))'))
 }
 const spline=model.add("B_SPLINE_CURVE_WITH_KNOTS('',"+n+',('+controls.join(',')+'),.UNSPECIFIED.,.F.,.F.,('+(n+1)+','+(n+1)+'),('+fmt(start)+','+fmt(start+sweep)+'),.UNSPECIFIED.)')
 model.uv??=model.add("(GEOMETRIC_REPRESENTATION_CONTEXT(2) PARAMETRIC_REPRESENTATION_CONTEXT() REPRESENTATION_CONTEXT('2D SPACE',''))")
 const rep=model.add("DEFINITIONAL_REPRESENTATION('',("+spline+'),'+model.uv+')')
 const pc=model.add("PCURVE('',"+surface+','+rep+')')
 return model.add("SURFACE_CURVE('',"+curve+',('+pc+'),.PCURVE_S1.)')
}
function clipEdge(model,p,q,center,axis,planes,r,forward,surface){
 if(key(p)===key(q))return null
 const side=planes.find(f=>f.on(p)&&f.on(q))
 if(!side)throw Error('No se pudo ubicar el arco en una cara de madera.')
 const normal=side.N.clone()
 if(normal.dot(axis)<0)normal.negate()
 const c=normal.dot(axis)
 if(c<1e-10)throw Error('Arco paralelo a la herramienta.')
 const origin=center.clone().addScaledVector(axis,normal.dot(delta(center,p))/c)
 const major=axis.clone().addScaledVector(normal,-c)
 const curve=c>1-1e-12?model.add("CIRCLE('',"+model.frame(origin,normal)+','+fmt(r)+')'):
  model.add("ELLIPSE('',"+model.frame(origin,normal,major)+','+fmt(r/c)+','+fmt(r)+')')
 const geometry=c>1-1e-12?curve:uvEdge(model,curve,surface,origin,center,axis,normal,major,r,c,forward?p:q,forward?q:p)
 return {curve:geometry,forward}
}
function addEnd(model,bar,cfg,far,planes){
 const end=far?bar.finish:bar.start,p=end.arm,d=far?-1:1,si=sin(p.roll),co=cos(p.roll)
 const st=sin(p.tilt),ct=cos(p.tilt),axis=vec(d*st,d*si*ct,co*ct)
 const transform=([x,y],q)=>vec(bar.allow1+(far?bar.L:0)+d*(x/ct+q*tan(p.tilt)),cfg.w/2+d*(y*co+q*si),cfg.t/2-y*si+q*co)
 const section=pt=>limits(pt[1],p,cfg).map(q=>transform(pt,q))
 for(const {a,b,mid,circle} of segments(end)){
  const [A,B]=section(a),[C,D]=section(b)
  if(!circle){
   const normal=axis.clone().cross(delta(A,C))
   model.face([A,B,D,C],model.plane(A,normal))
  }else{
   const {cx,cy,r,sweep}=circle,center=transform([cx,cy],0)
   const ref=delta(transform(mid,0),center)
   const surface=model.add("CYLINDRICAL_SURFACE('',"+model.frame(center,axis,ref)+','+fmt(r)+')')
   const upper=clipEdge(model,B,D,center,axis,planes,r,sweep>0,surface)
   const lower=clipEdge(model,C,A,center,axis,planes,r,sweep<0,surface)
   model.face([A,B,D,C],surface,sweep<0,[null,upper,null,lower])
  }
 }
}
function addStock(model,planes){
 const boundary=[...model.edges.values()].filter(e=>e.used===1)
 for(const {N,other,on} of planes){
  const edges=boundary.filter(e=>on(e.a.p)&&on(e.b.p))
  const next=new Map(edges.map(({a,b})=>[b,a]))
  const ends=new Set(next.values())
  const entry=[...next.keys()].filter(x=>!ends.has(x))
  const exit=[...ends].filter(x=>!next.has(x))
  if(next.size!==edges.length||entry.length!==2||exit.length!==2)throw Error('La cara lateral tiene más de un contorno.')
  for(const a of exit){
   const b=entry.find(b=>abs(b.p[other]-a.p[other])<1e-6)
   if(!b)throw Error('La arista longitudinal no coincide.')
   next.set(a,b)
  }
  const path=[],seen=new Set()
  let v=entry[0]
  while(v&&!seen.has(v)){path.push(v.p);seen.add(v);v=next.get(v)}
  if(v!==entry[0]||path.length!==next.size)throw Error('Borde sin cerrar.')
  model.face(path,model.plane(path[0],N))
 }
}
export function barSTEP(bar,cfg,name=bar.code){
 if(!bar.valid)throw Error('Revisa el encastre de la barra.')
 const model=new Model(),planes=stockPlanes(cfg)
 addEnd(model,bar,cfg,false,planes)
 addEnd(model,bar,cfg,true,planes)
 addStock(model,planes)
 return model.finish(name)
}
// A rail is a polygonal loft, with an occasional nonplanar bevel quad.
// Keep coplanar faces together and split the other quads as in the mesh.
export function railSTEP(rail,cfg,name){
 const model=new Model()
 const top=rail.flat.map(([x,y])=>vec(x,y,cfg.t)),bottom=rail.back.map(([x,y])=>vec(x,y,0))
 const orientation=top.reduce((s,p,i)=>s+p.x*top[(i+1)%top.length].y-p.y*top[(i+1)%top.length].x,0)
 if(orientation<0){top.reverse();bottom.reverse()}
 model.face(top,model.plane(top[0],vec(0,0,1)))
 model.face([...bottom].reverse(),model.plane(bottom[0],vec(0,0,-1)))
 for(let i=0;i<top.length;i++){
  const j=(i+1)%top.length,a=top[i],b=bottom[i],c=bottom[j],d=top[j]
  const n=delta(a,b).cross(delta(a,c)).normalize()
  if(abs(delta(a,d).dot(n))<1e-7)model.face([a,b,c,d],model.plane(a,n))
  else{
   model.face([a,b,c],model.plane(a,n))
   model.face([a,c,d],model.plane(a,delta(a,c).cross(delta(a,d))))
  }
 }
 return model.finish(name)
}
