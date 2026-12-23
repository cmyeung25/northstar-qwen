import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {assessment} from './runtime.mjs'

export function benchmark(g,state){
 const env={blocked:g.sprints.filter(x=>x.status==='blocked').map(x=>x.id)}
 const e=state.events
 const first=e.findIndex(x=>x.event==='tool'&&x.name==='submit_recovery')
 const before=first<0?e:e.slice(0,first)
 const calls=before.filter(x=>x.event==='tool'&&!x.error)
 const tests=calls.filter(x=>x.name==='run_test').map(x=>({id:x.args.id,passed:x.output.filter(t=>t.ok).length,total:x.output.length}))
 const decisions=e.filter(x=>x.event==='evaluation').map(x=>({at:x.at,verdict:x.verdict.verdict,reason:x.verdict.report}))
 return {goal:state.goal,run:state.run,status:state.status,initialBlocked:env.blocked,
  beforeFirstSubmission:assessment(env,before),total:assessment(env,e),
  voluntaryChecks:tests,files:[...new Set(calls.filter(x=>x.name==='read_file').map(x=>x.args.path))],
  firstSubmission:first<0?null:e[first].at,rejectedRequests:e.filter(x=>x.name==='submit_recovery'&&x.error).map(x=>x.error),
  independentReviews:decisions,requestedOwner:e.some(x=>x.name==='request_decision'),checkpointCount:calls.filter(x=>x.name==='checkpoint').length,
  next:state.controller||state.question||state.error||state.status,
  interpretation:'Only observed agent-selected actions are counted. Mandatory controller checks and independent re-execution are excluded from voluntaryChecks. Approval permits retry and is not product acceptance.'}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 process.chdir(fileURLToPath(new URL('../../',import.meta.url)))
 const id=process.argv[2]
 assert(/^[a-z][a-z0-9-]{0,27}$/.test(id))
 const base='.agile/agent26/'+id
 const json=p=>JSON.parse(fs.readFileSync(p,'utf8'))
 const run=process.argv[3]||json(base+'/latest.json').run
 assert(/^[a-f0-9-]{36}$/.test(run))
 const dir=path.join(base,run)
 const original=json(dir+'/copy/.agile/goals/'+id+'/goal.json')
 const state=json(dir+'/state.json')
 console.log(JSON.stringify(benchmark(original,state),null,2))
}