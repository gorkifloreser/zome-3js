import {pieceBook,matrixFor,signature} from './dist/precision.js'
import {phi} from './dist/math.js'
const [D=3400,n=16,m=8,top=1,degrees=6,t=38,cut=.625,height=D*(1/phi)]=process.argv.slice(2).map(Number)
const c={braced:true,n,m,D,H:height*m/(m-top),top,twist:degrees*Math.PI/180,cut,t,w:89,depth:14,neck:20,radius:4,flare:.32,profile:'wide'}
const book=pieceBook(c)
console.error(signature(c),book.valid,book.check.holes)
console.log(JSON.stringify({id:signature(c),n,series:book.bars.map(b=>({code:b.code,arr:b.surface.arr,frame:matrixFor(b,book.cfg,0).toArray()}))}))
