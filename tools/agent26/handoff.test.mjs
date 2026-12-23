import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {snapshot} from './runtime.mjs'
const project=fileURLToPath(new URL('../../',import.meta.url))
const d=fs.mkdtempSync(path.join(os.tmpdir(),'agent26-'))
process.chdir(d)
const put=(p,x)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof x==='string'?x:JSON.stringify(x))}
const get=f=>JSON.parse(fs.readFileSync(f,'utf8'))
function run(script,...args){
 const r=spawnSync(process.execPath,['tools/'+script+'.mjs',...args],{timeout:60000,encoding:'utf8',windowsHide:true})
 assert.equal(r.status,0,r.stderr+r.stdout)
}
try{
 for(const k of ['tools/agile','tools/agent26','.opencode/skills','.opencode/agents'])fs.cpSync(path.join(project,k),k,{recursive:true})
 put('docs/product-brief.md','Synthetic isolated controller test')
 put('tools/agile/inference.mjs',`import fs from 'node:fs'
 export const recent=()=>[]
 export async function infer(role,body){
  const input=JSON.parse(body.messages[1].content)
  const result=role==='chief'?{report:'plan',objective:'widget',supervision:'NORMAL',action:'CONTINUE',priority:'widget',why:'test',next:'none',lesson:'remember',capabilities:[{outcome:'ok',modules:['widget'],gap:'unknown',validation:'test'}]}:{report:'ok',file0:'export const widget=1',usageGuide:'test:widget example',verdict:'PASS',next:'none'}
  if(input.advisoryPlan){
   if(!input.evidence.agentArtifacts)result.verdict='FAIL'
   else fs.writeFileSync('observed.json',JSON.stringify(input.evidence.agentArtifacts))
  }
  return {result,attempts:[{effort:'low'}]}
 }`)
 put('src/widget.test.mjs',"import test from 'node:test';import assert from 'node:assert/strict';import {widget} from './widget.mjs';test('widget example',()=>assert.equal(widget,1))")
 put('charter.json',{id:'widget',goal:'synthetic widget',targets:[{id:'widget',files:['src/widget.mjs'],context:['src/widget.test.mjs'],criteria:['export widget'],checks:[['node','--test','src/widget.test.mjs']]}]})
 fs.appendFileSync('tools/agent26/runtime.mjs', '\n')
 const runtime=fs.readFileSync('tools/agent26/runtime.mjs','utf8')
 fs.writeFileSync('tools/agent26/runtime.mjs',runtime.replace('export async function local(messages,functions,role,state,notify){',`export async function local(messages,functions,role,state,notify){
 const done=JSON.parse(messages.at(-1).content).accepted===1
 return {role:'assistant',content:'',tool_calls:[{id:'one',type:'function',function:{name:done?'finish_goal':'verify_sprint',arguments:JSON.stringify(done?{reason:'done'}:{id:'widget-s1'})}}]}
 `))
 const goal=(...args)=>run('agile/goal',...args)
 goal('new','charter.json')
 const f='.agile/goals/widget/goal.json',g=get(f)
 g.sprints=[{id:'widget-s1',targets:['widget'],needs:[],milestone:'widget',outcome:'test',status:'pending'}]
 put(f,g);goal('run','widget','--legacy25')
 assert.equal(get(f).state,'waiting')
 const base='.agile/agent26/widget',runId='12345678-0000-0000-0000-000000000000'
 snapshot('widget',base+'/'+runId)
 put(base+'/latest.json',{run:runId})
 put(base+'/'+runId+'/state.json',{goal:'widget',run:runId,status:'verified',auto:true,events:[{event:'tool',name:'read_file',args:{path:'src/widget.mjs'}},{event:'evaluation',verdict:{verdict:'PASS'}}],proposal:{ids:['widget-s1'],report:'fixture'}})
 run('agent26/runtime','_resume','widget')
 assert.equal(get(base+'/latest.json').status,'handed-off')
 for(let i=0;i<80&&get(f).state!=='completed';i++)await sleep(250)
 assert.equal(get(f).state,'completed')
 assert.equal(get('observed.json')['src/widget.mjs'],'export const widget=1')
 assert.equal(get(f).decisions['issue-widget-s1-0'].answer,'retry')
 console.log('PASS independent controller retry + original checks + evidence binding')
}finally{
 process.chdir(project)
 if(!fs.existsSync(path.join(d,'.agile/runs/worker.lock')))fs.rmSync(d,{recursive:true,force:true})
}