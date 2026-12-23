import assert from 'node:assert/strict'
import {mousePacket,layout} from './terminal-ui.mjs'
import {render} from './workbench.mjs'
const x={g:{sprints:[],events:[],decisions:{}},q:{mode:'auto'},state:'paused',pending:[['example',{question:'Pick',choices:{retry:'Retry',hold:'Hold'}}]],id:'demo',step:'test'}
for(const width of [52,80,120]){
 for(let page=0;page<8;page++){
  const ui={}
  render({...x,ui},page,width,24,true)
  assert.equal(ui.out.split('\n').length,23)
  assert.equal(ui.hits.filter(h=>/^[1-8]$/.test(h.key)).length,8)
  assert(ui.hits.every(h=>h.y<24&&h.end<=width))
  if(page===2)assert(ui.hits.some(h=>h.key==='choice:hold'))
  if(page===5)assert(ui.hits.some(h=>h.key==='m'))
 }
}
const ui={confirm:{label:'resume'}}
render({...x,ui},0,80,24,true)
assert.deepEqual(ui.hits.map(h=>h.key),['escape','y'])
assert.equal(mousePacket(65,1,2).wheel,1)
assert.equal(mousePacket(64,1,2).wheel,-1)
assert.equal(mousePacket(2,3,5),undefined)
const a=layout([['title'],...Array.from({length:50},(_,i)=>['row '+i,37])],0,80,24,{offset:3})
assert(a.out.includes('row 3')&&!a.out.includes('row 0'))
console.log('PASS mouse tabs, wheel, resize, confirmation and decision targets')