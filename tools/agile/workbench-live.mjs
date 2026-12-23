import fs from 'node:fs'
import path from 'node:path'
import {turns} from './acceptance.mjs'

function intent(text){
 const labels=[]
 for(const [pattern,label] of [
  [/更正|講錯|改口|其實係|改返/,'資料更正'],[/USD|美元|人民幣|幣別|外幣|匯率/,'幣別'],
  [/儲蓄率/,'儲蓄率'],[/記得|記唔記得/,'記憶與隔離'],[/年尾|現金流/,'現金流'],
  [/退休/,'退休規劃'],[/投資|配置|分配|回報/,'投資分配'],[/儲蓄|儲到/,'儲蓄'],
  [/供樓|按揭|買樓/,'置業'],[/升學|學費|讀書/,'教育預算'],[/負債|還款|卡數/,'債務'],
  [/開支|收入|月入/,'收支'],[/早晨|你好/,'問候']
 ])if(pattern.test(text))labels.push(label)
 return labels.slice(0,2).join(' / ')||'未分類'
}
export function inspectRun(dir){
 const file=k=>path.join(dir,k)
 const has=k=>fs.existsSync(file(k+'.json'))
 const json=k=>has(k)?JSON.parse(fs.readFileSync(file(k+'.json'),'utf8')):null
 const rows=json('runs')||[]
 const trace=fs.existsSync(file('trace.jsonl'))?fs.readFileSync(file('trace.jsonl'),'utf8').split('\n').slice(0,-1).map(JSON.parse):[]
 const count=k=>{const plan=json(k+'-validated');return plan?turns(plan.cases,k).length:0}
 const base=4+count('plan'),total=base+count('challenge')
 const items=new Map(rows.map(r=>[+r.id,{...r,done:true,calls:[]}]))
 for(const t of trace){
  const id=+t.id
  if(!items.has(id))items.set(id,{id,calls:[]})
  const item=items.get(id)
  if(t.messages){
   item.message??=t.messages.findLast(m=>m.role==='user')?.content
   for(const m of t.messages.filter(m=>m.role==='tool')){
    const c=item.calls.find(c=>c.id&&c.id===m.tool_call_id)
    if(c)c.state=/"error"\s*:/.test(m.content)?'回傳錯誤':'已回傳'
   }
  }
  if(t.status)item.http=t.status
  for(const c of t.calls||[])item.calls.push({id:c.id,name:c.function?.name||'?',state:'已請求'})
 }
 const list=[...items.values()].sort((a,b)=>b.id-a.id)
 for(const item of list){
  item.intent=intent(item.message||'')
  item.tools=item.calls.map(c=>c.name+' ['+c.state+']')
  item.label='#'+item.id+' '+(item.id<=4?'固定題':item.id<=base?'初驗':'追加')+' · '+(item.done?item.status===0&&item.out?.trim()?'有回答':'未取得回答':'執行中')
 }
 const last=list[0],running=last&&!last.done
 const phase=has('result')?'本輪結束':has('deep-input')?'深度覆核 High':running?(last.id<=base?'初驗案例':'追加案例'):has('challenge-validated')?'準備深度測試':has('challenge-input')?'追加出題 High':has('baseline-input')?'初驗評分 Low':has('plan-validated')?'準備測試':'設計案例 Low'
 const progress=phase+'   已跑 '+rows.length+'/'+(has('plan-validated')?total:'?')+' 輪   有回答 '+rows.filter(r=>r.status===0&&r.out?.trim()).length
 const details=[progress,...list.flatMap(t=>[t.label+(t.http?'   HTTP '+t.http:''),'意圖推斷   '+t.intent,'客戶   '+(t.message||'等待記錄'),'工具   '+(t.tools.join(' → ')||'未見呼叫'),t.done?'回答   '+(t.out?.trim()||t.error||'無'):'等待回覆',' '])]
 return {progress,last,running,list,details}
}