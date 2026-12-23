import {telemetry} from './runtime-io.mjs'
import {scheduled} from './priority.mjs'
import fs from 'node:fs'
import {request} from 'node:https'
import {randomUUID} from 'node:crypto'
import {StringDecoder} from 'node:string_decoder'

const caps={chief:32,ba:16,designer:24,lead:32,dev:64,qa:32,review:32}
const log='.agile/inference.jsonl'
export function budget(role,body,attempt=0,speed=16,route={},history=[]){
  // Byte upper estimate for byte-fallback tokenization plus template margin.
  const room=262144-8192-(route.task==='chief25'&&Number.isInteger(route.measured)?route.measured:Buffer.byteLength(JSON.stringify(body)))
  const repair=role==='dev'&&(route.reason==='repair'||/^ns(?:21|24-edit)-/.test(route.sprint||''))
  const floor=(repair?96:caps[role]||16)*1024
  const ceiling=(role==='dev'?128:64)*1024
  const samples=history.filter(e=>e.role===role&&['length','stop'].includes(e.status)&&(!route.task||e.task===route.task)).slice(-6)
  const need=Math.max(0,...samples.map(e=>e.status==='length'?e.tokens||0:e.usage?.completion_tokens||0))
  const adaptive=Math.ceil(need*1.25/8192)*8192
  const tokens=Math.min(room,ceiling,Math.max(floor,adaptive)*(attempt?2:1))
  if(tokens<2048)throw Error('Insufficient context headroom')
  const seconds=300+Math.ceil(tokens/Math.max(6,Math.min(40,speed))*1.5)
  return {tokens,seconds}
}
export function recent(){return telemetry('inference history',readRecent,[])}
function readRecent(){
  if(!fs.existsSync(log))return []
  const size=fs.statSync(log).size, buf=Buffer.alloc(Math.min(size,65536))
  const fd=fs.openSync(log,'r')
  try{fs.readSync(fd,buf,0,buf.length,size-buf.length)}finally{fs.closeSync(fd)}
  return buf.toString().trim().split('\n').flatMap(s=>{try{return [JSON.parse(s)]}catch{return []}})
}
function record(row){
  fs.mkdirSync('.agile',{recursive:true})
  fs.appendFileSync(log,JSON.stringify({at:new Date().toISOString(),...row})+'\n')
}
export function looping(text){
  if(text.length<1536)return false
  const end=text.slice(-128)
  for(let n=32;n<=512;n++){
    if(text.slice(-128-n,-n)!==end)continue
    const unit=text.slice(-n)
    if(/[a-zA-Z\u3400-\u9fff]/.test(unit)&&text.endsWith(unit.repeat(Math.max(6,Math.ceil(1536/n)))))return true
  }
  return false
}
export async function stream(body,seconds,cancel,progress){
  const deadline=AbortSignal.timeout(seconds*1000)
  const signal=cancel?AbortSignal.any([deadline,cancel]):deadline
  const response=await new Promise((resolve,reject)=>{
    const req=request('https://qwen4.localhost:1355/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},signal},resolve)
    req.on('error',reject)
    req.end(JSON.stringify({...body,stream:true,stream_options:{include_usage:true}}))
  })
  if(response.statusCode!==200){response.destroy();throw Error('Inference HTTP '+response.statusCode)}
  const decoder=new StringDecoder('utf8')
  let pending='',tail='',content='',reason='',usage,model,count=0
  for await(const chunk of response){
    const lines=(pending+decoder.write(chunk)).split('\n')
    pending=lines.pop()
    for(const line of lines){
      if(!line.startsWith('data:'))continue
      const data=line.slice(5).trim()
      if(data==='[DONE]')return {content,reason,usage,model,count}
      const event=JSON.parse(data)
      if(event.error)throw Error('Inference stream error')
      usage=event.usage||usage
      model=event.model||model
      const c=event.choices?.[0]
      if(!c)continue
      const piece=c.delta?.content||''
      content+=piece
      tail=(tail+(c.delta?.reasoning_content||c.delta?.reasoning||'')+piece).slice(-4096)
      progress?.(count+1)
      if(++count%64===0&&looping(tail))return {reason:'loop',count,model,usage}
      if(c.finish_reason)reason=c.finish_reason
    }
  }
  if(!reason)throw Error('Incomplete model stream')
  return {content,reason,usage,model,count}
}

export function completedFields(raw){
  if(typeof raw!=='string'||raw.length>524288)return {}
  // Only accept prefixes parseable as a full top-level JSON object.
  const ends=[]
  let quote=false,escaped=false
  for(let i=0;i<raw.length;i++){
    const ch=raw[i]
    if(escaped){escaped=false;continue}
    if(quote&&ch==='\\'){escaped=true;continue}
    if(ch==='"')quote=!quote
    if(!quote&&ch===',')ends.push(i)
  }
  for(const i of ends.slice(-12).reverse()){
    try{
      const obj=JSON.parse(raw.slice(0,i)+'}')
      return Object.fromEntries(Object.entries(obj).filter(([k,v])=>/^file[0-9]+$/.test(k)&&typeof v==='string'&&v.length<=24000))
    }catch{}
  }
  return {}
}
export async function infer(role,body,send=stream,write=record,history=recent(),route={}){
  const sink=write;write=event=>telemetry('inference.jsonl',()=>sink(event))
  const rates=history.filter(e=>e.tps>0).slice(-7).map(e=>e.tps).sort((a,b)=>a-b)
  const speed=rates[Math.floor(rates.length/2)]
  const id=randomUUID()
  const base={id,role,goal:process.env.NS_GOAL_ID||null,pid:process.pid}
  const hints=[]
  async function run(payload,stage){
    let last=0
    for(let attempt=0;attempt<2;attempt++){
      const {tokens,seconds}=budget(role,payload,last?attempt:0,speed,route,history)
      if(last&&tokens<=last)break
      const promoted=attempt>0||stage!=='whole'
      const effort=promoted?'xhigh':payload.reasoning_effort||'high'
      const info={...base,stage,attempt,tokens,seconds,effort,reason:promoted?'recovery':route.reason,sprint:route.sprint,task:route.task}
      let start=Date.now()
      let out
      try{
        const perform=(signal,progress)=>send({...payload,reasoning_effort:effort,max_tokens:tokens},seconds,signal,progress)
        if(process.env.NS_BACKGROUND==='1'&&send===stream){
          const run=await scheduled(info,perform,write)
          start=run.start
          out=run.result
        }else{
          write({...info,status:'started'})
          out=await perform()
        }
      }catch(err){
        if(err.message==='NS_PAUSE')throw err
        const timed=err.name==='AbortError'||err.name==='TimeoutError'
        write({...info,status:timed?'timeout':'error',ms:Date.now()-start})
        if(timed)throw Error('Inference timeout')
        throw err
      }
      const ms=Date.now()-start
      const tps=ms>1000&&out.usage?.completion_tokens>128?Math.round(out.usage.completion_tokens*1000/ms):null
      const stat={...info,status:out.reason||'incomplete',ms,usage:out.usage,tps,chunks:out.count}
      write(stat)
      hints.push(stat)
      if(out.reason==='stop'){
        const result=JSON.parse(out.content)
        return {result,usage:out.usage,model:out.model,attempts:hints}
      }
      if(!['length','loop'].includes(out.reason))throw Error('Incomplete model stream')
      if(out.reason==='loop'&&attempt)break
      last=out.reason==='length'?tokens:0
      // A truncated envelope may contain complete source fields. Carry them as
      // untrusted reference only. Never splice or commit unvalidated output.
      if(role==='dev'&&last&&out.content){
        const partial=completedFields(out.content)
        if(Object.keys(partial).length){
          const message={role:'user',content:JSON.stringify({instruction:'Previous complete fields for reference only. Recheck them and return the entire required JSON object.',partial})}
          const candidate={...payload,messages:[...payload.messages,message]}
          if(262144-8192-Buffer.byteLength(JSON.stringify(candidate))>last+8192)payload=candidate
        }
      }
      payload={...payload,messages:[...payload.messages,{role:'user',content:'Previous attempt ended due to '+out.reason+'. Use a simpler approach. Avoid repetition. Return compact complete JSON for the same contract.'}]}
    }
    return null
  }
  const answer=role==='dev'&&route.split?null:await run(body,'whole')
  if(answer)return answer
  const schema=body.response_format.json_schema.schema
  const keys=Object.keys(schema.properties).filter(k=>/^file\d+$/.test(k))
  if(role!=='dev'||!keys.length)throw Error('Generation limit after bounded recovery: '+role)
  // Split proposals in memory. The runner remains the only writer and validator.
  const pieces={},reports=[],guides=[]
  let last
  for(const key of keys){
    const parts=keys.length===1?2:1
    let code=''
    for(let i=0;i<parts;i++){
      const fields=['report',key,'usageGuide']
      const sub={type:'object',properties:Object.fromEntries(fields.map(k=>[k,{type:'string'}])),required:fields,additionalProperties:false}
      const task=parts===1?'Return this complete file only.':i===0?'Part 1 of 2. Return imports and helper definitions. Leave public entry points for part 2. End on a complete declaration. Describe the interface for part 2.':'Part 2 of 2. Return remaining declarations and public entry points. Append to the exact prefix without duplicating it.'
      const messages=[{role:'system',content:body.messages[0].content.split('Schema {')[0]+'Schema '+JSON.stringify(sub)},...body.messages.slice(1),{role:'user',content:JSON.stringify({key,task,prefix:code,priorInterfaces:reports})}]
      last=await run({...body,messages,response_format:{type:'json_schema',json_schema:{name:'part',strict:true,schema:sub}}},key+'-'+i)
      if(!last||!fields.every(k=>typeof last.result[k]==='string'&&last.result[k].trim()))throw Error('Incomplete split proposal')
      code+=(i?'\n':'')+last.result[key]
      reports.push(last.result.report)
      if(i===parts-1)guides.push(last.result.usageGuide)
    }
    pieces[key]=code
  }
  return {...last,result:{...pieces,report:reports.join('\n'),usageGuide:guides.join('\n')}}
}
