import {pieceBook} from './dist/precision.js'
import {tabletop} from './dist/tabletop.js'
import {stlFrom} from './dist/workshop.js'
import {phi} from './dist/math.js'
import {writeFileSync} from 'node:fs'
for(let [D,m,top,spin] of [[3400,8,1,6],[6000,10,0,0],[6000,10,1,0]]){
 const b=pieceBook({n:16,D,m,H:D*(1/phi)*m/(m-top),top,w:89,t:38,braced:true,neck:20,depth:14,flare:.32,radius:4,twist:spin*Math.PI/180,cut:.625})
 for(let gap of [.10,.15,.20,.30]){
 const t=tabletop(b,gap)
 console.log(D,m,top,gap,t.ok,t.lock?.toFixed(3),t.scale)
 if(t.rails&&gap===.15){
  writeFileSync('/tmp/tri'+D+'.stl',stlFrom(t.rails))
  writeFileSync('/tmp/tri'+D+'.json',JSON.stringify(t.rails.map(r=>r.shape.map(p=>p.toArray().map(w=>w/t.scale)))))
 }
 }
}
