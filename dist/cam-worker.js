import {jobBook} from './production.js'
import {pieceBook} from './precision.js'
import {suggest} from './cam-design.js'
import {inspect} from './cam-report.js'
onmessage=e=>{
 const {kind,cfg,params,o,stock,bedMM,code}=e.data
 try{
  if(kind==='search'){
   const gen=suggest(params)
   let r
   do{r=gen.next()}while(!r.done)
   postMessage({choices:r.value})
  }else{
   const book=jobBook(pieceBook(cfg),e.data.layout),s={book,stock,bedMM}
   for(const b of book.bars)if(!code||b.code===code){
    postMessage({result:inspect(s,b,o,kind!=='check',!!code)})
   }
  }
  postMessage({done:true})
 }catch(err){postMessage({error:err.message})}
}
