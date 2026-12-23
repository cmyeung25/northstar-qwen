import {publish} from './runtime-io.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../../',import.meta.url))
const hash=s=>createHash('sha256').update(s).digest('hex')
const engine=hash(fs.readFileSync(fileURLToPath(import.meta.url)))
const slug=/^[a-z][a-z0-9-]*$/
const moduleName=/^(?:[\w-]+\/)*[\w-]+\.mjs$/
function local(file){
 const full=path.resolve(root,file)
 if(!full.startsWith(path.resolve(root)+path.sep))throw Error('Outside example root')
 for(let p=full;p!==path.resolve(root);p=path.dirname(p)){
   if(fs.existsSync(p)&&fs.lstatSync(p).isSymbolicLink())throw Error('Linked example path')
 }
 return full
}
function get(file){return fs.readFileSync(local(file),'utf8')}
function save(file,data){
 const p=local(file)
 fs.mkdirSync(path.dirname(p),{recursive:true})
 const tmp=p+'.'+randomUUID()
 fs.writeFileSync(tmp,JSON.stringify(data,null,2)+'\n')
 publish(tmp,p)
}
const quote=s=>JSON.stringify(s).replaceAll('\x60','\\u0060')
function direct(t,guide){
 const simple=guide.match(/^([a-zA-Z_$][\w$]*)\(\) → (-?\d+)$/)
 const obj=simple?{fn:simple[1],args:[],expected:Number(simple[2])}:JSON.parse(guide)
 if(!/^[a-zA-Z_$][\w$]*$/.test(obj?.fn)||typeof obj.fn!=='string'||!Array.isArray(obj.args)||!Object.hasOwn(obj,'expected')||t.files.length!==1||!moduleName.test(t.files[0]))throw Error('Invalid invocation')
 const fn=obj.fn
 return "import assert from 'node:assert/strict'\nimport {"+fn+" as example} from './"+t.files[0]+"'\n"+
   (simple?'// '+guide+'\n':'')+'const actual = await example(...JSON.parse('+quote(JSON.stringify(obj.args))+'))\nassert.deepStrictEqual(actual, JSON.parse('+quote(JSON.stringify(obj.expected))+'))'
}

