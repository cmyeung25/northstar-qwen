import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../../',import.meta.url)))
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ns25-'))
const put=(f,x)=>fs.writeFileSync(path.join(temp,f),typeof x==='string'?x:JSON.stringify(x))
const read=f=>fs.readFileSync(path.join(temp,f),'utf8')
const call=(...args)=>{
 const r=spawnSync(process.execPath,['tools/agile/goal.mjs',...args],{cwd:temp,encoding:'utf8',timeout:45000,windowsHide:true})
 assert.equal(r.status,0,r.stderr+r.stdout)
 return r.stdout
}
try{
 for(const d of ['tools/agile','.opencode/agents','.opencode/skills'])fs.cpSync(d,path.join(temp,d),{recursive:true})
 fs.mkdirSync(path.join(temp,'docs'))
 put('docs/product-brief.md','Synthetic widget')
 put('tools/agile/inference.mjs',`import fs from 'node:fs'
 export const recent=()=>[]
 export async function infer(role,body){
 const input=JSON.parse(body.messages[1].content)
 fs.appendFileSync('audit',JSON.stringify([role,input.project?.goal,input.project?.guidance])+'\\n')
 const result=role==='chief'?{report:'plan',objective:'widget',supervision:'NORMAL',action:'CONTINUE',priority:'widget',why:'test',next:'none',lesson:'remember',capabilities:[{outcome:'ok',modules:['widget'],gap:'unknown',validation:'test'}]}:{report:'ok',file0:'export const widget=1',usageGuide:'test:widget example',verdict:'PASS',next:'none'}
 return {result,attempts:[{effort:'low'}]}
 }`)
 put('widget.test.mjs',"import test from 'node:test';import assert from 'node:assert/strict';import {widget} from './widget.mjs';test('widget example',()=>assert.equal(widget,1))")
 put('charter.json',{id:'widget',goal:'synthetic goal',targets:[{id:'widget',files:['widget.mjs'],context:['widget.test.mjs'],criteria:['export widget'],checks:[['node','--test','widget.test.mjs']]}]})
 call('new','charter.json')
 const f='.agile/goals/widget/goal.json',g=JSON.parse(read(f))
 g.sprints=[{id:'widget-s1',targets:['widget'],needs:[],milestone:'widget',outcome:'test',status:'pending'}]
 put(f,g)
 const log=call('run','widget','--legacy25')
 const result=JSON.parse(read(f))
 assert.equal(result.state,'completed',log+JSON.stringify(result.events.slice(-3)))
 const audit=read('audit').trim().split('\n').map(JSON.parse)
 for(const role of ['ba','designer','lead','dev','qa','review'])assert(audit.some(([r,goal])=>r===role&&goal==='synthetic goal'),role)
 assert.equal(audit.filter(([r])=>r==='chief').length,2)
 assert(audit.filter(([r])=>['qa','review'].includes(r)).every(x=>!x[2]))
 console.log('PASS',audit.map(x=>x[0]),result.state)
}finally{fs.rmSync(temp,{recursive:true,force:true})}