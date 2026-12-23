import test from 'node:test'
import assert from 'node:assert/strict'
import {qaPolicy,decodeQA,recover} from './acceptance.mjs'
import {transport} from './qa-transport.mjs'
const answer={pass:false,findings:['synthetic failure'],target:'unknown',repair:'inspect'}
const reply=(finish_reason,content)=>({choices:[{finish_reason,message:{content}}]})
test('truncation and invalid JSON cannot pass; retry preserves failing verdict',async()=>{
 const limits=[]
 const result=await recover('deep',async i=>{
  const k=i?'deep-retry-'+i:'deep'
  const p=qaPolicy(k)
  limits.push(p.max_tokens)
  assert.equal(p.response_format.json_schema.strict,true)
  return decodeQA(k,reply(i?'stop':'length',i===1?'{':JSON.stringify(answer)))
 })
 assert.deepEqual(result,answer)
 assert.deepEqual(limits,[8192,12288,16384])
 assert.equal(qaPolicy('plan').max_tokens,4096)
})
test('invalid targets and missing completions fail closed',async()=>{
 assert.throws(()=>decodeQA('deep',reply('stop',JSON.stringify({...answer,target:'../x'}))))
 await assert.rejects(recover('deep',async()=>decodeQA('deep',{})),/three attempts/)
})
test('transport accepts an extended deadline without changing default',async()=>{
 const limits=[]
 const call=async(r,b,t)=>{limits.push(t);return {status:200,raw:'{}'}}
 await transport('a',()=>{},{call})
 await transport('a',()=>{},{call,deadline:2048000})
 assert.deepEqual(limits,[1200000,2048000])
})