import fs from 'node:fs'

export function policy(role,input={},repairs=0){
  if(['chief','lead','review'].includes(role))return {effort:'xhigh',reason:'planning or independent review'}
  if(role==='dev'&&input.bug)return {effort:'xhigh',reason:'repair',diagnose:repairs===1,split:repairs>=2}
  const complex=Object.keys(input.files||{}).length>1 ||
    (input.dependencies||[]).length>=3 || Object.keys(input.context||{}).length>=5
  const risk=/amortiz|insolvency|authentication|authori[sz]ation|data migration|rounding|precision|攤還|權限|捨入/i.test((input.acceptance||input.criteria||[]).join(' '))
  if(complex||risk||input.checks?.some(c=>!c.ok))return {effort:'xhigh',reason:'integration, risk or failed check'}
  return {effort:'high',reason:'standard'}
}

export function metrics(rows,sprints){
  const groups={}
  function group(key){
    return groups[key]??={calls:0,ms:0,input:0,output:0,missingUsage:0,firstPassed:0,firstJudged:0,repairs:0,accepted:0,closed:0}
  }
  for(const row of rows){
    if(row.status==='started'||!row.effort)continue
    const g=group(row.effort)
    g.calls++
    g.ms+=row.ms||0
    if(!row.usage)g.missingUsage++
    g.input+=row.usage?.prompt_tokens||0
    g.output+=row.usage?.completion_tokens||0
  }
  const pass=e=>e?.answer?.result?.verdict==='PASS'&&e.checks?.length&&e.checks.every(c=>c.ok)
  for(const {tasks,status} of sprints){
    const modes=new Set()
    for(const t of tasks){
      const h=t.history
      const devs=h.filter(e=>e.phase==='dev')
      for(const [i,e] of devs.entries()){
        const mode=e.answer?.effort
        modes.add(mode||'legacy')
        if(!mode)continue
        const g=group(mode)
        if(i){g.repairs++;continue}
        const qa=h[h.indexOf(e)+1],review=h[h.indexOf(e)+2]
        if(qa?.phase!=='qa'||(pass(qa)&&review?.phase!=='review'))continue
        g.firstJudged++
        if(pass(qa)&&pass(review)&&qa.stamp===review.stamp)g.firstPassed++
      }
    }
    if(modes.size&&!modes.has('legacy')&&['blocked','accepted'].includes(status)){
      const g=group(modes.size===1?[...modes][0]:'mixed')
      g.closed++
      if(status==='accepted')g.accepted++
    }
  }
  return Object.fromEntries(Object.entries(groups).map(([k,{ms,...v}])=>[k,{...v,avgSeconds:v.calls?Math.round(ms/1000/v.calls):null,firstPassRate:v.firstJudged?v.firstPassed/v.firstJudged:null,sprintRate:v.closed?v.accepted/v.closed:null}]))
}

export function report(id,sprints){
  const file='.agile/inference.jsonl'
  const rows=fs.existsSync(file)?fs.readFileSync(file,'utf8').split('\n').flatMap(line=>{
    try{const row=JSON.parse(line);return row.goal===id?[row]:[]}catch{return []}
  }):[]
  return metrics(rows,sprints)
}
