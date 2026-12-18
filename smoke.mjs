import fs from 'node:fs'
let ids=[...fs.readFileSync('dist/index.html','utf8').matchAll(/id=([a-zA-Z]+)/g)].map(m=>m[1])
let items={},q=(key)=>{if(!ids.includes(key)&&!['aside','canvas','dialog'].includes(key))throw Error(key);return items[key]??={value:({section:38,thick:38,width:89,neck:20,depth:14,kerf:6,trim:0,joint:'wide',d:6000,e:0})[key]||0,style:{},parentElement:{},classList:{toggle(){}},getContext(){return null}}}
global.document={querySelector:s=>q(s.replace('#','')),getElementById:q}
global.ResizeObserver=class{observe(){}}
let src=fs.readFileSync('dist/studio.js','utf8').replace('function draw(){','function draw(){return;').replaceAll("from './","from 'file://"+process.cwd()+"/dist/")
src+='\nfor(let id of ["full","portals","north","south","west","showBars","showGap","sky","seeRim","seeNode","mount","next","before","after","endStage","peak","crown","detail","foot","bottom","tri","single","diamonds","triangulated","crown","isolate","opt"]){$(id).onclick();console.log(id,book.valid,$("barlen").textContent,geomOK,packing?.bins.length)}'
await import("data:text/javascript;base64,"+Buffer.from(src).toString("base64"))
