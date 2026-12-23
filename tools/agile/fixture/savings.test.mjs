import test from 'node:test'
import assert from 'node:assert/strict'
import {savings} from './savings.mjs'
for(const [income,cost,expected] of [[12000,24000,10000],[0,0,0],[100,2400,-100],[50,3,49.75],[123,0,123]]){
  test('monthly '+income+' annual '+cost+' expected '+expected,()=>assert.equal(savings(income,cost),expected))
}
