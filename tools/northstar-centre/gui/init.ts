import plugin from "@opencode/plugin"
import ui from "@opencode/ui"
export default plugin.defineWindow(ctx=>{
 const {Workspace,Layout}=ctx.services
 const signal=ctx.CreateSignal()
 let rows=["Loading…"],refreshing=false,visible=0
 const read=async (p:string)=>(await Workspace.ReadFileAsync(p)).text
 const json=async (p:string)=>JSON.parse((await read(p))||"null")
 const file=(k:string)=>".agile/priority/"+k+".json"
 const current=async()=>{
   const id=(await read(".agile/goals/current"))?.trim()
   if(!id||!(/^[a-z][a-z0-9-]{0,27}$/).test(id))throw Error("Open the North Star project")
   return id
 }
 let guidanceStatus=""
 ctx.AddCommand({id:"hint-send",title:"North Star · Send saved guidance",slash:{name:"hint-send"},run:async()=>{
   const goal=await current()
   const line=(await read(".opencode/state/hint.txt"))?.trim()||""
   const [slug,nonce,to,kind,...words]=line.split(/\s+/u)
   const recipients=["chief","ba","designer","lead","dev","qa","review"]
   const urgent=words[0]==="!"
   if(urgent)words.shift()
   const text=words.join(" ")
   if(slug!==goal||!/^h[a-z0-9]{11}$/.test(nonce)||![...recipients,"all"].includes(to)||!["hint","direction","feedback","requirement","correction"].includes(kind)||!text||text.length>800||/[\p{Cc}\p{Cf}]/u.test(text)){
     guidanceStatus="Edit .opencode/state/hint.txt → "+goal+" h00000000001 dev hint your message";open();return
   }
   const g=await json(".agile/goals/"+goal+"/goal.json")
   const dest=".agile/goals/"+goal+"/guidance27/"+nonce+".json"
   if(await read(dest)){guidanceStatus="Already sent · "+nonce+" · change ID for a new note";open();return}
   const event={event:"sent",id:nonce,roles:to==="all"?recipients:[to],kind,text,urgent,source:"opencode-gui",sprint:g.active||null,at:new Date().toISOString()}
   const out=await Workspace.WriteFileAsync(dest,JSON.stringify(event),{createDirs:true})
   guidanceStatus=out.ok?"Queued · "+nonce+" · "+to:String(out.error)
   open()
 }})
 const refresh=async()=>{
   if(refreshing)return
   refreshing=true
   try{
     const id=await current()
     const g=await json(".agile/goals/"+id+"/goal.json")
     const a=await json(file("active"))
     const p=await json(file("plugin"))
     const m=await json(file("mode"))
     const now=Date.now(),fresh=a&&now-a.at<12000
     const n=g.sprints.filter((s:any)=>s.status==="accepted").length
     const pending=Object.values(g.decisions).filter((d:any)=>!d.answer)
     const online=p&&now-p.at<40000
     const grace=Math.max(0,Math.ceil((Math.max(m?.until||0,(p?.at||0)>(m?.release||0)?p?.until||0:0)-now)/1000))
     const busy=online?p.busy:0
     const mode=m?.focus?"Focus":busy||grace?"Chat":"Auto"
     const elapsed=fresh?Math.max(1,Math.round((now-a.start)/1000)):0
     rows=[...(guidanceStatus?[guidanceStatus]:[]),id+"   ·   "+g.state.toUpperCase(), n+" / "+g.sprints.length+" accepted    "+Math.round(100*n/Math.max(1,g.sprints.length))+"%",
       "▰".repeat(Math.floor(n*16/Math.max(1,g.sprints.length)))+"▱".repeat(16-Math.floor(n*16/Math.max(1,g.sprints.length))),
       g.active||"No active sprint",fresh?a.role+"    "+a.effort+"    "+a.stage:"No active background request",
       fresh?elapsed+"s    ·    "+(a.decoded??a.chunks)+(a.decoded!=null?" tokens":" chunks")+"    ·    "+((a.decoded??a.chunks)/elapsed).toFixed(1)+" /s":"—",fresh?"Token cap    "+a.tokens :"Qwen4   ·   256K   ·   1 slot",
       mode+"    ·    "+busy+" interactive   "+grace+"s grace",
       (online?"Hook online":"Hook offline"),
       "Decisions    "+pending.length,...pending.slice(0,3).map((d:any)=>d.question)]
   }catch(e){rows=[String(e)]}
   finally{refreshing=false;signal.Fire()}
 }
 const open=()=>{Layout.OpenPanel("main");refresh()}
 for(const name of ["dashboard","mode-status","queue","inference-status","goal-progress","mode-auto","mode-chat","mode-focus","takeover","takeover-now","release"]){
   ctx.AddCommand({id:name,title:"North Star · "+name,slash:{name},run:async()=>{
     if(["mode-auto","mode-chat","mode-focus","takeover","takeover-now","release"].includes(name)){
       await current()
       const time=Date.now()
       const value=name==="mode-chat"?{until:time+90000}:name==="mode-auto"||name==="release"?{release:time}:{focus:true,cancel:name==="takeover-now"?(await json(file("active")))?.key:null}
       const r=await Workspace.WriteFileAsync(file("mode"),JSON.stringify(value),{createDirs:true})
       if(!r.ok)throw Error(r.error||"Mode write failed")
     }
     open()
   }})
 }
 setInterval(()=>{if(Date.now()-visible<5000)refresh()},2000)
 ctx.AddPanel({id:"main",title:"North Star",render:(view)=>{
   if(Date.now()-visible>5000)setTimeout(refresh,0)
   visible=Date.now()
   return view.Memo("northstar",signal.Version(),()=>ui.col({gap:10,px:12,py:12},rows.map((s,i)=>ui.text(s,{weight:i===0?"semibold":"regular"}))))
 }})
})