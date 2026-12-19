import {pieceBook} from './precision.js'
import {survey} from './hub.js'
import {barAudit,hubAudit} from './hub-sim.js'
onmessage=({data:{cfg,p,cam,k,res}})=>{
 try{
  const book=pieceBook(cfg),all=survey(book,p)
  const levels=all.cases.filter(x=>k==null||x.k===k)
  const bars=barAudit(book,all,cam).filter(x=>k==null||x.k===k||x.j===k)
  postMessage({bars,count:levels.length})
  for(const r of levels){
   try{postMessage({result:hubAudit(r,cam,res)})}
   catch(err){postMessage({result:{level:r.k,reason:err.message,arms:[]}})}
  }
  postMessage({done:true})
 }catch(e){postMessage({error:e.message})}
}
