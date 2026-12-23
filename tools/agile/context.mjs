import {publish} from './runtime-io.mjs'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {randomUUID} from 'node:crypto'
import path from 'node:path'
const project=fileURLToPath(new URL('../../',import.meta.url))
const base=path.join(project,'.agile'),root=path.join(base,'runs')
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''))
const get=p=>fs.existsSync(p)?read(p):null
const list=p=>fs.existsSync(p)?fs.readdirSync(p):[]
const valid=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,49}$/.test(s)
const alive=p=>{if(!Number.isSafeInteger(p)||p<=0)return false;try{process.kill(p,0);return true}catch(e){return e.code!=='ESRCH'}}
function signature(s){
 return createHash('sha256').update(JSON.stringify([s.id,s.goal,s.demo,s.tasks.map(({id,files,criteria,checks,context,depends,priority})=>({id,files,criteria,checks,context,depends,priority}))])).digest('hex')
}
export function mark(id,kind){
 if(!valid(id))throw Error('Invalid ID')
 const d=path.join(root,id),s=read(path.join(d,'board.json'))
 if(s.id!==id)throw Error('Board ID mismatch')
 const p=path.join(d,'selection.json'),meta=get(p)||{}
 if(kind==='confirmed'){meta.signature=signature(s);meta.confirmed=Date.now()}
 meta.selected=Date.now()
 const tmp=p+randomUUID()
 fs.writeFileSync(tmp,JSON.stringify(meta));publish(tmp,p)
}
export function snapshot(){
 const rows=[]
 for(const id of list(root).filter(valid)){
  const d=path.join(root,id),p=path.join(d,'board.json'),s=get(p)
  if(!s||s.ownerGoal)continue
  const j=get(path.join(d,'job.json'))||{},m=get(path.join(d,'selection.json'))||{}
  const state=j.state==='running'&&!alive(j.pid)?'interrupted':j.state||'idle'
  const confirmed=m.signature===signature(s)?m.confirmed:0
  const failed=s.tasks.some(t=>t.phase==='dev'&&t.bugs.length)||s.audit?.results.some(a=>!a.ok)||false
  const done=s.tasks.every(t=>t.phase==='done')
  const completed=Math.max(0,...s.tasks.flatMap(t=>t.history.filter(h=>h.phase==='review').map(h=>Date.parse(h.at)||0)))||fs.statSync(p).mtimeMs
  rows.push({id,demo:s.demo,confirmed,selected:m.selected||0,updated:Date.parse(j.ended||j.started)||fs.statSync(p).mtimeMs,
    state,completed,done,failed,changed:!!m.signature&&!confirmed,progress:s.tasks.map(t=>t.id+'='+t.phase).join(', '),goal:s.goal.slice(0,220)})
 }
 return rows
}
export function resolve(op,rows=snapshot()){
 const live=rows.filter(x=>x.state==='running')
 const one=a=>{if(a.length!==1)throw Error(a.length?'Ambiguous, choose: '+a.map(x=>x.id).join(', '):'No eligible sprint for '+op);return a[0].id}
 if(op==='stop')return one(live)
 if(live.length)throw Error('Worker active: '+live.map(x=>x.id))
 const pool=rows.filter(x=>!x.changed&&(!x.demo||x.confirmed))
 const recent=(a,key)=>one(a.filter(x=>x[key]===Math.max(...a.map(y=>y[key]))))
 if(op==='auto')return recent(pool.filter(x=>x.confirmed&&!x.done&&!x.failed&&x.state==='idle'),'confirmed')
 if(op==='resume')return recent(pool.filter(x=>['paused','interrupted','error'].includes(x.state)||(!x.done&&x.state==='idle'&&x.confirmed&&x.progress?.includes('=dev'))),'updated')
 if(op==='review')return recent(pool.filter(x=>x.done),'completed')
 if(op==='fix')return one(pool.filter(x=>x.failed))
 if(op==='qa'){
   const selected=pool.filter(x=>x.selected)
   return selected.length?recent(selected,'selected'):one(pool)
 }
 throw Error('Unsupported action')
}
if(path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const op=process.argv[2],rows=snapshot()
 if(op==='new'){
  const brief=path.join(project,'docs/product-brief.md')
  console.log(fs.existsSync(brief)?fs.readFileSync(brief,'utf8').slice(0,2500):'No product brief')
  console.log('Boards',JSON.stringify(rows.filter(x=>!x.demo).sort((a,b)=>b.updated-a.updated).slice(0,6)))
  console.log('Drafts',JSON.stringify(list(path.join(base,'drafts')).filter(x=>x.endsWith('.json')&&!rows.some(r=>r.id+'.json'===x)).slice(-8).map(x=>{try{const d=read(path.join(base,'drafts',x));return [d.id,String(d.goal).slice(0,140)]}catch{return [x,'invalid draft']}})))
 }else try{console.log('Target',resolve(op,rows))}catch(e){console.log(e.message)}
}
