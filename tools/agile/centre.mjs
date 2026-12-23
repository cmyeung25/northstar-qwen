import fs from 'node:fs'
import path from 'node:path'
import {spawn,spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {setTimeout as sleep} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {atomicState} from './runtime-io.mjs'
const self=fileURLToPath(import.meta.url),root=path.resolve(path.dirname(self),'../..')
const base='.agile/centre/',lock='.agile/runs/worker.lock'
const exists=fs.existsSync,read=f=>fs.readFileSync(f,'utf8').trim()
const json=f=>exists(f)?JSON.parse(read(f)):null
const save=(file,x)=>{fs.mkdirSync(base,{recursive:true});atomicState(base+file+'.json',JSON.stringify(x))}
const alive=p=>{if(!Number.isSafeInteger(p)||p<1)return false;try{process.kill(p,0);return true}catch(e){return e.code!=='ESRCH'}}
export function registry(){
 const id=read('.agile/goals/current')
 assert(/^[a-z][a-z0-9-]{0,27}$/.test(id))
 const dir='.agile/goals/'+id+'/',g=json(dir+'goal.json'),owner=json(dir+'owner.json')||{}
 const holder=exists(lock)?Number(read(lock)):null
 const running=g.state==='running',worker=running&&alive(g.pid),child=owner.pid===g.pid&&alive(owner.child)?owner.child:null
 const pending=Object.entries(g.decisions).filter(([k,v])=>!v.answer&&!exists(dir+'answers/'+k+'.json'))
 const active=json('.agile/priority/active.json')
 const last=g.events.at(-1)
 const warnings=[]
 if(running&&!worker)warnings.push('Controller 已退出，需核對 checkpoint')
 if(holder&&!alive(holder))warnings.push('殘留工作鎖，R 由 Goal Controller 驗證擁有者')
 if(worker&&holder!==g.pid)warnings.push('工作鎖與 PID 未對應')
 if(worker&&active?.goal===id&&Date.now()-active.at>30000)warnings.push('心跳超過 30 秒，可能已轉入其他階段')
 if(worker&&Date.now()-Date.parse(last?.time)>3600000&&(!active||Date.now()-active.at>30000))warnings.push('超過一小時未見新步驟或心跳')
 if(g.state==='error')warnings.push('Goal 出錯，查看 3 決策或 8 事件')
 const paused=exists(dir+'pause')||exists('.agile/runs/'+g.active+'/pause')
 const policy=json(base+'recovery.json');return {auto:policy?.id===id&&policy.enabled,id,dir,g,worker,child,holder,pending,warnings,paused,owner,active}
}
export async function health(){
 try{
 const r=await fetch('https://qwen4.localhost:1355/health',{signal:AbortSignal.timeout(1600),redirect:'error'})
 return r.ok&&(await r.json()).status==='ok'?'online':r.status===503?'loading':'offline'
 }catch{return 'offline'}
}
export function status(){
 const h=json(base+'health.json')
 return {...h,watching:!!h&&alive(h.pid)&&Date.now()-h.at<20000}
}
function launch(exe,args,log){
 fs.mkdirSync(base,{recursive:true})
 const fd=fs.openSync(base+log+'.log','a')
 try{
 const child=spawn(exe,args,{cwd:root,windowsHide:true,detached:true,stdio:['ignore',fd,fd]})
 assert(child.pid,'啟動失敗');child.unref();return child.pid
 }finally{fs.closeSync(fd)}
}
function shell(cmd){
 const r=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',cmd],{encoding:'utf8',windowsHide:true,timeout:20000})
 assert(r.status===0,r.stderr||'本機程序核對失敗');return r.stdout.trim()
}
async function model(action,x,online){
 const saved=json(base+'model.json')
 if(action==='model start'){
  assert(online==='offline'&&!alive(saved?.pid),'模型已啟動或載入中')
  const list=shell('portless list; if($LASTEXITCODE){exit 1}; if(Get-Process llama-server -ErrorAction SilentlyContinue){exit 2}')
  assert(!list.includes('qwen4.localhost'),'路由已存在，請用 PortKiller 核對')
  assert(exists('C:/llama/start-qwen4.bat'))
  const pid=launch('cmd.exe',['/d','/c','C:\\llama\\start-qwen4.bat'],'model')
  save('model',{pid,at:Date.now()});return '已要求啟動，按 6 查看健康狀態'
 }
 assert(!x.worker&&!x.child&&!x.holder&&!['running'].includes(x.g.state),'請先暫停 Worker')
 assert(alive(saved?.pid),'只可停止由本工作台啟動的模型')
 const r=await fetch('https://qwen4.localhost:1355/slots',{signal:AbortSignal.timeout(2000),redirect:'error'})
 const slots=await r.json()
 assert(r.ok&&Array.isArray(slots)&&slots.length&&!slots.some(s=>s.is_processing),'模型忙碌或狀態未明')
 shell(`$all=Get-CimInstance Win32_Process; $p=@($all|Where-Object {$_.Name -eq 'llama-server.exe' -and $_.ExecutablePath -eq 'C:\\llama\\llama-server.exe' -and $_.CommandLine -match '--alias qwen4'}); if($p.Count -ne 1){exit 2}; $n=$p[0]; for($i=0;$i -lt 10 -and $n;$i++){if($n.ProcessId -eq ${saved.pid} -and $n.CommandLine -match 'start-qwen4.bat' -and [math]::Abs(([DateTimeOffset]$n.CreationDate).ToUnixTimeMilliseconds()-${Number(saved.at)}) -lt 15000){Stop-Process -Id $p[0].ProcessId -ErrorAction Stop;exit 0};$parent=$n.ParentProcessId;$n=$all|Where-Object ProcessId -eq $parent};exit 3`)
 return '已要求停止本工作台啟動的 Qwen4'
}
export async function control(action,id,key,choice,probe=health){
 const x=registry()
 assert(x.id===id,'Goal 已改變，請重新選擇')
 let args
 if(action==='answer'){
  assert(/^[a-z0-9][a-z0-9-]*$/.test(key),'Invalid decision key')
  const d=x.pending.find(([k])=>k===key)?.[1]
  assert(d&&Object.hasOwn(d.choices,choice),'選項已變更')
  args=['answer',id,key,choice]
 }else if(['step','sprint','acceptance'].includes(action)){
  assert(x.worker,'目前沒有運行中的 Goal');args=['pause-after',id,action]
 }else if(action==='resume'||action==='start'){
  assert(!x.worker&&!x.child&&!x.pending.length,'請先處理決策或確認 Worker 已退出')
  assert(action==='start'?x.g.state==='ready':['paused','waiting','running','error'].includes(x.g.state),'目前狀態不可執行')
  if(x.g.state==='running')assert(eligible(x),'未確認安全 checkpoint，請先查看 7 健康')
  assert(await probe()==='online','模型離線，請先按 6 啟動')
  args=[action,id]
 }else if(['model start','model stop'].includes(action))return model(action,x,await probe())
 else throw Error('不支援此操作')
 const r=spawnSync(process.execPath,['--use-system-ca','tools/agile/goal.mjs',...args],{cwd:root,windowsHide:true,encoding:'utf8',timeout:25000})
 assert(r.status===0,r.stderr||'控制器未完成')
 return action==='answer'?'已提交，暫停狀態保持；需要時按 R':r.stdout.trim()
}
export function watch(){
 if(status().watching)return '監察中'
 return 'Supervisor PID '+launch(process.execPath,['--use-system-ca',self,'watch'],'watch')
}
export async function sample(probe=health){
 const x=registry(),model=await probe()
 if(model!=='online'&&x.worker)x.warnings.push('模型未就緒，檢查連線或手動暫停')
 const h={pid:process.pid,at:Date.now(),goal:x.id,state:x.g.state,worker:x.worker?x.g.pid:null,child:x.child,model,warnings:x.warnings}
 const prev=json(base+'health.json')
 if(exists(base+'events.jsonl')&&fs.statSync(base+'events.jsonl').size>1048576)fs.renameSync(base+'events.jsonl',base+'events.previous.jsonl')
 save('health',h)
 if(JSON.stringify({...prev,at:0})!==JSON.stringify({...h,at:0}))fs.appendFileSync(base+'events.jsonl',JSON.stringify(h)+'\n')
 return h
}
export function eligible(x){
 if(x.g.state!=='running'||x.worker||x.child||x.paused||x.pending.length||x.holder!==x.g.pid||x.owner.pid!==x.g.pid||x.owner.goal!==x.id||!x.g.active||!x.g.sprints.some(s=>s.id===x.g.active&&s.status==='building'))return false
 const dir='.agile/runs/'+x.g.active
 return !exists(x.dir+'qa21-pending.json')&&!exists(x.dir+'pause-after.json')&&exists(dir+'/board.json')&&!fs.readdirSync(dir).some(f=>f.endsWith('-pending.json'))
}
export function recoverMode(enable){
 const x=registry()
 save('recovery',{id:x.id,enabled:enable})
 return enable?'已准許一次安全恢復':'自動恢復已關閉'
}
async function recoverIfSafe(h){
 const x=registry(),mode=json(base+'recovery.json')
 if(!mode?.enabled||mode.id!==x.id||h.model!=='online'||!eligible(x))return
 if(Date.now()-fs.statSync(lock).mtimeMs<30000||Date.now()-fs.statSync(x.dir+'goal.json').mtimeMs<30000)return
 if(!eligible(registry()))return
 save('recovery',{id:x.id,enabled:false,attempt:Date.now()})
 console.log(await control('resume',x.id))
}
async function supervise(){
 fs.mkdirSync(base,{recursive:true})
 const f=base+'watch.lock'
 if(exists(f)){const p=Number(read(f));if(!p||alive(p))return;fs.renameSync(f,f+'.'+Date.now())}
 fs.writeFileSync(f,String(process.pid),{flag:'wx'})
 try{
  while(true){
   try{if(json(base+'stop.json')?.pid===process.pid)break;await recoverIfSafe(await sample())}catch(e){console.error(new Date(),e.message)}
   await sleep(5000)
  }
 }finally{if(exists(f)&&Number(read(f))===process.pid)fs.unlinkSync(f)}
}
export function unwatch(){const h=status();assert(h.watching);save('stop',{pid:h.pid});return '監察將於 5 秒內停止'}
if(process.argv[1]&&path.resolve(process.argv[1])===self){
 process.chdir(root)
 if(process.argv[2]==='watch')await supervise()
 else if(process.argv[2]==='status')console.log(JSON.stringify({supervisor:status(),worker:registry().worker}))
}