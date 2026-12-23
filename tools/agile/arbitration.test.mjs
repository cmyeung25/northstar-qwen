import assert from 'node:assert/strict'
import {arbitrate,signature,correction} from './arbitration.mjs'
const file='src/networth.test.mjs'
const fixture="test('loanBalanceAt zero rate', () => {\n"+'  assert.equal(loanBalanceAt({principal: 120000, annualRatePercent: 0, years: 10}, 6), 108000)'+'\n})'
const failure={ok:false,argv:['node','--test',file],exit:1,output:"not ok 5 - loanBalanceAt zero rate\n  duration_ms: 8\n  expected: 108000\n  actual: 114000\n  operator: 'strictEqual'\n# fail 1\n"}
const bug={reason:{errors:[failure]}}
const task={id:'networth',context:[file],criteria:['zero rate splits principal by month count','loanBalanceAt(loan, monthsElapsed) returns the outstanding balance after that many monthly payments'],bugs:[bug,bug]}
const ok={ok:true}
const change=(a,b)=>({...failure,output:failure.output.replace(a,b)})
assert.equal(signature([failure]),signature([change('duration_ms: 8','duration_ms: 99')]))
assert.notEqual(signature([failure]),signature([change('114000','115000')]))
assert.equal(correction(task,[failure],fixture).expected,'114000')
for(const [t,f,x] of [
 [{...task,criteria:[]},failure,fixture],[task,change('114000','115000'),fixture],
 [task,change('fail 1','fail 2'),fixture],[task,failure,fixture.replace('Percent: 0','Percent: 1')],
 [task,failure,fixture.replace('120000','120001')],[task,failure,fixture+'\n'+fixture],
 [task,failure,fixture.replace('}, 6','}, 12')],[task,{...failure,argv:['node','other']},fixture]
])assert(!correction(t,[f],x))
async function simulate({t=task,effort='xhigh',classification='FIXTURE',first=failure,after=ok,drift=false}={}){
 let current=fixture,judged=0,writes=0
 const logs=[]
 const result=await arbitrate({t,context:{[file]:fixture},run:()=>[writes?after:first],
   stable:()=>{if(drift&&judged)throw Error('drift')},
   judge:async()=>{judged++;return {effort,result:{classification,report:'derived'}}},
   replace:(p,expected,value)=>{assert.equal(p,file);assert.equal(current,expected);current=value;writes++},
   audit:r=>logs.push(r)})
 return {action:result?.action,current,writes,logs,judged}
}
const pass=await simulate()
assert.equal(pass.action,'qa')
assert.equal(pass.current,fixture.replace('108000','114000'))
assert.deepEqual(pass.logs.map(x=>x.action),['proposed','qa'])
const rollback=await simulate({after:failure})
assert.equal(rollback.action,'escalated')
assert.equal(rollback.current,fixture)
assert.equal(rollback.writes,2)
for(const config of [{classification:'UNCERTAIN'},{effort:'high'},{t:{...task,id:'other'}}]){
 const r=await simulate(config)
 assert.equal(r.action,'escalated')
 assert.equal(r.writes,0)
}
assert.equal((await simulate({classification:'IMPLEMENTATION'})).action,'escalated')
assert.equal((await simulate({t:{...task,id:'other'},classification:'IMPLEMENTATION'})).action,'dev')
assert.equal((await simulate({t:{...task,bugs:[bug]}})).action,'qa')
assert.equal((await simulate({t:{...task,id:'other',bugs:[bug]}})).judged,0)
assert.equal((await simulate({first:change('114000','114001')})).judged,0)
assert.equal((await simulate({first:ok})).action,'qa')
await assert.rejects(simulate({drift:true}),/drift/)
console.log('PASS Phase 19 fingerprints, independent oracle, literal-only repair, recheck, rollback, drift and escalation')
