import fs from 'node:fs'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
const root=fs.mkdtempSync(path.join(os.tmpdir(),'northstar-handoff-'))
try{
 const d=path.join(root,'tools/agile')
 const g=path.join(root,'.agile/goals/sample')
 fs.mkdirSync(d,{recursive:true})
 fs.mkdirSync(g,{recursive:true})
 fs.copyFileSync(new URL('./handoff.mjs',import.meta.url),path.join(d,'handoff.mjs'))
 fs.writeFileSync(path.join(d,'goal.mjs'),"console.log('received',process.argv.slice(2).join(' '))")
 fs.writeFileSync(path.join(g,'pause'),'a')
 fs.writeFileSync(path.join(g,'goal.json'),JSON.stringify({state:'paused',pid:100,events:[{event:'paused'}]}))
 function check(owner,token){
   const result=spawnSync(process.execPath,[path.join(d,'handoff.mjs'),'sample',owner,token],{timeout:8000,encoding:'utf8',windowsHide:true})
   assert.equal(result.status,0,result.stderr)
   return result.stdout
 }
 assert.match(check('100','a'),/received resume sample/)
 assert.match(check('100','b'),/cancelled: pause changed/)
 assert.match(check('101','a'),/cancelled: owner/)
 console.log('PASS maintenance checkpoint resume, manual stop and owner change')
}finally{fs.rmSync(root,{recursive:true,force:true})}