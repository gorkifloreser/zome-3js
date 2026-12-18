import * as T from './three.js'
const {min,tan,cos,sin,PI}=Math,P=(...args)=>new T.Vector2(...args)
// Tangent lines and true arcs. A bulge belongs to the segment following its point.
// CAD retains the arcs. Triangulation samples them for the 3D study only.
export function keyPath(L,{neck,depth,radius=4,flare=.32},steps=12){
 const mid=L/2,b=neck/2,c=b+depth*flare
 const controls=[[0,0],[mid-b,0],[mid-c,depth],[mid+c,depth],[mid+b,0],[L,0]].map(x=>P(...x))
 let arcs=[],line=[P()],cad=[[0,0,0]],minR=Infinity
 for(let i=1;i<5;i++){
  const v=controls[i],a=controls[i-1].clone().sub(v),b=controls[i+1].clone().sub(v)
  const angle=a.angleTo(b),d=min(.475*min(a.length(),b.length()),radius/tan(angle/2)),r=d*tan(angle/2)
  minR=min(minR,r)
  a.normalize();b.normalize()
  const center=v.clone().addScaledVector(a.clone().add(b).normalize(),r/sin(angle/2))
  const first=v.clone().addScaledVector(a,d),last=v.clone().addScaledVector(b,d)
  const start=first.clone().sub(center).angle(),turn=-Math.sign(a.cross(b))*(PI-angle)
  for(let j=0;j<=steps;j++)line.push(center.clone().addScaledVector(P(cos(start+turn*j/steps),sin(start+turn*j/steps)),r))
  arcs.push({center,r,start,turn})
  cad.push([...first,tan(turn/4)],[...last,0])
 }
 line.push(P(L,0));cad.push([L,0,0])
 const throat=L-2*(arcs[0].center.x+arcs[0].r),head=L-2*(arcs[1].center.x-arcs[1].r)
 return {cad,line,arcs,minR,throat,head,shoulder:cad[1][0],undercut:(head-throat)/2}
}
