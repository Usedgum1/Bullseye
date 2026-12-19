const assert=require('node:assert/strict')
const {firstOutcome,expandArchive,countFirst}=require('./first-tests.cjs')
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
function features(p,prob){
 const last=p.at(-1),r=p.slice(1).map((v,i)=>Math.log(v/p[i]))
 const ret=n=>Math.log(last/p.at(-1-n))
 const vol=n=>Math.sqrt(mean(r.slice(-n).map(x=>x*x)))
 const draw=n=>Math.log(last/Math.max(...p.slice(-n)))
 let down=0
 for(let j=p.length-136;j<p.length-10;j++)down+=Number(firstOutcome(p[j],p.slice(j+1,j+11)).result==='down')
 return [prob,...[1,5,20,63,126].map(ret),... [5,20,63].map(vol),draw(20),draw(126),
 Math.sqrt(mean(r.slice(-20).map(x=>Math.min(0,x)**2))),Math.min(...r.slice(-20)),down/126]
}
function fit(rows){
 const center=rows[0].x.map((_,i)=>mean(rows.map(r=>r.x[i])))
 const scale=center.map((v,i)=>Math.sqrt(mean(rows.map(r=>(r.x[i]-v)**2)))||1)
 const normalize=x=>[1,...x.map((v,i)=>Math.max(-4,Math.min(4,(v-center[i])/scale[i])))]
 const b=normalize(center).fill(0)
 const predict=x=>1/(1+Math.exp(-x.reduce((s,v,i)=>s+v*b[i],0)))
 const train=rows.map(r=>({x:normalize(r.x),y:+(r.result==='down')}))
 for(let iter=0;iter<250;iter++){
  const g=b.map(()=>0)
  for(const {x,y} of train){
   const err=predict(x)-y
   for(let j=0;j<b.length;j++)g[j]+=x[j]*err
  }
  for(let j=0;j<b.length;j++)b[j]-=.35*(g[j]/train.length+(j?.02*b[j]:0))
 }
 return Object.assign(x=>predict(normalize(x)),{params:{center,scale,b}})
}
const weights=[0,.25,.5,1,2]
function rank(rows,w){
 return rows.slice(0,30).sort((a,b)=>(b.prob-w*b.risk)-(a.prob-w*a.risk)||a.k.localeCompare(b.k)).slice(0,10)
}
function evaluate(training,windows){
 assert(training.at(-1).to<windows[0].from)
 const train=training.flatMap(w=>w.rows),model=fit(train),base=mean(train.map(r=>+(r.result==='down')))
 return windows.map(({from,to,rows})=>{
  const candidates=rows.map(({x,k,prob,result})=>({k,prob,result,risk:model(x)}))
  const error=f=>candidates.reduce((s,r)=>s+(f(r)-Number(r.result==='down'))**2,0)
  const sets=weights.map(weight=>rank(candidates,weight))
  assert.deepEqual(sets[0].map(r=>r.k),rows.slice(0,10).map(r=>r.k))
  return {from,to,candidates,n:rows.length,error:error(r=>r.risk),ref:error(()=>base),scores:sets.map(countFirst),sets}
 })
}
function summarize(windows,index){
 const sum=f=>windows.reduce((s,w)=>s+f(w),0)
 const scores=weights.map((weight,i)=>({weight,hits:sum(w=>w.scores[i].hits),down:sum(w=>w.scores[i].down),timeout:sum(w=>w.scores[i].timeout)}))
 const diff=windows.map(w=>w.scores[index].hits-w.scores[0].hits)
 let seed=421
 const samples=Array.from({length:10000},()=>sum(()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return diff[Math.floor(seed/4294967296*windows.length)]
 })*10/windows.length).sort((x,y)=>x-y)
 const n=sum(w=>w.n)
 return {n,picks:windows.length*10,scores,brier:sum(w=>w.error)/n,ref:sum(w=>w.ref)/n,interval:[samples[250],samples[9749]],wins:diff.filter(x=>x>0).length,losses:diff.filter(x=>x<0).length}
}
function run(onForecasts){
 const a=expandArchive(require('./src/history.json'))
 const all=require('./src/trials.json').map(({from,to,rows})=>{
  const i=a.dates.indexOf(from)
  assert.equal(a.dates[i+10],to)
  return {from,to,rows:rows.map(([k,near,sim])=>{
   const p=a.prices[k].slice(i-136,i+1),prob=(near/60+sim/2000)/2
   assert(p.length===137&&p.every(v=>v>0))
   const x=features(p,prob)
   const {result}=firstOutcome(p.at(-1),a.prices[k].slice(i+1,i+11))
   assert.notEqual(result,'pending')
   return {k,prob,x,result}
  })}
 })
 const tune=evaluate(all.filter(w=>w.to<'2024'),all.filter(w=>w.from.startsWith('2024')))
 const scores=summarize(tune,1).scores
 const chosen=scores.slice(1).sort((a,b)=>b.hits-a.hits||a.down-b.down||a.weight-b.weight)[0]
 const index=weights.indexOf(chosen.weight)
 const test=evaluate(all.filter(w=>w.to<'2025'),all.filter(w=>w.from>='2025'))
 const periods={tune:summarize(tune,index),later:summarize(test,index)}
 for(const year of ['2025','2026'])periods[year]=summarize(test.filter(w=>w.from.startsWith(year)),index)
 if(onForecasts)onForecasts([...tune,...test])
 const windows=[...tune,...test].map(({from,to,sets})=>({from,to,lists:[sets[0],sets[index]]}))
 const baseline=require('./src/first-results.json').periods.later.models[0]
 for(const key of ['hits','down','timeout'])assert.equal(periods.later.scores[0][key],baseline[key])
 return {index,periods,windows}
}
if(require.main===module){
 const data=run()
 console.log(data.index,JSON.stringify(data.periods))
 require('fs').writeFileSync('src/risk-results.json',JSON.stringify(data))
}
module.exports={run,features,rank,fit}