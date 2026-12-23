import fs from 'node:fs'
import assert from 'node:assert/strict'
import {stripTypeScriptTypes} from 'node:module'
const src=fs.readFileSync(new URL('../northstar-centre/gui/init.ts',import.meta.url),'utf8')
const js=stripTypeScriptTypes(src).replace(/^import .*$/gm,'').replace('export default','return')
const ui={text:s=>s,col:(_,s)=>s}
const plugin={defineWindow:f=>f}
const commands={},data={
 '.agile/goals/current':'sample',
 '.agile/goals/sample/goal.json':JSON.stringify({state:'running',sprints:[{status:'accepted'},{status:'building'}],active:'sample-s2',decisions:{}}),
 '.agile/priority/active.json':JSON.stringify({at:Date.now(),start:Date.now(),chunks:60,tokens:32000,key:'fake',role:'dev',effort:'high',stage:'whole'})
}
let panel
const setup=new Function('plugin','ui','setInterval',js)(plugin,ui,()=>{})
setup({services:{Workspace:{ReadFileAsync:async p=>({text:data[p]}),WriteFileAsync:async(p,s)=>{data[p]=s;return {ok:true}}},Layout:{OpenPanel(){}}},CreateSignal:()=>({Fire(){},Version:()=>0}),AddCommand:c=>commands[c.id]=c,AddPanel:c=>panel=c})
await commands.dashboard.run()
await new Promise(r=>setImmediate(r))
const rows=panel.render({Memo:(k,v,f)=>f()})
assert(rows.some(x=>x.includes('50%')))
assert(rows.some(x=>x.includes('dev')))
await commands['takeover-now'].run()
assert.equal(JSON.parse(data['.agile/priority/mode.json']).cancel,'fake')
await commands.release.run()
assert(JSON.parse(data['.agile/priority/mode.json']).release)
console.log('PASS Desktop panel render, progress, handoff and release with simulated host')
