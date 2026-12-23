import {PassThrough} from 'node:stream'
import {emitKeypressEvents} from 'node:readline'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const esc='\x1b[',reset=esc+'0m'
const paint=(v,c)=>esc+c+'m'+v+reset
const tabs=['首頁','工作','決策','驗收','排程','模型','健康','事件','指揮']
export function layout(lines,page,w,h,opts={}){
 const hits=[],rows=[],width=Math.max(10,w-1)
 function buttons(items,active){
  let col=1,line=''
  for(const [key,title] of items){
   const size=[...title].reduce((n,c)=>n+(c.codePointAt(0)>255?2:1),2)
   if(col+size-1>width){if(!line)continue;rows.push(line);line='';col=1}
   hits.push({y:rows.length+1,x:col,end:col+size,key})
   const style=key===active?'1;30;106':key==='y'?'1;30;103':key==='escape'?'1;97;41':'97;48;5;237'
   line+=paint(' '+title+' ',style)+' ';col+=size+1
  }
  rows.push(line)
 }
 const title=lines[0][0].replace(/^\s*NORTH STAR/,'  NORTH STAR')
 rows.push(paint(title,'1;96;48;5;17'))
 if(!opts.confirm)buttons(tabs.map((t,i)=>[String(i+1),(i+1)+' '+t]),String(page+1))
 const start=rows.length
 const controls=opts.confirm?[['escape','取消 Esc'],['y','確認 Y']]:opts.menu?[['escape','返回'],['up','上'],['down','下'],['return','選取']]:[
  ...(page===2?[['left','前題'],['right','後題'],['up','上'],['down','下'],['return','選取']]:page===5?[['m','M 開機'],['x','X 停機']]:[['p','P 步驟停'],['s','S Sprint 停'],['a','A 驗收停'],['r','R 恢復']]),
  ['h','H 提示'],['/','指令'],['q','離開']]
 const before=hits.length
 buttons(controls)
 const bottom=rows.splice(start)
 const height=Math.max(1,h-start-bottom.length-1)
 for(const hit of hits.slice(before))hit.y+=height
 const body=lines.slice(1)
 const max=Math.max(0,body.length-height)
 const offset=opts.confirm?0:Math.min(opts.offset||0,max)
 for(let i=0;i<height;i++){
  const row=body[i+offset]
  const [v,c,key]=row||['',37]
  if(key)hits.push({y:rows.length+1,x:1,end:width+1,key})
  rows.push(paint(v,c===96?'1;96':c===93?'1;93':c))
 }
 rows.push(...bottom)
 return {out:rows.join('\n'),hits,max,offset}
}
export function mousePacket(button,x,y){
 if(button===64||button===65)return {wheel:button===64?-1:1}
 if(button===0)return {x,y}
}
export function input(onKey,onMouse,disabled=false){
 const stdin=process.stdin,out=process.stdout,keys=new PassThrough()
 emitKeypressEvents(keys);keys.on('keypress',onKey)
 let native,vt=false,pending='',timer,closed=false
 function standard(){
  if(closed||vt)return
  vt=true;stdin.setRawMode(true)
  if(!disabled)out.write(esc+'?1000h'+esc+'?1006h')
  stdin.on('data',buf=>{
   clearTimeout(timer);pending+=buf.toString()
   while(pending){
    const m=pending.match(/^\x1b\[<(\d+);(\d+);(\d+)([Mm])/)
    if(m){if(m[4]==='M')onMouse(mousePacket(+m[1],+m[2],+m[3]));pending=pending.slice(m[0].length);continue}
    if(/^\x1b(?:\[(?:<[\d;]*)?)?$/.test(pending)){
     timer=setTimeout(()=>{if(!pending.startsWith(esc+'<'))keys.write(pending);pending=''},60);return
    }
    const i=pending.indexOf('\x1b',1)
    keys.write(i<0?pending:pending.slice(0,i));pending=i<0?'':pending.slice(i)
   }
  });stdin.resume()
 }
 if(process.platform==='win32'&&!disabled){
  native=spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','RemoteSigned','-File',fileURLToPath(new URL('./console-input.ps1',import.meta.url)),String(process.pid)],{stdio:['inherit','pipe','ignore']})
  let tail=''
  native.stdout.on('data',b=>{
   const list=(tail+b.toString()).split('\n');tail=list.pop()
   for(const line of list){
    const [kind,a,b,c]=line.trim().split(' ')
    if(kind==='M')onMouse(mousePacket(+a,+b,+c))
    if(kind==='K'){
     const ch=String.fromCharCode(+a)
     onKey(+a>=32?ch:undefined,{name:b==='char'?ch.toLowerCase():b,ctrl:+a===3})
    }
   }
  })
  native.on('error',standard);native.on('exit',standard)
 }else standard()
 return ()=>{closed=true;clearTimeout(timer);if(vt){if(!disabled)out.write(esc+'?1000l'+esc+'?1006l');stdin.setRawMode(false)}}
}