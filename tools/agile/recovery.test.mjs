// Offline fault injection against a disposable project copy.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const src=fileURLToPath(new URL('.',import.meta.url))
const root=fs.mkdtempSync(path.join(os.tmpdir(),'northstar-sprint-'))
const tools=path.join(root,'tools/agile')
fs.cpSync(src,tools,{recursive:true})
function run(args,expected=0,cli='runner.mjs'){
  const r=spawnSync(process.execPath,[path.join(tools,cli),...args],{cwd:root,encoding:'utf8',timeout:15000})
  assert.equal(r.status,expected,r.stderr+r.stdout)
  return r.stderr+r.stdout
}
try{
  run(['init','demo'])
  const dir=path.join(root,'.agile/runs/savings-smoke')
  const state=path.join(dir,'board.json')
  const load=()=>JSON.parse(fs.readFileSync(state))
  const s=load(),t=s.tasks[0]
  s.chief={result:{report:'fixture'}}
  t.phase='dev'
  const file=path.join(dir,'sample/savings.mjs')
  const pending=path.join(dir,'cash-pending.json')
  const next='export function savings(monthlyIncome, annualCost) {return monthlyIncome - annualCost / 12}'
  const event={phase:'dev',at:'simulated',original:{'savings.mjs':fs.readFileSync(file,'utf8')},answer:{result:{file0:next}}}
  fs.writeFileSync(state,JSON.stringify(s))
  fs.writeFileSync(pending,JSON.stringify(event))
  const lock=path.join(root,'.agile/runs/worker.lock')
  const control=(args,code=0)=>run(args,code,'control.mjs')
  assert.match(control(['auto'],1),/No eligible/)
  control(['select',s.id])
  const job=path.join(dir,'job.json')
  fs.writeFileSync(job,JSON.stringify({state:'running',pid:process.pid}))
  control(['stop'])
  assert(fs.existsSync(path.join(dir,'pause')))
  fs.writeFileSync(job,JSON.stringify({state:'idle'}))
  fs.writeFileSync(lock,String(process.pid))
  for(const op of ['auto','qa'])assert.match(control([op],1),/Worker busy/)
  fs.writeFileSync(job,JSON.stringify({state:'paused'}))
  assert.match(control(['resume'],1),/Worker busy/)
  fs.writeFileSync(job,JSON.stringify({state:'idle'}))
  fs.writeFileSync(state,JSON.stringify({...s,goal:'changed'}))
  assert.match(control(['auto'],1),/No eligible/)
  fs.writeFileSync(state,JSON.stringify(s))
  console.log('PASS CLI no-ID routing and changed-plan invalidation')
  assert.match(run(['recover',s.id],1),/Worker active/)
  fs.unlinkSync(lock)
  fs.writeFileSync(file,'external edit')
  assert.match(run(['recover',s.id],1),/Conflict during recovery/)
  assert.equal(fs.readFileSync(file,'utf8'),'external edit')
  fs.writeFileSync(file,event.original['savings.mjs'])
  run(['recover',s.id])
  assert.equal(load().tasks[0].phase,'qa')
  assert.equal(fs.readFileSync(file,'utf8'),next)
  assert(!fs.existsSync(pending))
  const recovered=load()
  recovered.tasks[0].phase='escalated'
  recovered.tasks[0].repairs=3
  fs.writeFileSync(state,JSON.stringify(recovered))
  run(['retry',s.id,t.id])
  assert.equal(load().tasks[0].phase,'lead')
  assert.equal(load().tasks[0].repairs,0)
  console.log('PASS single worker, conflict protection, interrupted write recovery, escalation restart')
}finally{
  assert(path.dirname(root)===os.tmpdir().replace(/[\\/]$/,'')&&path.basename(root).startsWith('northstar-sprint-'))
  fs.rmSync(root,{recursive:true,force:true})
}
