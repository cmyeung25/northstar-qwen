import {Plugin} from '@opencode/plugin'
import {scheduler} from '../agile/priority.mjs'
import {randomUUID} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
export default Plugin.define({
 id:'northstar-centre',
 async setup(ctx){
   const root=ctx.location.directory
   if(!fs.existsSync(path.join(root,'tools/agile/priority.mjs')))return
   const q=scheduler(root),active=new Map()
   const ping=()=>{
     const state=q.state();q.put('plugin',{at:Date.now(),busy:state.busy,until:state.remaining?Date.now()+1000*state.remaining:0})
     for(const [id,r] of active){
       if(Date.now()>r.until){q.session(r.key,false);active.delete(id)}
       else q.session(r.key,true)
     }
   }
   function idle(id){
     const item=active.get(id)
     if(item){q.session(item.key,false);active.delete(id);ping()}
   }
   await ctx.session.hook('http.request',async ({sessionID,request})=>{
     if(new URL(request.url).origin!=='https://qwen4.localhost:1355')return
     const key=active.get(sessionID)?.key||randomUUID()
     active.set(sessionID,{key,until:Date.now()+2*3600000})
     q.session(key,true);ping()
     // Hold before provider fetch so an occupied slot need not burn HTTP header time.
     while(q.state().active&&!request.signal?.aborted&&active.has(sessionID)){
       await new Promise(resolve=>setTimeout(resolve,400))
     }
     if(request.signal?.aborted)idle(sessionID)
   })
   await ctx.session.hook('experimental.idle',({sessionID})=>idle(sessionID))
   ping()
   const timer=setInterval(ping,12000)
   return ()=>{clearInterval(timer);for(const id of active.keys())idle(id)}
 }
})
