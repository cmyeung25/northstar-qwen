import {publish,telemetry} from './runtime-io.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'

export async function slot(){
 try{
   const r=await fetch('https://qwen4.localhost:1355/slots',{signal:AbortSignal.timeout(1800),redirect:'error'})
   if(!r.ok)return null
   const data=await r.json()
   if(!Array.isArray(data)||data.length!==1||!data[0].is_processing)return null
   const v=Array.isArray(data[0].next_token)?data[0].next_token[0]:data[0].next_token
   if(!Number.isInteger(v?.n_decoded)||v.n_decoded<0)return null
   return {decoded:v.n_decoded,limit:v.n_remain>=0?v.n_decoded+v.n_remain:null}
 }catch{return null}
}

export function scheduler(root=process.cwd(),now=Date.now){
 const dir=path.join(root,'.agile/priority')
 const target=k=>path.join(dir,k+'.json')
 function read(k){
   try{return JSON.parse(fs.readFileSync(target(k),'utf8'))}catch{return null}
 }
 function put(k,v){
   fs.mkdirSync(dir,{recursive:true})
   const tmp=target(k)+'.'+randomUUID()
   fs.writeFileSync(tmp,JSON.stringify(v))
   publish(tmp,target(k),k==='active'?[10,25,50]:undefined)
 }
 function state(){
   const control=read('mode')||{}
   const sessions=fs.existsSync(dir)?fs.readdirSync(dir).filter(k=>/^session-[\w-]+\.json$/.test(k)).map(k=>read(k.slice(0,-5))).filter(s=>s&&s.until>now()):[]
   const busy=sessions.filter(s=>s.busy).length
   const until=Math.max(0,control.until||0,...sessions.filter(s=>!s.busy&&s.at>(control.release||0)).map(s=>s.until))
   const mode=control.focus?'focus':busy||until>now()?'chat':'auto'
   const r=read('active')
   return {mode,busy,remaining:Math.max(0,Math.ceil((until-now())/1000)),active:r&&now()-r.at<12000?r:null}
 }
 function mode(command){
   const time=now()
   const active=state().active
   if(['auto','release'].includes(command))put('mode',{release:time})
   else if(command==='chat')put('mode',{until:time+90000})
   else if(['focus','takeover','takeover-now'].includes(command))put('mode',{focus:true,cancel:command==='takeover-now'?active?.key:null})
   else throw Error('Unknown mode')
 }
 function session(id,busy){
   if(!/^[\w-]+$/.test(id))throw Error('Invalid session')
   put('session-'+id,{at:now(),busy,until:now()+(busy?45000:90000)})
 }
 return {state,mode,session,read,put}
}

export async function scheduled(info,send,write,options={}){
 const q=options.q||scheduler(), interval=options.interval||500
 const goal=process.env.NS_GOAL_ID
 const stopped=()=>goal&&fs.existsSync('.agile/goals/'+goal+'/pause')||process.env.NS_SPRINT_ID&&fs.existsSync('.agile/runs/'+process.env.NS_SPRINT_ID+'/pause')
 for(;;){
   while(q.state().mode!=='auto'){
     if(stopped())throw Error('NS_PAUSE')
     await sleep(interval)
   }
   const key=randomUUID(),start=Date.now(),controller=new AbortController()
   let chunks=0,previous=0,probe=0,decoded=null
   const monitor=value=>telemetry('active.json',()=>q.put('active',value))
   function heartbeat(){
     if(q.read('mode')?.cancel===key)controller.abort()
     if(Date.now()-previous<1500)return
     previous=Date.now()
     if(!options.q&&chunks&&previous-probe>5000){
       probe=previous
       slot().then(v=>{decoded=v?.limit===info.tokens?v.decoded:null})
     }
     monitor({...info,key,start,chunks,decoded,at:previous})
   }
   heartbeat()
   if(q.state().mode!=='auto'){monitor(null);continue}
   let failure
   const timer=setInterval(()=>{try{heartbeat()}catch(e){failure=e;controller.abort()}},interval)
   try{
     telemetry('inference start',()=>write({...info,status:'started'}))
     const result=await send(controller.signal,n=>{chunks=n})
     if(!controller.signal.aborted)return {result,start}
   }catch(e){
     if(!controller.signal.aborted)throw e
   }finally{
     clearInterval(timer)
     if(q.read('active')?.key===key)monitor(null)
   }
   if(failure)throw failure
   telemetry('inference yield',()=>write({...info,status:'yielded',ms:Date.now()-start}))
 }
}
