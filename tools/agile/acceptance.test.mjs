import assert from 'node:assert/strict'
import {turns,decide,queueRepair,signable,stamp} from './acceptance.mjs'
const ok={pass:true}
const rows=['ok','25%','hello','636000'].map((out,i)=>({out,id:String(i+1),status:0}))
const trace=rows.map(({id})=>({id,status:200}))
trace.push({id:'2',calls:[{id:'x'}]},{id:'2',messages:[{role:'user',content:'32000'},{role:'tool',tool_call_id:'x',content:'ok'}]})
assert.equal(decide(rows,trace,ok,ok).state,'final-review')
for(const t of [[],trace.slice(0,4),[...trace,{id:'3',messages:[{content:'32000'}]}],[...trace,{status:500}]]){
 assert.equal(decide(rows,t,ok,ok).state,'failed')
}
assert.equal(decide(rows,trace,ok,{pass:false}).state,'failed')
assert.equal(decide(rows.map(r=>({...r,out:'wrong'})),trace,ok,ok).state,'failed')
const g={contract:{targets:[{id:'provider',files:['src/provider.mjs']}]},sprints:[{id:'old',status:'accepted',targets:['provider'],needs:[]}]}
const result={digest:stamp(),state:'failed',target:'provider',repair:'schema'}
assert(!queueRepair(g,{...result,target:'../other'}))
assert(queueRepair(g,result,()=>false))
assert.equal(g.sprints[0].status,'pending')
assert.equal(g.repairArchive[0].sprint.id,'old')
g.sprints[0].status='accepted'
assert(!queueRepair(g,result))
g.state='final-review';g.product={state:'final-review',digest:'stale'}
assert(!signable(g))
g.product.digest=stamp()
assert(signable(g))
console.log('PASS independent veto, numeric anchors, isolation, tool trace, HTTP, bounded repairs, stale signoff')
assert.deepEqual(turns([{message:'【第1輪】甲【第2輪（更正）】乙',expect:'ok'},{message:'丙',expect:'ok'}],'deep'),[['deep-0','甲'],['deep-0','乙'],['deep','丙']])

import {recover,normalize} from './acceptance.mjs'
const pair=[{message:'甲',expect:'A'},{message:'乙',expect:'B'}]
assert.deepEqual(normalize({cases:[{cases:pair}],turns:pair}),pair)
assert.deepEqual(normalize({turns:pair}),pair)
assert.deepEqual((await recover('plan',async i=>({cases:[pair[i]]}))).cases,pair)
let attempts=0
await assert.rejects(recover('challenge',async()=>{attempts++;return {cases:[pair[0]]}}),/three attempts/)
assert.equal(attempts,3)
assert.equal((await recover('deep',async i=>i?{pass:false,findings:['x'],repair:'fix'}:{pass:'true'})).pass,false)
console.log('PASS nested cases, turns, deduplication, recovery, bounded failure and strict verdict')

import {bindRepair,replay} from './repair-gate.mjs'
import {spawnSync} from 'node:child_process'
const gate={...g.sprints[0].gate,schema:true}
const bound=bindRepair({files:[gate.file],checks:[['node','--check',gate.file]],criteria:['original']},gate)
assert.equal(bound.criteria[0],'original')
assert.equal(bound.checks.length,3)
assert.throws(()=>replay(gate,'.'),/Unchanged/)
const blocked=spawnSync(process.execPath,bound.checks[1].slice(1),{encoding:'utf8',windowsHide:true})
assert.equal(blocked.status,1)
assert.match(blocked.stderr,/No-op repair/)
console.log('PASS unchanged repair rejected, additive evidence checks')
