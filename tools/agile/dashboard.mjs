import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {scheduler,slot} from './priority.mjs'
import {recent} from './inference.mjs'
process.chdir(fileURLToPath(new URL('../../',import.meta.url)))
const q=scheduler()
const [op='watch',...args]=process.argv.slice(2)
const base='.agile/goals/'
const id=fs.readFileSync(base+'current','utf8').trim()
if(!/^[a-z][a-z0-9-]{0,27}$/.test(id))throw Error('Invalid current goal')
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
async function render(){
 const g=read(base+id+'/goal.json'),s=q.state(),a=s.active
 const accepted=g.sprints.filter(x=>x.status==='accepted').length
 const percent=Math.floor(100*accepted/Math.max(1,g.sprints.length))
 const pending=Object.entries(g.decisions).filter(([,d])=>!d.answer)
 const last=recent().filter(r=>r.goal===id&&r.status==='stop').at(-1)
 const elapsed=a?Math.max(1,Math.round((Date.now()-a.start)/1000)):0
 const online=Date.now()-q.read('plugin')?.at<40000
 const legacy=recent().filter(r=>r.goal===id).at(-1)
 const previous=!a&&legacy?.status==='started'&&g.state==='running'&&!q.read('active')&&legacy.pid&&fs.existsSync(base+id+'/owner.json')&&read(base+id+'/owner.json').child===legacy.pid
 const live=previous?await slot():null
 const decoded=a?.decoded??live?.decoded
 const seconds=previous?Math.max(1,Math.round((Date.now()-Date.parse(legacy.at))/1000)):elapsed
 const lines=['NORTH STAR    /    '+id+'    ·    '+g.state.toUpperCase(),
  '━'.repeat(Math.floor(percent/5))+'·'.repeat(20-Math.floor(percent/5))+'    '+accepted+'/'+g.sprints.length+'   '+percent+'%',
  '', 'Qwen4 35B    256K    1 slot    |    '+s.mode.toUpperCase()+'    '+s.busy+' interactive    '+s.remaining+'s grace',
  'OpenCode hook   '+(online?'online':'offline · automatic chat priority unconfirmed'),
  'Sprint          '+(g.active||'—'),
  'Background      '+(a?a.role+' / '+a.effort+' / '+a.stage+' / try '+(a.attempt+1):previous?legacy.role+' / '+legacy.effort+' (pre-upgrade)':s.mode!=='auto'?'reserved for chat':'no active stream'),
  'Generation      '+(decoded!=null?decoded+' / '+(a?.tokens||live.limit)+' tokens    '+(decoded/seconds).toFixed(1)+' t/s avg    '+seconds+'s':a?a.chunks+' chunks   '+(a.chunks/elapsed).toFixed(1)+' chunks/s   '+elapsed+'s   cap '+a.tokens+' tokens':'—'),
  'Last completed  '+(last?last.role+'    '+(last.usage?.completion_tokens??'?')+' tokens    '+(last.tps??'?')+' t/s':'—'),
  'Decisions       '+pending.length+'    |    Pending changes '+changes().length,
  ...pending.map(([k,d])=>k+'  '+d.question),'','chat · focus · takeover-now · release · inbox · stop · resume    |    Ctrl+C closes view']
 if(process.stdout.isTTY&&op==='watch')process.stdout.write('\x1b[2J\x1b[H')
 console.log(lines.join('\n'))
}
const changes=()=>fs.readdirSync(base+id).filter(k=>/^change-[a-f0-9-]+\.json$/.test(k)&&!fs.existsSync(base+id+'/'+k+'.applied')&&!fs.existsSync(base+id+'/'+k+'.held'))
if(op==='suggest'){
 const idea=args.join(' ').trim()
 if(!idea||idea.length>8000)throw Error('Pass a short change request')
 fs.writeFileSync(base+id+'/idea-'+Date.now()+'.json',JSON.stringify({idea,at:new Date().toISOString()}),{flag:'wx'})
 console.log('Saved for charter review. No executable changes approved.')
}else if(['auto','chat','focus','takeover','takeover-now','release'].includes(op))q.mode(op)
else if(['stop','resume','inbox','reply','status','queue-change'].includes(op)){
 const v=op==='reply'?args:op==='inbox'?[]:[id,...args]
 const r=spawnSync(process.execPath,['--use-system-ca','tools/agile/goal.mjs',op,...v],{stdio:'inherit',windowsHide:true})
 process.exit(r.status??1)
}else if(op==='changes'){
 for(const f of fs.readdirSync(base+id).filter(k=>/^idea-[0-9]+\.json$/.test(k)))console.log(f,read(base+id+'/'+f).idea)
 for(const f of fs.readdirSync(base+id).filter(k=>k.endsWith('.held')))console.log(f,fs.readFileSync(base+id+'/'+f,'utf8'))
 for(const f of changes())console.log(f,read(base+id+'/'+f).goal)
}else if(!['watch','once','queue'].includes(op))throw Error('Unknown dashboard action')
await render()
if(op==='watch')setInterval(render,2000)
