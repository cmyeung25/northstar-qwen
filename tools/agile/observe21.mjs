import {appendFileSync} from 'node:fs'
const f=globalThis.fetch
globalThis.fetch=async (...a)=>{
const {messages,model,tools,reasoning_effort}=JSON.parse(a[1].body)
const log=x=>appendFileSync('trace.jsonl',JSON.stringify({id:process.env.TESTID,...x})+'\n')
log({url:String(a[0]),messages,model,tools,reasoning_effort})
const r=await f(...a)
let j
try{j=await r.clone().json()}catch{j={}}
log({status:r.status,error:j?.error,usage:j?.usage,calls:j?.choices?.[0]?.message?.tool_calls,finish:j?.choices?.[0]?.finish_reason,invalidBody:!j?.choices?.[0]?.message&&!j?.error})
return r
}
