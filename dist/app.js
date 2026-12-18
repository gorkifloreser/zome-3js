import * as T from './three.js'
const $=s=>document.querySelector('#'+s),c=document.querySelector('canvas'),V=(...a)=>new T.Vector3(...a),pi=Math.PI,scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,150)
let joint=false,wide=false,yaw=.38,pitch=.36,zoom=1,span,target,rows,gl,ctx
if(c.getContext('webgl2',{alpha:true,antialias:true})){gl=new T.WebGLRenderer({canvas:c,alpha:true,antialias:true});gl.setPixelRatio(Math.min(2,devicePixelRatio))}else ctx=c.getContext('2d')
const light=new T.DirectionalLight(0xfff2df,2.05);light.position.set(4,7,3)
function add(g,color,pos,opacity=1){let m=new T.Mesh(g,new T.MeshStandardMaterial({color,side:T.DoubleSide,transparent:opacity<1,opacity,roughness:.86}));m.position.copy(pos);scene.add(m);return m}
function timber(a,b,w,h,col){
 let v=b.clone().sub(a),x=v.clone().normalize(),z=x.clone().cross(V(0,1,0)).normalize(),y=z.clone().cross(x)
 let m=add(new T.BoxGeometry(v.length(),h,w),col,a.clone().lerp(b,.5));m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
 let edges=new T.LineSegments(new T.EdgesGeometry(m.geometry),new T.LineBasicMaterial({color:0x613a1e,transparent:true,opacity:.42}));m.add(edges)
}
function build(){
 scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});scene.clear();scene.add(light,new T.HemisphereLight(0xfffaff,0xb7a38a,1.65))
 let n=+$('n').value,r=$('d').value/2,h=+$('h').value,w=wide?.089:.038,t=.089,l=n/2
 $('do').value=(2*r).toFixed(1)+' m';$('ho').value=h.toFixed(1)+' m';$('eo').value=$('e').value+' %'
 $('real').textContent='Supuesto · '+(wide?89:38)+' × 89 mm'
 $('mode').textContent=joint?'Probeta plana':n+' lados / '+l+' niveles'
 $('warn').textContent=joint?'Muestra ilustrativa sin capacidad de carga verificada.':'STL con barras superpuestas. Unifica los sólidos y revisa soportes en el laminador. CSV de ejes, sin cortes. Faltan nudos, arriostramiento y anclajes.'
 if(joint){
 let u=$('e').value/100
 target=V(0,0,0);span=.69
 for(let sign of [1,-1]){
 let m=add(piece(),sign===1?0xe5a455:0xf6cb96,V(0,0,-.019+sign*.18*u))
 if(sign===-1)m.rotation.z=pi
 m.add(new T.LineSegments(new T.EdgesGeometry(m.geometry,25),new T.LineBasicMaterial({color:0x6c3c18})))
 }
 $('tag').textContent='Empalme recto · Dos piezas iguales'
 }else{
 target=V(0,h*.46,0);span=Math.max(2*r,h*1.1)
 let extra=0,br=$('braces').checked;let point=(k,i)=>{let a=(2*i+k)*pi/n,R=r*Math.sin(pi*k/n);return V(R*Math.cos(a),h*(1-k/l),R*Math.sin(a))}
 rows=['tipo,nivel,indice,x1_m,y1_vertical_m,z1_m,x2_m,y2_vertical_m,z2_m,longitud_eje_m']
 function bar(a,b,type,k,i){timber(a,b,w,t,type==='Aro'?0x78c6be:type==='Base'?0xad6939:[0xe4ac6b,0xf0bc7b,0xcd8e51][(i+k)%3]);rows.push([type,k,i,...[...a,...b,a.distanceTo(b)].map(x=>x.toFixed(6))].join(','))}
 for(let k=1;k<=l;k++)for(let i=0;i<n;i++){
 let a=point(k,i),b=point(k-1,i),d=point(k-1,i+1),f=point(k,i+1)
 bar(a,b,'Diagonal',k,2*i);if(k>1)bar(a,d,'Diagonal',k,2*i+1)
 if(br&&k<l){bar(a,f,'Aro',k,i);extra+=a.distanceTo(f)};if(k===l)bar(a,f,'Base',k,i)
 if($('cover').checked){let wall=k===l;let g=new T.BufferGeometry().setFromPoints([a,b,d,a,d,f]);g.computeVertexNormals();add(g,wall?0xd9a278:(i%2?0xb68540:0xcfa45e),V(),.85)}
 }
 let L=point(1,0).distanceTo(point(0,0)),B=point(l,0).distanceTo(point(l,1))
 $('nums').innerHTML='<div><b>'+(n*r*r*Math.sin(2*pi/n)/2).toFixed(1)+' m²</b><small>Base poligonal</small></div><div><b>'+(rows.length-1)+'</b><small>Barras</small></div><div><b>'+((n*n-n)*L+n*B+extra).toFixed(1)+' m</b><small>Lineales</small></div>'
 $('length').textContent=(n*n-n)+' diagonales de '+L.toFixed(3)+' m y '+n+' barras de base de '+B.toFixed(3)+' m entre ejes.'+(br?' Aros en turquesa · '+extra.toFixed(2)+' m adicionales.':'')
 $('tag').textContent='Ø '+(r*2).toFixed(1)+' m   ×   '+h.toFixed(1)+' m'
 let grid=new T.GridHelper(6*r,60,0x7aa2ae,0x7394a3);grid.material.transparent=true;grid.material.opacity=.16;grid.position.y=-.065;scene.add(grid)
 let ring=add(new T.RingGeometry(r*1.086,r*1.09,128),0x93bdcb,V(0,-.055,0),.65);ring.rotation.x=-pi/2
 }
 balance();draw()
}
function balance(){
 $('stock').hidden=joint;$('ret').hidden=true
 let el=$('balance')
 if(joint){el.textContent='Dos retazos de 380 × 89 × 38 mm suman 2.570 L. Los dos ganchos conservan 2.029 L. Faltan por asignar 0.541 L entre recortes y viruta. El DXF es solo para estudio.';return}
 let L=+$('board').value,K=+$('kerf').value
 if(!Number.isFinite(L+K)||L<=0||K<=0){el.textContent='Introduce largo y ancho de corte positivos.';return}
 let bins=[],parts=[],total=0,cuts=0
 for(let len of rows.slice(1).map(x=>Math.round(1e6*Number(x.split(',').pop()))/1000).sort((a,b)=>b-a)){
 let i=bins.findIndex(v=>Math.abs(v-len)<1e-7||v>=len+K)
 if(i===-1){if(L<len||L<len+K&&L!==len){el.textContent='El largo no admite todas las piezas y sus cortes.';return}i=bins.push(L)-1;parts.push([])}
 parts[i].push(len);bins[i]-=len;total+=len
 if(bins[i]>1e-7){bins[i]-=K;cuts++}
 }
 let rest=bins.reduce((a,b)=>a+b,0)
 $('ret').hidden=false
 $('ret').onclick=()=>save('Sobrantes-teoricos-no-cortar.csv',['tablon,largo_mm,ejes_mm,corte_mm,sobrante_mm,destino',...bins.map((v,i)=>[i+1,L,parts[i].join(' + '),(L-v-parts[i].reduce((a,b)=>a+b,0)).toFixed(3),Math.max(0,v).toFixed(3),'pendiente'].join(','))].join('\n'))
 el.textContent='Simulación lineal por ejes, de mayor a menor. '+bins.length+' tablones · '+(total/1000).toFixed(3)+' m útiles · '+(cuts*K/1000).toFixed(3)+' m de corte · '+(rest/1000).toFixed(3)+' m sin asignar. Sin rebajes ni saneado. No es una lista de compra.'
}
function draw(){
 let W=c.clientWidth,H=c.clientHeight,A=W/H,s=span/zoom*Math.max(.69,.61/A)
 Object.assign(cam,{left:-s*A,right:s*A,top:s,bottom:-s})
 cam.position.copy(target).addScaledVector(V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)),35)
 cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 if(gl){gl.setSize(W,H,false);gl.render(scene,cam);return}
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
function reset(){yaw=joint?.8:.38;pitch=joint?.55:.36;zoom=1;$('view').selectedIndex=0;draw()}
function switchMode(j){joint=j;for(let id of ['geom','stats'])$(id).hidden=j;for(let id of ['lab','exp'])$(id).hidden=!j;$('head').textContent=j?'Empalme de gancho':'Geometría del zome';$('full').classList.toggle('on',!j);$('detail').classList.toggle('on',j);build();reset()}
$('full').onclick=()=>switchMode(false);$('detail').onclick=()=>switchMode(true)
for(let id of ['d','h','e','n','cover','braces'])$(id).oninput=build

