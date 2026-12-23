import {bindRepair} from './repair-gate.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {turns,queueRepair,stamp,decide} from './acceptance.mjs'
import {validate} from './runner.mjs'
const dir=process.argv[2]
const read=k=>JSON.parse(fs.readFileSync(dir+'/'+k+'.json','utf8'))
const g=JSON.parse(fs.readFileSync('.agile/goals/northstar-core/goal.json','utf8'))
const result=read('result')
assert(result.digest===stamp())
const trace=fs.readFileSync(dir+'/trace.jsonl','utf8').trim().split('\n').map(JSON.parse)
const verdict=decide(read('runs'),trace,read('baseline'),read('deep'))
assert.equal(verdict.state,result.state)
assert(queueRepair(g,result))
const s=g.sprints.find(s=>s.repairScope&&s.status==='pending')
const stories=g.contract.targets.filter(t=>s.targets.includes(t.id)).map(t=>bindRepair({...t,depends:[]},s.gate))
validate({id:s.id,goal:g.contract.goal+' '+s.repairScope,stories})
console.log(JSON.stringify({verdict,repair:s.id,files:stories.map(t=>t.files),checks:stories.map(t=>t.checks),sessions:turns(read(fs.existsSync(dir+'/challenge-validated.json')?'challenge-validated':'challenge').cases,'deep').map(x=>x[0])}))
