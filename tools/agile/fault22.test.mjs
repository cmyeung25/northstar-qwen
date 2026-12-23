import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {atomicState} from './runtime-io.mjs'
const here=fileURLToPath(new URL('.',import.meta.url))
const sandbox=()=>fs.mkdtempSync(path.join(os.tmpdir(),'ns22-'))
function clean(dir){
 assert.equal(path.dirname(dir),path.normalize(os.tmpdir()))
 assert.match(path.basename(dir),/^ns22-[\w-]+$/)
 fs.rmSync(dir,{recursive:true,force:true})
}
function fault(code){throw Object.assign(Error(code),{code})}
test('disk full preserves old state and leaves no partial temporary file',()=>{
 const d=sandbox(),p=path.join(d,'board'),write=fs.writeFileSync
 try{
  write(p,'old')
  fs.writeFileSync=(file,...args)=>{write(file,'partial');fault('ENOSPC')}
  assert.throws(()=>atomicState(p,'new'),/ENOSPC/)
  assert.equal(fs.readFileSync(p,'utf8'),'old')
  assert.deepEqual(fs.readdirSync(d),['board'])
 }finally{fs.writeFileSync=write;clean(d)}
})
test('temporary drive loss during creation recovers',()=>{
 const d=sandbox(),p=path.join(d,'goal'),write=fs.writeFileSync
 try{
  let n=0
  fs.writeFileSync=(...args)=>{if(!n++)fault('ESTALE');return write(...args)}
  atomicState(p,'ok')
  assert.equal(fs.readFileSync(p,'utf8'),'ok')
 }finally{fs.writeFileSync=write;clean(d)}
})
function run(d,code){
 return spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:d,windowsHide:true,encoding:'utf8',timeout:10000,env:{...process.env,NODE_OPTIONS:''}})
}
test('observer cannot silently swallow evidence write failure',()=>{
 const d=sandbox()
 try{
  const r=run(d,`import fs from 'node:fs';import {syncBuiltinESMExports} from 'node:module'
  globalThis.fetch=async()=>new Response('{"choices":[{"message":{}}]}')
  let n=0;fs.appendFileSync=()=>{if(++n===2)throw Object.assign(Error('ENOSPC'),{code:'ENOSPC'})};syncBuiltinESMExports()
  await import('${new URL('./observe21.mjs',import.meta.url)}')
  await fetch('https://qa.invalid',{body:'{}'})`)
  assert.match(r.stderr,/ENOSPC/)
 }finally{clean(d)}
})
function fixture(){
 const d=sandbox()
 for(const folder of ['src','docs','tools/agile','goal/qa21-abcdef'])fs.mkdirSync(path.join(d,folder),{recursive:true})
 const put=(name,data)=>fs.writeFileSync(path.join(d,name),typeof data==='string'?data:JSON.stringify(data))
 for(const name of ['acceptance','runtime-io','repair-gate','observe21'])fs.copyFileSync(path.join(here,name+'.mjs'),path.join(d,'tools/agile',name+'.mjs'))
 put('tools/agile/qa-transport.mjs',"export async function transport(){throw Error('unexpected model call')}")
 put('docs/product-brief.md','synthetic')
 put('src/cli.mjs',"import fs from 'node:fs';fs.writeFileSync('duplicate','yes')")
 const code="import {acceptance,stamp} from './tools/agile/acceptance.mjs';"
 const digest=run(d,code+'console.log(stamp())').stdout.trim()
 assert.equal(digest.length,64)
 const base='goal/qa21-abcdef/'
 put('goal/qa21-pending.json',{digest,name:'qa21-abcdef'})
 put(base+'runs.json',[])
 put(base+'plan-validated.json',{cases:[{message:'a',expect:'b'},{message:'b',expect:'c'}]})
 return {d,put,base,digest,exec:()=>run(d,code+"console.log(JSON.stringify(await acceptance('goal')))")}
}
test('crash after result save does not lose verdict or repeat inference',()=>{
 const {d,put,base,digest,exec}=fixture()
 try{
  put(base+'result.json',{digest,dir:path.resolve(d,base),state:'failed',failures:['missing history']})
  const r=exec()
  assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/missing history/)
 }finally{clean(d)}
})
test('interrupted tool turn cannot be executed twice in same session',()=>{
 const {d,put,base,exec}=fixture()
 try{
  put(base+'trace.jsonl','{"id":"1","messages":[]}\n')
  const r=exec()
  assert.equal(fs.existsSync(path.join(d,base,'duplicate')),false)
  assert.match(r.stderr,/Uncommitted/)
 }finally{clean(d)}
})
test('partial trace cannot silently count as a completed HTTP round',()=>{
 const {d,put,base,exec}=fixture()
 try{
  put(base+'runs.json',[{id:'1',session:'family',message:'我月入港幣32000，想知道儲蓄率。',status:0,out:'x'}])
  put(base+'trace.jsonl','{"id":"1","messages":[]}\n{"id":"1","status":200}\n{"id":"1","messages":[]}\n')
  const r=exec()
  assert.equal(fs.existsSync(path.join(d,base,'duplicate')),false)
  assert.match(r.stderr,/Incomplete HTTP/)
 }finally{clean(d)}
})

test('empty choices leave explicit evidence without masking the response',()=>{
 const d=sandbox()
 try{
  const r=run(d,`globalThis.fetch=async()=>new Response('{"choices":[]}')
  await import('${new URL('./observe21.mjs',import.meta.url)}')
  const res=await fetch('https://qa.invalid',{body:'{}'});console.log(await res.text())`)
  assert.equal(r.status,0,r.stderr)
  assert.match(r.stdout,/choices/)
  assert.match(fs.readFileSync(path.join(d,'trace.jsonl'),'utf8'),/"invalidBody":true/)
 }finally{clean(d)}
})
test('abrupt exit before trace cannot repeat an ambiguous write',()=>{
 const {d,base,exec}=fixture()
 try{
  const crash=run(d,`import fs from 'node:fs';fs.writeFileSync('${base}inflight.json',JSON.stringify({id:'1',session:'family'}));process.exit(77)`)
  assert.equal(crash.status,77)
  assert.match(exec().stderr,/Uncommitted CLI/)
  assert(!fs.existsSync(path.join(d,base,'duplicate')))
 }finally{clean(d)}
})
test('saved failed verdict is acknowledged only for the correct run',()=>{
 const {d,put,base,digest}=fixture()
 try{
  put(base+'result.json',{state:'failed'})
  const cursor=path.join(d,'goal/qa21-pending.json')
  const ack=hash=>run(d,`import {acknowledge} from './tools/agile/acceptance.mjs';import path from 'node:path';acknowledge('goal',{dir:path.resolve('${base}'),digest:'${hash}'})`)
  assert.equal(ack('wrong').status,0);assert(fs.existsSync(cursor))
  assert.equal(ack(digest).status,0);assert(!fs.existsSync(cursor))
 }finally{clean(d)}
})
test('cannot promote stale pass with no evidence',()=>{
 const {d,put,base,digest,exec}=fixture()
 try{
  put(base+'result.json',{state:'final-review',digest,dir:path.resolve(d,base),failures:[]})
  assert.notEqual(exec().status,0)
 }finally{clean(d)}
})
