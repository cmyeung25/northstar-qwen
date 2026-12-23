import assert from 'node:assert/strict'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {pin,failures,replayTurns} from './scenario24.mjs'
const str={type:'string'},arr=items=>({type:'array',items})
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
const plan=obj({report:str,writeOrder:arr(str),readOnly:arr(str),turns:arr(obj({message:str,calls:arr(obj({name:str,args:str})),reply:str}))})
const oracle=obj({report:str,checks:arr(obj({path:str,expected:str}))})
export function scope(g,s,p){
 const ids=[...p.writeOrder,...p.readOnly]
 assert(p.writeOrder.length<=4&&new Set(ids).size===ids.length,'Choose unique module IDs, at most four writes')
 for(const id of ids){
  const t=g.contract.targets.find(t=>t.id===id)
  assert(/^[a-z][a-z0-9-]*$/.test(id)&&t?.files.length===1&&t.files[0]==='src/'+id+'.mjs','Unapproved module '+id)
  const old=g.sprints.find(x=>x.targets.includes(id))
  assert(old?.targets.length===1&&(old===s||old.status==='accepted'),'Unavailable target '+id)
 }
 return [...p.writeOrder.filter(id=>id!=='cli'),'cli']
}
export function schedule(g,s,p,fixture,audit){
 const order=scope(g,s,p),archive=[],batch=randomUUID().slice(0,8)
 const updates=order.map((id,i)=>{
  const old=g.sprints.find(x=>x.targets.includes(id))
  archive.push(old)
  const locked=!p.writeOrder.includes(id)
  const next={id:'ns24-'+(locked?'verify-':'edit-')+id+'-'+batch,targets:[id],milestone:old.milestone,
   needs:i?[order[i-1]]:[],status:'pending',outcome:'Adaptive repair '+id,gate:old.gate,
   repairScope:s.repairScope+' Model plan (advisory): '+p.report+' Current module: '+id+(locked?' verification only.':' Preserve unrelated behavior.'),
   parentRepair:s.id,fixture:fixture.file,verifyScenario:!locked&&!p.writeOrder.includes('cli')&&i===order.length-2,
   extra:[...new Set([...old.extra||[],...p.readOnly,...order.slice(0,i)])].filter(k=>k!==id&&(!order.slice(i).includes(k)||!p.writeOrder.includes(k))).map(k=>k.includes('/')?k:'src/'+k+'.mjs')}
  assert(!fs.existsSync('.agile/runs/'+next.id))
  return [old,next]
 })
 ;(g.scopeArchive??=[]).push({parent:s.id,archive,audit,fixture})
 ;(g.scenarios??=[]).push(fixture)
 for(const [old,next] of updates)g.sprints[g.sprints.indexOf(old)]=next
 g.active=null
 return updates.at(-1)[1].id
}
export function supplement(t,g,s){
 const tests=t.id==='cli'?g.scenarios||[]:s.verifyScenario?g.scenarios.filter(x=>x.file===s.fixture):[]
 if(!tests.length&&!s.extra)return t
 return {...t,context:[...new Set([...(t.context||[]),...(s.extra||[]),...(s.fixture?[s.fixture]:[]),...tests.map(x=>x.file)])],
 checks:[...t.checks,...tests.map(x=>['node','tools/agile/scenario24.mjs',x.file,x.digest])]}
}
export async function adapt(g,s,task,{ask,log,save,read,dir,stop,stamp}){
 const baseline=stamp()
 const sources=Object.fromEntries(g.contract.targets.flatMap(t=>t.files).filter(f=>/^src\/[a-z0-9-]+\.mjs$/.test(f)).map(f=>[f,read(f)]))
 const selected=Object.fromEntries(Object.entries(sources).filter(([k])=>/cli|platform|session|profile|onboardtools|agentloop/.test(k)))
 const input={criteria:task.criteria,diagnosis:s.error,modules:g.contract.targets.map(t=>t.id),sources:selected}
 const audit=dir+'scope-'+randomUUID()+'.json'
 const attempts=[]
 const check=()=>{if(fs.existsSync(stop))throw Error('NS_PAUSE');assert.equal(stamp(),baseline,'Scope input drift')}
 async function request(role,data,schema,label){
  check();log(g,'scope24',s.id+' '+label)
  return ask(role,data,schema,{sprint:s.id,task:label})
 }
 const {runCli}=await import('../../src/cli.mjs')
 const {createPlatform}=await import('../../src/platform.mjs')
 for(let i=0;i<3;i++){
  const a={};attempts.push(a)
  try{
   const p=a.plan=await request('lead',{...input,feedback:attempts.at(-2),instruction:'Design an offline regression for the reported defect. Supply synthetic user turns in one session, fresh platform each turn. Each turn runs calls as one batch then reply. args is a JSON object encoded as string using actual tool schemas. Identify the minimal module IDs that require edits in dependency order (cli always verified last, omit from writes if correct), plus disjoint readOnly module IDs needed for context. No test or harness paths. Explain the repair per module.'},plan,'scope-plan')
   scope(g,s,p)
   save(audit,attempts)
   const trace=a.trace=await replayTurns(p.turns,createPlatform,runCli)
   const q=a.oracle=await request('qa',{...input,turns:p.turns,trace,instruction:'Author regression assertions from required behavior, never copy broken output. Trace is zero indexed. Use dot paths to scalar values, expected is plain string representation without JSON quotes. Check second turn 1.history.N.content for actual prior messages (user and final assistant) AND 1.results.N.field... for every required persisted value from real tool replies. Use actual return shapes. A red baseline is expected.'},oracle,'regression-author')
   const failed=a.failed=failures(trace,q.checks)
   if(failed.length)assert(p.writeOrder.length,'Red baseline requires a write target')
   save(audit,attempts)
   a.review=await request('review',{...input,proposal:p,trace,oracle:q,failed,instruction:'Independently audit test validity and minimal write scope. PASS if this test would detect the stated defect, checks real prior history and all required restored profile data, and proposed modules can address it. A failing baseline is desired, not a reason to reject. Reject impossible paths, vacuous checks or invented requirements.'},['report','verdict'],'regression-review')
   assert.equal(a.review.result.verdict,'PASS',a.review.result.report)
  }catch(e){
   a.error=e.message;save(audit,attempts)
   if(e.message.includes('NS_PAUSE')||i===2)throw e
   continue
  }
  check()
  const data={turns:a.plan.turns,checks:a.oracle.checks},digest=pin(data)
  const file='tests/adaptive/'+digest+'.json'
  save(audit,attempts);save(file,data)
  return schedule(g,s,a.plan,{file,digest},audit)
 }
}