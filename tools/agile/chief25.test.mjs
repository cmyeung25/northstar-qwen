import test from 'node:test'
import assert from 'node:assert/strict'
import {checkpoint,shared,deliberate,chiefRows,probe25,fitChief,signal,compress} from './chief25.mjs'
import {render} from './workbench.mjs'
const make=()=>{
 const s={id:'s1',status:'building',targets:['alpha'],needs:[]}
 const g={sprints:[s,{id:'s2',status:'pending',targets:['beta']}],contract:{goal:'owner goal',targets:['alpha','beta'].map(id=>({id,criteria:[id],checks:[['node',id]]}))},decisions:{},events:[]}
 const b={tasks:[{id:'alpha',phase:'lead',history:[],bugs:[]}]}
 const plan={objective:'customer outcome',report:'direction',supervision:'HIGH',action:'CONTINUE',priority:'priority',why:'why',next:'s2',lesson:'old',capabilities:[{outcome:'outcome',modules:['alpha','beta'],gap:'gap',validation:'test'}]}
 const calls=[],saved=[]
 const deps={ask:async role=>{calls.push(role);return role==='chief'?plan:{result:{report:'advice'}}},save:(...a)=>saved.push(a),log:()=>{},dir:'fixtures/'}
 return {g,s,b,plan,calls,saved,run:event=>deliberate(g,s,b,event,deps)}
}
test('shared owner goal, independent review, checkpoint survives restart',async()=>{
 const {g,s,b,run,calls,saved}=make()
 assert.equal(checkpoint(g,s,b),'goal-evaluation')
 await run('goal-evaluation');await run('goal-evaluation')
 assert.deepEqual(calls,['chief']);assert.equal(saved.length,1)
 assert.equal(g.priority,'s2');assert.equal(checkpoint(structuredClone(g),s,b),undefined)
 for(const role of ['chief','ba','designer','lead','dev','qa','review'])assert.equal(shared(g,role).goal,'owner goal')
 assert.equal(shared(g,'qa').guidance,undefined)
 assert.equal(shared(g,'review').guidance,undefined)
 assert.equal(shared(g,'dev').guidance[0],'direction')
 assert.equal(g.chief25.map[0].status,'UNVERIFIED')
 assert.equal(signal('BLOCKED by tool'),'BLOCKED')
 g.contract.goal='new';assert.equal(checkpoint(g,s,b),'goal-evaluation')
})
test('intervention only on event and one specialist per consultation',async()=>{
 const {g,s,b,plan,run,calls}=make()
 await run('goal-evaluation')
 const t=b.tasks[0]
 t.history.push({phase:'lead',answer:{result:{report:'ok'}}})
 assert.match(checkpoint(g,s,b),/design-review/)
 plan.action='CONSULT';plan.specialist='lead'
 await run(checkpoint(g,s,b))
 assert.deepEqual(calls,['chief','chief','lead'])
 assert.equal(checkpoint(g,s,b),undefined)
 t.history.push({phase:'dev',answer:{result:{report:'SCOPE_CHANGE reason'}}})
 assert.match(checkpoint(g,s,b),/SCOPE_CHANGE/)
 t.phase='dev';t.bugs=[{reason:{}},{reason:{}}];t.history.push({phase:'qa'})
 assert.match(checkpoint(g,s,b),/repeated-failure/)
})
test('related checks use only approved argv and never grant live success',async()=>{
 const {g,s,run}=make()
 g.sprints.forEach(x=>x.status='accepted')
 await run('sprint-accepted')
 assert.deepEqual(probe25(g,s,t=>t.checks),[['node','alpha'],['node','beta']])
 assert.equal(g.chief25.map[0].status,'ENGINEERING ONLY')
 assert(chiefRows(g.chief25).includes('原因   why'))
 for(const width of [52,100]){
  const ui={}
  render({ui,g,q:{mode:'auto'},state:'paused',pending:[],id:'demo',step:'test'},8,width,24,true)
  assert(ui.hits.some(h=>h.key==='9'));assert.match(ui.out,/CHIEF/)
 }
})
test('85% compaction protects goal, constraints and raw audit memory',async()=>{
 const input={goal:'owner',success:['criteria'],learning:Array(40).fill('x'.repeat(7000))}
 const body={messages:[{content:JSON.stringify(input)}]}
 const {dropped}=await fitChief(body,input,async s=>s.length)
 assert(dropped>0);assert.equal(JSON.parse(body.messages[0].content).goal,'owner')
 assert.deepEqual(JSON.parse(body.messages[0].content).success,['criteria'])
 assert(compress(input.learning,100).archived>0)
 const safe=await fitChief({messages:[{content:'文'.repeat(90000)}]},input,async()=>90000)
 assert.equal(safe.dropped,0)
})