// Only select code from a task's approved node --test input. Never evaluate a prose guide.
function fromTest(t,guide){
 for(const cmd of t.checks||[]){
   const file=cmd[2]
   if(cmd.length!==3||cmd[0]!=='node'||cmd[1]!=='--test'||!/^src\/[\w-]+\.test\.mjs$/.test(file)||!t.context.includes(file))continue
   const text=get(file).replaceAll('\r\n','\n')
   const blocks=text.split(/(?=^test\(['"])/m)
   const header=blocks.shift()
   const selected=blocks.find(b=>guide==='test:'+b.match(/^test\(['"](.+?)['"],/)?.[1])
   const sample=selected||blocks.find(b=>/\bassert\./.test(b))
   if(!sample)continue
   const code=(header+sample).trim().replace(/(from ['"])\.\/([\w-]+\.mjs['"])/g,'$1./src/$2')
   if(!t.files.some(f=>code.includes('./'+f)))continue
   return {code,source:file,kind:'test',repair:!selected}
 }
 throw Error('Documentation Repair: no approved runnable example')
}
function candidate(id,t,guide){
 const manual='tools/agile/examples/'+id+'/'+t.id+'.mjs'
 if(fs.existsSync(local(manual)))return {code:get(manual).trim().replaceAll("from '../../../../src/","from './src/"),kind:'manual',source:manual}
 if(guide.startsWith('{')||/^[\w$]+\(\) → -?\d+$/.test(guide)){
   try{return {code:direct(t,guide),kind:'call',source:'usageGuide'}}catch{}
 }
 return fromTest(t,guide)
}
function snapshot(code){
 const files={}
 function visit(body,base){
   for(const m of body.matchAll(/^\s*(?:import|export)\s+(?:[^'"\n]*?\s+from\s+)?['"](\.[^'"]+)['"]/gm)){
     const name=path.posix.join(base,m[1])
     if(!moduleName.test(name))throw Error('Unsupported import')
     if(Object.hasOwn(files,name))continue
     files[name]=get(name)
     visit(files[name],path.posix.dirname(name))
   }
 }
 visit(code,'.')
 return files
}
export function syntax(code){
 const r=spawnSync(process.execPath,['--input-type=module','--check','-'],{input:code,encoding:'utf8',timeout:10000,windowsHide:true})
 return r.status===0?null:r.stderr?.match(/SyntaxError:.*/)?.[0]||'Syntax check failed'
}
function execute(sample,files){
 const {code,kind}=sample
 const error=syntax(code)
 if(error)throw Error(error)
 if(!/\bassert\./.test(code)||code.includes('\x60\x60\x60'))throw Error('Missing assertion or invalid code fence')
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ns-examples-'))
 try{
   const scratch=path.join(temp,'tmp')
   fs.mkdirSync(scratch)
   for(const [name,body] of Object.entries(files)){
     const f=path.join(temp,name)
     fs.mkdirSync(path.dirname(f),{recursive:true})
     fs.writeFileSync(f,body)
   }
   const env={TEMP:scratch,TMP:scratch,TMPDIR:scratch,SystemRoot:process.env.SystemRoot||''}
   const r=spawnSync(process.execPath,['--permission','--allow-fs-read='+temp,'--allow-fs-write='+scratch,'--input-type=module','-'],{cwd:temp,env,input:code+'\nconsole.log("NS_EXAMPLE_END")\n',encoding:'utf8',windowsHide:true,timeout:10000,maxBuffer:256*1024})
   if(r.status!==0||!r.stdout?.includes('NS_EXAMPLE_END')||kind==='test'&&(!/^# pass 1\r?$/m.test(r.stdout)||/^not ok|^# (?:fail|skipped|todo) [1-9]/m.test(r.stdout)))
     throw Error(r.stderr?.match(/(?:AssertionError|SyntaxError|TypeError|ReferenceError|Error).*$/m)?.[0]?.slice(0,140)||'Example output mismatch or execution failed')
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
}
export function example(id,t,guide='',mode='read'){
 if(!slug.test(id)||!slug.test(t.id))return {ok:false,error:'Invalid ID'}
 const file='.agile/docs/examples/'+id+'/'+t.id+'.json'
 let sample,key
 try{
   sample=candidate(id,t,guide.trim())
   let files=snapshot(sample.code)
   if(!t.files.some(f=>Object.hasOwn(files,f)))throw Error('Missing product import')
   key=hash(JSON.stringify([engine,process.version,sample,files,t.digest,guide,t.checks,(t.context||[]).map(f=>hash(get(f)))]))
   let cache
   try{cache=JSON.parse(get(file))}catch{}
   if(mode!=='force'&&cache?.key===key&&Date.now()-Date.parse(cache.at)<86400000){
     if(cache.ok&&cache.kind==='test'&&sample.kind==='call')sample=fromTest(t,'')
     if(!cache.ok||cache.codeHash===hash(sample.code))return {...cache,code:sample.code}
   }
   if(mode==='read')return {ok:false,error:'Pending validation'}
   const legacy=sample.kind!=='manual'&&guide.includes(' → ')?syntax(guide.split(' → ')[0]):null
   let issue=legacy
   try{execute(sample,files)}catch(e){
     if(sample.kind!=='call')throw e
     issue=e.message
     sample=fromTest(t,'')
     files=snapshot(sample.code)
     execute(sample,files)
   }
   const result={ok:true,key,at:new Date().toISOString(),source:sample.source,kind:sample.kind,repair:sample.repair?'Documentation Repair':null,legacySyntax:issue,codeHash:hash(sample.code)}
   save(file,result)
   return {...result,code:sample.code}
 }catch(e){
   const failure={ok:false,key,at:new Date().toISOString(),source:sample?.source,error:e.message,repair:'Documentation Repair'}
   if(mode!=='read')save(file,failure)
   return failure
 }
}
