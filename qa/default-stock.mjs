import assert from 'node:assert/strict'
import {defaultStock,defaults} from '../dist/cam-core.js'
import {shell} from '../dist/layout-config.js'
import {pieceBook} from '../dist/precision.js'
import {accessTotals} from '../dist/production.js'
import {inspect} from '../dist/cam-report.js'
import {testSaddle} from '../dist/saddle.js'
import {pairOptions} from '../dist/common-axis.js'
import {entrySpec,frameStudy,windowDefaults} from '../dist/frances.js'
const [sku,,w,t,stock]=defaultStock
assert.deepEqual([sku,w,t,stock],['105038',90,39,3055])
const book=pieceBook(shell({w,t,base:5000,n:16,active:7,cut:.54,sky:true,braced:true,height:2000,gold:'free'}).cfg)
assert(book.valid)
const pair=pairOptions(book).find(p=>p.id==='N08-01')
const trial=testSaddle(defaults,w,t,{cross:pair.angle})
assert(trial.checks.every(x=>x.ok)&&trial.history.at(-1).verified)
assert.equal(trial.par.t-trial.par.h-trial.par.seat,26.4)
const access=accessTotals(book.bars.map(b=>inspect({book,stock,bedMM:1450},b,defaults,false)))
assert.equal(access.one,0)
assert.equal(access.two,0)
const door=frameStudy(book,[{...entrySpec(true,0),levels:4,bays:1}],windowDefaults)
const win=frameStudy(book,[],{...windowDefaults,dirs:[1],levels:2})
for(const v of [door,win]){
 assert(!v.complete)
 assert(v.conflicts.some(x=>x.includes('contacto insuficiente')&&x.includes('mm')))
}
console.log({sku,access,trial:trial.history.at(-1),contact:[door.conflicts[0],win.conflicts[0]]})
