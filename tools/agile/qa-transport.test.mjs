import assert from 'node:assert/strict'
import {transport} from './qa-transport.mjs'
const logs=[],log=x=>logs.push(x),sleep=async()=>{}
const ok={status:200,raw:'{"status":"ok"}'}
let attempts=0
const call=async (route,body,ms)=>{
 if(route==='/health')return ok
 assert.equal(body,'same');assert(ms>300000)
 if(++attempts===1)throw Object.assign(Error(),{code:'ABORT_ERR'})
 if(attempts===2)return {status:503}
 return ok
}
assert.equal((await transport('same',log,{call,sleep})).status,'ok')
assert.equal(attempts,3)
assert.equal(logs.filter(x=>x.event==='healthy').length,2)
assert(logs.some(x=>x.event==='generation-deadline'))
let sent=0
await assert.rejects(transport('same',log,{sleep,call:async(r,b)=>{if(b)sent++;return {status:503}}}),/exhausted/)
assert.equal(sent,1)
await assert.rejects(transport('same',log,{sleep,call:async()=>({status:400})}),/HTTP 400/)
console.log('PASS deadline, sequential retry, health gating, bounded outage, permanent errors')