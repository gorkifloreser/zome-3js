// Linear pin-jointed truss in 3D. Translation restrained at all base vertices.
// One common EA cancels for axial force comparisons. Never infer displacement
// or capacity from this normalization. Gravity loads use the current assumptions.
import {gravity} from './loads.js'

const stop=reason=>({ok:false,reason})
export function stressCases(s,data,action=1){
 const {book,mode,guard}=s, cfg=book.cfg
 if(s.unapplied||!book.valid||!guard.ok)return stop('Revisa las medidas, la geometría y el largo útil de la madera.')
 if((mode==='doors'&&s.doorCount)||mode==='tri'||!cfg.braced)return stop('La comparación requiere el zome triangulado íntegro. Los marcos, los vanos y los rombos requieren otro modelo de cargas.')
 if(!Number.isFinite(action)||action<0||action>100)return stop('Usa una fuerza total de prueba entre 0 y 100 kN.')
 const g=gravity(book,data)
 if(g.stability.braced>0)return stop('Se detectó un movimiento libre. No se publican fuerzas de este modelo.')
 const nodes=new Map(),k=id=>id==='CIMA'?0:Number(id.slice(1,3))
 for(const e of book.placements){nodes.set(e.from,e.a);nodes.set(e.to,e.p)}
 const free=[...nodes.keys()].filter(v=>k(v)<cfg.m).sort((x,y)=>k(x)-k(y))
 const index=new Map(free.map((v,i)=>[v,3*i]))
 const loaded=free.filter(v=>nodes.get(v).x>1e-6)
 if(!loaded.length)return stop('No hay nudos laterales libres para la comparación.')
 const N=3*free.length,w=6*cfg.n
 const F=new Float64Array(N),X=F.slice(),Y=F.slice()
 for(const name of free)F[index.get(name)+1]=-g.table[k(name)-cfg.top].dead
 for(const name of loaded){X[index.get(name)]=-action/loaded.length;Y[index.get(name)+1]=action/loaded.length}
 // Lower triangle K=Σ B'B/L. Sorting nodes by level bounds the bandwidth.
 const K=new Float64Array(N*w),bars=[]
 for(const e of book.placements){
  const d=e.p.clone().sub(e.a),L=d.length(),n=d.normalize().toArray()
  const v=[]
  for(const [name,sign] of [[e.from,-1],[e.to,1]]){
   if(!index.has(name))continue
   for(let j=0;j<3;j++)v.push([index.get(name)+j,sign*n[j]])
  }
  for(const [i,a] of v)for(const [j,b] of v)if(i>=j){
   if(i-j>=w)return stop('Ancho de matriz fuera de rango.')
   K[i*w+i-j]+=a*b/L
  }
  bars.push({id:e.id,from:e.from,to:e.to,v,L})
 }
 let high=0
 for(let i=0;i<N;i++)high=Math.max(high,K[i*w])
 // Banded Cholesky with a small-pivot check. Avoid normalizing a mechanism.
 for(let i=0;i<N;i++){
  const a=i*w,lo=Math.max(0,i-w+1)
  for(let j=lo;j<=i;j++){
   const b=j*w
   let z=K[a+i-j]
   for(let q=lo;q<j;q++)z-=K[a+i-q]*K[b+j-q]
   if(i===j){
    if(!Number.isFinite(z)||z<=high*1e-10)return stop('El sistema es singular o muy sensible. No se estiman fuerzas con este cálculo.')
    K[a]=Math.sqrt(z)
   }else K[a+i-j]=z/K[b]
  }
 }
 function solve(rhs){
  const x=rhs.slice()
  for(let i=0;i<N;i++){
   for(let j=Math.max(0,i-w+1);j<i;j++)x[i]-=K[i*w+i-j]*x[j]
   x[i]/=K[i*w]
  }
  for(let i=N-1;i>=0;i--){
   for(let j=i+1;j<Math.min(i+w,N);j++)x[i]-=K[j*w+j-i]*x[j]
   x[i]/=K[i*w]
  }
  const residual=rhs.slice()
  const axial=bars.map(({v,L})=>{
   let t=0
   for(const [i,a] of v)t+=x[i]*a
   t/=L
   for(const [i,a] of v)residual[i]-=a*t
   return t
  })
  const err=Math.max(...residual.map(Math.abs))
  const min=Math.min(...axial),max=Math.max(...axial)
  return {axial,err,compression:-min,tension:max,pressed:bars[axial.indexOf(min)].id,pulled:bars[axial.indexOf(max)].id}
 }
 const cases=[F,F.map(x=>2*x),F.map((x,i)=>x+X[i]),F.map((x,i)=>x+Y[i])].map(solve)
 // Cross-check the symmetric case against the independent sector equilibrium.
 const diff=Math.max(...book.placements.map((e,i)=>{
  const level=g.table[k(e.from)-cfg.top]
  const expected=k(e.from)===k(e.to)?level.hoop:-level.low[Number(e.code.endsWith('C'))]
  return Math.abs(cases[0].axial[i]-expected)
 }))
 if(!(diff<1e-5)||cases.some(x=>!(x.err<1e-9)))return stop('La respuesta es demasiado sensible o el equilibrio numérico no pasó el control. Se omiten las fuerzas.')
 return {ok:true,cases,diff,loaded:loaded.length,total:g.total,action,stages:g.stability.stages,
  labels:['Peso supuesto','Doble peso','Peso + empuje','Peso + tirón hacia arriba']}
}
export function stressCSV(s,run,data){
 if(!run.ok)throw Error(run.reason)
 return ['revision,barra,desde,hasta,peso_kN,doble_peso_kN,empuje_mas_peso_kN,tiron_mas_peso_kN,fuerza_adicional_total_kN,nudos_lado_X_positivo,madera_kg_m3,palma_kg_m2,muro_kg_m2,franjas,muro_independiente,signo,modelo',
 ...s.book.placements.map((e,i)=>[s.rev,e.id,e.from,e.to,...run.cases.map(x=>x.axial[i].toFixed(8)),run.action,run.loaded,data.density,data.palm,data.wall,data.rows,Number(data.separate),'positivo_traccion_negativo_compresion','ARTICULADO_BASE_FIJA_SIN_CAPACIDAD'].join(','))].join('\r\n')
}
