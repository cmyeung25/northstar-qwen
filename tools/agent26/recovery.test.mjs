import test from 'node:test'
import assert from 'node:assert/strict'
import {effectivePhase,verificationFailure} from '../agile/verification26.mjs'
import {observeCycle} from './cycles.mjs'
import {direct,allowedAssignment} from './director.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const verify='ns24-verify-widget'
test('legacy read-only rejection can reach QA but never DEV or a direct review',()=>{
 const t={phase:'dev'}
 assert.equal(effectivePhase(verify,t),'qa')
 assert.equal(effectivePhase('normal',t),'dev')
 const current={phase:effectivePhase(verify,t)}
 allowedAssignment(current,'qa',true)
 for(const role of ['dev','review'])assert.throws(()=>allowedAssignment(current,role,true))
 assert.equal(effectivePhase(verify,{phase:'escalate'}),'escalated')
})
test('verification rejection keeps the failure and escalates on repeated unchanged evidence or failing checks',()=>{
 const t={history:[],phase:'dev',digest:'stale'}
 verificationFailure(t,'a',[])
 assert.equal(t.phase,'qa');assert.equal(t.digest,null)
 t.history.push({phase:'qa',stamp:'a',answer:{result:{verdict:'FAIL'}}})
 verificationFailure(t,'b',[])
 assert.equal(t.phase,'qa')
 verificationFailure(t,'a',[])
 assert.equal(t.phase,'escalated');assert.equal(t.history.length,1)
 verificationFailure(t,'c',[{ok:false}])
 assert.equal(t.phase,'escalated')
})
const q=(query,result=1)=>({name:'search_code',args:{query},output:[result]})
test('detect repeated subsequences and pause on recurrence after restart',()=>{
 for(const p of [2,3,6,12]){
  let win={},hit
  const n=p*(p<=3?3:2)
  for(let i=0;i<n;i++)hit=observeCycle(win,q(String(i%p)))
  assert.equal(hit.period,p);assert(!hit.pause)
  win=structuredClone(win)
  for(let i=0;i<p;i++)hit=observeCycle(win,q(String(i%p)))
  assert(hit.pause)
 }
})
test('fresh results, changing arguments or verified progress break a loop',()=>{
 const win={}
 for(let i=0;i<36;i++)assert(!observeCycle(win,q(String(i%3),i)))
 for(let i=0;i<36;i++)assert(!observeCycle(win,q(String(i))))
 for(let i=0;i<36;i++)assert(!observeCycle(win,q(String(i%2)),i%4===0))
 for(let i=0;i<3;i++)assert(!observeCycle(win,q('same')))
 assert(observeCycle(win,q('same')).pause)
})
test('director warns, archives the stale conversation, then stops a repeated sequence',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cycle-'))+'/'
 try{
  const g={state:'running',contract:{goal:'synthetic',targets:[]},sprints:[{id:'s',targets:[],needs:[],status:'building'}],events:[],decisions:{}}
  const h={dir,id:'fixture',log:(g,event,detail)=>g.events.push({event,detail}),consume:async()=>{},exists:()=>false,board:()=>'',pending:()=>[],boundary:()=>false,budget:{tick:()=> 'run'},integrate:()=>{},save:(f,v)=>fs.writeFileSync(f,JSON.stringify(v))}
  let n=0,feedback=false
  await direct(g,h,async messages=>{
   if(JSON.parse(messages.at(-1).content).loopNotice)feedback=true
   assert(++n<14)
   return {role:'assistant',tool_calls:[{id:String(n),type:'function',function:{name:'checkpoint',arguments:JSON.stringify({summary:'s'+n%3})}}]}
  })
  assert(feedback);assert.equal(g.state,'paused');assert.equal(n,12)
  assert(fs.existsSync(dir+'director26/cycle-9.json'))
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
})