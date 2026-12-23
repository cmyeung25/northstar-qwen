import {render} from './workbench.mjs'
import assert from 'node:assert/strict'
const x={g:{sprints:[],events:[],product:{state:'failed'}},q:{mode:'auto'},state:'running',pending:[],id:'demo',step:'test'}
assert.match(render(x),/上輪未通過/)
assert.match(render({...x,state:'interrupted'}),/程序中斷/)
x.pending=[['issue-1',{question:'decision',choices:{retry:'try again'}}]]
assert.match(render(x),/1 項待決定/)
assert.match(render(x,2),/retry/)
for(let page=0;page<4;page++)assert(render(x,page,60,18).split('\n').length<=18)
console.log('PASS status, decisions, views, compact height')
import {matches} from './workbench.mjs'
const a={goal:'core',pid:123}
assert(matches(a,'core',123,'s1'))
assert(!matches(a,'core',999,'s1'))
assert(!matches(a,'other',123,'s1'))
assert(!matches({...a,sprint:'s2'},'core',123,'s1'))
assert(matches({...a,sprint:'s1'},'core',999,'s1'))
assert.match(render({...x,slot:{decoded:123}}),/工作歸屬未確認/)
console.log('PASS goal-level and sprint streams, unattributed slot')

import {inspectRun} from './workbench-live.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wb-live-'))
const save=(name,v)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(v))
const trace=path.join(dir,'trace.jsonl')
const log=v=>fs.appendFileSync(trace,JSON.stringify(v)+'\n')
try{
 const plan={cases:[{message:'甲',expect:'a'},{message:'乙',expect:'b'}]}
 save('plan-validated',plan)
 log({id:'1',messages:[{role:'user',content:'儲蓄率幾多？'}]})
 log({id:'1',status:200,calls:[{id:'a',function:{name:'get_profile'}}]})
 const v=inspectRun(dir)
 assert(v.running)
 assert.match(v.last.tools[0],/已請求/)
 assert.match(render({...x,qa:dir,view:v}),/目前案例/)
 log({id:'1',messages:[{role:'tool',tool_call_id:'a',content:'{"error":"missing"}'}]})
 assert.match(inspectRun(dir).last.tools[0],/回傳錯誤/)
 save('runs',[{id:'1',status:1,out:'',error:'fail'}])
 save('challenge-validated',plan)
 fs.appendFileSync(trace,'{"id":')
 const end=inspectRun(dir)
 assert(!end.running)
 assert.match(end.progress,/1\/8 輪   有回答 0/)
 assert.match(render({...x,qa:dir,view:end},3),/儲蓄率/)
 console.log('PASS live turn, tools, partial writes, extra rounds and failure counts')
}finally{
 for(const name of ['plan-validated.json','challenge-validated.json','runs.json','trace.jsonl'])fs.rmSync(path.join(dir,name),{force:true})
 fs.rmdirSync(dir)
}
