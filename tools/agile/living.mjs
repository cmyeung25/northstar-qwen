import {publish} from './runtime-io.mjs'
import {example} from './examples.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url)))
const absolute=p=>path.resolve(root,p)
function safe(p){
 let f=absolute(p)
 if(!f.startsWith(root+path.sep))throw Error('Outside project '+p)
 for(let a=f;a!==root;a=path.dirname(a)){
  try{if(fs.lstatSync(a).isSymbolicLink())throw Error('Linked path '+a)}catch(e){if(e.code!=='ENOENT')throw e}
 }
 return f
}
const has=p=>fs.existsSync(safe(p))
const read=p=>fs.readFileSync(safe(p),'utf8').replace(/^\uFEFF/,'')
const sha=x=>createHash('sha256').update(x).digest('hex')
const list=d=>has(d)?fs.readdirSync(safe(d)).sort():[]
const json=p=>has(p)?JSON.parse(read(p)):null
function put(p,s){
 const f=safe(p)
 fs.mkdirSync(path.dirname(f),{recursive:true})
 const tmp=f+'.'+randomUUID()+'.tmp'
 fs.writeFileSync(tmp,s);publish(tmp,f)
}
const md=(dir,deep=false)=>list(dir).flatMap(n=>{
 const p=dir+'/'+n
 if(n.startsWith('.'))return []
 if(fs.statSync(safe(p)).isDirectory())return deep?md(p,true):[]
 return /\.md$/i.test(n)?[p]:[]
})
const hand=()=>[...md('docs').filter(p=>!['docs/COMMAND-CENTRE.md','docs/INDEX.md'].includes(p)),...['reference','product','architecture','capabilities','development','user-guide','releases'].flatMap(d=>md('docs/'+d,true))]
const feeds={
 chief:['roadmap','decisions','capabilities'],ba:['requirements','decisions','capabilities'],
 designer:['usage','requirements','decisions'],lead:['architecture','decisions','interfaces'],
 dev:['architecture','interfaces','decisions','usage'],qa:['requirements','capabilities','issues'],review:['requirements','decisions','capabilities','issues']
}
const clean=x=>String(x??'').replace(/[\x00-\x1f|<>]/g,' ').replace(/([\[\]!*])/g,'\\$1').trim()
function words(x){return new Set((x.toLowerCase().match(/[a-z0-9_-]{3,}|[\u3400-\u9fff]{2}/g)||[]).slice(0,180))}
export function packet(role,input){
 const query=words(JSON.stringify(input)),explicit=JSON.stringify(input)
 const ranked=hand().map(p=>{
  const body=read(p),keys=words(p+' '+body)
  return {p,body,score:(explicit.includes(p)?500:0)+(p.includes('/reference/')?20:0)+[...keys].filter(k=>query.has(k)).length}
 }).sort((a,b)=>b.score-a.score)
 const items=[]
 function add(p,body,limit){
  if(!body.trim())return
  let excerpt=body
  if(body.length>limit){
   const chunks=body.split(/\n(?=#)|\n\n/).map(s=>({s,score:[...words(s)].filter(k=>query.has(k)).length}))
   excerpt=chunks.sort((a,b)=>b.score-a.score).map(c=>c.s).join('\n').slice(0,limit)
  }
  items.push({path:p,sha256:sha(body),excerpt})
 }
 const chosen=ranked.slice(0,5)
 for(const x of chosen)add(x.p,x.body,explicit.includes(x.p)?3500:1300)
 for(const key of feeds[role]||[]){
  const p='docs/living/'+key+'.md'
  if(has(p)&&read(p).includes('\n## '))add(p,read(p),900)
 }
 return items
}
export function docStamp(task,stamp){
 if(!task.documented)return stamp
 return sha(stamp+JSON.stringify(hand().map(p=>[p,sha(read(p))])))
}
function inventory(){
 const paths=['.opencode/agents','.opencode/commands','.opencode/skills'].flatMap(p=>md(p,true))
 return paths.map(p=>[p,sha(read(p))])
}
const marker='<!-- northstar-living-v1 -->'
const titles={sources:'各角色讀取的文件版本',roadmap:'目標與里程碑',requirements:'產品需求與驗收條件',decisions:'擁有人決策',architecture:'架構與設計記錄',interfaces:'程式介面與開發入口',capabilities:'能力與驗收證據',usage:'使用指南',issues:'未解決問題',changelog:'交付紀錄',registry:'角色、Skills 與工具'}
function render(mode='read'){
 const pages={},sources=[],risks=[],examples=[]
 const add=(k,h,t)=>{(pages[k]??=[]).push('## '+clean(h)+'\n\n'+t)}
 for(const p of hand())sources.push([p,sha(read(p))])
 for(const [p,h] of inventory()){
  sources.push([p,h])
  const desc=read(p).match(/^description:\s*(.+)$/m)?.[1]||''
  add('registry',p,clean(desc)+'　（已發現，未據此推斷運作正常）')
 }
 for(const p of ['opencode.json','.opencode/opencode.json']){
  if(!has(p))continue
  const cfg=json(p)
  for(const key of Object.keys(cfg.mcp||{}))add('registry','MCP · '+key,'已設定。可用性需另行測試。')
 }
 const goals=new Map()
 for(const id of list('.agile/goals')){
  if(!/^[a-z][a-z0-9-]*$/.test(id))continue
  const d='.agile/goals/'+id+'/',g=json(d+'goal.json')
  if(!g)continue
  goals.set(id,g)
  add('roadmap',id,clean(g.contract.goal)+'\n\n記錄狀態 '+clean(g.state)+'\n\n'+g.sprints.map(s=>'- '+clean(s.id+' · '+s.milestone+' · '+s.status+' · '+s.outcome)).join('\n'))
  for(const t of g.contract.targets)add('requirements',id+' / '+t.id,t.criteria.map(c=>'- '+clean(c)).join('\n'))
  for(const [k,v] of Object.entries(g.decisions)){
   if(k.startsWith('issue-')||k.startsWith('budget-')||k.startsWith('planning-'))continue
   add('decisions',id+' / '+k,clean(v.question)+'\n\n'+(v.answer?'已確認 '+clean(v.choices[v.answer])+' · '+clean(v.resolved):'待決定，不可視為產品規格。'))
  }
 }
 for(const id of list('.agile/runs')){
  if(!/^[a-z][a-z0-9-]*$/.test(id))continue
  const b=json('.agile/runs/'+id+'/board.json')
  if(!b||b.demo)continue
  const g=goals.get(b.ownerGoal),s=g?.sprints.find(x=>x.id===id)
  const reg=g?json('.agile/goals/'+b.ownerGoal+'/'+id+'-regression.json'):null
  for(const t of b.tasks){
   const key=id+' / '+t.id
   if(!g)add('requirements',key,t.criteria.map(x=>'- '+clean(x)).join('\n'))
   const files=Object.fromEntries(t.files.map(f=>[f,has(f)?read(f):null]))
   const stamp=docStamp(t,sha(JSON.stringify(files)+(t.context||[]).map(f=>has(f)?sha(read(f)):'missing').join('')))
   const last=p=>t.history.findLast(x=>x.phase===p)
   const qa=last('qa'),rev=last('review'),audit=b.audit?.results.find(a=>a.id===t.id)
   const current=t.phase==='done'&&t.digest===stamp
   const checks=g?reg?.results?.find(a=>a.id===t.id)?.checks:b.regression?.find(a=>a.id===t.id)?.checks
   const verified=current&&(!g||(s?.status==='accepted'&&reg?.ok))&&checks?.length&&checks.every(c=>c.ok)&&[qa,rev].every(e=>e?.stamp===stamp&&e.answer.result.verdict==='PASS'&&e.checks?.length&&e.checks.every(c=>c.ok))&&(!audit||audit.ok&&audit.stamp===stamp)
   const status=verified?'已驗證':t.phase==='done'&&!current?'版本已變更':t.phase==='done'?'待回歸或驗收':'進行中 · '+t.phase
   if(t.phase==='done'&&!current)risks.push(key+' source drift')
   const dev=last('dev')?.answer,lead=last('lead')?.answer
   const trail=['chief','ba','designer','lead','dev','qa','review'].map(k=>[k,(k==='chief'?b.chief:last(k)?.answer)?.references||[]]).filter(([,refs])=>refs.length)
   if(trail.length)add('sources',key,trail.map(([k,refs])=>'- '+k+' · '+refs.map(r=>clean(r.path)+' @ '+r.sha256.slice(0,10)).join('、')).join('\n'))
   const counts=xs=>xs?.length?xs.filter(c=>c.ok).length+'/'+xs.length:'未執行'
   const stage=e=>!e?'未執行':e.stamp!==stamp?'舊版本':counts(e.checks)+' · '+clean(e.answer?.result?.verdict)
   const source=t.files.map(f=>'\x60'+clean(f)+'\x60').join('、')
   add('capabilities',key,status+' · '+source+'\n\nQA '+stage(qa)+' · Review '+stage(rev)+' · 最終回歸 '+(t.digest===stamp?counts(checks):'未有本版結果')+' · 版本 '+stamp.slice(0,12)+' · 證據 .agile/runs/'+id+'/board.json')
   if(!verified&&(t.bugs.length||t.phase==='done'||t.phase==='escalated'))add('issues',key,status+' · 歷史退回 '+t.bugs.length+' 次。詳見工作板。')
   if(lead)add('architecture',key,'設計提案 · '+clean(lead.result.report)+'\n\n涉及 '+source+'。以最新原始碼及已確認決策為準。')
   for(const [f,body] of Object.entries(files))if(body!==null){
    const signatures=[...body.matchAll(/^\s*export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const|type|interface)\s+[\w$]+(?:\([^\n{}]*?\))?/gm)].map(m=>clean(m[0]))
    add('interfaces',key+' · '+f,status+' · '+sha(body).slice(0,12)+'\n\n'+(signatures.map(x=>'- '+x).join('\n')||'請直接查閱原始碼。'))
   }
   if(verified){
    const ex=example(id,t,dev?.result.usageGuide,mode)
    examples.push({key,ok:ex.ok,source:ex.source,repair:ex.repair,error:ex.error,legacySyntax:ex.legacySyntax})
    if(!ex.ok){
      risks.push(key+' Documentation Repair: '+ex.error)
      add('issues',key+' / Documentation Repair',clean(ex.error)+' · 只修復範例，保留產品驗收。')
    }
    const snippet=ex.ok?'已執行驗證 · '+clean(ex.source)+' · '+ex.codeHash.slice(0,12)+' · 從項目根目錄以 Node.js ESM 執行。\n\n'+String.fromCharCode(96).repeat(3)+'js\n'+ex.code+'\n'+String.fromCharCode(96).repeat(3):'範例待修復，暫不發布。'
    add('usage',key,snippet+'\n\n已驗收行為\n\n'+t.criteria.map(x=>'- '+clean(x)).join('\n')+'\n\n入口 '+source)
    add('changelog',key,clean(rev.answer.at)+' · '+source+'\n\n'+clean(dev?.result.report||t.criteria[0]))
   }
  }
 }
 const out={}
 const header=title=>marker+'\n# '+title+'\n\n自動維護。人手規格請放在 docs/reference/。\n\n'
 for(const [k,rows] of Object.entries(pages))out['docs/living/'+k+'.md']=header(titles[k])+rows.join('\n\n')+'\n'
 for(const k of Object.keys(titles)){
  const p='docs/living/'+k+'.md'
  if(!out[p]&&has(p))out[p]=header(titles[k])+'目前沒有適用紀錄。\n'
 }
 const links=Object.keys(out).sort().map(p=>'- ['+titles[path.basename(p,'.md')]+']('+p.slice(5)+')')
 const manuals=[...hand(),'docs/COMMAND-CENTRE.md','tools/agile/GOALS.md','tools/agile/DEVELOPMENT.md'].filter(has)
 out['docs/INDEX.md']=header('North Star · 文件索引')+'## 人手維護\n\n'+manuals.map(p=>'- ['+clean(p)+']('+encodeURI(path.relative('docs',p).replaceAll('\\','/'))+')').join('\n')+'\n\n## 開發紀錄\n\n'+links.join('\n')+'\n\n範例 Sprint 不列入產品能力。沒有已驗證紀錄時，不代表產品已交付。\n'
 return {out,sources,risks,examples}
}
export function inspect(){
 const {out,sources,risks,examples}=render()
 const drift=Object.keys(out).filter(p=>!has(p)||read(p)!==out[p])
 const revision=sha(JSON.stringify([sources,out]))
 if(json('.agile/docs/manifest.json')?.revision!==revision)drift.push('source manifest')
 return {revision,drift,risks,examples,pages:Object.keys(out)}
}
export function sync(mode='check'){
 const {out,sources,examples}=render(mode)
 const repairs=examples.filter(x=>!x.ok)
 const queue=JSON.stringify(repairs,null,2)+'\n'
 const repairFile='.agile/docs/documentation-repair.json'
 if(!has(repairFile)||read(repairFile)!==queue)put(repairFile,queue)
 const changed=[]
 for(const p of Object.keys(out))if(has(p)&&!read(p).startsWith(marker))throw Error('Protected handwritten file '+p)
 for(const [p,s] of Object.entries(out)){
  if(has(p)&&read(p)===s)continue
  if(has(p)){
   const old=read(p)
   if(!old.startsWith(marker))throw Error('Protected handwritten file '+p)
   const prior=json('.agile/docs/manifest.json')?.hashes?.[p]
   if(prior!==sha(old))put('.agile/docs/backups/'+sha(old)+'-'+path.basename(p),old)
  }
  put(p,s);changed.push(p)
 }
 const revision=sha(JSON.stringify([sources,out]))
 if(changed.length||json('.agile/docs/manifest.json')?.revision!==revision)put('.agile/docs/manifest.json',JSON.stringify({revision,sources,hashes:Object.fromEntries(Object.entries(out).map(([p,s])=>[p,sha(s)])),changed,at:new Date().toISOString()},null,2))
 const check=inspect()
 if(check.drift.length)throw Error('Documentation verification failed '+check.drift.join(', '))
 return {revision,changed}
}
if(path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [op='status',...terms]=process.argv.slice(2)
 if(['update','verify','repair'].includes(op)){
  if(has('.agile/runs/worker.lock'))throw Error('Active worker; automatic sync at next checkpoint')
  console.log(sync(op==='update'?'check':'force'))
 }
 const info=inspect()
 if(['verify','repair','examples'].includes(op))console.log(JSON.stringify(info.examples,null,2))
 console.log('Executable examples',info.examples.filter(e=>e.ok).length+'/'+info.examples.length)
 console.log('DOCS',info.drift.length?'STALE':'CURRENT',JSON.stringify({totalPages:info.pages.length,outOfSync:info.drift.filter(p=>p!=='source manifest'),manifestRefreshNeeded:info.drift.includes('source manifest'),sourceRisks:info.risks,revision:info.revision.slice(0,12)}))
 if(op==='review'||op==='explain'){
  console.log('Source excerpts:',JSON.stringify(packet('review',terms).map(x=>[x.path,x.excerpt.slice(0,520)])).slice(0,3000))
  for(const p of info.pages)if(has(p)&&(!terms.length||terms.some(k=>read(p).toLowerCase().includes(k.toLowerCase()))))console.log(p,read(p).slice(0,520))
 }
 if(info.drift.length||info.risks.length)process.exitCode=2
}
