// Phase 19. Model text is advisory. Only a registered arithmetic rule can propose a literal.
import {isolate,certify} from './proof.mjs'
import {createHash} from 'node:crypto'
const sha=s=>createHash('sha256').update(s).digest('hex')
const fixture='src/networth.test.mjs'
export const schema={type:'object',additionalProperties:false,required:['classification','report'],properties:{
 classification:{type:'string',enum:['IMPLEMENTATION','FIXTURE','UNCERTAIN']},report:{type:'string'}
}}
export const instruction='Independent failure arbitration. Use only the binding criteria, test source, current code and observed failures. Independently derive the expected outcome. Classify IMPLEMENTATION only with a concrete implementation defect, FIXTURE only when the assertion contradicts the criteria, otherwise UNCERTAIN. Do not propose code or change acceptance. Explain briefly.'

export function signature(checks){
 const bad=checks.filter(c=>!c.ok)
 if(!bad.length)return null
 const parts=[]
 for(const c of bad){
   if(c.signal||!c.exit||!c.output)return null
   const names=[...c.output.matchAll(/^not ok \d+ - (.+)$/gm)].map(m=>m[1].trim())
   const evidence=c.output.split(/\r?\n/).filter(l=>/^\s*(?:expected|actual|operator|code|failureType):|^(?:TypeError|SyntaxError|ReferenceError|AssertionError|Error):/.test(l)).map(l=>l.trim())
   if(!names.length&&!evidence.length)return null
   parts.push([c.argv,c.exit,names,evidence])
 }
 return sha(JSON.stringify(parts))
}

export function correction(t,checks,text){
 if(t.id!=='networth'||!t.context.includes(fixture)||!text)return null
 if(!t.criteria.some(c=>c.includes('zero rate splits principal by month count'))||
    !t.criteria.some(c=>c.startsWith('loanBalanceAt(loan, monthsElapsed) returns the outstanding balance after that many monthly payments')))return null
 const failures=checks.filter(c=>!c.ok)
 if(failures.length!==1||JSON.stringify(failures[0].argv)!==JSON.stringify(['node','--test',fixture]))return null
 const output=failures[0].output.replaceAll('\r','')
 if(!/^not ok \d+ - loanBalanceAt zero rate$/m.test(output)||!/^# fail 1$/m.test(output)||!/^  operator: 'strictEqual'$/m.test(output))return null
 const pattern=/^  assert\.equal\(loanBalanceAt\(\{principal: ([1-9]\d{0,14}), annualRatePercent: 0, years: ([1-9]\d{0,2})\}, (\d{1,4})\), (\d{1,15})\)\r?$/gm
 const matches=[...text.matchAll(pattern)]
 if(matches.length!==1)return null
 const [line,p,y,m,old]=matches[0]
 const n=BigInt(y)*12n,remaining=n-BigInt(m)
 if(remaining<0n||BigInt(p)%n!==0n)return null
 const expected=String(BigInt(p)/n*remaining)
 if(old===expected||!output.includes('\n  expected: '+old+'\n  actual: '+expected+'\n'))return null
 const at=matches[0].index
 const prefix=text.slice(0,at).trimEnd().split(/\r?\n/).filter(l=>!l.trim().startsWith('//')).at(-1)
 if(prefix!=="test('loanBalanceAt zero rate', () => {"||!/^\r?\n\}\)/.test(text.slice(at+line.length)))return null
 const after=text.replace(line,line.replace(', '+old+')',', '+expected+')'))
 return {path:fixture,old,expected,proof:p+' / '+n+' * '+remaining,after,beforeHash:sha(text),afterHash:sha(after)}
}

export async function arbitrate({t,context,run,stable,judge,derive,replace,audit}){
 const prior=t.bugs.slice(-2).map(b=>signature(b.reason?.errors||[]))
 const checks=run()
 stable()
 if(checks.length&&checks.every(c=>c.ok)&&t.bugs.at(-1)?.reason?.errors?.length){
   return {action:'qa',report:'Trusted checks now pass. Revalidate in QA and review without rewriting.',checks}
 }
 const key=signature(checks)
 if(!key||prior.at(-1)!==key)return null
 const original=context[fixture]
 const proofCandidate=correction(t,checks,original)
 if(!proofCandidate&&(prior.length!==2||!prior.every(x=>x===key)))return null
 const answer=await judge(checks)
 stable()
 const {classification,report}=answer.result
 const record={key,classification,report,effort:answer.effort,at:new Date().toISOString()}
 const finish=(action,reason)=>{
   audit({...record,action,reason})
   return {action,key,report:reason,checks,answer}
 }
 if(answer.effort!=='xhigh'||!report?.trim())return finish('escalated','Missing independent evidence')
 if(classification==='IMPLEMENTATION'){
   if(proofCandidate||t.arbitrations?.at(-1)?.key===key)return finish('escalated','Conflicting arithmetic or repeated repair failure. '+report)
   return finish('dev',report)
 }
 let patch=classification==='FIXTURE'&&proofCandidate
 if(!patch&&classification==='FIXTURE'&&derive){
   const item=isolate(t,checks,context)
   if(item){
     const blind=await derive(item.evidence)
     stable()
     record.blind={version:'19.5',input:item.evidence,effort:blind.effort,model:blind.model,result:blind.result,attempts:blind.attempts}
     patch=certify(item,blind)
   }
 }
 if(!patch)return finish('escalated','Test arbitration requires owner review. '+report)
 const {after,...proof}=patch
 record.proof=proof
 audit({...record,action:'proposed'})
 stable()
 const previous=context[proof.path]
 replace(proof.path,previous,after)
 let results
 try{
   results=run()
   stable(after,proof.path)
   if(proof.tests&&!results.some(c=>c.argv?.[2]===proof.path&&c.output.split(/\r?\n/).includes('# pass '+proof.tests)))throw Error('Test coverage changed')
   if(!results.length||!results.every(c=>c.ok))throw Error('Recheck failed')
 }catch(e){
   replace(proof.path,after,previous)
   return finish('escalated','Rolled back fixture correction. '+e.message)
 }
 record.passed=results.length
 return finish('qa','Corrected verified numeric expectation '+proof.old+' to '+proof.expected+'. QA and review required.')
}
