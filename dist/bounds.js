// Farthest projection of the tab, including interior extrema on each true
// circular fillet. Straight leads up to the outside of the stock are excluded.
import {keyPath,activeNodes} from './precision.js'
const {cos,sin,abs,min,max,atan2,PI}=Math,turn=2*PI
function extent(key,A,B,origin=0){
 let far=0
 for(const [x,y] of key.cad.slice(1,-1))far=max(far,abs(A*x+B*y-origin))
 for(const arc of key.arcs)for(const t of [atan2(B,A),atan2(B,A)+PI]){
  const sweep=((t-arc.start)*Math.sign(arc.turn)+2*turn)%turn
  if(sweep<=abs(arc.turn)+1e-10)far=max(far,abs(A*(arc.center.x+arc.r*cos(t))+B*(arc.center.y+arc.r*sin(t))-origin))
 }
 return far
}
export function jointBounds(book,cfg=book.cfg){
 let margin=Infinity,at='',why=''
 function check(x,id,cause){if(x<margin){margin=x;at=id;why=cause}}
 for(const node of activeNodes(book)){
  for(const [i,s] of node.seams.entries()){
   const id='N'+node.k+' · '+s.a+' / '+s.b
   if(!(cfg.neck>0&&cfg.depth>0&&cfg.flare>=0&&cfg.neck<s.L))return {ok:false,margin:(s.L-cfg.neck)/2,at:id,why:'El cuello no deja hombro en la junta'}
   const key=cfg===book.cfg&&s.key?s.key:keyPath(s.L,cfg,1)
   check(key.shoulder,id,'Hombro agotado')
   check(key.throat/2,id,'La raíz se cruza')
   check(s.L/2-extent(key,1,0,s.L/2),id,'La cabeza rebasa el tramo disponible')
   for(let side of [1,-1]){
    const p=node.arms[(i+(side===1?0:1))%node.arms.length],c=cos(p.roll)
    const far=extent(key,side*sin(s.angle/2),cos(s.angle/2))
    check((cfg.w/2-(far+cfg.t*abs(sin(p.roll))/2)/c),id,'El perfil sale del canto al recorrer el espesor')
   }
  }
 }
 return {ok:margin>1e-7,margin,at,why}
}
export function boundary(book,key,limit){
 // Largest value at 0.1 mm in the connected interval of valid widths/heights.
 const c=book.cfg
 let lo=1,hi=Math.floor(limit*10)
 const valid=n=>jointBounds(book,{...c,[key]:n/10}).ok
 if(!valid(lo))return 0
 while(lo<hi){
  const mid=Math.ceil((lo+hi)/2)
  if(valid(mid))lo=mid
  else hi=mid-1
 }
 return lo/10
}
