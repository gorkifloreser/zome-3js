import * as T from './three.js'
import {dimensions,pieceBook,orderTypes,network} from './precision.js'
import {jointBounds} from './bounds.js'
import {plan,phi} from './math.js'
import {tools,F} from './cam-core.js'
import {shell} from './layout-config.js'
import {frameStudy,openingBudget} from './frances.js'
// No trial can silently change the number of sides, courses, aperture
// selection or profile. Size alternatives require explicit apply.
import {metrics} from './manufacture.js'
export function* suggest(input){
 const {stock,kerf,trim,bed,base,doors=[],windows={dirs:[]},turn=0,cam,price}=input
 const choices=[],reasons=new Set()
 shell(input)
 // Search the measured envelope of the full job including ends and
 // the opening graph. The base chord alone misses wide upper rings.
 const scales=[1,.98,1.015],tested=new Set()
 const apertureBound=1000/(base*Math.sin(Math.PI/input.n))
 if(apertureBound<.98)scales.push(apertureBound*.965,apertureBound*.93)
 let pass=0,fail=Infinity
 for(let iter=0;iter<10&&scales.length;iter++){
  const scale=scales.shift()
  if(tested.has(scale.toFixed(6)))continue
  tested.add(scale.toFixed(6))
  let cfg,dim,h
  try{({cfg,dim,h}=shell({...input,base:base*scale}))}catch{continue}
  const net=network({...cfg,gain:dim.gain})
  if(!jointBounds({...net,cfg}).ok)continue
  const book=pieceBook(cfg)
  if(!book.valid||!jointBounds(book).ok)continue
  const v=doors.length||windows.dirs.length?frameStudy(book,doors,windows,turn,cam):null
  if(v&&!v.complete){reasons.add(v.conflicts[0]);continue}
  const r=metrics(book,v,stock,kerf,trim,bed,cam,price)
  if(r.blocked&&!r.max)continue
  if(r.nOver)fail=Math.min(fail,scale)
  else if(r.filing&&scale<=1)pass=Math.max(pass,scale)
  if(scale<=1&&r.nOver&&pass===0){
   const step=scale*(1000-Math.min(8,(r.max-1000)*.05))/r.max
   if(step<scale-1e-6&&!tested.has(step.toFixed(6)))scales.push(step)
  }
  if(fail<=1&&pass&&fail-pass>.001&&scales.length===0)scales.push((pass+fail)*.5)
  if(r.blocked){reasons.add(r.problems[0]);continue}
  const {min,max,boards,score,eff,qty,total,filing,tech,log,nPass,nOver,ear}=r
  choices.push({original:scale===1,problems:r.problems,longest:r.longest,cfg,base:dim.base,height:h,sky:book.sky?.clear,boards,score,tech,log,filing,nOver,ear,nPass,total,eff,max,min,tail:r.p.tail,qty,cutLoss:r.p.kerf,junctions:v?.audit.shared||0,scale})
  yield null
 }
 // Independent, opt-in comparison only. Reduce the maximum ring flare;
 // the original result is never overwritten or applied automatically.
 if(input.compareCurve&&input.cut>.54&&apertureBound>=1&&choices.some(x=>x.original&&x.nOver)){
  for(const [cut,scale] of [[.55,1],[.54,1],[.54,.999]]){
   if(cut>=input.cut)continue
   const trial={...input,cut,base:base*scale,compareCurve:false}
   let cfg,dim,h
   try{({cfg,dim,h}=shell(trial))}catch{continue}
   const book=pieceBook(cfg)
   if(!book.valid||!jointBounds(book).ok)continue
   const v=doors.length||windows.dirs.length?frameStudy(book,doors,windows,turn,cam):null
   if(v&&!v.complete)continue
   const r=metrics(book,v,stock,kerf,trim,bed,cam,price)
   if(!r.filing)continue
   const {min,max,boards,score,eff,qty,total,filing,tech,log,nPass,nOver,ear}=r
   choices.push({original:false,newCurve:true,problems:r.problems,longest:r.longest,cfg,base:dim.base,height:h,sky:book.sky?.clear,boards,score,tech,log,filing,nOver,ear,nPass,total,eff,max,min,tail:r.p.tail,qty,cutLoss:r.p.kerf,junctions:v?.audit.shared||0,scale})
   yield null
  }
 }
 if(!choices.length&&reasons.size)throw Error([...reasons][0]+' No cambié los parámetros. Ajusta el vano o el material.')
 return choices.sort((a,b)=>Number(b.filing)-Number(a.filing)||Number(a.max>999.6)-Number(b.max>999.6)||Math.abs(a.scale-1)-Math.abs(b.scale-1)||Number(b.original)-Number(a.original)||Math.abs(a.cfg.cut-input.cut)-Math.abs(b.cfg.cut-input.cut)||b.score-a.score||a.boards-b.boards||a.qty-b.qty)
}
const font={
 '0':'02680','1':'174','2':'02867','3':'0286 35','4':'035 28','5':'203586','6':'2036853','7':'026','8':'02680 35','9':'853021',
 A:'6128 35',B:'06854210 35',C:'2068',D:'06158',E:'2068 35',F:'206 35',G:'206854',H:'06 28 35',I:'02 17 68',J:'2873',K:'06 23 38',L:'068',M:'60428',N:'6082',O:'02860',P:'60253',Q:'02860 48',R:'60253 48',S:'203586',T:'02 17',U:'0682',V:'072',W:'06482',X:'08 26',Y:'042 47',Z:'0268','-':'35','>':'05 65','<':'23 83','^':'315 17'
}
Object.assign(font,{'0':'02860','1':'317 68','2':'025368','3':'02586 35','4':'035 28','9':'853025','8':'02860 35',A:'618 35',B:'6015486 35',D:'6015876'})
export function engrave(p,b,w){
 const left=b.start.maxX-b.start.minX+18,right=b.span-(b.finish.maxX-b.finish.minX)-18
 const text='<'+p.from+'  '+p.id+'  '+p.to+'>',size=Math.min(5,(right-left)/(text.length*1.4))
 if(size<3||left>b.span/2-16||right<b.span/2+16)return []
 const paths=[],mark=(s,y)=>{
  const x=(left+right-s.length*1.4*size)/2
  ;[...s].forEach((c,i)=>{
   for(const group of (font[c]||'').split(' '))if(group)paths.push([...group].map(j=>[x+(i*1.4+j%3/2)*size,y+(1-Math.floor(j/3)/2)*size]))
  })
 }
 mark(text,w*.52);mark('^ A  '+(b.a.k===b.b.k?'ARO':'< ALTO   BAJO >'),w*.31)
 for(const x of [b.span/2-12,b.span/2+12])paths.push([[x-2,w*.76],[x,w*.76+2],[x+2,w*.76]])
 return paths
}
export function neighbors(book,p){
 return [p.from,p.to].map(k=>book.placements.filter(q=>q.id!==p.id&&(q.from===k||q.to===k)).map(q=>q.id).join(' '))
}
export function coupon(o,w,t){
 const h=o.tail,m=h-.6,a=Math.tan(14*Math.PI/180),L=90,C=w/2,half=o.root/2,g=half+o.gap
 const female=[[0,0],[w,0],[w,t],[C+g,t],[C+g+h*a,t-h],[C-g-h*a,t-h],[C-g,t],[0,t]]
 const male=[[0,0],[w,0],[w,t-m],[C+half,t-m],[C+half+m*a,t],[C-half-m*a,t],[C-half,t-m],[0,t-m]]
 const errors=[]
 if(h>12.7||m<=0||t-h<12)errors.push('Profundidad o fondo fuera de rango')
 if(o.root<12||C-g-h*a<12)errors.push('Cuello o pared lateral menor de 12 mm')
 if(g+h*a<6.35)errors.push('Ancho inferior menor que Ø12.7 mm')
 const mesh=pts=>new T.ExtrudeGeometry(new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y))),{depth:L,bevelEnabled:false}).applyMatrix4(new T.Matrix4().makeBasis(new T.Vector3(0,1,0),new T.Vector3(0,0,1),new T.Vector3(1,0,0)))
 return {male:mesh(male),female:mesh(female),malePts:male,femalePts:female,h,m,L,C,half,g,w,t,a,errors}
}
