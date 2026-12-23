import {createHash} from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ns-living-'))
const tools=path.join(dir,'tools/agile')
fs.cpSync(fileURLToPath(new URL('.',import.meta.url)),tools,{recursive:true})
const file=p=>path.join(dir,p)
const put=(p,s)=>{fs.mkdirSync(path.dirname(file(p)),{recursive:true});fs.writeFileSync(file(p),s)}
const call=(args,ok=true)=>{
 const r=spawnSync(process.execPath,[path.join(tools,'living.mjs'),...args],{encoding:'utf8',timeout:15000,windowsHide:true})
 assert.equal(r.status===0,ok,r.stderr+r.stdout)
 return r.stdout+r.stderr
}
try{
 put('docs/reference/limits.md','# Limits\nApply ORCHID-31.')
 put('docs/COMMAND-CENTRE.md','Preserve this')
 const {sync,inspect,packet,docStamp}=await import(pathToFileURL(path.join(tools,'living.mjs')))
 sync()
 assert.equal(sync().changed.length,0)
 for(const role of ['chief','ba','designer','dev','lead','qa','review'])assert(packet(role,{goal:'limits'}).some(x=>x.excerpt.includes('ORCHID-31')))
 const digest=docStamp({documented:true},'base')
 put('docs/reference/limits.md','# Limits\nApply ORCHID-32.')
 assert.notEqual(docStamp({documented:true},'base'),digest)
 assert.match(call(['status'],false),/STALE/)
 put('.agile/runs/one/board.json',JSON.stringify({id:'one',tasks:[{id:'probe',criteria:['use limits'],phase:'ba',history:[],files:['test.mjs'],bugs:[]}]}))
 call(['update'])
 assert.match(fs.readFileSync(file('docs/living/capabilities.md'),'utf8'),/進行中/)
 fs.appendFileSync(file('docs/living/requirements.md'),'WRONG')
 assert.match(call(['review'],false),/STALE/)
 call(['update'])
 assert.equal(fs.readdirSync(file('.agile/docs/backups')).length,1)
 assert.equal(fs.readFileSync(file('docs/COMMAND-CENTRE.md'),'utf8'),'Preserve this')
 assert(!inspect().drift.length)
 const sha=s=>createHash('sha256').update(s).digest('hex')
 put('probe.mjs','export function probe() { return 42 }')
 const task={id:'probe',criteria:['Use documented rule'],files:['probe.mjs'],context:[],documented:true,phase:'done',bugs:[]}
 const stamp=docStamp(task,sha(JSON.stringify({'probe.mjs':'export function probe() { return 42 }'})))
 task.digest=stamp
 const checks=[{ok:true,exit:0}]
 task.history=['ba','lead','dev','qa','review'].map(phase=>({phase,stamp,checks,answer:{at:'fixture',result:{verdict:'PASS',report:'Sample',usageGuide:'probe() → 42'},references:[{path:'docs/reference/limits.md',sha256:sha('sample')}]}}))
 put('.agile/runs/one/board.json',JSON.stringify({id:'one',tasks:[task],regression:[{id:'probe',checks}]}))
 sync()
 const page=k=>fs.readFileSync(file('docs/living/'+k+'.md'),'utf8')
 assert.match(page('capabilities'),/已驗證/)
 assert.match(page('sources'),/limits.md/)
 assert.match(page('usage'),/probe\(\) → 42/)
 const manual='tools/agile/examples/one/probe.mjs'
 const boardBefore=fs.readFileSync(file('.agile/runs/one/board.json'),'utf8')
 const example="import assert from 'node:assert/strict'\nimport {probe} from './probe.mjs'\nassert.equal(probe(),42)"
 put(manual,example.slice(0,-1))
 sync()
 assert.match(page('usage'),/範例待修復/)
 assert(!page('usage').includes('assert.equal'))
 assert.match(inspect().risks.join(' '),/SyntaxError/)
 put(manual,example.replace('42','43'))
 sync()
 assert.equal(inspect().examples[0].ok,false)
 assert.equal(JSON.parse(fs.readFileSync(file('.agile/docs/documentation-repair.json'))).length,1)
 put(manual,example)
 assert.match(call(['repair']),/Executable examples 1\/1/)
 assert.match(page('usage'),/assert.equal/)
 assert.equal(fs.readFileSync(file('.agile/runs/one/board.json'),'utf8'),boardBefore)
 assert.deepEqual(JSON.parse(fs.readFileSync(file('.agile/docs/documentation-repair.json'))),[])
 assert.equal(sync().changed.length,0)
 console.log('PASS Phase 20 syntax failure, wrong output, blocked publication, doc-only repair and unchanged board')
 put('docs/reference/limits.md','Revised scope')
 sync()
 assert.match(page('capabilities'),/版本已變更/)
 assert(!page('usage').includes('probe()'))
 assert.equal(inspect().risks.length,1)
 assert.match(call(['review'],false),/source drift/)
 console.log('PASS standalone evidence, contract change retracts verified usage')
 put('docs/INDEX.md','Human index')
 assert.match(call(['update'],false),/Protected handwritten file/)
 assert.equal(fs.readFileSync(file('docs/INDEX.md'),'utf8'),'Human index')
 console.log('PASS 7 readers, document invalidation, no-op sync, backup, drift, protected human pages')
}finally{
 assert(path.dirname(dir)===os.tmpdir().replace(/[\\/]$/,'')&&path.basename(dir).startsWith('ns-living-'))
 fs.rmSync(dir,{recursive:true,force:true})
}
