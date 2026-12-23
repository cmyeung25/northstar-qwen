import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'

export const pin=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
export function validateTurns(turns){
 assert(Array.isArray(turns)&&turns.length>=2&&turns.length<=4)
 for(const t of turns){
  assert(t.message.trim()&&t.reply.trim()&&t.calls.length<=6)
  for(const c of t.calls){
   assert(/^[a-z][a-z0-9_]*$/.test(c.name))
   assert(Object.getPrototypeOf(JSON.parse(c.args))===Object.prototype)
  }
 }
}
export async function replayTurns(turns,createPlatform,runCli){
 validateTurns(turns)
 const sessionDir=fs.mkdtempSync(path.join(os.tmpdir(),'ns24-'))
 try{
  const trace=[]
  for(const [n,t] of turns.entries()){
   const platform=createPlatform({sessionDir})
   const row={history:[],results:[]}
   let count=0
   const provider={chat:async({messages})=>{
    if(!count++) {
     row.history=messages.filter(m=>['user','assistant'].includes(m.role)&&!m.toolCalls?.length).map(({role,content})=>({role,content}))
     if(t.calls.length)return {content:null,toolCalls:t.calls.map((c,i)=>({id:'t'+n+'c'+i,name:c.name,arguments:JSON.parse(c.args)}))}
    }else row.results=messages.slice(-t.calls.length).map(m=>{assert.equal(m.role,'tool');return JSON.parse(m.content)})
    return {content:t.reply,toolCalls:[]}
   }}
   const r=await runCli({argv:['--mode','once','--session','phase24','--message',t.message],platform,provider,log:()=>{}})
   assert.equal(r.exitCode,0)
   assert.equal(row.results.length,t.calls.length)
   assert(!row.results.some(x=>x?.error),'Invalid tool call '+JSON.stringify(row.results).slice(0,900))
   trace.push(row)
  }
  return trace
 }finally{fs.rmSync(sessionDir,{recursive:true,force:true})}
}
export function failures(trace,checks){
 assert(checks.length>=2&&checks.length<=20)
 for(const field of ['history','results'])assert(checks.some(c=>c.path.startsWith('1.'+field+'.')),'Missing second turn '+field)
 return checks.filter(c=>{
  assert(/^[0-3]\.(history|results)\.\d+(\.\w+)*$/.test(c.path)&&c.expected.trim())
  let v=trace
  for(const part of c.path.split('.'))v=v!=null&&Object.hasOwn(v,part)?v[part]:undefined
  return !['string','number','boolean'].includes(typeof v)||String(v)!==c.expected
 })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))
 assert.equal(pin(data),process.argv[3],'Regression fixture drift')
 const {createPlatform}=await import('../../src/platform.mjs')
 const {runCli}=await import('../../src/cli.mjs')
 const trace=await replayTurns(data.turns,createPlatform,runCli)
 console.log(JSON.stringify(trace))
 assert.deepEqual(failures(trace,data.checks),[])
 console.log('Verified',data.checks.length,'assertions')
}