import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {charter,sequence} from './roadmap.mjs'

import {windowFor,unchanged} from './budget.mjs'
const config={limit:2,hours:1,autoRenew:true}
const w=windowFor(config,0)
assert.equal(w.tick(0),'run')
w.accept()
assert.equal(w.tick(1),'run')
assert.equal(w.tick(2),'renew')
assert.equal(w.tick(3),'run')
assert.equal(w.tick(4),'wait')
const timed=windowFor(config,0)
timed.accept()
assert.equal(timed.tick(3600000),'renew')
assert.equal(timed.tick(7200000),'wait')
const manual=windowFor({...config,autoRenew:false},0)
manual.accept()
assert.equal(manual.tick(3600000),'wait')
assert.notEqual(unchanged({tasks:[{phase:'dev'}]}),unchanged({tasks:[{phase:'qa'}]}))
console.log('PASS step and time renewal, reset, no progress and manual limits')
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ns-goals-'))
const tools=path.join(temp,'tools/agile')
fs.cpSync(fileURLToPath(new URL('.',import.meta.url)),tools,{recursive:true})
const call=(args,ok=true)=>{
 const r=spawnSync(process.execPath,[path.join(tools,'goal.mjs'),...args],{cwd:temp,encoding:'utf8',windowsHide:true,timeout:10000})
 assert.equal(r.status===0,ok,r.stderr+r.stdout)
 return r.stdout+r.stderr
}
const save=(p,v)=>fs.writeFileSync(path.join(temp,p),JSON.stringify(v))
const read=p=>JSON.parse(fs.readFileSync(path.join(temp,p)))
const target=id=>({id,criteria:['export '+id],files:[id+'.mjs'],checks:[['node','--test',id+'.test.mjs']]})
const spec={goal:'offline scheduling only',id:'one',targets:[target('a'),{...target('b'),depends:['a']}]}
const plan={sprints:['a','b'].map(k=>({milestone:'m',targets:[k],after:[],outcome:k}))}
try{
 charter(spec)
 assert.deepEqual(sequence(spec,plan)[1].needs,['a'])
 assert.throws(()=>sequence(spec,{sprints:plan.sprints.slice(1)}))
 assert.throws(()=>sequence(spec,{sprints:plan.sprints.toReversed()}))
 assert.throws(()=>charter({...spec,targets:[{...target('x'),checks:[['node','--check','x.mjs']]}]}))
 assert.throws(()=>charter({...spec,targets:[{...target('x'),files:['../outside.js']}]}))
 for(const id of ['one','two']){
  save('goal.json',{...spec,id})
  call(['new','goal.json'])
  const p='.agile/goals/'+id+'/goal.json'
  const g=read(p)
  g.decisions={policy:{question:'Choose',reason:'fixture',choices:{a:'local',b:'offline'}}}
  g.state='waiting'
  save(p,g)
 }
 assert.match(call(['inbox']),/待決定 2/)
 call(['reply','one/policy=a','two/policy=no'],false)
 assert.match(call(['inbox']),/待決定 2/)
 call(['reply','one/policy=a','two/policy=b'])
 assert.match(call(['inbox']),/已提交待套用 2/)
 call(['reply','one/policy=b'],false)
 call(['budget','two','2','1'])
 assert.equal(read('.agile/goals/two/goal.json').limit,2)
 assert.equal(read('.agile/goals/two/goal.json').autoRenew,false)
 call(['budget','two','500','12','auto'])
 assert.equal(read('.agile/goals/two/goal.json').autoRenew,true)
 assert.match(call(['report']),/budget/)
 assert(fs.existsSync(path.join(temp,'.agile/goals/two/cursor')))
 const blocked={...spec,id:'holdtest',targets:[{...target('word'),decision:{question:'Locale?',choices:{en:'English',zh:'Chinese'}}}]}
 save('goal.json',blocked)
 call(['new','goal.json'])
 const p='.agile/goals/holdtest/goal.json'
 const v=read(p)
 v.sprints=sequence(blocked,{sprints:[{targets:['word'],after:[],milestone:'Locale',outcome:'Label'}]})
 save(p,v)
 assert.match(call(['start']),/Background goal/)
 for(let i=0;i<900&&(!fs.existsSync(path.join(temp,'.agile/goals/holdtest/worker.log'))||read(p).state!=='waiting'||fs.existsSync(path.join(temp,'.agile/runs/worker.lock')));i++)Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,50)
 assert.equal(read(p).state,'waiting')
 assert.equal(read(p).decisions.word.delivery,'inbox')
 assert.match(call(['decisions']),/holdtest\/word/)
 call(['run'])
 assert.equal(read(p).events.filter(x=>x.event==='decision').length,1)
 assert(!fs.existsSync(path.join(temp,'.agile/runs/holdtest-s1')))
 console.log('PASS detached start, blocked work, quiet decision and deduplication')
 save('change.json',{goal:'Add approved capability',targets:[{...target('second'),depends:['word']}]})
 call(['queue-change','holdtest','change.json'])
 call(['queue-change','holdtest','change.json'],false)
 call(['run','holdtest'])
 assert.equal(read(p).sprints.length,2)
 assert.deepEqual(read(p).sprints[1].needs,['word'])
 call(['run','holdtest'])
 assert.equal(read(p).sprints.length,2)
 console.log('PASS change inbox, dependency scheduling and exactly-once integration')
 call(['select','two'])
 assert.match(call(['status']),/two WAITING/)
 console.log('PASS coverage, dependency order, behavioral gate, scope, two-goal inbox, invalid batch, replay, budget, report')
}finally{
 assert(path.dirname(temp)===os.tmpdir().replace(/[\\/]$/,'')&&path.basename(temp).startsWith('ns-goals-'))
 fs.rmSync(temp,{recursive:true,force:true})
}
