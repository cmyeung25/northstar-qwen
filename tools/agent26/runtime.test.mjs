import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {allowed,compact,runLoop,resource,snapshot,environment,promotion} from './runtime.mjs'
test('reject shell, path traversal and unapproved runner invocations',()=>{
 for(const cmd of [['node','-e','x'],['node','--test','../bad.mjs'],['cmd','/c','evil'],['node','src/main.mjs'],['node','--check','src/x.mjs','--require']])assert(!allowed(cmd))
 assert.throws(()=>resource('.',{},'../../.env'))
 assert(allowed(['node','--test','src/x.test.mjs']))
})
test('compact preserves intent and does not split tool calls',()=>{
 const head=[{role:'system',content:'policy'},{role:'user',content:'intent'}]
 const fit=compact([...head,{role:'assistant',content:'abc'.repeat(1500)},{role:'tool',content:'partial'}],'memory',512)
 assert.deepEqual(fit.slice(0,2),head);assert(!fit.some(x=>x.role==='tool'));assert(fit[2].content.includes('memory'))
})
function call(name,args){return {role:'assistant',content:'',tool_calls:[{id:'abc',type:'function',function:{name,arguments:JSON.stringify(args)}}]}}
test('fresh review, MCP discovery, delegation, rejected plan, valid re-entry, stale snapshot denial',async()=>{
 const cwd=process.cwd(),d=fs.mkdtempSync(path.join(os.tmpdir(),'phase26-'))
 try{
  process.chdir(d)
  function put(p,v){fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof v==='string'?v:JSON.stringify(v))}
  put('src/unit.mjs','export const demo=1')
  put('.opencode/skills/example/SKILL.md','fixture')
  put('.agile/goals/demo/goal.json',{contract:{goal:'original'},state:'waiting',sprints:[{id:'alpha',status:'blocked',alignment:{result:{verdict:'FAIL',report:'fixture rejection'}}}],events:[],decisions:{'issue-alpha-0':{choices:{retry:'retry'}}}})
  put('.agile/runs/alpha/board.json',{tasks:[{id:'a',phase:'done',history:[],checks:[['node','--check','src/unit.mjs']],files:['src/unit.mjs'],context:[]}]})
  put('.agile/goals/demo/alpha-regression.json',{ok:false})
  snapshot('demo','lab')
  const env=environment('lab','demo')
  assert.equal(env.use('mcp_catalog',{})[0][0],'example')
  assert.equal(env.use('load_skill',{name:'example'}),'fixture')
  const submit=call('submit_recovery',{ids:['alpha'],report:'independent recovery proposal supported by checks and reviewed evidence'})
  const sequence=[submit,call('inspect_goal',{}),call('inspect_sprint',{id:'alpha'}),call('delegate_agent',{role:'qa',task:'study'}),call('read_file',{path:'src/unit.mjs'}),{role:'assistant',content:'consultation'},call('run_test',{id:'alpha'}),submit,submit]
  let judge=0
  const model=async (messages,tools,role)=>{
   if(role==='judge'){
    assert.equal(messages.length,2);assert.equal(JSON.parse(messages[1].content).evidence[0].record.alignment.report,'fixture rejection');assert(!messages[1].content.includes('consultation'))
    return {content:JSON.stringify({verdict:judge++?'PASS':'FAIL',report:'evidence'})}
   }
   if(role==='qa')assert(!tools.some(x=>x.function.name==='submit_recovery'))
   return sequence.shift()
  }
  const state={goal:'demo',status:'running',events:[],turns:0,empty:0}
  const log=(event,data)=>state.events.push({event,...data})
  await runLoop(env,state,()=>{},log,model)
  assert.equal(state.status,'verified');assert.equal(judge,2)
  assert.equal(state.metrics.failedCalls,1)
  assert.deepEqual(promotion(env,state),{keys:['issue-alpha-0'],selection:['src/unit.mjs']})
  put('src/unit.mjs','changed')
  assert.throws(()=>promotion(env,state),/drift/)
 }finally{process.chdir(cwd);fs.rmSync(d,{recursive:true,force:true})}
})
test('handoff never accepts an unverified proposal',()=>assert.throws(()=>promotion({},{status:'running'})))
test('pause and owner deferral avoid automatic promotion',async()=>{
 const s={status:'running',events:[],turns:0,empty:0},env={g:{contract:{goal:'sample'}},blocked:[]}
 const run=paused=>runLoop(env,s,()=>{},()=>{},async()=>call('request_decision',{question:'choice?'}),()=>paused)
 await assert.rejects(run(true),/Paused/)
 await run(false);assert.equal(s.status,'owner')
})
import {requestModel} from './runtime.mjs'
import {EventEmitter} from 'node:events'
test('long request uses native HTTPS with explicit signal and preserves errors',async()=>{
 const signal=new AbortController().signal
 const fake=(status,raw)=>(url,options,cb)=>{
  assert.equal(new URL(url).hostname,'qwen4.localhost')
  assert(options.signal instanceof AbortSignal)
  const req=new EventEmitter()
  req.end=body=>{
   assert.deepEqual(JSON.parse(body),{model:'qwen4'})
   const res=new EventEmitter()
   res.setEncoding=()=>{}
   res.statusCode=status;cb(res)
   res.emit('data',raw);res.emit('end')
  }
  return req
 }
 assert.deepEqual(await requestModel({model:'qwen4'},signal,fake(200,'{"ok":true}')),{ok:true})
 await assert.rejects(requestModel({model:'qwen4'},signal,fake(503,'unavailable')),/503/)
 await assert.rejects(requestModel({model:'qwen4'},signal,fake(200,'{')))
})