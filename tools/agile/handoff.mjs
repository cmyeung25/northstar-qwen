import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../../',import.meta.url)))
const [goal,owner,token]=process.argv.slice(2)
if(!/^[a-z][a-z0-9-]{0,27}$/.test(goal)||!/^\d+$/.test(owner)||!token)throw Error('Pass goal, original PID and pause timestamp')
const base='.agile/goals/'+goal+'/'
const read=p=>fs.readFileSync(p,'utf8').trim()
const lock='.agile/runs/worker.lock'
const log=(...a)=>console.log(new Date().toISOString(),...a)
log('watching',goal,owner,token,'handoff pid',process.pid)
while(true){
 if(!fs.existsSync(base+'pause')||read(base+'pause')!==token){log('cancelled: pause changed');break}
 const g=JSON.parse(read(base+'goal.json'))
 if(String(g.pid)!==owner||!['running','paused'].includes(g.state)){log('cancelled: owner/state changed',g.state);break}
 if(fs.existsSync(lock)){
   if(read(lock)!==owner){log('cancelled: lock changed');break}
   try{process.kill(Number(owner),0)}catch(e){if(e.code==='ESRCH'){log('interrupted; inspect stale lock');break}}
 }else{
   if(g.state!=='paused'||g.events.at(-1)?.event!=='paused'||read(base+'pause')!==token){log('cancelled: no matching checkpoint');break}
   const result=spawnSync(process.execPath,['--use-system-ca','tools/agile/goal.mjs','resume',goal],{encoding:'utf8',windowsHide:true})
   log('resumed at checkpoint',result.status,result.stdout,result.stderr)
   process.exitCode=result.status??1
   break
 }
 await sleep(3000)
}