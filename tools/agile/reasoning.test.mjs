import assert from 'node:assert/strict'
import {policy,metrics} from './reasoning.mjs'
import {infer} from './inference.mjs'
for(const role of ['chief','lead','review'])assert.equal(policy(role).effort,'xhigh')
for(const role of ['ba','designer','dev','qa'])assert.equal(policy(role).effort,'high')
for(const input of [{files:{a:1,b:2}},{acceptance:['loan amortization']},{checks:[{ok:false}]},{bug:{}}])assert.equal(policy('dev',input).effort,'xhigh')
assert(policy('dev',{bug:{}},1).diagnose)
assert(policy('dev',{bug:{}},2).split)
const body={reasoning_effort:'high',messages:[{content:'Schema {}'}],response_format:{json_schema:{schema:{properties:{file0:{}}}}}}
const calls=[],rows=[]
const send=async b=>{
 calls.push(b.reasoning_effort)
 return calls.length===1?{reason:'length'}:{reason:'stop',content:JSON.stringify({report:'ok',file0:'code',usageGuide:'test'})}
}
await infer('dev',body,send,e=>rows.push(e),[])
assert.deepEqual(calls,['high','xhigh'])
const split=await infer('dev',body,send,e=>rows.push(e),[],{split:true})
assert.equal(split.result.file0,'code\ncode')
assert.deepEqual(calls.slice(2),['xhigh','xhigh'])
assert(rows.every(r=>['high','xhigh'].includes(r.effort)))
const dev={phase:'dev',answer:{effort:'high'}}
const qa={phase:'qa',stamp:'abc',checks:[{ok:true}],answer:{result:{verdict:'PASS'}}}
const review={...qa,phase:'review'}
const fix={phase:'dev',answer:{effort:'xhigh'}}
const v=metrics([{effort:'high',status:'stop',ms:2400,usage:{prompt_tokens:20,completion_tokens:10}}],[[dev,qa,review],[dev,{...qa,checks:[{ok:false}]},fix,qa,review],[dev,qa]].map(history=>({status:history.length===2?'building':'accepted',tasks:[{history}]})))
assert.equal(v.high.firstPassRate,0.5)
assert.equal(v.high.output,10)
assert.equal(v.high.avgSeconds,2)
assert.equal(v.xhigh.repairs,1)
assert.equal(v.mixed.accepted,1)
assert.equal(v.high.sprintRate,1)
console.log('PASS Phase 17 effort routing, retry promotion, forced decomposition, evidence-based quality metrics')
