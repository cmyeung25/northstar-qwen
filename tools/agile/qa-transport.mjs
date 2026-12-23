import {request} from 'node:https'
import {setTimeout as delay} from 'node:timers/promises'
const origin='https://qwen4.localhost:1355'
function send(route,body,limit){
 return new Promise((resolve,reject)=>{
  const req=request(origin+route,{agent:false,method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{},signal:AbortSignal.timeout(limit)},res=>{
   let raw=''
   res.setEncoding('utf8')
   res.on('data',s=>{raw+=s})
   res.on('error',reject)
   res.on('end',()=>resolve({status:res.statusCode,raw}))
  })
  const timer=setTimeout(()=>req.destroy(Object.assign(Error('TLS connection timeout'),{code:'CONNECT_TIMEOUT'})),15000)
  req.on('socket',socket=>socket.once('secureConnect',()=>clearTimeout(timer)))
  req.on('close',()=>clearTimeout(timer))
  req.on('error',reject)
  req.end(body)
 })
}
export async function transport(body,log,{call=send,sleep=delay,deadline=1200000}={}){
 let last
 for(let attempt=1;attempt<=3;attempt++){
  const start=Date.now()
  const record=(event,data={})=>log({at:new Date().toISOString(),attempt,event,ms:Date.now()-start,...data})
  if(attempt>1){
   await sleep(5000*2**(attempt-2))
   try{
    const health=await call('/health',null,8000)
    if(health.status!==200||JSON.parse(health.raw).status!=='ok')throw Error('Unhealthy HTTP '+health.status)
    record('healthy')
   }catch(e){record('unavailable',{reason:e.code||e.message});continue}
  }
  record('request')
  let response
  try{response=await call('/v1/chat/completions',body,deadline)}
  catch(e){
   last=e.code||e.cause?.code||e.name
   record(last==='ABORT_ERR'?'generation-deadline':'network-error',{reason:last})
   if(!['ABORT_ERR','CONNECT_TIMEOUT','ECONNRESET','ECONNREFUSED','ETIMEDOUT','EPIPE','EAI_AGAIN','ENETUNREACH','EHOSTUNREACH','ERR_STREAM_PREMATURE_CLOSE'].includes(last))throw e
   continue
  }
  const {status,raw}=response
  record('response',{status})
  last='HTTP '+status
  if([408,429,500,502,503,504].includes(status))continue
  if(status!==200)throw Error('QA '+last)
  return JSON.parse(raw)
 }
 throw Error('QA transport exhausted: '+last+'; inspect transport.jsonl')
}