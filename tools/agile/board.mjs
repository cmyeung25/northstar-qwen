import {docStamp} from './living.mjs'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
process.chdir(fileURLToPath(new URL('../../',import.meta.url)))
const root='.agile/runs/',args=process.argv.slice(2),id=args.find(x=>!x.startsWith('-'))
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const optional=p=>fs.existsSync(p)?read(p):null
const clean=x=>String(x??'').replace(/[\x00-\x1f\x7f-\x9f]/g,' ')
const hash=x=>createHash('sha256').update(x).digest('hex')
const text=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'')
const tint=(n,s)=>process.stdout.isTTY&&!process.env.NO_COLOR?'\x1b['+n+'m'+s+'\x1b[0m':s
function load(name){
 const d=root+name+'/',s=read(d+'board.json'),job=optional(d+'job.json')||{state:'idle'}
 if(job.state==='running'){
   try{process.kill(job.pid,0)}catch(e){if(e.code==='ESRCH')job.state='interrupted'}
   if(job.state==='running'&&fs.existsSync(d+'pause'))job.state='pausing'
 }
 const tasks=s.tasks.map(t=>{
   const prefix=s.demo?d+'sample/':''
   let drift=false
   if(t.digest)try{
     const files=Object.fromEntries(t.files.map(f=>[f,fs.existsSync(prefix+f)?text(prefix+f):null]))
     drift=docStamp(t,hash(JSON.stringify(files)+(t.context||[]).map(f=>hash(text(prefix+f))).join('')))!==t.digest
   }catch{drift=true}
   const audit=s.audit?.results.find(a=>a.id===t.id)
   const event=t.history.findLast(h=>h.checks)
   const current=['done','review','dev','escalate','escalated'].includes(t.phase)
   const checks=audit?.checks??(current?event?.checks:null)??[]
   const blocked=t.depends.filter(x=>s.tasks.find(a=>a.id===x)?.phase!=='done')
   return {id:t.id,phase:drift?'stale':blocked.length?'blocked':t.phase,blocked,bugs:t.bugs.length,repairs:t.repairs,
    checks:checks.length?checks.filter(a=>a.ok).length+'/'+checks.length:'—',verdict:audit?(audit.ok?'PASS':'FAIL'):(current?event?.answer?.result.verdict:null)||'—',
    last:audit?.answer?.result.report||t.history.at(-1)?.answer?.result.report,issue:t.bugs.at(-1)?.reason?.report,
    timeline:t.history.map(h=>[h.at,h.phase,h.answer?.result?.verdict||''])}
 })
 const passed=tasks.filter(t=>t.phase==='done'&&t.verdict==='PASS').length
 const regression=s.regression?.flatMap(a=>a.checks)||[]
 const final=job.state!=='error'&&passed===tasks.length&&regression.length>0&&regression.every(c=>c.ok)
 return {id:name,goal:s.goal,state:job.state,action:job.action,passed,final,tasks,active:job.state==='running'?optional(d+'active.json'):null}
}
let previous=''
function render(){
 const ids=fs.readdirSync(root).filter(x=>/^[a-z][a-z0-9-]*$/.test(x)&&fs.existsSync(root+x+'/board.json')&&(!id||x===id))
 if(id&&!ids.length)throw Error('Unknown sprint '+id)
 const data=ids.map(load)
 if(args.includes('--json'))return console.log(JSON.stringify(data,null,2))
 if(args.includes('--watch')&&process.stdout.isTTY)process.stdout.write('\x1b[2J\x1b[H')
 console.log(tint(96,'✦  NORTH STAR   /   DEVELOPMENT')+'     QWEN4   ·   1 SLOT     '+new Date().toLocaleTimeString('en-GB'))
 const draft='.agile/drafts/'
 if(!id&&fs.existsSync(draft))console.log('Drafts   '+fs.readdirSync(draft).filter(x=>x.endsWith('.json')&&!ids.includes(x.slice(0,-5))).map(x=>clean(x.slice(0,-5))).join('  '))
 for(const s of data){
  const p=Math.round(18*s.passed/s.tasks.length)
  console.log('\n'+tint(1,s.id)+'   '+tint(s.final?92:93,s.state.toUpperCase())+'  '+clean(s.action)+'   '+tint(96,'━'.repeat(p))+'·'.repeat(18-p)+'  '+s.passed+'/'+s.tasks.length+'    '+(s.final?'REGRESSION PASS':'NOT SIGNED OFF'))
  console.log(clean(s.goal).slice(0,108))
  console.log(tint(90,'TASK                        PHASE         CHECKS   MODEL     BUGS  FIXES'))
  for(const t of s.tasks){
   console.log(clean(t.id).padEnd(28)+clean(t.phase).padEnd(14)+t.checks.padEnd(9)+t.verdict.padEnd(10)+String(t.bugs).padEnd(6)+t.repairs)
   if(t.blocked.length)console.log('  ↳ waiting for '+t.blocked.join(', '))
   if(id||args.includes('--detail')){
    console.log('  '+t.timeline.map(x=>x[1]+(x[2]?' '+x[2]:'')).join(' → '))
    if(t.issue)console.log('  Last defect   '+clean(t.issue).slice(0,230))
    if(t.last)console.log('  Latest        '+clean(t.last).slice(0,300))
   }
  }
 }
 const snapshot=data.map(s=>s.state).join()
 if(previous&&snapshot!==previous&&process.stdout.isTTY)process.stdout.write('\x07')
 previous=snapshot
 if(args.includes('--watch'))console.log('\nRefresh 3s    Ctrl+C exits dashboard only')
}
render()
if(args.includes('--watch'))setInterval(()=>{try{render()}catch(e){console.error(e.message)}},3000)
