import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const read=f=>fs.readFileSync(f,'utf8')
export const digestFile=f=>createHash('sha256').update(read(f).replaceAll('\r\n','\n').trim()).digest('hex')
const probe='tools/agile/provider-boundary.mjs'
export function bindRepair(task,gate){
 if(!gate)return task
 assert(task.files.length===1&&task.files[0]===gate.file)
 const checks=[...task.checks,['node','tools/agile/repair-gate.mjs',gate.file,gate.before]]
 const context=[...task.context||[]]
 const criteria=[...task.criteria,'Phase 21.2 required defect regression: '+gate.defect+' Original checks remain mandatory. No unchanged target can pass.']
 if(gate.schema){
  checks.push(['node',probe]);context.push(probe)
  criteria.push('The real registry.list() input must reach the HTTP transport as valid OpenAI function tools with all names, descriptions and parameter schemas preserved. Preserve preformatted inputs and empty-tool behavior. Original pass-through test covers typed inputs only. Both input contracts must pass.')
 }
 return {...task,criteria,checks,context}
}
export function makeGate(result){
 const file='src/'+result.target+'.mjs'
 const gate={file,before:digestFile(file),defect:String(result.repair).slice(0,700)}
 if(result.dir&&result.target==='provider'){
  const trace=read(path.join(result.dir,'trace.jsonl')).trim().split('\n').map(JSON.parse)
  const bad=trace.find(t=>t.status===500&&t.error?.message?.includes('Missing tool type'))
  if(bad){
   const row=JSON.parse(read(path.join(result.dir,'runs.json'))).find(r=>r.id===bad.id)
   assert(row&&typeof row.message==='string'&&row.message.length<=600&&!row.message.startsWith('--'))
   const red=spawnSync(process.execPath,[probe],{encoding:'utf8',windowsHide:true,timeout:30000})
   assert(red.status===1&&red.stderr.includes('Missing tool type for'),'Evidence mismatch: automatic repair suspended')
   Object.assign(gate,{schema:true,message:row.message,defect:'HTTP 500 Missing tool type from live registry request '+row.id+'. Regression reproduced before repair.'})
  }
 }
 return gate
}
export function replay(gate,parent){
 if(!gate?.schema)return
 assert(digestFile(gate.file)!==gate.before,'Unchanged repair')
 const dir=fs.mkdtempSync(path.resolve(parent,'replay-'))
 const r=spawnSync(process.execPath,['--use-system-ca','--import',pathToFileURL(path.resolve('tools/agile/observe21.mjs')).href,path.resolve('src/cli.mjs'),'--mode','once','--session','family','--message',gate.message],{cwd:dir,encoding:'utf8',windowsHide:true,timeout:300000,env:{...process.env,NS_PROVIDER_BASE_URL:'https://qwen4.localhost:1355/v1',NS_PROVIDER_MODEL:'qwen4',NS_PROVIDER_API_KEY:'',TESTID:'1'}})
 fs.writeFileSync(dir+'/run.json',JSON.stringify({message:gate.message,status:r.status,out:r.stdout,error:r.error?.message||r.stderr}))
 const responses=read(dir+'/trace.jsonl').trim().split('\n').map(JSON.parse).filter(t=>t.status)
 assert(r.status===0&&r.stdout.trim()&&responses.length&&responses.every(t=>t.status===200),'Live replay failed: '+dir)
 return dir
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const [, ,file,before]=process.argv
 assert(/^src\/[a-z]+\.mjs$/.test(file)&&/^[a-f0-9]{64}$/.test(before))
 assert.notEqual(digestFile(file),before,'No-op repair: original target unchanged')
 console.log('PASS repair target changed')
}