import {ask,validate} from './runner.mjs'
import assert from 'node:assert/strict'

const str={type:'string'}
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
const array=items=>({type:'array',items})
const schema=obj({sprints:array(obj({milestone:str,outcome:str,targets:array(str),after:array(str)}))})
export function charter(c){
 assert(/^[a-z][a-z0-9-]{0,27}$/.test(c.id)&&c.targets?.length&&c.targets.length<=50)
 validate({...c,stories:c.targets})
 for(const t of c.targets){
  assert(!/^(issue-|budget-|planning-|constructor$|prototype$)/.test(t.id),'Reserved target key')
  assert(t.checks.some(c=>!(c[0]==='node'&&c[1]==='--check')&&c[0]!=='git'),'Include behavioral tests')
  for(const f of t.files)assert(!/^(?:tools\/agile|node_modules|docs\/product-brief\.md|package(?:-lock)?\.json)/i.test(f),'Protect development infrastructure')
  if(t.decision)assert(t.decision.question?.trim()&&Object.keys(t.decision.choices).length>=2&&Object.entries(t.decision.choices).every(([k,v])=>/^[a-z0-9-]+$/.test(k)&&typeof v==='string'&&v.trim()))
 }
}
export function sequence(c,p){
 const all=c.targets.map(t=>t.id)
 assert.deepEqual(p.sprints.flatMap(s=>s.targets).sort(),[...all].sort(),'Plan must cover every target exactly once')
 const order=new Set()
 return p.sprints.map((s,i)=>{
  assert(s.milestone.trim()&&s.outcome.trim()&&s.targets.length,'Empty sprint')
  const members=c.targets.filter(t=>s.targets.includes(t.id))
  if(members.some(t=>t.decision))assert(members.length===1,'Keep pending decisions separate')
  const needs=[...new Set([...s.after,...members.flatMap(t=>t.depends||[])])].filter(k=>!s.targets.includes(k))
  assert(needs.every(k=>order.has(k)),'Dependency must come first')
  s.targets.forEach(k=>order.add(k))
  return {...s,id:c.id+'-s'+(i+1),needs,status:'pending'}
 })
}
export async function plan(c,prior=[]){
 charter(c)
 let problem=''
 for(let i=0;i<3;i++){
  const p=await ask('chief',{goal:c.goal,targets:c.targets.map(({id,criteria,depends,decision})=>({id,criteria,depends,decision})),prior,problem,
  instruction:'Plan milestones as observable customer outcomes. Deliver the earliest feasible thin end-to-end workflow first. Group complementary targets across modules when safe. In each outcome name the user action, its benefit and how to validate it with existing checks. Use every target ID exactly once in targets. Put dependencies first. after is an array of earlier target IDs ONLY for unavoidable prerequisites, otherwise []. Isolate each decision target in a separate sprint. Independent tasks can run while pending. Do not add scope or new acceptance requirements. No invented dependencies. Keep outcomes concise.'},schema)
  try{return sequence(c,p)}catch(e){problem=e.message.slice(0,300)}
 }
 throw Error('Planning failed: '+problem)
}
