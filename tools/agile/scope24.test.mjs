import test from 'node:test'
import assert from 'node:assert/strict'
import {scope,schedule,supplement} from './scope24.mjs'
import {failures,pin,replayTurns} from './scenario24.mjs'
const s={id:'old',targets:['cli'],gate:{before:'original'}}
const g={contract:{targets:['a','b','cli'].map(id=>({id,files:['src/'+id+'.mjs']}))},sprints:[s,...['a','b'].map(id=>({targets:[id],status:'accepted'}))]}
const p={writeOrder:['b','a'],readOnly:['cli']}
test('deny paths, duplicates, unauthorized IDs and conflicting ownership',()=>{
 for(const id of ['../x','tools','a','cli'])assert.throws(()=>scope(g,s,{...p,writeOrder:['a',id]}))
})
test('ordered dependency repairs, protected final review and archive',()=>{
 const state=structuredClone(g)
 schedule(state,state.sprints[0],p,{file:'x',digest:'h'},'audit')
 const [last,a,b]=state.sprints
 assert.match(last.id,/^ns24-verify-/)
 assert.deepEqual(last.needs,['a']);assert.deepEqual(a.needs,['b']);assert.deepEqual(b.needs,[])
 assert(a.extra.includes('src/cli.mjs'))
 assert.equal(supplement({id:'a',checks:[]},state,a).checks.length,1)
 assert.deepEqual(last.gate,s.gate);assert.deepEqual(state.scopeArchive[0].archive.at(-1),s)
 const t=supplement({id:'cli',checks:[['node','original']]},state,last)
 assert.deepEqual(t.checks,[['node','original'],['node','tools/agile/scenario24.mjs','x','h']])
 assert(!t.context.includes('src/cli.mjs'))
})
test('pinned oracle, absent observations fail and empty assertions rejected',()=>{
 const c=[{path:'1.history.0.content',expected:'x'},{path:'1.results.0.n',expected:'1'}]
 assert.throws(()=>failures([],[]))
 assert.equal(failures([],c).length,2)
 assert.notEqual(pin(c),pin(c.slice(1)))
 assert.deepEqual(failures([{}, {history:[{content:'x'}],results:[{n:1}]}],c),[])
})
test('driver uses separate mock instances and rejects bad argument encodings',async()=>{
 let count=0
 const t={message:'x',calls:[],reply:'y'}
 const result=await replayTurns([t,t],()=>++count,async({provider})=>{await provider.chat({messages:[]});return {exitCode:0}})
 assert.equal(count,2);assert.equal(result.length,2)
 await assert.rejects(replayTurns([t,{...t,calls:[{name:'x',args:'bad'}]}]))
})