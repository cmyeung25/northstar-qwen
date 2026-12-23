// Trusted regression for the live registry/provider boundary. No network.
import assert from 'node:assert/strict'
import {createPlatform} from '../../src/platform.mjs'
import {createProvider} from '../../src/provider.mjs'
import os from 'node:os'
const tools=createPlatform({sessionDir:os.tmpdir()}).registry.list()
assert.ok(tools.length>0)
const original=structuredClone(tools)
let sent
const transport=async (_,request)=>{
 sent=JSON.parse(request.body)
 return {ok:true,status:200,choices:[{message:{content:'ok'}}]}
}
const client=createProvider({baseUrl:'https://qa.invalid/v1',model:'qwen4',transport})
await client.chat({messages:[{role:'user',content:'test'}],tools})
assert.deepEqual(tools,original,'Registry input mutated')
assert.equal(sent.tools.length,original.length)
for(const [i,def] of original.entries()){
 const wire=sent.tools[i]
 assert.equal(wire.type,'function','Missing tool type for '+def.name)
 assert.equal(wire.function.name,def.name)
 assert.equal(wire.function.description,def.description)
 assert.deepEqual(wire.function.parameters,def.parameters)
}
const encoded=structuredClone(sent.tools)
await client.chat({messages:[],tools:structuredClone(encoded)})
assert.deepEqual(sent.tools,encoded,'Already formatted tools must remain unchanged')
console.log('PASS registry request and preformatted tools')