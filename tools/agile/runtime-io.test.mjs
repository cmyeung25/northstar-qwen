import assert from 'node:assert/strict'
import {scheduled} from './priority.mjs'
import {infer} from './inference.mjs'
import {retryIO,telemetry,publish} from './runtime-io.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
const locked=()=>{throw Object.assign(Error('locked'),{code:'EPERM'})}
let calls=0
assert.equal(retryIO(()=>++calls<3?locked():'ok',[1,1]),'ok')
assert.equal(calls,3)
assert.throws(()=>telemetry('bug',()=>{throw Error('logic')}),/logic/)
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ns-io-'))
const dest=path.join(dir,'state'),tmp=dest+'.tmp'
const rename=fs.renameSync
try{
 fs.writeFileSync(dest,'old');fs.writeFileSync(tmp,'new')
 fs.renameSync=locked
 assert.throws(()=>publish(tmp,dest,[1]),/locked/)
 assert.equal(fs.readFileSync(dest,'utf8'),'old')
 assert(!fs.existsSync(tmp))
}finally{fs.renameSync=rename;fs.unlinkSync(dest);fs.rmdirSync(dir)}
let active,writes=0,sends=0
const q={state:()=>({mode:'auto'}),read:k=>k==='active'?active:null,put:(k,v)=>{if(++writes>1)locked();active=v}}
const result=await scheduled({},async signal=>{sends++;await sleep(1700);assert(!signal.aborted);return 'complete'},locked,{q,interval:20})
assert.equal(result.result,'complete')
assert.equal(sends,1)
assert(writes>=3)
q.put=locked
assert.equal((await scheduled({},async()=>42,locked,{q})).result,42)
await assert.rejects(scheduled({},async()=>{throw Error('real provider failure')},locked,{q}),/real provider failure/)
const out=await infer('dev',{},async()=>({reason:'stop',content:'{"ok":true}'}),locked,[])
assert.equal(out.result.ok,true)
console.log('PASS transient rename, durable failure, initial/periodic/final heartbeat, no duplicate inference, real errors propagate')