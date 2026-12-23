import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
const cwd=process.cwd(),root=fs.mkdtempSync(path.join(os.tmpdir(),'centre23-'))
const tools=path.join(root,'tools/agile')
fs.cpSync(fileURLToPath(new URL('.',import.meta.url)),tools,{recursive:true})
const orig=globalThis.fetch
try{
 process.chdir(root)
 const id='sample',dir='.agile/goals/sample/'
 fs.mkdirSync(dir,{recursive:true});fs.mkdirSync('.agile/runs')
 fs.writeFileSync('.agile/goals/current',id)
 const goal={contract:{goal:'offline',targets:[]},state:'paused',events:[],sprints:[],decisions:{policy:{question:'choose',choices:{a:'test',b:'wait'}}}}
 const save=()=>fs.writeFileSync(dir+'goal.json',JSON.stringify(goal))
 save()
 const api=await import(pathToFileURL(path.join(tools,'centre.mjs')))
 const {snapshot,render}=await import(pathToFileURL(path.join(tools,'workbench.mjs')))
 globalThis.fetch=async url=>{assert(url.endsWith('/health'));throw Error('offline')}
 const h=await api.sample()
 assert.equal(h.model,'offline')
 for(let i=0;i<8;i++)assert(render({...snapshot(),online:h.model},i).length>80)
 await assert.rejects(api.control('answer',id,'policy','bad'))
 await api.control('answer',id,'policy','a')
 assert.equal(JSON.parse(fs.readFileSync(dir+'answers/policy.json')).choice,'a')
 await assert.rejects(api.control('answer',id,'policy','b'))
 await assert.rejects(api.control('resume',id),/離線/)
 const cli=(...args)=>spawnSync(process.execPath,['tools/agile/goal.mjs',...args],{encoding:'utf8',windowsHide:true,timeout:12000})
 assert.match(cli('inbox').stdout,/已提交待套用 1/)
 goal.decisions.more=goal.decisions.policy;save()
 assert.equal(cli('reply','sample/more=b').status,0)
 assert.equal(snapshot().pending.length,0)
 goal.state='running';goal.pid=process.pid;goal.active='sample-s1';goal.sprints=[{id:goal.active,status:'building',targets:['test'],needs:[]}]
 save()
 await api.control('sprint',id)
 assert.equal(snapshot().scheduled.mode,'sprint')
 await api.control('step',id)
 assert.equal(snapshot().scheduled.mode,'step')
 await assert.rejects(api.control('model stop',id))
 goal.pid=2147483646;save()
 assert.match((await api.sample()).warnings.join(' '),/退出/)
 assert.equal(snapshot().state,'interrupted')
 fs.unlinkSync(dir+'pause-after.json')
 assert(!api.eligible(api.registry()))
 fs.mkdirSync('.agile/runs/sample-s1')
 fs.writeFileSync('.agile/runs/sample-s1/board.json','{}')
 fs.writeFileSync('.agile/runs/worker.lock',String(goal.pid))
 fs.writeFileSync(dir+'owner.json',JSON.stringify({pid:goal.pid,goal:id}))
 assert(api.eligible(api.registry()))
 fs.writeFileSync('.agile/runs/sample-s1/test-pending.json','{}')
 assert(!api.eligible(api.registry()))
 fs.unlinkSync('.agile/runs/sample-s1/test-pending.json')
 fs.unlinkSync('.agile/runs/sample-s1/board.json')
 fs.unlinkSync('.agile/runs/worker.lock')
 api.recoverMode(true);assert(api.registry().auto);api.recoverMode(false)
 goal.state='paused';goal.sprints[0].status='blocked';save()
 globalThis.fetch=async url=>{assert(url.endsWith('/health'));return new Response('{"status":"ok"}')}
 assert.equal((await api.sample()).model,'online')
 await assert.rejects(api.control('model start',id),/載入中/)
 await assert.rejects(api.control('model stop',id),/只可停止/)
 await api.control('resume',id)
 let g
 for(let i=0;i<100;i++){
  await sleep(100);g=JSON.parse(fs.readFileSync(dir+'goal.json'))
  if(g.state==='waiting'&&!fs.existsSync('.agile/runs/worker.lock'))break
 }
 assert.equal(g.state,'waiting')
 assert.equal(g.decisions.policy.answer,'a')
 assert.equal(g.decisions.more.answer,'b')
 console.log('PASS 23 offline 8 views, decision roundtrip, duplicates, pause, dead worker, health recovery, detached resume without inference')
}finally{
 globalThis.fetch=orig;process.chdir(cwd)
 assert.equal(path.dirname(root),path.normalize(os.tmpdir()))
 assert.match(path.basename(root),/^centre23-[\w-]+$/)
 fs.rmSync(root,{recursive:true,force:true,maxRetries:6,retryDelay:150})
}