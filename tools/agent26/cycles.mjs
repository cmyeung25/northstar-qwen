import {createHash} from 'node:crypto'
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x
export function observeCycle(window,{name,args={},output,error},progress=false){
 if(progress){window.tail=[];window.warnings=0;delete window.last;return}
 const input={...args}
 if(error||['retry_task','verify_sprint','assign_worker'].includes(name)){delete input.reason;delete input.direction}
 if(name==='search_code'){input.prefix??=''}
 let value=error?error.split('\n')[0]:output
 if(name==='run_test'&&!error&&Array.isArray(output))value=output.map(([id,checks])=>[id,checks.map(c=>[c.argv,c.exit,c.ok,c.ok?null:c.output])])
 const key=digest([name,stable(input),stable(value)])
 const tail=window.tail=[...(window.tail||[]),{key,name}].slice(-36)
 for(let period=1;period<=12;period++){
  const repeated=window.last?.length===period&&window.last.every((v,i)=>v===tail.at(i-period)?.key)
  const count=repeated?2:period===1?4:period<=3?3:2
  const span=count*period
  if(tail.length<span)continue
  const end=tail.slice(-span)
  if(!end.slice(period).every((v,i)=>v.key===end[i].key))continue
  // A run of a single action should use its own threshold.
  if(period>1&&new Set(end.map(v=>v.key)).size===1)continue
  const names=end.slice(-period).map(x=>x.name)
  window.last=end.slice(-period).map(x=>x.key)
  window.tail=end.slice(-period)
  window.warnings=(window.warnings||0)+1
  return {period,count,names,pause:period===1||window.warnings>=2,
   message:'Repeated operations returned unchanged evidence: '+names.join(' -> ')+'. Stop repeating this sequence. Use a different evidence source or a permitted state transition.'}
 }
}