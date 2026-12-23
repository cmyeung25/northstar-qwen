import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
const wait=new Int32Array(new SharedArrayBuffer(4))
const retryable=new Set(['EPERM','EBUSY','EACCES','EAGAIN','ETXTBSY','ESTALE','ENOTCONN'])
export function retryIO(fn,delays=[15,40,100,250,500]){
 for(let i=0;;i++){
  try{return fn()}catch(e){
   if(!retryable.has(e.code)||i>=delays.length)throw e
   Atomics.wait(wait,0,0,delays[i])
  }
 }
}
// Only for a private, newly written temporary file. Never unlink the destination.
export function publish(tmp,dest,delays){
 try{return retryIO(()=>fs.renameSync(tmp,dest),delays)}
 catch(e){try{fs.unlinkSync(tmp)}catch{}throw e}
}
export function atomicState(dest,data){
 retryIO(()=>{
  const tmp=dest+'.'+randomUUID()+'.tmp'
  try{fs.writeFileSync(tmp,data,{flag:'wx'})}
  catch(e){
   if(e.code!=='EEXIST')try{fs.unlinkSync(tmp)}catch{}
   throw e
  }
  publish(tmp,dest,[])
 })
}
const warned=new Map()
export function telemetry(label,fn,fallback){
 try{return fn()}catch(e){
  if(!e.code||!['EPERM','EACCES','EBUSY','EAGAIN','ETXTBSY','ENOENT','EIO','ENOSPC','EROFS','EMFILE','ENFILE','EDQUOT','ESTALE','ENOTCONN'].includes(e.code))throw e
  if(Date.now()-(warned.get(label)||0)>60000){
   warned.set(label,Date.now())
   console.warn('[monitor degraded]',label,e.code,'continuing without this sample')
  }
  return fallback
 }
}