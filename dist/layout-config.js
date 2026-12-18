// Every interactive route counts built courses, excluding the virtual apex.
import {dimensions,heightOf} from './precision.js'
import {phi} from './math.js'
export const sides=[8,10,12,14,16]
export const levels=Array.from({length:29},(_,i)=>i+3)
export const cuts={half:.5,drop:.6875}
export const kind=cut=>cut===.5?'Mitad':cut>.5?'Gota':'Corte bajo'
export function shell({base,height,gold,sky,w,t,n=16,active=7,cut=.54,braced=true,profile="compact",depth=10,neck=13,flare=.32}){
 if(!sides.includes(n)||!levels.includes(active))throw Error('Selecciona de 8 a 16 lados pares y de 3 a 31 niveles construidos.')
 if(!Number.isFinite(cut)||cut<.1||cut>.95)throw Error('El corte debe estar entre 0.10 y 0.95.')
 const top=Number(!!sky),m=active+top
 const D=base/dimensions({D:1,m,cut,top}).base
 const h=gold==='ver'?D*phi:gold&&gold!=='free'?D/phi:height
 const cfg={n,m,top,cut,D,H:h*m/active,t,w,twist:0,depth,neck,flare,radius:4,profile,braced}
 const dim=dimensions(cfg)
 if(!(D>=3000-1e-7&&D<=30000+1e-7))throw Error('Este perfil requiere un diámetro máximo de '+(D/1000).toFixed(3)+' m. Ajusta la base o la curva para quedar entre 3 y 30 m.')
 if(!(h/D>=.2-1e-9&&h/D<=1.7+1e-9))throw Error('Con este perfil, indica una altura entre '+(D*.2/1000).toFixed(3)+' y '+(D*1.7/1000).toFixed(3)+' m.')
 if(!(t>0&&w>0&&Number.isFinite(heightOf(cfg))))throw Error('Revisa la sección de los polines y la altura.')
 return {cfg,dim,h}
}
