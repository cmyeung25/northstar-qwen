import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {scheduler,scheduled} from './priority.mjs'
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ns-priority-'))
try{
 let now=1000
 const s=scheduler(dir,()=>now)
 s.session('a',true);s.session('b',true)
 assert.equal(s.state().busy,2)
 s.session('a',false);s.mode('release')
 assert.equal(s.state().busy,1)
 now+=46000
 assert.equal(s.state().mode,'auto')
 s.session('a',false)
 now+=89000;assert.equal(s.state().mode,'chat')
 now+=1001;assert.equal(s.state().mode,'auto')
 const q=scheduler(dir)
 q.mode('focus')
 const events=[]
 let count=0
 const job=scheduled({},async(signal)=>{
    count++
    if(count===1){
      q.mode('takeover-now')
      await delay(1000,null,{signal})
      throw Error('missed abort')
    }
    return 'complete'
 },e=>events.push(e.status),{q,interval:10})
 await delay(35);assert.equal(count,0)
 q.mode('release')
 for(let i=0;i<80&&!events.includes('yielded');i++)await delay(10)
 assert.equal(count,1);assert.equal(q.state().mode,'focus')
 q.mode('release')
 assert.equal((await job).result,'complete')
 assert.deepEqual(events,['started','yielded','started'])
 assert.equal(q.state().active,null)
 q.mode('chat')
 assert.equal(q.state().mode,'chat')
 q.mode('release')
 assert.equal(q.state().mode,'auto')
 console.log('PASS Phase 18 multi-session priority, grace, stale leases, focus, interrupt and replay')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
