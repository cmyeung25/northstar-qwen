import assert from 'node:assert/strict'
import {resolve} from './context.mjs'
const a={id:'alpha',state:'idle',selected:1,confirmed:1,completed:1,updated:1}
const b={...a,id:'beta',confirmed:2,completed:2,updated:2,selected:2}
const demo={...b,id:'demo',demo:true,confirmed:0}
const changed={...b,id:'changed',changed:true}
const paused={...a,state:'paused'}
const busy={...b,state:'running'}
assert.equal(resolve('auto',[a,b,demo,changed]),'beta')
assert.equal(resolve('qa',[a,b,demo]),'beta')
assert.equal(resolve('resume',[paused,b]),'alpha')
assert.equal(resolve('review',[{...a,done:true},{...b,done:true}]),'beta')
assert.equal(resolve('stop',[a,busy]),'beta')
assert.equal(resolve('fix',[{...a,failed:true},b]),'alpha')
assert.throws(()=>resolve('fix',[{...a,failed:true},{...b,failed:true}]),/Ambiguous/)
assert.throws(()=>resolve('auto',[busy,a]),/active/)
assert.throws(()=>resolve('auto',[a,{...b,confirmed:1}]),/Ambiguous/)
for(const op of ['auto','stop','resume','review','qa','fix'])assert.throws(()=>resolve(op,[]),/No eligible/)
assert.throws(()=>resolve('auto',[changed,demo,{...a,done:true}]))
console.log('PASS routing: confirmed, changed, demo, live, pause, current QA, review, fix, ambiguity, empty')
