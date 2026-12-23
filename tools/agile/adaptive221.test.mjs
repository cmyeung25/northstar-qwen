import assert from 'node:assert/strict'
import {budget,completedFields,infer} from './inference.mjs'
for(const route of [{reason:'repair'},{sprint:'ns21-cli-3-abcdef'}]){
 assert.equal(budget('dev',{},0,18,route).tokens,98304)
 assert.equal(budget('dev',{},1,18,route).tokens,131072)
}
const evidence=[{role:'dev',task:'cli',status:'length',tokens:65536}]
assert.equal(budget('dev',{},0,18,{task:'cli'},evidence).tokens,81920)
assert.equal(budget('dev',{},0,18,{task:'other'},evidence).tokens,65536)
assert(budget('dev','a'.repeat(210000),0,18,{reason:'repair'}).tokens<45000)
const raw='{"file0":"abc,def","file1":"unfinished'
assert.deepEqual(completedFields(raw),{file0:'abc,def'})
assert.deepEqual(completedFields('{"file0":"unfinished'),{})
let calls=0
const result=await infer('dev',{messages:[]},async b=>{
 if(!calls++)return {reason:'length',content:raw}
 assert.match(JSON.stringify(b.messages),/abc,def/)
 assert(!JSON.stringify(b.messages).includes('unfinished'))
 return {reason:'stop',content:'{"file0":"checked"}'}
},()=>{},[],{reason:'repair'})
assert.equal(result.result.file0,'checked')
console.log('PASS 22.1 role limits, adaptive task history, retry, context cap, complete-field reference')