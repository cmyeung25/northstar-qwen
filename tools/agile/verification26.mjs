import fs from 'node:fs'
export const readOnly=id=>id.startsWith('ns24-verify-')
// Existing boards may have been written by an older runner after QA rejection.
export function effectivePhase(id,t){
 if(!readOnly(id))return t.phase
 if(['ba','designer','lead','dev'].includes(t.phase))return 'qa'
 if(t.phase==='escalate')return 'escalated'
 return t.phase
}
export function verificationFailure(t,stamp,errors){
 const prior=t.history.some(h=>h.stamp===stamp&&['qa','review'].includes(h.phase)&&
  (h.answer?.result?.verdict==='FAIL'||h.checks?.some(c=>!c.ok)))
 t.digest=null
 t.phase=errors.length||prior||t.phase==='escalate'?'escalated':'qa'
}
// Show independent reviewers the exact executable behind each approved harness check.
export function drivers(checks){
 const files=[...new Set(checks.filter(c=>c[0]==='node').map(c=>c[1]).filter(f=>/^tools\/agile\/[a-zA-Z0-9_-]+\.mjs$/.test(f)))]
 return Object.fromEntries(files.map(f=>{
  if(fs.lstatSync(f).isSymbolicLink())throw Error('Unexpected link in test driver')
  return [f,fs.readFileSync(f,'utf8')]
 }))
}