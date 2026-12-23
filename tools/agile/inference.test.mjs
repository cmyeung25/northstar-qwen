import assert from 'node:assert/strict'
import {budget,infer,looping} from './inference.mjs'
const make=(fields=['report','file0','usageGuide'])=>({messages:[{role:'system',content:'Schema {}'}],response_format:{json_schema:{schema:{properties:Object.fromEntries(fields.map(k=>[k,{}]))}}}})
for(const [role,k] of Object.entries({ba:16,designer:24,chief:32,dev:64,qa:32,review:32,lead:32})){
  assert.equal(budget(role,{},0).tokens,k*1024)
  assert.equal(budget(role,{},1).tokens,k*2048)
}
assert(budget('dev',{},0,9).seconds>budget('dev',{},0,20).seconds)
assert(budget('dev','x'.repeat(220000),1).tokens<65536)
assert.throws(()=>budget('qa','界'.repeat(90000)))
assert(looping('repeated phrase '.repeat(200)))
assert(!looping('short text'))
const ok=file0=>({reason:'stop',content:JSON.stringify({report:'ok',file0,usageGuide:'run'}),usage:{completion_tokens:15}})
const cut={reason:'length',content:'partial'}
let events=[]
function simulate(role,queue,body=make()){
 return infer(role,body,async()=>queue.shift(),e=>events.push(e),[])
}
const a=await simulate('dev',[cut,ok('done')])
assert.equal(a.result.file0,'done')
assert.deepEqual(events.map(e=>e.tokens),[65536,65536,131072,131072])
assert(!JSON.stringify(events).includes('partial'))
assert.equal((await simulate('qa',[{reason:'loop'},ok('done')])).result.report,'ok')
await assert.rejects(simulate('review',[cut,cut]),/bounded/)
await assert.rejects(simulate('dev',[cut,cut,ok('first'),cut,cut]),/split/)
const b=await simulate('dev',[cut,cut,ok('function f(){}'),ok('export {f}')])
assert.equal(b.result.file0,'function f(){}\nexport {f}')
const multi=await simulate('dev',[cut,cut,ok('A'),{reason:'stop',content:JSON.stringify({report:'ok',file1:'B',usageGuide:'run'})}],make(['file0','file1']))
assert.equal(multi.result.file1,'B')
await assert.rejects(infer('qa',make(),async()=>{throw new DOMException('timeout','AbortError')},()=>{},[]),/timeout/)
console.log('PASS Phase 16 role budgets, adaptive timeout, context, telemetry, loops, truncation, splits and failure isolation')
