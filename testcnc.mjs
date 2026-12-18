import {pieceBook} from './dist/precision.js'
import {machines,screen,machineStats} from './dist/cnc.js'
import {phi} from './dist/math.js'
import assert from 'node:assert/strict'
for(let top of [0,1])for(let t of [38,89]){
 const b=pieceBook({n:16,D:6000,m:10,H:6000/phi*10/(10-top),top,w:89,t,braced:true,neck:20,depth:14,flare:.32,radius:4,twist:0,cut:.625})
 const mp={...machines[0],diameter:6,flute:60,margin:20,fixture:15}
 let rows=screen(b,mp),s=machineStats(rows)
 assert.equal(s.ends,b.bars.length*2)
 assert(screen(b,{...mp,diameter:12}).every(p=>p.fail.includes('radio sin margen')))
 console.log(top,t,s,rows.filter(p=>p.fail.length).slice(0,3).map(r=>[r.id,r.reason]))
}
