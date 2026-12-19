const fs=require('node:fs'),assert=require('node:assert/strict')
const {getBlocks,fit,adjusted,combinations,summarize}=require('./indicators.cjs')
const regimes=['Bullish','Bearish','Sideways','High volatility']
const sum=(list,fn)=>list.reduce((a,x)=>a+fn(x),0)
function classify(prices,i){
 assert(i>=249)
 function volatility(end){
  const daily=prices.slice(end-19,end+1).map((x,j)=>Math.log(x/prices[end-20+j]))
  const avg=sum(daily,v=>v)/20
  return Math.sqrt(sum(daily,v=>(v-avg)**2)/19)
 }
 const trailing=Array.from({length:Math.min(252,i-20)},(_,j)=>volatility(i-j-1)).sort((a,b)=>a-b)
 const threshold=trailing[Math.ceil(.75*trailing.length)-1],vol=volatility(i),move=prices[i]/prices[i-20]-1
 const regime=vol>threshold?3:move>=.02?0:move<=-.02?1:2
 return {regime,move,vol,threshold}
}
function movement(entry,path){
 assert(path.length===10&&path.every(x=>x>0))
 const up=path.findIndex(x=>x>=entry*1.05),down=path.findIndex(x=>x<=entry*.95)
 return {hit:+(up>=0),first:+(up>=0&&(down<0||up<down)),higher:+(path.at(-1)>entry),held:+(path.at(-1)>=entry*1.05)}
}
function generate(){
 const data=require('./src/indicator-results.json'),blocks=getBlocks(),models=fit(blocks).concat(combinations)
 const {prices,dates}=JSON.parse(fs.readFileSync('src/history.json'))
 const spy=Function(fs.readFileSync('src/data.js','utf8')+';return stocks.SPY[1]')()
 assert.deepEqual(spy.map(r=>r[0]),dates)
 for(const p of Object.values(prices)){let value=0;for(let i=0;i<p.length;i++)if(p[i]!==null)p[i]=(value+=p[i])/10000}
 const windows=blocks.map(({from,to,rows},index)=>{
  const i=dates.indexOf(from),label=classify(spy.map(r=>r[1]),i)
  assert.equal(dates[i+10],to)
  const saved=data.windows[index]
  assert.equal(saved.from,from)
  const outcomes=[null,...models].map((m,j)=>{
   const parts=m?(m.parts||[j-1]):[]
   const ranking=rows.map(r=>({k:r.k,p:adjusted(r,parts,models)})).sort((a,b)=>b.p-a.p||a.k.localeCompare(b.k))
   const picks=ranking.slice(0,10).map(({k})=>movement(prices[k][i],prices[k].slice(i+1,i+11)))
   const stats=saved.outcomes[j]
   assert.equal(sum(picks,x=>x.hit),stats.hits)
   return {...stats,higher:sum(picks,x=>x.higher),first:sum(picks,x=>x.first),held:sum(picks,x=>x.held)}
  })
  return {from,to,...label,count:saved.count,outcomes}
 })
 return {windows,names:['Live model',...models.map(x=>x.name)]}
}
function aggregate(windows,j){
 const total=k=>sum(windows,w=>w.outcomes[j][k])
 const count=sum(windows,w=>w.count)
 return {count,n:windows.length,hits:total('hits'),picks:total('picks'),first:total('first'),higher:total('higher'),held:total('held'),brier:total('error')/count}
}
// In each training group require more target hits AND lower Brier than live.
// Prioritize target hits and break ties with probability error.
function selectRules(windows){
 return regimes.map((_,r)=>{
  const train=windows.filter(w=>w.to<'2025-01-01'&&w.regime===r)
  if(train.length<5)return 0
  const scores=train[0].outcomes.map((_,i)=>aggregate(train,i))
  const eligible=scores.map((x,j)=>({...x,j})).filter(x=>x.hits>scores[0].hits&&x.brier<scores[0].brier)
  return eligible.sort((a,b)=>b.hits-a.hits||a.brier-b.brier||a.j-b.j)[0]?.j??0
 })
}
function compare({windows,names}){
 const rules=selectRules(windows)
 const test=windows.filter(w=>w.from>='2025-01-01').map(w=>({...w,outcomes:[...w.outcomes,w.outcomes[rules[w.regime]]]}))
 function report(sample){
  const scores=sample[0].outcomes.map((_,i)=>aggregate(sample,i))
  const leader=scores.slice(0,names.length).map((v,i)=>({...v,i})).sort((a,b)=>b.hits-a.hits||a.brier-b.brier)[0].i
  return {scores,leader}
 }
 const groups=regimes.map((title,r)=>{
  const sample=test.filter(w=>w.regime===r)
  const train=windows.filter(w=>w.to<'2025'&&w.regime===r)
  return {title,selected:rules[r],training:train.length,...report(sample),dates:sample.map(w=>({date:w.from,move:w.move,vol:w.vol,threshold:w.threshold}))}
 })
 const pairs=test.map(w=>({...w,outcomes:[w.outcomes[0],w.outcomes.at(-1)]}))
 const {interval,hitRange}=summarize(pairs)[1]
 const years=['2025','2026'].map(y=>report(test.filter(w=>w.from.startsWith(y))).scores)
 return {names:[...names,'Adaptive'],groups,overall:report(test).scores,years,interval,hitRange}
}
if(require.main===module){
 const result=compare(generate())
 fs.writeFileSync('src/market-results.json',JSON.stringify(result))
 console.table(result.groups.map(g=>({group:g.title,train:g.training,chosen:result.names[g.selected],leader:result.names[g.leader],hits:g.scores[g.leader].hits,live:g.scores[0].hits,adaptive:g.scores.at(-1).hits,of:g.scores[0].picks})))
 console.log('Live and adaptive',result.overall[0],result.overall.at(-1),result.interval,result.hitRange)
}
module.exports={generate,compare,classify,movement,selectRules}
