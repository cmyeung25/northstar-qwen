import {inbox,current,panel} from './steering.mjs'
import {chiefRows} from './chief25.mjs'
import {registry,status,watch,unwatch,recoverMode,control,health} from './centre.mjs'
import {telemetry} from './runtime-io.mjs'
import {inspectRun} from './workbench-live.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {scheduler,slot} from './priority.mjs'
import {recent} from './inference.mjs'
import {input,layout} from './terminal-ui.mjs'
const root=fileURLToPath(new URL('../../',import.meta.url))
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const optional=p=>fs.existsSync(p)?read(p):null
const alive=pid=>{try{if(!Number.isInteger(pid)||pid<1)return false;process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}}
const clock=t=>new Date(t).toTimeString().slice(0,8)
const age=t=>{let n=Math.max(0,Math.floor((Date.now()-new Date(t).getTime())/1000));return n<60?n+'s':Math.floor(n/60)+'m '+n%60+'s'}
const roles={chief:'規劃',ba:'需求分析',designer:'設計',lead:'技術方案',dev:'寫程式',qa:'測試',review:'覆核',done:'完成',escalate:'仲裁',escalated:'受阻'}
const flags={running:'執行中',waiting:'等候處理',interrupted:'程序中斷',error:'執行出錯',paused:'已暫停',completed:'工程完成','final-review':'等候終驗',ready:'準備就緒'}
const tests={'CLI failed or empty':'CLI 未能回覆','HTTP failure or missing evidence':'HTTP 失敗或缺少記錄','missing history':'缺少對話歷史','numeric anchors missing':'未見預期數字','no linked successful tool return':'未見工具成功回傳'}
const clean=x=>String(x).replace(/[\x00-\x1f\x7f-\x9f]/g,' ')
function clip(x,w){let r='',n=0;for(const c of clean(x)){n+=c.codePointAt(0)>255?2:1;if(n>w-2)return r+'..';r+=c}return r}
export function matches(a,id,pid,sprint){
 return !!a&&a.goal===id&&(a.sprint?a.sprint===sprint:a.pid===pid)
}
export function snapshot(){
 const id=fs.readFileSync('.agile/goals/current','utf8').trim()
 if(!/^[a-z][a-z0-9-]{0,27}$/.test(id))throw Error('Invalid goal')
 const dir='.agile/goals/'+id+'/',g=read(dir+'goal.json')
 const state=g.state==='running'&&!alive(g.pid)?'interrupted':g.state
 const s=g.sprints.find(x=>x.id===g.active&&x.status==='building')||g.sprints.find(x=>x.status==='building')
 const b=s?optional('.agile/runs/'+s.id+'/board.json'):null
 const q=telemetry('priority view',()=>scheduler().state(),{mode:'unknown'}),a=q.active
 const experiment=optional('.agile/agent26/'+id+'/latest.json')
 const isolated=a?.task==='agent26'&&a.goal===id&&experiment?.pid===a.pid&&alive(a.pid)
 const live=isolated?a:state==='running'&&matches(a,id,g.pid,s?.id||(a?.task==='chief25'||a?.task==='consult25'?g.active:null))&&alive(a.pid)?a:null
 const task=b?.tasks.find(t=>t.id===live?.task)||b?.tasks.find(t=>t.phase!=='done')
 const last=g.events.at(-1)
 const cursor=optional(dir+'qa21-pending.json')
 const qa=cursor&&/^qa21-[a-zA-Z0-9]{6}$/.test(cursor.name)?dir+cursor.name+'/':null
 const report=qa||(g.product?.dir&&/^qa21-[a-zA-Z0-9]{6}$/.test(path.basename(g.product.dir))?dir+path.basename(g.product.dir):null)
 let view
 if(report&&fs.existsSync(report))try{view=inspectRun(report)}catch{view={progress:'記錄更新中',details:['等待完整記錄']}}
 const pending=Object.entries(g.decisions).filter(([k,d])=>!d.answer&&!fs.existsSync(dir+'answers/'+k+'.json'))
 const infer=recent().filter(x=>x.goal===id).at(-1)
 const active=live?.role||(!b?.chief&&s?'chief':task?.phase)
 const step=live?.task==='director26'?'Phase 26 / '+live.role:isolated?'Agent 26 / '+live.role:live&&!live.sprint?'Goal / '+(live.role==='review'?'目標一致性覆核':roles[live.role]||live.role):qa?'產品驗收 / '+(view?.progress||'準備'):s?(task?.id||s.targets.join(','))+'  /  '+(roles[active]||active||'回歸檢查'):last?.event==='acceptance'?'產品驗收':'Goal / '+(last?.event||state)
 return {agent:experiment,reg:registry(),health:status(),scheduled:optional(dir+'pause-after.json'),view,id,g,state,s,b,task,q,live,last,qa,pending,infer,active,step}
}
function diagnosis(reason){
 const text=String(reason||'')
 if(/active\.json/.test(text)&&/EPERM|EBUSY|EACCES/.test(text))return ['監察狀態檔被拒寫入，檢查檔案佔用及權限後 retry',text.split('\n')[0]]
 if(/fetch failed|transport exhausted/i.test(text))return ['模型連線失敗，先核對健康檢查及 transport.jsonl',text.slice(0,240)]
 return text?[text.slice(0,320)]:[]
}
export function render(x,page=0,w=88,h=26,color=false,offset=0){
 const {id,g,state,s,b,task,q,live,last,qa,pending,infer,active,step}=x
 w=Math.max(w,16);h=Math.max(6,h);const lines=[],add=(v='',c=37,k)=>lines.push([v,c,k])
 const good=state==='running',warn=pending.length||['waiting','error','interrupted','paused','final-review'].includes(state)
 const count=g.sprints.filter(t=>t.status==='accepted').length,total=g.sprints.length
 const p=g.product,n=g.repairArchive?.length||0
 const bar=Math.floor(15*count/Math.max(1,total))
 const agent=g.director26?null:x.agent
 const testing=agent?.status==='running'&&alive(agent.pid)
 const action=testing?'隔離測試中  按 9 查看工具記錄':pending.length?'有 '+pending.length+' 項待決定  按 3 回覆':state==='final-review'?'請做最終驗收':warn?'請查看事件及決策':state==='completed'&&!p?.signedAt?'產品尚未簽收':'暫時毋須介入'
 add('  NORTH STAR   /   '+id+'     '+clock(Date.now())+'   ·   3s',96)
 add('  '+(testing?'Phase 26':flags[state]||state)+'    '+action,warn?93:92)
 if(agent&&page===0)add('  Agent 26   '+(testing?'執行中':agent.status==='running'?'中斷':agent.status)+'  '+(agent.role||'')+'  回合 '+agent.turns+'  [9]',96)
 if(!testing&&pending.length&&page===0)add('  '+(diagnosis(pending[0][1].reason)[0]||pending[0][1].question),93)
 const labels={step:'目前步驟',sprint:'目前 Sprint',acceptance:'Live Product Acceptance'}
 if(x.scheduled)add('  已排定   '+labels[x.scheduled.mode]+' 完成後暫停',93)
 else if(g.pausedAfter)add('  已暫停   '+labels[g.pausedAfter]+' 完成   R 繼續',93)
 if(x.health&&page===0&&!testing)add('  Supervisor '+(x.health.watching?'ON':'OFF')+'    Qwen4 '+(x.online||'checking')+'    Worker '+(x.reg.worker?g.pid:'—')+'    警報 '+Math.max(x.reg.warnings.length,x.health.watching?x.health.warnings.length:0),96)
 if(x.notice)add('  '+x.notice,93)
 add('  '+'─'.repeat(Math.min(38,Math.floor((w-4)/2))),90)
 if(x.menu){
  add('  / COMMANDS     ↑↓ 選擇   Enter 執行   Esc 返回',96)
  for(const item of x.menu.slice(Math.max(0,x.menu.indexOf(x.pick)-Math.max(1,h-12))))add('  '+(item===x.pick?'> ':'  ')+item,item===x.pick?93:37,'cmd:'+item)
 }else if(page===0){
  add('  '+(good||testing?'目前':'最近')+'    '+step,97)
  const item=x.view?.last
  if(qa&&item){
   add('  '+(x.view.running&&good?'目前案例':'最近案例')+'   '+item.label+(item.http?'    HTTP '+item.http:''),96)
   add('  意圖推斷   '+item.intent,97)
   add('  客戶原句   '+(item.message||'等待記錄'))
   add('  工具       '+(item.tools.slice(-2).join(' → ')||'未見呼叫'),36)
  }
  if(!qa&&!testing)add('  Sprint  '+(s?.id||'—')+(s?.gate?'   修復 #'+n:'')+(good?'    PID '+g.pid:''),36)
  if(s)add('  '+Object.keys(roles).slice(0,7).map(k=>k===active?'['+k.toUpperCase()+']':k).join(' > '),96)
  add('  工程    ['+'#'.repeat(bar)+'-'.repeat(15-bar)+']  '+count+'/'+total+' 已接受   修復已派 '+n+' 次 · 下次檢視 '+(Math.floor(n/6)+1)*6)
  add()
  add('  LOCAL QWEN4    /    '+q.mode.toUpperCase()+'    ·    1 slot',96)
  add(live?'  '+live.role.toUpperCase()+'  '+live.effort+'   已用 '+age(live.start)+'    第 '+(live.attempt+1)+' 次嘗試':x.slot?'  模型忙碌   '+(x.slot.decoded??'?')+' tokens   '+(qa&&good?'驗收同步進行，未核實佔用者':'工作歸屬未確認'):good?(qa?'  驗收中，未確認模型負載':'  未確認模型負載，請參考最近記錄'):'  Goal 未運行',live?92:37)
  if(live)add('  '+(live.decoded!=null?live.decoded.toLocaleString('en-US')+' tokens    '+(live.decoded/Math.max(1,(Date.now()-live.start)/1000)).toFixed(1)+' t/s':['agent26','director26'].includes(live.task)?'等待完整模型回覆':live.chunks+' chunks')+'    上限 '+live.tokens+' tokens')
  else if(infer&&!qa)add('  最近推理記錄    '+infer.role+' / '+infer.effort+' / '+infer.status+'   '+clock(infer.at))
  add()
  if(live?.decoded>0&&live.tokens){
   const rate=live.decoded/Math.max(1,(Date.now()-live.start)/1000)
   const ratio=live.decoded/live.tokens
   add('  已用 '+(ratio*100).toFixed(1)+'%   按均速距上限約 '+Math.max(0,Math.ceil((live.tokens-live.decoded)/rate/60))+' 分鐘   '+(live.attempt?'重試中':live.stage!=='whole'?'分段生成':'首次生成'),ratio>=0.9?93:36)
  }
  add('  產品驗收    '+(qa?'本輪未完成   按 4 查看逐題記錄':p?.state==='failed'?'上輪未通過':p?.signedAt&&state==='completed'?'已簽收':p?.state==='final-review'?'等待終驗':'未有結果'),qa?96:p?.state==='failed'?93:37)
  if(g.director26)add('  Phase 26   '+g.director26.current+'   回合 '+g.director26.turns+'   [9]',96)
  else if(g.chief25)add('  Chief   '+g.chief25.plan.supervision+'  '+g.chief25.plan.priority+'  [9]',96)
  if(s?.gate)add('  修復    '+(s.gate.schema?'工具格式錯誤  ·  HTTP 500 Missing tool type':s.gate.defect),93)
  else if(p?.failures?.length)add('  上輪    '+p.failures.map(f=>tests[f]||f).join(' / '),93)
  if(task)add('  檢查    '+(task.checks?.length||0)+' 項要求    已記錄 '+task.bugs.length+' 個問題')
  add()
  add('  最近事件                                   '+(last?age(last.time)+' 前':''),96)
  for(const e of g.events.slice(-3).reverse())add('  '+clock(e.time)+'   '+e.event+'   '+e.detail)
 }else{
  add(['','  WORKERS   /   W 啟動監察','  INBOX   /   ← → 選題   ↑ ↓ 選答案   Enter 確認',qa?'  LIVE  /  本輪驗收   最新案例優先':'  驗收證據  /  最近一次已保存結果','  SPRINT BOARD','  MODEL  /  M 啟動   X 停止自管模型','  HEALTH  /  W 啟動監察','  ACTIVITY  /  最新優先','  CHIEF  /  客戶能力與驗收證據'][page],96)
  const reg=x.reg||{},h=x.health||{},entry=pending[x.question||0]
  const rows=page===8&&g.director26?[
   'PHASE 26   /   '+state+'   PID '+g.pid,
   '目前   '+g.director26.current+'   第 '+g.director26.turns+' 回合',
   '目標   '+g.contract.goal.slice(0,180),
   '策略   '+(g.director26.strategy||g.director26.lastReason||'評估進度中'),
   ...(live?['模型   '+live.role+' / '+live.effort+'   '+age(live.start)]:[]),
   ...g.director26.events.slice().reverse().map(e=>clock(e.at)+'  '+(e.name||e.role||'')+' '+e.event+' '+(e.error||e.summary||'')),
   '歷史能力與證據（上次評估）',...chiefRows(g.chief25)
  ]:page===8?[
   ...(agent?['PHASE 26   '+(testing?'running':agent.status==='running'?'interrupted':agent.status)+'  PID '+agent.pid,'Agent   '+(testing&&live?live.role:agent.role||'—')+'   回合 '+agent.turns+'   工具成功 '+(agent.metrics?.successfulCalls||0)+'   錯誤 '+(agent.metrics?.failedCalls||0),
   ...(agent.question?[agent.question]:[]),...(agent.error?[agent.error]:[]),...(agent.proposal?[agent.proposal.report]:[]),
   ...agent.recent.slice(-10).reverse().map(e=>clock(e.at)+'  '+e.role+'  '+e.event+'  '+(e.name||e.finish||'')+' '+(e.error||'')),'原有 Goal / Chief']:[]),
   '目前   '+(testing?'原 Goal 等候中':step),
   ...(!testing&&live?['模型   '+live.role+' / '+live.effort+'   '+(live.decoded??'?')+' tokens']:[]),
   '最近   '+(last?.event||state)+'  '+(last?.detail||''),
   ...chiefRows(g.chief25)
  ]:page===1?[
   'Supervisor     '+(h.watching?'Watching PID '+h.pid+' · '+age(h.at)+' 前':'Offline'),
   'Controller     '+(reg.worker?'PID '+g.pid:state),
   'Sprint Worker  '+(reg.child?'PID '+reg.child:'—'),
   '工作鎖         '+(reg.holder||'未佔用'),
   'Sprint         '+(s?.id||g.active||'—'),
   '目前任務       '+step,
   '心跳           '+(reg.active?.goal===id?age(reg.active.at)+' 前':'—'),
   '生成           '+(live?live.role+' '+live.effort+' '+(live.decoded??'?')+' / '+live.tokens+' tokens':'未見本 Goal 即時生成'),
   '最近事件       '+(last?clock(last.time)+' '+last.event:'—'),
   ...(g.sprints||[]).filter(t=>t.status==='blocked').map(t=>'BLOCKED  '+t.id+' '+(t.error||'')),...(reg.warnings||[])
  ]:page===2?entry?[((x.question||0)+1)+'/'+pending.length+'  '+entry[0],entry[1].question,...Object.entries(entry[1].choices||{}).map(([a,v],i)=>(i===(x.option||0)?'> ':'  ')+a+'  '+v),...diagnosis(entry[1].reason)]:['沒有待處理項目',...Object.entries(g.decisions||{}).filter(([k,v])=>!v.answer).map(([k])=>'已排隊  '+k+'   R 恢復後處理')]:
  page===4?['工程 '+count+'/'+total+'  ·  修復 '+n+' 次 · 下次檢視 '+(Math.floor(n/6)+1)*6,...g.sprints.map(t=>t.status.toUpperCase().padEnd(10)+' '+t.id+'   '+t.targets.join(', '))]:
  page===5?['Qwen4 35B    '+(x.online||'checking'),'https://qwen4.localhost:1355','啟動設定   256K context   /   parallel 1','模式   '+q.mode,'負載   '+(x.slot||live?'生成中':'未見即時生成'),'啟動模型不會自動恢復 Goal，請另按 R。','只停止由本工作台啟動且閒置的模型。','如啟動失敗，檢查 .agile/centre/model.log 及 PortKiller。']:
  page===6?['監察   '+(h.watching?'PID '+h.pid+' 每 5 秒':'未啟動'),'模型   '+(x.online||'checking'),'OpenCode Hook   '+(Date.now()-optional('.agile/priority/plugin.json')?.at<40000?'online':'offline / 未確認'),'Worker   '+state,...new Set([...(reg.warnings||[]),...(h.watching?h.warnings:[])]),'安全恢復   '+(reg.auto?'允許一次':'手動 R')+'    / recovery on 或 off',...g.events.filter(e=>['retry','error','decision','paused'].includes(e.event)).slice(-8).reverse().map(e=>clock(e.time)+' '+e.event+' '+e.detail)]:
  page===7?g.events.slice().reverse().map(e=>clock(e.time)+'   '+e.event+'   '+e.detail):
  [...(qa?x.view?.details||[]:[]),qa||p?.dir||'未有結果',...(p?.failures||[]).map(f=>tests[f]||f),p?.repair||'',...(b?.tasks||[]).flatMap(t=>[t.id+'  /  '+t.phase,...t.checks.map(c=>c.join(' '))]),...(!qa?x.view?.details||[]:[])]
  if(!rows.length)add('  沒有待處理項目',92)
  const wrapped=rows.flatMap(v=>{const parts=[];let str=clean(v);while(str.length){const sub=clip(str,w-4);if(sub===str){parts.push(str);break}const n=Math.max(1,sub.length-2);parts.push(str.slice(0,n));str=str.slice(n)}return parts})
  for(const row of wrapped.slice(x.ui?0:Math.min(offset,Math.max(0,wrapped.length-h+7)))){
   const choice=page===2&&entry?Object.keys(entry[1].choices).find(k=>row.startsWith('> '+k+'  ')||row.startsWith('  '+k+'  ')):null
   add('  '+row,row.startsWith('> ')?93:37,choice?'choice:'+choice:null)
  }
 }
 if(x.ui){
  const data=lines.map(([v,c,k])=>[clip(v,w),c,k])
  if(x.ui.confirm)data.splice(1,0,['  確認操作',93],...clean(x.ui.confirm.label).match(new RegExp('.{1,'+Math.max(1,w-5)+'}','g')).map(v=>['  '+v,97]))
  Object.assign(x.ui,layout(data,page,w,h,{...x.ui,offset,menu:x.menu}))
  return x.ui.out
 }
 const footer='  1 首頁 2 Worker 3 決策 4 驗收 5 Sprint 6 模型 7 健康 8 事件 9 指揮  / 指令 Q 離開'
 return [...lines.slice(0,h-3),['  P 步驟後停   S Sprint 後停   A 驗收後停   R 恢復',97],[footer,96]].map(([v,c])=>color?'\x1b['+c+'m'+clip(v,w)+'\x1b[0m':clip(v,w)).join('\n')
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 process.chdir(root)
 const tty=process.stdout.isTTY&&process.stdin.isTTY&&!process.argv.includes('--once')
 let page=Number(process.argv.find(x=>/^[1-9]$/.test(x))||1)-1,offset=0
 const pages=['goal status','worker list','decision inbox','acceptance live','sprint list','model status','health check','worker logs','chief plan']
 const cmds=[...pages,'goal pause','pause sprint','pause acceptance','goal resume','goal start','model start','model stop','watch start','watch stop','recovery on','recovery off']
 let online='checking',query=null,index=0,question=0,option=0,confirm=null,busy=false
 const filtered=()=>cmds.filter(c=>c.includes(query||''))
 if(tty)try{watch()}catch(e){console.error(e.message)}
 let notice='',until=0,hardware=null,checking=false
 async function refresh(){
  if(checking)return
  checking=true
  try{online=await health();hardware=online!=='online'?null:telemetry('priority view',()=>scheduler().state().active)?null:await slot()}
  catch{hardware=null}
  finally{checking=false}
  draw()
 }
 let steering=null,draft='',selectedGoal
 let ui={}
 function draw(){
  ui={confirm}
  const width=process.stdout.columns||96,height=process.stdout.rows||28
  let out
  try{out=render({...snapshot(),ui:tty?ui:null,online,question,option,menu:query===null?null:filtered(),pick:filtered()[index],slot:hardware,notice:confirm?'確認 '+confirm.label+' ?   Y 確認 / Esc 取消':busy?'處理中…':Date.now()<until?notice:''},page,width,height,tty,offset)}catch(e){out='NORTH STAR / 讀取失敗  '+clean(e.message)+'  '+(tty?'3 秒後重試 · Q 離開':'');if(!tty)process.exitCode=1}
  if(steering){
   const lines=panel(selectedGoal,draft,width,steering)
   Object.assign(ui,layout(lines,page,width,height,{offset,confirm:steering==='confirm'}))
   out=ui.out
  }
  if(tty&&ui.max!=null)offset=ui.offset
  process.stdout.write(tty?'\x1b[H'+out.split('\n').map(l=>l+'\x1b[K').join('\r\n')+'\x1b[J':out+'\n')
 }
 if(tty){
  process.stdout.write('\x1b[?1049h\x1b[?25l')
  let close=()=>{}
  process.on('exit',()=>{close();process.stdout.write('\x1b[?25h\x1b[?1049l')})
  async function key(s,k){
   if(!k)return
   if(k.ctrl&&k.name==='c')process.exit()
   if(busy)return
   try{
    if(steering){
     if(k.name==='escape'){if(steering==='confirm')steering='edit';else steering=null;offset=0;return}
     if(steering==='confirm'){
      if(k.name==='y'){
       if(current()!==selectedGoal)throw Error('Goal changed')
       inbox(selectedGoal).send(draft)
       draft='';steering='edit';offset=0
      }
      return
     }
     if(['up','down','pageup','pagedown'].includes(k.name)){offset=Math.max(0,offset+(['up','pageup'].includes(k.name)?-3:3));return}
     offset=0
     if(k.name==='return'&&draft.trim())steering='confirm'
     else if(k.name==='backspace')draft=Array.from(draft).slice(0,-1).join('')
     else if(s&&!k.ctrl&&!k.meta&&/^[^\p{Cc}]+$/u.test(s)&&draft.length<850)draft+=s
     return
    }
    if(!confirm&&query===null&&k.name==='h'){selectedGoal=current();draft='';offset=0;steering='edit';return}
    if(k.name==='escape'){confirm=null;query=null;notice='';draw();return}
    if(confirm){
     if(k.name!=='y')return
     const c=confirm;confirm=null;busy=true;draw()
     notice=c.action.startsWith('recovery ')?recoverMode(c.action==='recovery on'):c.action==='watch stop'?unwatch():await control(c.action,c.id,c.key,c.choice)
     question=option=offset=0;until=Date.now()+6500
    }else{
     let cmd
     if(query!==null){
      if(k.name==='return'){cmd=filtered()[index];query=null}
      else{
       if(k.name==='up')index=Math.max(0,index-1)
       else if(k.name==='down')index=Math.max(0,Math.min(filtered().length-1,index+1))
       else{index=0;if(k.name==='backspace')query=query.slice(0,-1);else if(/^[a-z ]$/i.test(s||''))query+=s.toLowerCase()}
       notice='/ '+query;until=Date.now()+5000;draw();return
      }
     }else if(s==='/'){query='';index=offset=0;draw();return}
     else if(k.name==='q')process.exit()
     else if(/^[1-9]$/.test(s))cmd=pages[Number(s)-1]
     else if(!k.ctrl&&!k.meta)cmd=({p:'goal pause',s:'pause sprint',a:'pause acceptance',r:'goal resume',w:'watch start',m:'model start',x:'model stop'})[k.name]
     if(pages.includes(cmd)){page=pages.indexOf(cmd);offset=question=option=0;notice=''}
     else if(cmd==='watch start'){notice=watch();until=Date.now()+5000}
     else if(cmd){
      const action=({'goal pause':'step','pause sprint':'sprint','pause acceptance':'acceptance','goal resume':'resume','goal start':'start'})[cmd]||cmd
      confirm={action,id:snapshot().id,label:cmd}
     }else if(page===2&&['left','right','up','down','return'].includes(k.name)){
      const x=snapshot()
      question=Math.max(0,Math.min(x.pending.length-1,question+(k.name==='left'?-1:k.name==='right'?1:0)))
      const entry=x.pending[question]
      if(entry){
       if(['left','right'].includes(k.name))option=0
       const choices=Object.keys(entry[1].choices)
       option=Math.max(0,Math.min(choices.length-1,option+(k.name==='up'?-1:k.name==='down'?1:0)))
       if(k.name==='return')confirm={id:x.id,action:'answer',key:entry[0],choice:choices[option],label:entry[0]+' '+choices[option]}
      }
     }else if(k.name==='down'||k.name==='pagedown')offset+=4
     else if(k.name==='up'||k.name==='pageup')offset=Math.max(0,offset-4)
    }
   }catch(e){steering=null;notice=e.message;until=Date.now()+7000}
   finally{busy=false;draw()}
  }
  function mouse(event){
   if(!event||busy)return
   if(event.wheel){
    if(confirm)return
    if(query!==null)return key('',{name:event.wheel>0?'down':'up'})
    offset=Math.max(0,Math.min(ui.max||0,offset+event.wheel*3));draw();return
   }
   const hit=ui.hits?.find(h=>event.y===h.y&&event.x>=h.x&&event.x<h.end)
   if(!hit)return
   const cmd=hit.key
   if(steering&&cmd==='h')return key('',{name:'escape'})
   if(steering&&!['escape','y','up','down'].includes(cmd))return
   if(confirm&&!['y','escape'].includes(cmd))return
   if(cmd.startsWith('cmd:')){
    if(query===null)return
    index=filtered().indexOf(cmd.slice(4));if(index>=0)key('',{name:'return'})
   }else if(cmd.startsWith('choice:')){
    try{
     const entry=snapshot().pending[question]
     if(!entry)return
     option=Object.keys(entry[1].choices).indexOf(cmd.slice(7))
     if(option>=0)key('',{name:'return'})
    }catch{draw()}
   }else{
    if(/^[1-9]$/.test(cmd))query=null
    key(cmd,{name:cmd})
   }
  }
  close=input(key,mouse,process.argv.includes('--no-mouse'))
  process.stdout.on('resize',draw)
  setInterval(refresh,3000)
 }
 await refresh()
}