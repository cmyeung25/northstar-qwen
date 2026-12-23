import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {inbox,respond,panel,roles} from './steering.mjs'
import {direct} from '../agent26/director.mjs'
const root=fileURLToPath(new URL('../../',import.meta.url))
const cli=path.join(root,'tools/agile/steering.mjs')
const id='fixture',dir='.agile/goals/fixture/'
function save(f,x){fs.writeFileSync(f,JSON.stringify(x))}
function fixture(name,fn){
 test(name,async()=>{
  const old=process.cwd(),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ns27-'))
  try{
   process.chdir(tmp)
   fs.mkdirSync(dir,{recursive:true})
   fs.mkdirSync('.opencode/state',{recursive:true})
   fs.writeFileSync('.agile/goals/current',id)
   save(dir+'goal.json',{active:'s1',state:'running',events:[],decisions:{},sprints:[]})
   await fn(inbox(id),tmp)
  }finally{process.chdir(old);fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:150})}
 })
}
const exec=(args,ok=true)=>{
 const p=spawnSync(process.execPath,args,{encoding:'utf8',timeout:15000})
 if(ok)assert.equal(p.status,0,p.stderr)
 else assert.notEqual(p.status,0)
 return p.stdout
}
fixture('OpenCode draft -> CLI -> worker -> panel -> CLI audit',box=>{
 const name='hint-1234baad.json'
 save('.opencode/state/'+name,{goal:id,line:'dev hint ! 試試更正 & $(echo data)'})
 const ref=exec([cli,'submit',name]).trim()
 exec([cli,'submit',name],false)
 assert.equal(box.take('qa','s1'),undefined)
 const note=box.take('dev','s1')
 assert.equal(ref,note.id)
 assert.equal(box.report().level,'Pending')
 respond(box,'dev',note,'s1','[adopted] 查核更正\nordinary report')
 assert.match(JSON.stringify(panel(id,'',80,'edit')),/回報採納/)
 assert.equal(JSON.parse(exec([cli,'list'])).level,'Human Guided')
 assert.equal(box.take('dev','s1'),undefined)
 assert.equal(box.list().length,1)
})
fixture('broadcast, independent outcomes and intervention audit',box=>{
 assert.equal(box.report().level,'Fully Autonomous')
 box.send('all correction test')
 for(const role of roles){
  const note=box.take(role,'s1')
  box.receipt(role,note,'s1',role==='dev'?'adopted':role==='qa'?'deferred':'declined','reason')
 }
 assert.equal(box.report().level,'Human Directed')
 assert.equal(box.list().length,7)
 box.send('dev implemented owner patch')
 assert.equal(box.report().level,'Human Implemented')
 box.send('chief intervention stop at boundary')
 assert.equal(JSON.parse(fs.readFileSync(dir+'pause-after.json')).mode,'step')
 assert.throws(()=>box.send('dev intervention duplicate'))
})
fixture('urgent first, interrupted delivery, no false adoption, invalid inputs',box=>{
 for(const line of ['../x hint y','dev unknown y','qa hint ','dev hint '+ 'a'.repeat(801)])assert.throws(()=>box.send(line))
 box.send('dev hint a')
 box.send('dev hint ! b')
 assert.equal(box.take('dev','s1').text,'b')
 const note=box.take('dev','s1')
 assert.equal(note.text,'b')
 respond(box,'dev',note,'s1','no decision')
 assert.equal(box.report().level,'Pending')
 assert.equal(box.take('dev','s1').text,'a')
 assert.throws(()=>inbox('../x'))
})
fixture('chief receives, acknowledges, then plans in same runtime',async box=>{
 box.send('chief direction check dependencies')
 const g={active:'s1',state:'running',sprints:[{id:'s1',targets:['t'],needs:[],status:'accepted'}],contract:{goal:'fixture',targets:[]},events:[],decisions:{}}
 const h={id,dir,save,exists:fs.existsSync,read:()=>'',board:()=>'',log:()=>{},pending:()=>[],boundary:()=>false,consume:async()=>{},integrate:()=>{},budget:{tick:()=> 'run'},regression:()=>({ok:true})}
 let n=0
 await direct(g,h,async(m,t)=>{
  if(!n++){assert.equal(t[0].function.name,'guidance_result');assert.match(m.at(-1).content,/check dependencies/)}
  const name=n===1?'guidance_result':'finish_goal'
  return {role:'assistant',tool_calls:[{id:name,type:'function',function:{name,arguments:JSON.stringify({status:'adopted',reason:'check first'})}}]}
 })
 assert.equal(n,2);assert.equal(g.state,'completed');assert.equal(box.report().level,'Human Directed')
})
fixture('workbench H -> Enter -> Y -> runner structured prompt and worker disposition',async(box,tmp)=>{
 const copy=f=>fs.cpSync(path.join(root,f),path.join(tmp,f),{recursive:true})
 for(const f of ['tools/agile','.opencode/agents','.opencode/skills','docs'])copy(f)
 const edit=(file,fn)=>{const p='tools/agile/'+file+'.mjs';fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')))}
 edit('workbench',s=>s.replace('const tty=process.stdout.isTTY&&process.stdin.isTTY','const tty=true').replace('if(tty)try{watch()}','if(false)try{watch()}').replace('close=input(key,mouse,process.argv.includes(\'--no-mouse\'))',[
 "for(const s of 'hdev hint 試下更正')await key(s,{name:s})",
 "await key('',{name:'return'});await key('y',{name:'y'});process.exit(0)"
 ].join('\n')))
 exec(['tools/agile/workbench.mjs'])
 assert.equal(box.list()[0].text,'試下更正')
 edit('inference',s=>s.replace(/export async function infer\(/,'export async function infer(role,body){if(JSON.parse(body.messages[1].content).ownerGuidance.text!=="試下更正")throw Error("no guidance");return {result:{report:"[declined] outside task",usageGuide:"test:x"},attempts:[{}]}}\nasync function unused('))
 fs.writeFileSync('run.mjs',"import {ask} from './tools/agile/runner.mjs';await ask('dev',{goal:'offline'},['report'],{guidanceGoal:'fixture',task:'t',sprint:'s1'})")
 exec(['run.mjs'])
 assert.equal(box.list()[0].status,'declined')
 assert.equal(box.list()[0].reason,'outside task')
})
fixture('OpenCode desktop slash handler submits once via Workspace adapter',async box=>{
 const {stripTypeScriptTypes}=await import('node:module')
 const src=fs.readFileSync(path.join(root,'tools/northstar-centre/gui/init.ts'),'utf8')
 const handlers={}
 const register=new Function('plugin','ui','setInterval',stripTypeScriptTypes(src.replace(/^import .*$/gm,'')).replace('export default','return'))
 const plugin={defineWindow:cb=>cb}
 const read=async f=>({text:fs.existsSync(f)?fs.readFileSync(f,'utf8'):''})
 const write=async(f,v)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,v);return {ok:true}}
 register(plugin,{},()=>{})({AddCommand:x=>handlers[x.id]=x.run,AddPanel:()=>{},CreateSignal:()=>({Fire(){}}),services:{Workspace:{ReadFileAsync:read,WriteFileAsync:write},Layout:{OpenPanel(){}}}})
 fs.writeFileSync('.opencode/state/hint.txt','fixture h00000000001 qa feedback ! 測試更正')
 await handlers['hint-send']()
 await handlers['hint-send']()
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(box.list().length,1)
 assert.equal(box.take('qa','s1').text,'測試更正')
})
