import {createInterface} from 'node:readline'
import fs from 'node:fs'
import {resource} from './runtime.mjs'
const dir=process.argv[2]
const manifest=JSON.parse(fs.readFileSync(dir+'/manifest.json','utf8'))
for await(const line of createInterface({input:process.stdin})){
 let id=null
 try{
  const m=JSON.parse(line);id=m.id
  if(id===undefined)continue
  let result
  if(m.method==='initialize')result={protocolVersion:'2025-03-26',capabilities:{tools:{}},serverInfo:{name:'local-skills',version:'26'}}
  else if(m.method==='tools/list')result={tools:[{name:'skill_catalog',description:'Available project skills',inputSchema:{type:'object',properties:{}}}]}
  else if(m.method==='tools/call'&&m.params.name==='skill_catalog'){
   const rows=Object.keys(manifest).filter(p=>/^\.opencode\/skills\/[\w-]+\/SKILL.md$/.test(p)).map(p=>[p.split('/')[2],resource(dir,manifest,p).slice(0,450)])
   result={content:[{type:'text',text:JSON.stringify(rows)}]}
  }else throw Error('Unsupported method')
  console.log(JSON.stringify({jsonrpc:'2.0',id,result}))
 }catch(e){console.log(JSON.stringify({jsonrpc:'2.0',id,error:{code:-32601,message:e.message}}))}
}