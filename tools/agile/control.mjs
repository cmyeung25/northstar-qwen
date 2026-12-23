import {publish} from './runtime-io.mjs'
import fs from 'node:fs'
import {spawn,spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../../',import.meta.url)))
import {mark,resolve} from './context.mjs'
let [op,id,...args]=process.argv.slice(2)
const root='.agile/runs/'
let dir,board,job,pause
const exists=fs.existsSync, read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
function save(p,x){const tmp=p+randomUUID();fs.writeFileSync(tmp,JSON.stringify(x));publish(tmp,p)}
const run=(...a)=>spawnSync(process.execPath,['--use-system-ca','tools/agile/runner.mjs',...a],{stdio:'inherit',windowsHide:true}).status??1
const alive=p=>{try{process.kill(p,0);return true}catch(e){return e.code!=='ESRCH'}}
const valid=x=>/^[a-z][a-z0-9-]{0,49}$/.test(x||'')
function current(){
  if(!exists(job))return {state:'idle'}
  const j=read(job)
  if(j.state==='running'&&!alive(j.pid))j.state='interrupted'
  return j
}
function main(){
 if(!id&&['auto','resume','stop','fix','review','qa'].includes(op))id=resolve(op)
 dir=root+id+'/';board=dir+'board.json';job=dir+'job.json';pause=dir+'pause'
 if(!op||op==='help')return console.log('new | select <id> | new <id> "goal" | new-file <id> <brief.md> | init <id> | demo <id> | auto/resume/stop/qa/review/fix/status [id] | npm run board -- [id] [--watch]')
 if(op==='new-file'){
   assert(valid(id)&&!exists(board)&&/^docs\/[\w-]+\.md$/.test(args[0]))
   return run('plan',id,fs.readFileSync(args[0],'utf8'))
 }
 if(op==='new'&&!id)return spawnSync(process.execPath,['tools/agile/context.mjs','new'],{stdio:'inherit'}).status
 if(op==='status'&&!id){
   for(const d of fs.readdirSync(root))if(valid(d)&&exists(root+d+'/board.json'))console.log(d,read(root+d+'/board.json').tasks.map(t=>t.id+'='+t.phase))
   return
 }
 assert(valid(id),'Specify a lowercase sprint id')
 if(op==='new'){
   assert(args.join(' ').trim()&&!exists(board))
   return run('plan',id,args.join(' '))
 }
 if(op==='init'){
   const p='.agile/drafts/'+id+'.json'
   assert.equal(read(p).id,id)
   const code=run('init',p);if(!code)mark(id,'confirmed');return code
 }
 if(op==='demo')return run('init','demo',id)
 assert(exists(board),'Initialize reviewed draft first')
 if(op!=='status')assert(!read(board).ownerGoal,'Goal-managed sprint. Use /goal-status or /goal-resume instead.')
 if(op==='_worker')for(let i=0;i<50&&(!exists(job)||read(job).key!==args[1]);i++)Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,100)
 if(op==='select'){assert(current().state!=='running','Already running');mark(id,'confirmed');console.log('Confirmed',id);return}
 const j=current()
 if(op==='status'){console.log(j,read(board).audit?.results.map(x=>[x.id,x.ok]));return run('status',id)}
 if(op==='stop'){
   assert(j.state==='running','No active worker');fs.writeFileSync(pause,'pause after active stage')
   console.log('Pause requested at next checkpoint for',id,'worker',j.pid);return
 }
 if(op==='_worker'){
  process.env.NS_BACKGROUND='1'
  process.env.NS_SPRINT_ID=id
   const [action,key]=args
   assert.equal(j.key,key)
   const code=run(action,id)
   const state=code===3?'paused':code===0?'completed':code===2?'attention':'error'
   save(job,{...j,state,code,ended:new Date().toISOString()})
   return code
 }
 assert(['auto','resume','qa','review','fix'].includes(op))
 assert(j.state!=='running','Already running')
 assert(!exists(root+'worker.lock'),'Worker busy or stale lock. Check PID.')
 if(op==='auto'||op==='resume')mark(id,'selected')
 const action=op==='auto'?'run':op==='resume'?(j.action==='fix'?'run':j.action||'run'):op
 if(exists(pause))fs.unlinkSync(pause)
 const key=randomUUID(),fd=fs.openSync(dir+'controller.log','a')
 const child=spawn(process.execPath,[fileURLToPath(import.meta.url),'_worker',id,action,key],{detached:true,windowsHide:true,stdio:['ignore',fd,fd]})
 assert(child.pid)
 save(job,{pid:child.pid,action,key,state:'running',started:new Date().toISOString()})
 fs.closeSync(fd);child.unref()
 console.log('Started',id,action,child.pid)
}
try{process.exitCode=main()||0}catch(e){console.error(e.message);process.exitCode=1}
