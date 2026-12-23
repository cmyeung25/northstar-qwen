import {drivers} from './verification26.mjs'
import {deliberate,checkpoint,probe25} from './chief25.mjs'
import {adapt,supplement} from './scope24.mjs'
import {telemetry} from './runtime-io.mjs'
import {bindRepair,replay} from './repair-gate.mjs'
import {acknowledge,acceptance,queueRepair,signable,stamp} from './acceptance.mjs'
import {report as qualityReport} from './reasoning.mjs'
import {recent} from './inference.mjs'
import {windowFor,unchanged} from './budget.mjs'
import {sync,inspect,docStamp} from './living.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {ask,save,read,json,hash,write,runChecks} from './runner.mjs'
import {charter,plan,sequence} from './roadmap.mjs'
const root=fileURLToPath(new URL('../../',import.meta.url))
process.chdir(root)
const [op='status',requested,...args]=process.argv.slice(2)
const base='.agile/goals/',lock='.agile/runs/worker.lock',exists=fs.existsSync
fs.mkdirSync('.agile/runs',{recursive:true});fs.mkdirSync(base,{recursive:true})
const valid=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,27}$/.test(s)
const now=()=>new Date().toISOString()
const alive=n=>{if(!Number.isInteger(n)||n<1)return false;try{process.kill(n,0);return true}catch(e){return e.code!=='ESRCH'}}
const list=()=>fs.readdirSync(base).filter(k=>valid(k)&&exists(base+k+'/goal.json'))
const id=requested|| (exists(base+'current')?read(base+'current').trim():list().length===1?list()[0]:null)
const dir=base+id+'/',state=dir+'goal.json',stop=dir+'pause'
const log=(g,event,detail='')=>{g.events.push({time:now(),event,detail});console.log(event,detail);save(state,g);if(g.product)acknowledge(dir,g.product);if(!['step','retry','error','decision','inbox'].includes(event))sync()}
const load=()=>{assert(valid(id)&&exists(state),'Select a goal by ID');return json(state)}
const board=s=>'.agile/runs/'+s.id+'/board.json'
const invoke=async(...a)=>{
 const child=spawn(process.execPath,['--use-system-ca','tools/agile/runner.mjs',...a],{windowsHide:true,encoding:'utf8',env:{...process.env,NS_GOAL_OWNER:String(process.pid),NS_GOAL_ID:id}})
 save(dir+'owner.json',{pid:process.pid,goal:id,child:child.pid})
 const r={stdout:'',stderr:''}
 child.stdout.on('data',data=>r.stdout+=data)
 child.stderr.on('data',data=>r.stderr+=data)
 r.status=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve)})
 save(dir+'owner.json',{pid:process.pid,goal:id})
 telemetry('runner.log',()=>fs.appendFileSync(dir+'runner.log',now()+' '+a.join(' ')+'\n'+r.stdout+r.stderr))
 if(r.error||r.status!==0)throw Error((r.error?.message||r.stderr||r.stdout).slice(-1000))
}
function lockWorker(){
 const fd=fs.openSync(lock,'wx')
 fs.writeFileSync(fd,String(process.pid));fs.closeSync(fd)
 process.on('exit',()=>{if(exists(lock)&&read(lock)===String(process.pid))fs.unlinkSync(lock)})
}
function decision(g,key,q,choices,reason){
 if(g.decisions[key])return
 g.decisions[key]={question:q,choices,reason,created:now()}
 log(g,'decision',key+' '+q)
 const p=dir+'inbox/'+key+'.json'
 save(p,g.decisions[key])
 g.decisions[key].delivery='inbox'
 log(g,'inbox',key)
 inbox()
}
function pending(g){return Object.entries(g.decisions).filter(([,v])=>!v.answer)}
const passed=(g,k)=>g.sprints.some(s=>s.targets.includes(k)&&s.status==='accepted')
const next=g=>[...g.sprints].sort((a,b)=>Number(b.status==='building')-Number(a.status==='building')||Number(b.id===g.priority)-Number(a.id===g.priority)).find(s=>['pending','building'].includes(s.status)&&s.needs.every(k=>passed(g,k))&&s.targets.every(k=>!g.decisions[k]||g.decisions[k].answer))
function spec(g,s){
 const stories=g.contract.targets.filter(t=>s.targets.includes(t.id)).map(t=>{
  const d=g.decisions[t.id]
  return supplement(bindRepair({...t,criteria:[...t.criteria,...(d?[d.choices[d.answer]]:[])],depends:(t.depends||[]).filter(k=>s.targets.includes(k))},s.gate),g,s)
 })
 return {id:s.id,goal:(s.goalAt||g.contract.goal)+'\nCurrent sprint only: '+(s.scope||s.outcome)+'\nBinding requirements: '+stories.flatMap(t=>t.criteria).join(' '),stories}
}
function evidence(g,s){
 const b=json(board(s)),data=spec(g,s)
 assert(b.goal===data.goal&&b.tasks.length===data.stories.length,'Sprint scope mismatch')
 return b.tasks.map(t=>{
  const a=data.stories.find(x=>x.id===t.id)
  for(const k of ['files','criteria','context','checks','depends'])assert.deepEqual(t[k],a[k]||[],'Changed sprint contract')
  const files=Object.fromEntries(t.files.map(f=>[f,exists(f)?read(f):null]))
  const stamp=docStamp(t,hash(JSON.stringify(files)+t.context.map(f=>hash(read(f))).join('')))
  return {id:t.id,criteria:t.criteria,phase:t.phase,stamp,verified:t.digest===stamp&&t.phase==='done'&&Object.values(files).every(x=>x!==null)&&['qa','review'].every(k=>{const e=t.history.findLast(e=>e.phase===k);return e?.stamp===stamp&&e.answer.result.verdict==='PASS'&&e.checks.every(c=>c.ok)}),review:t.history.at(-1)?.answer.result.report}
 })
}
function regression(g,s){
 const proof=evidence(g,s)
 const results=spec(g,s).stories.map(t=>({id:t.id,checks:runChecks(t,root)}))
 const ok=results.every(t=>t.checks.every(c=>c.ok))&&proof.every(x=>x.verified)&&evidence(g,s).every(x=>x.verified)
 save(dir+s.id+'-regression.json',{at:now(),proof,results,ok})
 return {ok,proof,checks:results.map(t=>({id:t.id,runs:t.checks.map(c=>[c.argv,c.exit,c.output.slice(-650)]),cases:spec(g,s).stories.find(a=>a.id===t.id).context?.filter(f=>/\.(test|spec)\./.test(f)).map(f=>read(f).slice(0,1800))}))}
}
async function align(g,s){
 const e=regression(g,s)
 if(!e.ok)throw Error('Regression, missing evidence or drift: '+s.id)
 // Include primary material actually retrieved in a promoted investigation.
 const ticket=dir+'agent26.json'
 if(exists(ticket)){
  const a=json(ticket)
  if(a.ids.includes(s.id)&&a.keys.includes('issue-'+s.id+'-'+(s.round-1))){
   const permitted=new Set(spec(g,s).stories.flatMap(t=>[...t.files,...(t.context||[])]))
   e.agentArtifacts=Object.fromEntries(a.selection.filter(p=>permitted.has(p)&&/^(src|tests)\//.test(p)).map(p=>[p,read(p)]))
  }
 }
 if(g.director26){
  e.checkDrivers=drivers(spec(g,s).stories.flatMap(t=>t.checks))
  const primary=spec(g,s).stories.flatMap(t=>[...t.files,...(t.context||[]).filter(p=>t.checks.some(argv=>argv.includes(p)))])
  e.agentArtifacts={...e.agentArtifacts,...Object.fromEntries(primary.map(p=>[p,read(p)]))}
 }
 const answer=await ask('review',{goal:g.contract.goal,advisoryPlan:s.outcome,milestone:s.milestone,evidence:e,remaining:g.sprints.filter(x=>x!==s&&x.status!=='accepted').map(x=>x.outcome),candidates:g.sprints.filter(x=>x.status==='pending').map(x=>[x.id,x.outcome]),instruction:'In next give the most valuable next sprint ID or none. The outcome is model-proposed, not binding. Ignore added conditions beyond owner criteria. Judge only this sprint’s contribution to the original goal, not outstanding sprints. PASS if verified evidence and reviews demonstrate the scoped capability. Summarize evidence, limitations and next priority.'},['report','verdict','next'])
 s.alignment=answer
 if(answer.result.verdict!=='PASS')throw Error('Alignment: '+answer.result.report)
 g.priority=answer.result.next
 if(s.gate?.schema&&s.status!=='accepted')s.liveReplay=replay(s.gate,dir)
 sync();s.status='accepted';log(g,'accepted',s.id+' '+answer.result.report)
}
function block(g,s,error){
 s.status='blocked';s.error=error
 const k='issue-'+s.id+'-'+(s.round||0)
 decision(g,k,'Review '+s.id+' and choose recovery.',{retry:'Resume after correcting the cause',hold:'Keep this work blocked'},error)
}
function changeFiles(){
 return fs.readdirSync(dir).filter(k=>/^change-[a-f0-9-]+\.json$/.test(k)&&!exists(dir+k+'.applied')&&!exists(dir+k+'.held')).sort()
}
function validateChange(g,addition){
 assert(addition.goal?.trim()&&addition.targets?.length,'Expected additive goal and trusted targets')
 const updated={...g.contract,goal:g.contract.goal+'\nAmendment: '+addition.goal,targets:[...g.contract.targets,...addition.targets]}
 charter(updated)
 for(const t of addition.targets)for(const f of t.files)assert(!/^tools\/|^opencode\.json/i.test(f),'Infrastructure outside product scope')
 return updated
}
function integrate(g){
 for(const file of changeFiles()){
  if(g.applied?.includes(file)){write(dir+file+'.applied',now());continue}
  let updated,group
  try{
   const {addition,digest}=json(dir+file)
   assert(hash(JSON.stringify(addition))===digest,'Change content drift')
   updated=validateChange(g,addition)
   const remaining=[...addition.targets],ready=new Set(g.contract.targets.map(t=>t.id))
   group=[]
   while(remaining.length){
    const i=remaining.findIndex(t=>(t.depends||[]).every(k=>ready.has(k)))
    assert(i>=0,'Invalid change order')
    const [t]=remaining.splice(i,1)
    const sid=id+'-s'+(g.sprints.length+group.length+1)
    assert(!exists('.agile/runs/'+sid),'Duplicate sprint')
    group.push({id:sid,milestone:'Change · '+t.id,outcome:t.criteria.join(' '),needs:t.depends||[],status:'pending',targets:[t.id]})
    ready.add(t.id)
   }
  }catch(e){
   write(dir+file+'.held',e.message)
   log(g,'change-held',file+' '+e.message)
   continue
  }
  for(const s of g.sprints)if(s.status!=='pending'&&!s.goalAt)s.goalAt=g.contract.goal
  g.contract=updated
  g.sprints.push(...group)
  g.applied=[...(g.applied||[]),file]
  log(g,'amended',file+' '+group.map(s=>s.id).join(', '))
  write(dir+file+'.applied',now())
 }
}
const schedule=dir+'pause-after.json'
function boundary(g,stage){
 if(!exists(schedule))return false
 const request=json(schedule)
 const due=request.mode==='step'||(request.mode==='sprint'&&g.sprints.some(s=>(s.id===request.sprint||s.parentRepair===request.sprint&&s.targets.includes("cli"))&&s.status==='accepted'))||(stage==='acceptance'&&request.mode==='acceptance')
 if(!due)return false
 if(stage==='acceptance')g.deferredAcceptance=true
 g.state='paused'
 g.pausedAfter=stage==='acceptance'?stage:request.mode
 log(g,'paused',g.pausedAfter)
 if(exists(schedule)&&json(schedule).at===request.at)fs.unlinkSync(schedule)
 return true
}
async function run(g){
 process.env.NS_BACKGROUND='1'
 process.env.NS_GOAL_ID=id
 const started=Date.now()
 delete g.pausedAfter
 g.pid=process.pid;g.state='running';log(g,'started',id)
 const primary=!args.includes('--legacy25')
 if(!primary&&g.deferredAcceptance){
  delete g.deferredAcceptance
  const saved=g.product
  if(saved?.digest===stamp()){
   if(saved.state==='final-review'){g.state='final-review';log(g,'final-review',saved.dir);return}
   if(!queueRepair(g,saved)){
    g.state='waiting'
    decision(g,'product-'+g.events.length,'Review failed product verification',{retry:'Retry after review'},saved.dir)
    return
   }
   g.state='running';log(g,'repair',saved.dir)
  }
 }
 const recheck=args[0]
 if(recheck?.startsWith('--reassess=')){
   const sid=recheck.slice('--reassess='.length)
   const s=g.sprints.find(s=>s.id===sid&&s.status==='blocked')
   const key=s&&'issue-'+sid+'-'+(s.round||0)
   const d=g.decisions[key]
   assert(d&&!d.answer&&!exists(dir+'answers/'+key+'.json'),'No pending arbitration')
   const tasks=json(board(s)).tasks.filter(t=>t.phase==='escalated')
   assert(tasks.length===1&&tasks[0].arbitrations?.at(-1)?.action==='escalated','Not an arbitration hold')
   evidence(g,s)
   await invoke('retry',sid,tasks[0].id,'--reassess')
   s.status='building';s.round=(s.round||0)+1;delete s.error
   d.answer='retry';d.resolved=now();d.resolutionSource='phase-19.5-reassessment'
   log(g,'reassess',sid);inbox()
 }
 if(!primary&&!g.sprints.length){
  const proposed=await plan(g.contract)
  for(const s of proposed)assert(!exists('.agile/runs/'+s.id),'Existing sprint ID '+s.id)
  g.sprints=proposed
  log(g,'roadmap',g.sprints.map(s=>s.id+' '+s.milestone+' '+s.outcome).join(' / '))
 }
 for(const t of g.contract.targets)if(t.decision)decision(g,t.id,t.decision.question,t.decision.choices,'Owner policy required for '+t.id)
 const budget=windowFor(g,started)
 if(primary){
  await consume(g)
  if(g.sprints.length)integrate(g)
  const cursor=dir+'qa21-pending.json'
  const staleOnly=id==='northstar-core'&&pending(g).length===1&&pending(g).every(([k,v])=>k.startsWith('owner26-')&&v.reason?.includes('No eligible fresh failure within repair allowance')&&!exists(dir+'answers/'+k+'.json'))&&g.product?.digest&&g.product.digest!==stamp()&&exists(cursor)&&json(cursor).digest===stamp()&&g.sprints.every(s=>s.status==='accepted')
  if(!staleOnly&&g.sprints.length&&!next(g)&&(pending(g).length||g.sprints.some(x=>x.status==='blocked'))){g.state='waiting';log(g,'waiting','Owner input pending');return}
  const {direct}=await import('../agent26/director.mjs')
  return direct(g,{id,dir,save,read,json,exists,board,log,decision,consume,pending,integrate,boundary,stop,budget,invoke,evidence,spec,align,regression,probe25,runChecks,root,stamp,acceptance,queueRepair,adapt,ask,sequence})
 }
 const stalled=new Map()
 while(true){
  await consume(g)
  if(boundary(g,'step'))return
  if(exists(stop)){g.state='paused';log(g,'paused','requested');return}
  integrate(g)
  for(const t of g.contract.targets)if(t.decision&&!g.decisions[t.id])decision(g,t.id,t.decision.question,t.decision.choices,'Owner policy required for '+t.id)
  const s=next(g)
  if(pending(g).some(([k])=>k.startsWith('chief25-'))){g.state='waiting';log(g,'waiting','chief decision');return}
  if(!s)break
  const action=budget.tick()
  if(action==='renew')log(g,'renewed',g.limit+' steps / '+g.hours+' h after verified progress')
  if(action==='wait'){
   g.state='waiting';decision(g,'budget-'+g.events.length,'已達本輪資源上限，是否再開一輪？',{continue:'按原有預算繼續'},g.limit+' steps / '+g.hours+' h. '+(g.autoRenew?'No newly accepted sprint this round.':'Automatic renewal disabled.'));return
  }
  if(pending(g).some(([k])=>k.startsWith('budget-'))){g.state='waiting';log(g,'waiting','resource decision');return}
  g.active=s.id
  try{
   if(s.status==='pending'){
    s.goalAt=g.contract.goal
    s.scope=s.repairScope||s.targets.join(', ')
    const p=dir+s.id+'.json'
    save(p,spec(g,s));s.status='building';log(g,'sprint',s.id)
   }
   if(!exists(board(s)))await invoke('init',dir+s.id+'.json')
   const b=json(board(s))
   evidence(g,s)
   const chief=async event=>{
    const c=await deliberate(g,s,b,event,{ask,dir,save,log})
    if(c.plan.action==='OWNER'){
     const key='chief25-'+c.key.slice(0,14)
     if(!g.decisions[key]?.answer){
      g.state='waiting'
      decision(g,key,c.plan.question,{continue:'Keep the existing owner contract and proceed'},c.plan.why)
      return false
     }
    }
    return true
   }
   const event=checkpoint(g,s,b)
   if(event&&!await chief(event))return
   if(exists(stop)){g.state='paused';log(g,'paused','requested');return}
   if(b.tasks.every(t=>t.phase==='done')&&evidence(g,s).every(t=>t.verified)){
    s.capabilityChecks=probe25(g,s,runChecks,root)
    save(dir+s.id+'-capability.json',s.capabilityChecks)
    if(s.capabilityChecks.some(c=>!c.ok)){
     if(!await chief('capability-failed'))return
     throw Error('Capability regression failed: '+s.id)
    }
    await align(g,s);budget.accept()
    if(!await chief('sprint-accepted'))return
    continue
   }
   if(b.tasks.some(t=>t.phase==='escalated')&&!b.tasks.some(t=>!['done','escalated'].includes(t.phase)&&t.depends.every(k=>b.tasks.find(x=>x.id===k).phase==='done')))throw Error('Repair or arbitration blocked: '+b.tasks.find(t=>t.phase==='escalated').history.at(-1).answer.result.report)
   if(exists('.agile/runs/'+s.id+'/pause')){g.state='paused';log(g,'paused','sprint stop');return}
   const phase=!b.chief?'chief':b.tasks.find(t=>!['done','escalated'].includes(t.phase)&&t.depends.every(k=>b.tasks.find(x=>x.id===k).phase==='done'))?.phase||'recheck'
   log(g,'step',s.id+' '+phase)
   await invoke('step',s.id)
   const count=unchanged(b)===unchanged(json(board(s)))?(stalled.get(s.id)||0)+1:0
   stalled.set(s.id,count)
   if(count>=3)throw Error('No board progress after three steps: '+phase)
   s.errors=0
  }catch(e){
   if(e.message.includes('NS_PAUSE')&&exists(stop)){g.state='paused';log(g,'paused','requested');return}
   if(/fetch failed|timeout|ECONN|503|Incomplete model|Unexpected end/i.test(e.message)&&(s.errors||0)<2){
    s.errors=(s.errors||0)+1;log(g,'retry',s.id);await new Promise(r=>setTimeout(r,3000*s.errors));continue
   }
   if(s.status==='accepted')throw e
   block(g,s,e.message)
  }
 }
 g.active=null
 for(const s of g.sprints.filter(x=>x.status==='accepted')){
  try{if(!regression(g,s).ok)block(g,s,'Cross-sprint regression or source drift')}catch(e){block(g,s,e.message)}
 }
 sync();g.state=g.sprints.every(s=>s.status==='accepted')&&!pending(g).length?'completed':'waiting'
 if(boundary(g,'step'))return
 if(g.state==='completed'&&id==='northstar-core'){
   acknowledge(dir,g.product);g.state='running';delete g.product;log(g,'acceptance','Phase 21')
   const result=await acceptance(dir)
   g.product=result
   if(boundary(g,'acceptance'))return
   if(result.state==='final-review')g.state='final-review'
   else if(!exists(stop)&&queueRepair(g,result)){
     log(g,'repair',result.dir)
     return run(g)
   }else{
     g.state='waiting'
     decision(g,'product-'+g.events.length,'Product acceptance blocked. Review evidence before retry.',{retry:'Repeat acceptance after review'},result.dir)
   }
 }

 log(g,g.state,id)
}
async function consume(g){
 for(const [k,d] of pending(g)){
  const file=dir+'answers/'+k+'.json'
  if(!exists(file))continue
  const a=json(file)
  assert(Object.hasOwn(d.choices,a.choice))
  if(a.choice==='hold'&&k.startsWith('issue-')){fs.unlinkSync(file);inbox();continue}
  if(k.startsWith('product-')&&a.choice==='retry'&&id==='northstar-core'&&g.product?.state==='failed'&&queueRepair(g,g.product)){g.state='running';log(g,'repair-upgrade',g.product.dir)}
  const s=g.sprints.find(x=>k==='issue-'+x.id+'-'+(x.round||0))
  if(id==='northstar-core'&&s?.gate?.file==='src/cli.mjs'&&a.choice==='retry'&&exists(board(s))&&json(board(s)).tasks.some(t=>t.phase==='escalated')){
   evidence(g,s)
   g.active=s.id
   try{
    const replacement=await adapt(g,s,json(board(s)).tasks[0],{ask,log,save,read,dir,stop,stamp})
    d.answer=a.choice;d.resolved=now();d.resolutionSource='phase-24'
    log(g,'scope-approved',replacement)
   }catch(e){
    if(e.message.includes('NS_PAUSE'))throw e
    fs.unlinkSync(file);g.active=null;d.lastFailure=e.message
    log(g,'scope-held',e.message)
   }
   inbox();continue
  }
  d.answer=a.choice;d.resolved=now()
  if(k.startsWith('budget-')&&a.choice==='pause')write(stop,now())
  if(s&&d.answer==='retry'){
   s.round=(s.round||0)+1
   if(exists(board(s)))for(const t of json(board(s)).tasks.filter(t=>t.phase==='escalated'))await invoke('retry',s.id,t.id)
   s.status='building';delete s.error
  }
  log(g,'resolved',k+' '+d.answer);inbox()
 }
}
function answer(g,key,choice){
 const d=g.decisions[key]
 assert(d&&!d.answer&&Object.hasOwn(d.choices,choice),'Use a pending decision and a listed choice')
 const file=dir+'answers/'+key+'.json'
 assert(!exists(file),'Already queued')
 save(file,{choice,at:now()})
 inbox();console.log('Queued',key,choice)
}
function inbox(){
 const lines=['# North Star · 決策收件箱','', '可留待稍後處理。在 OpenCode 輸入 /goal-decisions 一次過答覆。這份清單由系統產生，直接修改文字不會提交答案。','']
 let count=0,queued=0
 for(const goal of list()){
  const g=json(base+goal+'/goal.json')
  for(const [key,d] of pending(g)){
   const p=base+goal+'/answers/'+key+'.json'
   const choice=exists(p)?json(p).choice:null
   if(choice)queued++;else count++
   lines.push('## '+goal+'/'+key+'  ·  '+(choice?'已排隊 '+choice:'待決定'),'',d.question,'',String(d.reason).slice(0,1400),'')
   for(const [k,v] of Object.entries(d.choices))lines.push('- '+k+' — '+v)
   lines.push('','登記時間 '+d.created,'')
  }
 }
 lines.splice(2,0,'待決定 '+count+'　已提交待套用 '+queued,'')
 const out=lines.join('\n')
 write(base+'INBOX.md',out+'\n')
 return out
}
function reply(entries){
 assert(entries.length,'Use reply goal/key=option ...')
 const seen=new Set()
 const parsed=entries.map(x=>{
  const m=/^([a-z][a-z0-9-]{0,27})\/([a-z][a-z0-9-]*)=([a-z0-9-]+)$/.exec(x)
  assert(m,'Use goal/key=option')
  const [,goal,k,v]=m
  const path=base+goal+'/answers/'+k+'.json'
  const g=json(base+goal+'/goal.json'),d=g.decisions[k]
  assert(Object.hasOwn(g.decisions,k)&&!d.answer&&Object.hasOwn(d.choices,v)&&!seen.has(path)&&!exists(path),'Invalid or already answered: '+x)
  seen.add(path)
  return {path,v}
 })
 for(const {path,v} of parsed)save(path,{choice:v,at:now()})
 console.log(inbox())
}
function status(g){
 const docs=inspect();console.log('Living docs',docs.drift.length?'STALE':'CURRENT',docs.drift)
 if(id==='northstar-core')console.log('Phase 21',g.product?(g.product.digest===stamp()?(g.product.signedAt?'SIGNED':g.product.state):'STALE'):'not evaluated',g.product?.dir||'',g.product?.digest||'')
 const live=g.state==='running'&&!alive(g.pid)?'interrupted':g.state
 const done=g.sprints.filter(s=>s.status==='accepted'&&exists(board(s))&&evidence(g,s).every(t=>t.verified)).length
 console.log('✦ NORTH STAR  /  GOAL     Qwen4 High / xHigh   ·   1 slot')
 console.log(id,live==='completed'&&(docs.drift.length||done!==g.sprints.length)?'STALE':live.toUpperCase(),done+'/'+g.sprints.length,'sprints accepted')
 console.log('Budget:',g.limit,'steps /',g.hours,'hours',g.autoRenew?'auto after acceptance':'manual')
 const inference=recent().filter(x=>x.goal===id).at(-1)
 if(inference)console.log('Latest inference:',inference.role,inference.effort||'legacy',inference.stage,inference.status,'attempt',inference.attempt+1,'cap',inference.tokens,'used',inference.usage?.completion_tokens??'unknown','timeout seconds',inference.seconds)
 if(op==='report'){
  const boards=g.sprints.filter(s=>exists(board(s))).map(s=>({status:s.status==='accepted'&&!evidence(g,s).every(t=>t.verified)?'stale':s.status,tasks:json(board(s)).tasks}))
  console.log('Phase 17 quality',JSON.stringify(qualityReport(id,boards)))
 }
 console.log('Changes queued',changeFiles().length,'held',fs.readdirSync(dir).filter(k=>k.endsWith('.held')))
 console.log(g.contract.goal)
 for(const milestone of new Set(g.sprints.map(s=>s.milestone))){
  const group=g.sprints.filter(s=>s.milestone===milestone)
  console.log('\n'+(group.every(s=>s.status==='accepted')?'✓ ':'· ')+milestone)
  for(const s of group){
   const work=exists(board(s))?json(board(s)).tasks.map(t=>t.id+'='+t.phase+' ('+t.bugs.length+' bugs)').join(' '):''
   const blockers=s.targets.filter(k=>g.decisions[k]&&!g.decisions[k].answer).concat(s.needs.filter(k=>!passed(g,k)))
   const result=dir+s.id+'-regression.json'
   const checks=exists(result)?json(result).results.flatMap(t=>t.checks):[]
   const drift=s.status==='accepted'&&(!exists(board(s))||!evidence(g,s).every(t=>t.verified))
   console.log(' ',s.id,drift?'STALE':s.status,work,checks.length?'checks '+checks.filter(c=>c.ok).length+'/'+checks.length:'',blockers.length?'waiting for '+blockers.join(', '):'')
   if(op==='review'||op==='report')console.log(' ',s.alignment?.result.report||s.error||s.outcome)
  }
 }
 console.log('\nOwner decisions:',pending(g).length)
 for(const [k,d] of pending(g))console.log(k,d.question,exists(dir+'answers/'+k+'.json')?'(reply queued)':'',d.choices,'\n',d.reason)
 if(g.events.length)console.log('Latest:',g.events.at(-1))
}
function releaseDeadLock(){
 if(!exists(lock))return
 const owner=Number(read(lock))
 assert(Number.isSafeInteger(owner)&&owner>0&&!alive(owner),'Worker busy or unknown lock')
 const record=json(dir+'owner.json')
 assert(record.pid===owner&&record.goal===id,'Not this goal lock')
 if(record.child)assert(!alive(record.child),'Sprint worker still running')
 assert(Number(read(lock))===owner)
 fs.renameSync(lock,dir+'stale-'+Date.now()+'.lock')
}
function launch(g){
 const extra=args[0]?.startsWith('--reassess=')?[args[0]]:[]
 if(extra.length){
   const sid=extra[0].slice('--reassess='.length)
   const s=g.sprints.find(s=>s.id===sid&&s.status==='blocked')
   assert(op==='resume'&&g.state==='waiting'&&s&&json(board(s)).tasks.some(t=>t.phase==='escalated'&&t.arbitrations?.at(-1)?.action==='escalated'),'Choose a blocked arbitration')
 }
 assert(!exists(lock),'Worker already running')

 if(exists(stop)&&['resume','start'].includes(op))fs.unlinkSync(stop)
 const fd=fs.openSync(dir+'worker.log','a')
 const child=spawn(process.execPath,['--use-system-ca',fileURLToPath(import.meta.url),'_worker',id,...extra],{windowsHide:true,detached:true,stdio:['ignore',fd,fd]})
 fs.closeSync(fd)
 assert(child.pid)
 child.unref()
 console.log('Background goal',id,child.pid,'Check goal status for actual progress.')
}
async function main(){
 if(op==='inbox'||op==='decisions')return console.log(inbox())
 if(op==='reply')return reply(process.argv.slice(3))
 if(op==='list'){for(const k of list())console.log(k,json(base+k+'/goal.json').state);return}
 if(op==='draft'){
  assert(valid(id)&&args.join(' ').trim())
  const p=base+id+'.draft.json';assert(!exists(p))
  lockWorker()
  const goal=args.join(' ')
  const draft=await ask('chief',{goal,instruction:'Decompose this goal into capability outcomes. No implementation or shell commands. For each give a unique short lowercase slug id, exact acceptance criteria, distinct relative source files and depends IDs. Preserve owner constraints. Prefix questions requiring user direction with TBD.'},'draft')
  save(p,{id,goal,targets:draft.stories.map(t=>({...t,checks:[]}))})
  console.log('Draft for OpenCode to ground in the repo, add trusted tests and resolve assumptions:',p)
  return
 }
 if(op==='new'){
  const c=json(requested);charter(c)
  const d=base+c.id+'/'
  fs.mkdirSync(d)
  save(d+'goal.json',{contract:c,state:'ready',limit:500,hours:12,autoRenew:true,events:[],decisions:{},sprints:[]})
  sync();write(base+'current',c.id)
  console.log('Ready',c.id);return
 }
 if(!id&&['status','decisions','report'].includes(op))return console.log('No active goal. Use /goal-new.')
 const g=load()
 if(op==='pause-after'){
  const mode=args[0]
  assert(['step','sprint','acceptance'].includes(mode)&&g.state==='running'&&alive(g.pid),'Goal 未運行')
  const sprint=g.sprints.find(s=>s.status==='building'&&s.id===g.active)?.id
  if(mode==='sprint')assert(sprint,'目前沒有進行中 Sprint')
  if(mode==='acceptance')assert(id==='northstar-core','此 Goal 未啟用產品驗收')
  save(schedule,{mode,sprint,at:now()})
  console.log('已排定暫停',mode);return
 }
 if(op==='queue-change'){
   assert(!['completed','error'].includes(g.state),'Use adjust when stopped after completion')
   const addition=json(args[0])
   validateChange(g,addition)
   const digest=hash(JSON.stringify(addition)),file='change-'+digest+'.json'
   assert(!exists(dir+file),'Change already submitted')
   save(dir+file,{addition,digest,submitted:now()})
   console.log('Queued at the next checkpoint',file);return
 }
 if(op==='select'){write(base+'current',id);return status(g)}
 if(op==='status'||op==='decisions')return status(g)
 if(op==='watch'){
   const render=()=>{if(process.stdout.isTTY)console.clear();status(load())}
   render();setInterval(render,4000);return
 }
 if(op==='report'){
   const p=dir+'cursor',start=exists(p)?Number(read(p)):0
   console.log(g.events.slice(start))
   status(g);write(p,String(g.events.length));return
 }
 if(op==='answer')return answer(g,...args)
 if(op==='stop'){assert(g.state==='running','No running goal');write(stop,now());console.log('Pause requested at next checkpoint',id);return}
 if(op==='product-start'){
   assert(id==='northstar-core'&&['completed','final-review'].includes(g.state)&&!pending(g).length&&g.sprints.length&&!exists(stop),'Requires engineering completion without pending decisions')
   return launch(g)
 }
 if(op==='resume')releaseDeadLock()
 if(op==='start'||op==='resume'){
   if(op==='start')assert(g.state==='ready','Use resume for an existing goal')
   assert(g.state!=='final-review','Awaiting independent signoff');assert(g.state!=='completed','Goal already complete. Use review or adjust.')
   if(g.state==='running')assert(!alive(g.pid),'Goal already running')
   for(const s of g.sprints.filter(s=>s.status==='building')){
    const p='.agile/runs/'+s.id+'/pause'
    if(op==='resume'&&exists(p))fs.unlinkSync(p)
   }
   return launch(g)
 }
 if(!['accept-product','signoff','run','_worker','adjust','review','budget'].includes(op))throw Error('Unknown goal operation')
 lockWorker()
 save(dir+'owner.json',{pid:process.pid,goal:id})
 if(op==='accept-product'){
   assert(id==='northstar-core'&&['completed','final-review'].includes(g.state)&&g.sprints.length&&!pending(g).length,'Requires engineering completion')
   assert(g.sprints.every(s=>s.status==='accepted'&&regression(g,s).ok),'Engineering regression failed')
   const result=await acceptance(dir)
   g.product=result
   g.state=result.state==='failed'?'waiting':'final-review'
   if(result.state==='failed'&&!queueRepair(g,result))decision(g,'product-'+g.events.length,'Review failed product verification',{retry:'Retry after review'},result.dir)
   log(g,'product-'+result.state,result.dir)
   return
 }
 if(op==='signoff'){
   assert(id==='northstar-core'&&signable(g)&&args[0]===g.product.digest&&!pending(g).length&&g.sprints.every(s=>regression(g,s).ok),'Missing or stale final review')
   g.state='completed';g.product.signedAt=now();log(g,'signed',args[0]);return
 }

 if(op==='budget'){
  const [steps,hours]=args.map(Number)
  assert(Number.isInteger(steps)&&steps>=1&&steps<=500&&hours>0&&hours<=24)
  const mode=args[2]||'manual'
  assert(['auto','manual'].includes(mode),'Use auto or manual')
  g.autoRenew=mode==='auto'
  g.limit=steps;g.hours=hours;log(g,'budget',steps+' steps / '+hours+' h / '+mode);return
 }
 if(op==='adjust'){
   const addition=json(args[0])
   assert(addition.goal?.trim()&&addition.targets?.length)
   const updated={...g.contract,goal:g.contract.goal+'\nAmendment: '+addition.goal,targets:[...g.contract.targets,...addition.targets]}
   charter(updated)
   assert(g.sprints.length,'Start the initial roadmap first')
   const group=await plan({...addition,id:g.contract.id,targets:addition.targets.map(t=>({...t,depends:(t.depends||[]).filter(k=>addition.targets.some(a=>a.id===k))}))},g.sprints.map(s=>s.outcome))
   for(const s of group){
    s.id=id+'-s'+(g.sprints.length+1)
    s.needs=[...new Set([...s.needs,...updated.targets.filter(t=>s.targets.includes(t.id)).flatMap(t=>t.depends||[]).filter(k=>!s.targets.includes(k))])]
    assert(!exists(board(s)));g.sprints.push(s)
   }
   for(const s of g.sprints)if(s.status!=='pending'&&!s.goalAt)s.goalAt=g.contract.goal
   g.contract=updated;g.state='paused';log(g,'amended',addition.goal);return
 }
 if(op==='review'){
   for(const s of g.sprints.filter(s=>s.status==='accepted')){
    try{await align(g,s)}catch(e){block(g,s,e.message);g.state='waiting';save(state,g)}
   }
   return status(g)
 }
 try{await run(g)}catch(e){if(e.message.includes('NS_PAUSE')&&exists(stop)){g.state='paused';log(g,'paused','requested');return}g.state='error';log(g,'error',e.message);if(g.director26)throw e;decision(g,'planning-'+g.events.length,'Review goal planning or infrastructure failure.',{retry:'Retry after correcting the cause'},e.message);throw e}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
