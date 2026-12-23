import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const read=f=>fs.readFileSync(f,'utf8')
const str={type:'string'},choice=(...values)=>({...str,enum:values})
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
const array=items=>({type:'array',items})
const schema=obj({report:str,objective:str,priority:str,why:str,lesson:str,next:str,
 supervision:choice('LOW','NORMAL','HIGH','RECOVERY'),action:choice('CONTINUE','CONSULT','OWNER'),
 specialist:choice('ba','designer','lead','qa','review'),question:str,
 capabilities:array(obj({outcome:str,modules:array(str),gap:str,validation:str}))})
export const signal=x=>/^(NEED_CONTEXT|NEED_SUPPORT|SCOPE_CHANGE|CHALLENGE|BLOCKED|CONTINUE)\b/.exec(x?.trim()||'')?.[1]
export function compress(entries,limit=262144){
 const size=x=>Buffer.byteLength(JSON.stringify(x))
 if(size(entries)<limit*0.85)return {recent:entries,archived:0}
 const recent=[]
 for(const x of entries.slice().reverse()){
  if(size([x,...recent])>limit*.4)break
  recent.unshift(x)
 }
 return {recent,archived:entries.length-recent.length}
}
export function checkpoint(g,s,b){
 const c=g.chief25
 if(!c||c.contract!==hash(g.contract))return 'goal-evaluation'
 if(c.sprint!==s.id)return 'sprint-plan'
 for(const t of b?.tasks||[]){
  const last=t.history.at(-1)
  const request=signal(last?.answer?.result?.report)
  const key=t.id+'-'+t.history.length+'-'+t.phase
  if(c.handled?.includes(key))continue
  if(request)return key+' '+request
  if(t.bugs.length>=2&&t.phase==='dev')return key+' repeated-failure'
  if(['HIGH','RECOVERY'].includes(c.plan.supervision)&&last?.phase==='lead')return key+' design-review'
 }
}
export function shared(g,role){
 const c=g.chief25
 if(g.director26){
  const d=g.director26,s=g.sprints.find(x=>x.id===g.active)
  const independent=['qa','review'].includes(role)
  return {goal:g.contract.goal,success:g.contract.targets.map(t=>[t.id,t.criteria]),objective:s?.repairScope||s?.outcome,
   guidance:independent?undefined:[d.assignment?.direction||d.strategy||g.contract.goal],
   owner:Object.entries(g.decisions).filter(([k,v])=>v.answer&&(k.startsWith('owner26-')||g.contract.targets.some(t=>t.id===k))).map(([k,v])=>[v.question,v.choices[v.answer]]),
   rule:'The original contract prevails. Report concrete blockers and evidence. Prefix an intervention request with NEED_CONTEXT, NEED_SUPPORT, SCOPE_CHANGE, CHALLENGE or BLOCKED.'}
 }
 if(!c)return
 const independent=['qa','review'].includes(role)
 return {goal:g.contract.goal,owner:c.owner,brief:c.brief,success:c.success,
  objective:c.plan.objective,contribution:c.plan.priority,why:independent?undefined:c.plan.why,
  capabilities:c.map,product:c.live,priorGaps:c.findings,
  guidance:independent?undefined:[c.plan.report,c.consultation],
  rule:'Owner contract and original checks prevail. Chief advice is advisory. Independently verify claims with original evidence. To request intervention prefix report with NEED_CONTEXT, NEED_SUPPORT, SCOPE_CHANGE, CHALLENGE or BLOCKED plus specific evidence. DEV may prefix CONTINUE for another focused attempt. Never claim success without evidence.'}
}
export function packet25(role){
 const id=process.env.NS_GOAL_ID
 if(!id||!/^[-a-z0-9]+$/.test(id))return
 const file='.agile/goals/'+id+'/goal.json'
 if(fs.existsSync(file))return shared(JSON.parse(read(file)),role)
}
export function mapCapabilities(plan,g){
 return plan.capabilities.map(({outcome,modules,gap,validation})=>{
  const related=g.sprints.filter(s=>s.targets.some(t=>modules.includes(t)))
  const evidence=related.filter(s=>s.status==='accepted').map(s=>'.agile/runs/'+s.id+'/board.json')
  const complete=modules.length&&modules.every(t=>related.some(s=>s.status==='accepted'&&s.targets.includes(t)))
  return {outcome,modules,gap,validation,evidence,status:complete?'ENGINEERING ONLY':'UNVERIFIED'}
 })
}
function liveEvidence(g){
 const p=g.product||g.repairArchive?.at(-1)?.result
 const findings=[]
 if(p?.dir)for(const stage of ['baseline','deep']){
  const file=path.join(p.dir,stage+'-validated.json')
  if(fs.existsSync(file)){
   const v=JSON.parse(read(file))
   findings.push({file,pass:v.pass,findings:v.findings})
  }
 }
 return {live:{state:p?.state||'unverified',digest:p?.digest,path:p?.dir,failures:p?.failures},findings}
}
export async function deliberate(g,s,b,event,{ask,dir,save,log}){
 const previous=g.chief25
 const key=hash([s.id,event,g.contract,g.product?.digest,b?.tasks.map(t=>[t.phase,t.history.length])])
 if(previous?.key===key)return previous
 const brief=fs.existsSync('docs/product-brief.md')?read('docs/product-brief.md'):g.contract.goal
 const owner=Object.entries(g.decisions).filter(([k,v])=>v.answer&&g.contract.targets.some(t=>t.id===k)).map(([k,v])=>[k,v.choices[v.answer]])
 const success=g.contract.targets.map(t=>({module:t.id,criteria:t.criteria}))
 const history=previous?.memory||[]
 const {live,findings}=liveEvidence(g)
 const progress=g.sprints.map(x=>({id:x.id,targets:x.targets,status:x.status,needs:x.needs,review:x.alignment?.result?.report}))
 const evidence={goal:g.contract.goal,brief,owner,success,progress,live,findings,
  previous:previous?.plan,learning:history.map(x=>({...x})),checks:s.capabilityChecks?.map(x=>[x.argv,x.ok,x.ok?null:x.output.slice(-800)]),event,sprint:s.id,scope:s.repairScope||s.outcome,
  pastRepairs:(g.repairArchive||[]).map(x=>[x.sprint.id,x.result.target,x.result.repair]),
  scopeHistory:g.scopeArchive?.map(x=>[x.parent,x.audit,x.fixture]),
  workers:b?.tasks.map(t=>({id:t.id,phase:t.phase,bugs:t.bugs.slice(-2).map(x=>x.reason.report),latest:t.history.at(-1)?.answer?.result?.report}))}
 log(g,'chief25',s.id+' '+event)
 const instruction='Act as persistent Chief. Include outcome, specific customer action, benefit and contribution by each relevant specialist in priority and report. Evaluate original customer intent, actual verified capabilities, gaps, why prior engineering missed them, next outcome plan and any real owner decision. Map customer outcomes to exact existing module IDs. For each state evidence gap and validation needed. Focus current priority on this sprint. Prior live evidence is historical. Never equate engineering acceptance with live success. next is a pending sprint ID or none. Use CONSULT for a specialist second opinion, OWNER only for a material policy or permission conflict with a precise question. Handle ordinary technical failures yourself. Give a concrete direction to the current worker. Keep all fields concise.'
 const plan=await ask('chief',{...evidence,instruction},schema,{sprint:s.id,task:'chief25'})
 assert(plan.report?.trim()&&plan.capabilities?.length&&plan.objective?.trim(),'Empty Chief plan')
 const map=mapCapabilities(plan,g)
 if(s.capabilityChecks)for(const m of map)if(m.modules.some(t=>s.targets.includes(t)))m.evidence.push(dir+s.id+'-capability.json')
 let consultation
 if(plan.action==='CONSULT'){
  assert(['ba','designer','lead','qa','review'].includes(plan.specialist))
  consultation=(await ask(plan.specialist,{...evidence,question:plan.question,instruction:'Provide evidence-based advisory guidance only. Do not change constraints.'},['report'],{sprint:s.id,task:'consult25'})).result.report
 }
 const entry={at:new Date().toISOString(),event,sprint:s.id,priority:plan.priority,why:plan.why,lesson:plan.lesson,key}
 const memory=compress([...history,entry],1048576)
 save(dir+'chief25/'+key+'.json',{entry,evidence,plan,map,consultation})
 const handled=previous?.sprint===s.id?[...previous.handled]:[]
 handled.push(event.split(' ')[0])
 const c=g.chief25={key,contract:hash(g.contract),sprint:s.id,plan,map,brief,success,owner,live,findings,consultation,handled,
  memory:memory.recent,archived:(previous?.archived||0)+memory.archived}
 if(g.sprints.some(t=>t.status==='pending'&&t.id===plan.next))g.priority=plan.next
 log(g,'chief-plan',plan.supervision+' '+plan.priority)
 return c
}
export function chiefRows(c){
 if(!c)return ['等待 Chief 首次評估']
 const p=c.plan
 return ['目標   '+p.objective,'監督   '+p.supervision+' / '+p.action,'優先   '+p.priority,'原因   '+p.why,'下一步   '+p.next,
 '上輪產品驗收   '+c.live.state,'能力與證據   工程通過不代表實機通過',
 ...c.map.flatMap(m=>[m.status+'   '+m.outcome,'缺口   '+m.gap,'驗證   '+m.validation,...m.evidence]),
 ...c.findings.flatMap(x=>[x.file,...x.findings]),'經驗   '+p.lesson,'歷史記錄   '+(c.archived+c.memory.length),...c.memory.slice(-5).map(x=>x.event+' '+x.priority)]
}
export function probe25(g,s,run,root){
 const selected=new Set(s.targets)
 for(const m of g.chief25?.map||[]){
  if(m.modules.some(x=>selected.has(x)))for(const id of m.modules){
   if(g.sprints.some(x=>x.status==='accepted'&&x.targets.includes(id)))selected.add(id)
  }
 }
 const checks=g.contract.targets.filter(t=>selected.has(t.id)).flatMap(t=>t.checks)
 if(!s.parentRepair&&(selected.has('cli')||selected.has('platform')))for(const x of g.scenarios||[])checks.push(['node','tools/agile/scenario24.mjs',x.file,x.digest])
 return run({checks:[...new Map(checks.map(c=>[JSON.stringify(c),c])).values()]},root)
}
export async function fitChief(body,input,count=localCount){
 const learning=input.learning||[]
 const build=()=>JSON.stringify(body.messages)
 const bytes=()=>Buffer.byteLength(build())
 let used=bytes(),method='byte ceiling'
 if(used>=262144*.85){
  try{used=await count(build());method='tokenizer'}catch{}
 }
 let dropped=0
 if(used>=262144*.85){
  while(learning.length&&bytes()>262144*.45){
   const n=Math.ceil(learning.length/2)
   learning.splice(0,n);dropped+=n
   body.messages.at(-1).content=JSON.stringify({...input,archivedLessons:dropped})
  }
  if(dropped){
   try{used=await count(build());method='tokenizer'}catch{used=bytes();method='byte ceiling'}
  }
 }
 return {used,method,dropped}
}
async function localCount(content){
 const r=await fetch('https://qwen4.localhost:1355/tokenize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({content}),signal:AbortSignal.timeout(15000)})
 assert(r.ok)
 const data=await r.json()
 assert(Array.isArray(data.tokens))
 return data.tokens.length
}