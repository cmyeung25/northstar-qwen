import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {ownerChoices,allowedAssignment,available,direct} from './director.mjs'
const root=fileURLToPath(new URL('../../',import.meta.url))
test('owner must be offered two substantive options',()=>{
 const a={question:'Where?',reason:'New service',first:'local only',second:'local only'}
 assert.throws(()=>ownerChoices(a))
 assert.deepEqual(ownerChoices({...a,second:'external deployment'}),{first:'local only',second:'external deployment'})
})
test('direct dispatch can bypass advisory roles but not proof or file protections',()=>{
 allowedAssignment({phase:'ba'},'dev',false)
 for(const args of [['ba','review',false],['dev','qa',false],['ba','dev',true],['review','dev',false],['qa','dev',false],['done','dev',false]])assert.throws(()=>allowedAssignment({phase:args[0]},args[1],args[2]))
 assert(!available({sprints:[],decisions:{}},{status:'pending',targets:['x'],needs:['y']}))
})
test('default controller owns tool use, DEV, QA, review, alignment and completion across pause',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'director26-'))
 const put=(p,v)=>{const dest=path.join(temp,p);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,typeof v==='string'?v:JSON.stringify(v))}
 const read=p=>JSON.parse(fs.readFileSync(path.join(temp,p),'utf8'))
 const cmd=(...args)=>{
  const r=spawnSync(process.execPath,['tools/agile/goal.mjs',...args],{cwd:temp,encoding:'utf8',timeout:50000,windowsHide:true})
  assert.equal(r.status,0,r.stderr+r.stdout)
 }
 try{
  for(const dir of ['tools/agile','tools/agent26','.opencode/agents','.opencode/skills'])fs.cpSync(path.join(root,dir),path.join(temp,dir),{recursive:true})
  put('tools/agile/inference.mjs',`import fs from 'node:fs'
  export const recent=()=>[]
  export async function infer(role,body){
   const data=JSON.parse(body.messages[1].content)
   if(role==='chief')throw Error('Legacy chief invoked')
   if(role==='dev'&&!data.director.includes('implement fixture'))throw Error('Missing director intent')
   if(['qa','review'].includes(role)&&data.director)throw Error('Reviewer influenced')
   fs.appendFileSync('roles',role+' ')
   return {result:{report:'ok',verdict:'PASS',file0:'export const widget=1',usageGuide:'test:widget example',next:'none'},attempts:[{effort:'low'}]}
  }`)
  const p='tools/agent26/runtime.mjs'
  const mock=`
   const current=JSON.parse(messages.at(-1).content)
   const seq=[['create_roadmap',{sprints:[{outcome:'widget',targets:['widget'],after:[],milestone:'demo'}]}],['mcp_catalog',{}],['checkpoint',{summary:'saved intent'}],['assign_worker',{id:'widget-s1',task:'widget',role:'dev',direction:'implement fixture'}],['verify_sprint',{id:'widget-s1'}],['finish_goal',{reason:'done'}]]
   const n=fs.existsSync('turn')?Number(fs.readFileSync('turn','utf8')):0
   if(n===3&&current.notes!=='saved intent')throw Error('lost memory')
   fs.writeFileSync('turn',String(n+1))
   if(n===2)fs.writeFileSync('.agile/goals/widget/pause-after.json',JSON.stringify({mode:'step',at:'test'}))
   const [name,args]=seq[n]
   return {role:'assistant',content:'',tool_calls:[{id:'t'+n,type:'function',function:{name,arguments:JSON.stringify(args)}}]}
  `
  const marker='export async function local(messages,functions,role,state,notify){'
  put(p,fs.readFileSync(path.join(temp,p),'utf8').replace(marker,marker+mock))
  put('docs/product-brief.md','A synthetic test goal')
  put('src/widget.test.mjs',"import test from 'node:test';import assert from 'node:assert/strict';import {widget} from './widget.mjs';test('widget example',()=>assert.equal(widget,1))")
  put('charter.json',{id:'widget',goal:'synthetic',targets:[{id:'widget',criteria:['export widget'],files:['src/widget.mjs'],context:['src/widget.test.mjs'],checks:[['node','--test','src/widget.test.mjs']]}]})
  cmd('new','charter.json')
  const f='.agile/goals/widget/goal.json',g=read(f)
  assert.equal(g.sprints.length,0)
  cmd('run','widget')
  assert.equal(read(f).state,'paused')
  cmd('run','widget')
  const result=read(f)
  assert.equal(result.state,'completed',JSON.stringify(result.director26.events))
  assert.equal(fs.readFileSync(path.join(temp,'roles'),'utf8'),'dev qa review review ')
  assert.equal(result.director26.turns,6)
  assert(!result.director26.events.some(e=>e.error))
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
})

test('live failure returns to the same chief for a bounded repair, without assuming signoff',async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'agent26-live-'))
 try{
  const g={state:'running',sprints:[{id:'one',targets:['t'],needs:[],status:'accepted'}],contract:{goal:'fixture',targets:[]},events:[],decisions:{}}
  const ops=['finish_goal','open_repair','ask_owner']
  const model=async(messages,tools)=>{
   const action=ops.shift()
   assert(tools.some(x=>x.function.name===action))
   if(action==='open_repair')assert.equal(JSON.parse(messages.at(-1).content).previousProduct.state,'failed')
   return {role:'assistant',tool_calls:[{id:action,type:'function',function:{name:action,arguments:JSON.stringify({question:'Material tradeoff?',reason:'fixture',first:'stay local',second:'external service'})}}]}
  }
  const h={id:'northstar-core',dir:temp+'/',save:()=>{},exists:()=>false,read:()=>'',board:()=>'',log:()=>{},decision:(g,k,q,choices)=>{g.decisions[k]={q,choices}},pending:()=>[],boundary:()=>false,consume:async()=>{},integrate:()=>{},budget:{tick:()=> 'run'},regression:()=>({ok:true}),acceptance:async()=>({state:'failed',dir:'fixture'}),queueRepair:g=>{g.sprints[0].status='pending';return true}}
  await direct(g,h,model)
  assert.equal(g.state,'waiting')
  assert.equal(g.sprints[0].status,'pending')
  assert.deepEqual(g.director26.events.map(x=>x.name),['finish_goal','open_repair','ask_owner'])
  assert.deepEqual(Object.keys(Object.values(g.decisions)[0].choices),['first','second'])
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
})