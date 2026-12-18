import {pieceBook} from './dist/precision.js'
import {doors,crossings} from './dist/portals.js'
import assert from 'node:assert/strict'
for(let top of [0,1]){
 const b=pieceBook({n:16,D:6000,m:10,H:6000*.618034*10/(10-top),top,w:89,t:38,braced:true,neck:20,depth:14,flare:.32,radius:4,twist:0,cut:.625})
 for(let num=1;num<=4;num++){
  const p=doors(b,[0,1,2,3].slice(0,num).map(dir=>({dir,width:945,height:2165})),0),hit=crossings(b,p)
  assert(p.every(d=>d.hits.some(h=>h.startsWith('BASE'))))
  assert(p.every(d=>d.hits.length===p[0].hits.length));assert.equal(hit.size,num*p[0].hits.length)
  console.log(top,num,hit.size)
 }
}
