import assert from 'node:assert/strict'
import {calculate,isolate,certify} from './proof.mjs'
import {arbitrate} from './arbitration.mjs'
const f='src/cart.test.mjs',argv=['node','--test',f]
const text="test('cart', () => {\n  const p = cart([12, 17, 8])\n  assert.equal(p.total, 55)\n})\n"
const fail={argv,ok:false,exit:1,output:"not ok 1 - cart\n  expected: 55\n  actual: 37\n  operator: 'strictEqual'\n    at fn (file:///demo/src/cart.test.mjs:3:10)\n# tests 1\n# fail 1\n# skipped 0\n# todo 0\n"}
const t={id:'cart',criteria:['Total is sum of item costs'],files:['src/cart.mjs'],context:[f],bugs:[1,2].map(()=>({reason:{errors:[fail]}}))}
const context={[f]:text}
const item=isolate(t,[fail],context)
assert(!/55|37/.test(JSON.stringify(item.evidence)))
assert.equal(item.line,3)
assert(!isolate(t,[fail,fail],context))
assert(!isolate(t,[fail],{[f]:text.replace('55','guess()')}))
assert(!isolate(t,[fail],{[f]:text.replace('p.total','f()')}))
assert(!isolate(t,[{...fail,output:fail.output.replace('skipped 0','skipped 1')}],context))
for(const expression of ['37','12+25','12/17','12*foo','(12+17','12;process.exit()','12 17','12**17','12/(17-17)']){
 assert.throws(()=>calculate(expression,'12 17 8 37'))
}
assert.equal(calculate('(17-12)*8','12 17 8'),'40')
const answer={effort:'xhigh',result:{status:'DERIVED',basis:'Sum of line items',expected:'37',expression:'12+17+8'}}
assert.equal(certify(item,answer).after,text.replace('55','37'))
for(const alt of [{status:'UNSURE'},{expected:'38'},{expression:'12+17-8'},{expression:'37'}])
 assert(!certify(item,{...answer,result:{...answer.result,...alt}}))
async function test(pass){
 let data=text
 const result=await arbitrate({t,context,run:()=>data===text?[fail]:[{argv,ok:true,output:'# pass '+pass}],
 stable:()=>{},judge:async()=>({effort:'xhigh',result:{classification:'FIXTURE',report:'bad constant'}}),
 derive:async e=>{assert.deepEqual(e,item.evidence);return answer},
 replace:(p,a,b)=>{assert.equal(p,f);assert.equal(data,a);data=b},audit:()=>{}})
 return [result.action,data]
}
assert.deepEqual(await test(1),['qa',text.replace('55','37')])
assert.deepEqual(await test(0),['escalated',text])
console.log('PASS 19.5 blind input, closed arithmetic, agreement, scope, ambiguity and coverage rollback')