$('view').onchange=()=>{let i=$('view').selectedIndex;reset();$('view').selectedIndex=i;if(i){yaw=0;pitch=i===1?pi/2-.0001:0;draw()}}
let prev;c.onpointerdown=e=>{prev=e;c.setPointerCapture(e.pointerId)};c.onpointermove=e=>{if(!prev)return;yaw-=(e.clientX-prev.clientX)*.009;pitch=Math.max(-1.56,Math.min(1.57,pitch+(e.clientY-prev.clientY)*.008));prev=e;draw()};c.onlostpointercapture=()=>prev=null
function scale(f){zoom=Math.max(.45,Math.min(4,zoom*f));draw()}
c.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0015))};$('plus').onclick=()=>scale(1.2);$('minus').onclick=()=>scale(1/1.2);$('home').onclick=reset
$('csv').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));a.download='Zome-ejes-no-cortar.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
$('guide').onclick=$('test').onclick=()=>document.querySelector('dialog').showModal();$('close').onclick=()=>document.querySelector('dialog').close()

function profile(){
 let pts=[[-300,44.5],[80,44.5],[80,-14],[0,-14],[0,14],[-80,14],[-80,-44.5],[-300,-44.5]],out=[]
 pts.forEach(([x,y],i)=>{
 if(i<2||i>5){out.push([x,y]);return}
 let dir=j=>pts[j].map((v,k)=>Math.sign(v-pts[i][k]))
 let [a,b]=dir(i-1),[d,e]=dir(i+1)
 for(let j=0;j<=24;j++){
 let t=j*pi/48,h=6*(1-Math.sin(t)),g=6*(1-Math.cos(t))
 out.push([x+a*h+d*g,y+b*h+e*g])
 }
 });return out
}
function piece(){return new T.ExtrudeGeometry(new T.Shape(profile().map(([x,y])=>new T.Vector2(x/1000,y/1000))),{depth:.038,bevelEnabled:false})}
function save(name,body){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'application/octet-stream'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('sample').onclick=()=>{
 let d=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES',0,'LWPOLYLINE',100,'AcDbEntity',8,'0',100,'AcDbPolyline',90,profile().length,70,1]
 for(let [x,y] of profile())d.push(10,(x+300).toFixed(5),20,(y+44.5).toFixed(5))
 d.push(0,'ENDSEC',0,'EOF','');save('Gancho-2x4-prueba-mm.dxf',d.join('\r\n'))
}
function stl(all){
 let out=['solid Zome'],str=v=>v.toArray().map(a=>a.toFixed(6)).join(' ')
 function write(g,m){
 let pos=g.attributes.position,idx=g.index
 for(let i=0;i<(idx?.count||pos.count);i+=3){
 let [a,b,c]=[0,1,2].map(j=>V().fromBufferAttribute(pos,idx?idx.getX(i+j):i+j).applyMatrix4(m))
 let n=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
 out.push('facet normal '+str(n),'outer loop',...[a,b,c].map(v=>'vertex '+str(v)),'endloop','endfacet')
 }}
 if(all){scene.updateMatrixWorld();for(let m of scene.children)if(m.isMesh&&m.geometry.type==='BoxGeometry')write(m.geometry,new T.Matrix4().makeRotationX(pi/2).multiply(new T.Matrix4().makeScale(20,20,20)).multiply(m.matrixWorld))}
 else write(piece(),new T.Matrix4().makeScale(1000,1000,1000))
 out.push('endsolid Zome');save(all?'Zome-1-50-ejes.stl':'Gancho-2x4-prueba-mm.stl',out.join('\n'))
}
$('stl').onclick=()=>stl(false);$('model').onclick=()=>stl(true)
$('board').oninput=$('kerf').oninput=balance;build();new ResizeObserver(draw).observe(c)
