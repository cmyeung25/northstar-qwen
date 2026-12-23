import test from 'node:test'
import assert from 'node:assert/strict'
import {queueRepair,repairReview,stamp} from './acceptance.mjs'
const r={digest:stamp(),state:'failed',target:'provider',repair:'schema',failures:['a']}
function fixture(n,stalled=0){
 return {contract:{targets:[{id:'provider',files:['src/provider.mjs']}]},sprints:[{id:'old',status:'accepted',targets:['provider'],needs:[]}],repairArchive:Array.from({length:n},(_,i)=>({version:212,result:{...r,digest:String(i)},review:{stalled}}))}
}
test('seventh repair requires review, accepts a new plan and rejects replay',()=>{
 const g=fixture(6)
 assert(!queueRepair(g,r))
 g.repairPlan={digest:r.digest,text:'different plan'}
 assert(queueRepair(g,r,()=>false))
 g.sprints[0].status='accepted'
 assert(!queueRepair(g,r))
 assert(!queueRepair(g,{...r,digest:'stale'}))
})
test('new failure or improvement continues, two stalls replan, four stop',()=>{
 const g=fixture(8,3)
 assert.equal(repairReview(g,r).action,'owner')
 assert(!queueRepair(g,r))
 assert.equal(repairReview(fixture(7,1),r).action,'replan')
 for(const failures of [[],['new']])assert(queueRepair(fixture(8,3),{...r,failures},()=>false))
})
import {direct} from '../agent26/director.mjs'
test('stale allowance question archived without choosing; preserve scope decision',async()=>{
 for(const stale of [true,false]){
 const g={state:'running',events:[],decisions:{'owner26-test':{reason:stale?'No eligible fresh failure within repair allowance':'change scope'}},product:{digest:'old'},contract:{targets:[]},sprints:[{status:'accepted'}]}
 let calls=0
 await direct(g,{id:'northstar-core',dir:'fixture/',save:()=>{},exists:p=>p?.endsWith('qa21-pending.json'),json:()=>({digest:'current'}),stamp:()=> 'current',log:()=>{},pending:g=>Object.entries(g.decisions),boundary:()=>false,consume:async()=>{},integrate:()=>{},budget:{tick:()=> 'run'},regression:()=>({ok:true}),acceptance:async()=>{calls++;return {digest:'current',state:'final-review'}}},async()=>assert.fail())
 assert.equal(calls,Number(stale))
 assert.equal(g.state,stale?'final-review':'waiting')
 assert.equal(Object.keys(g.decisions).length,stale?0:1)
 }
})
