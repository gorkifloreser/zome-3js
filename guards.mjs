import {pieceBook,orderTypes,signature} from './dist/precision.js'
import {bulkStudy,zipStudy} from './dist/workshop.js'
import {woodGuard,plan,phi} from './dist/math.js'
import {example} from './dist/loads.js'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
for(let [D,n,m,top] of [[6000,16,10,0],[6000,16,10,1],[30000,16,10,0],[30000,32,20,0]]){
const cfg={braced:true,n,m,D,H:D*(1/phi)*m/(m-top),top,twist:0,cut:.625,t:38,w:89,depth:14,neck:20,radius:4,flare:.32,profile:'wide'}
let book=pieceBook(cfg),types=orderTypes(book),guard=woodGuard(types,D,3048,0,6),packing=plan(types,D,3048,6,0)
let s={book,guard,mode:'full',rev:signature(cfg),stock:3048,trim:0,kerf:6,packing}
console.log(s.rev,D,n,m,guard.ok,book.valid,guard.max,guard.qty,book.placements.length,book.sky?.clear)
assert(book.valid)
if(!guard.ok){assert.throws(()=>bulkStudy(s));assert.throws(()=>zipStudy(s,example));continue}
if(D===6000){
writeFileSync('/tmp/bulk'+top+'.zip',new Uint8Array(await bulkStudy(s).arrayBuffer()))
writeFileSync('/tmp/fiches'+top+'.zip',new Uint8Array(await zipStudy(s,example).arrayBuffer()))
}}
