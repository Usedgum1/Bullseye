const fs=require('node:fs'),assert=require('node:assert/strict')
const definitions=[
 ['Volume acceleration','Average share volume over the last 5 sessions divided by the prior 20-session average.',[.65,.9,1.1,1.5]],
 ['RSI','14-session relative strength index using Wilder smoothing. Higher values indicate stronger recent gains.',[30,45,55,70]],
 ['Relative strength','20-session stock return minus the SPY return over the same period, in percentage points.',[-10,-3,3,10]],
 ['Volatility compression','Ratio of 10-session to 60-session standard deviations of daily log returns. Lower values indicate compression.',[.5,.75,1,1.25]],
 ['Moving average crossover','Most recent crossing of the 5-session and 20-session simple moving averages in the last five sessions.',[-.5,.5]]
]
const avg=x=>x.reduce((a,b)=>a+b,0)/x.length
const sd=x=>{const m=avg(x);return Math.sqrt(avg(x.map(v=>(v-m)**2)))}
function indicators(p,v,spy){
 const vol=v.length===25&&v.every(x=>x>0)?avg(v.slice(-5))/avg(v.slice(0,20)):null
 const differences=p.slice(1).map((x,i)=>x-p[i])
 let up=avg(differences.slice(0,14).map(x=>Math.max(0,x))),down=avg(differences.slice(0,14).map(x=>Math.max(0,-x)))
 for(const x of differences.slice(14)){up=(13*up+Math.max(x,0))/14;down=(13*down+Math.max(-x,0))/14}
 const rsi=up+down?100*up/(up+down):50
 const strength=100*(p.at(-1)/p.at(-21)-spy.at(-1)/spy.at(-21))
 const returns=p.slice(-60).map((x,i)=>Math.log(x/p[p.length-61+i]))
 const compression=sd(returns)?sd(returns.slice(-10))/sd(returns):null
 const spread=t=>avg(p.slice(t-5,t))-avg(p.slice(t-20,t))
 let cross=0
 for(let t=p.length-4;t<=p.length;t++){
  if(spread(t)>0&&spread(t-1)<=0)cross=1
  if(spread(t)<0&&spread(t-1)>=0)cross=-1
 }
 return [vol,rsi,strength,compression,cross]
}
function getBlocks(){
 const blocks=require('./src/trials.json'),archive=JSON.parse(fs.readFileSync('src/history.json'))
 const volume=JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync('volume.json.gz')))
 const spy=Function(fs.readFileSync('src/data.js','utf8')+';return stocks.SPY[1]')()
 assert.deepEqual(archive.dates,spy.map(r=>r[0]))
 for(const series of Object.values(archive.prices)){
  let x=0;for(let i=0;i<series.length;i++)if(series[i]!==null)series[i]=(x+=series[i])/10000
 }
 return blocks.map(({from,to,rows})=>{
  const i=archive.dates.indexOf(from)
  assert.equal(archive.dates[i+10],to)
  const market=spy.slice(i-20,i+1).map(x=>x[1])
  return {from,to,rows:rows.map(([k,n,s,b,hit])=>{
   const past=archive.prices[k].slice(0,i+1),p=past.slice(past.lastIndexOf(null)+1)
   assert.ok(p.length>=250)
   const values=indicators(p,volume[k]?.slice(i-24,i+1)||[],market)
   const bins=values.map((x,j)=>x===null?-1:definitions[j][2].filter(c=>x>=c).length)
   return {k,prob:(n/60+s/2000)/2,bins,hit}
  })}
 })
}
function fit(blocks){
 const early=blocks.filter(w=>w.to<'2025-01-01').flatMap(w=>w.rows).filter(r=>r.hit!==null)
 return definitions.map(([name,description,cuts],j)=>{
  const use=early.filter(r=>r.bins[j]>=0),center=avg(use.map(r=>r.hit-r.prob))
  const bins=Array.from({length:cuts.length+1},(_,i)=>{
   const group=use.filter(r=>r.bins[j]===i)
   const shift=group.reduce((s,r)=>s+r.hit-r.prob-center,0)/(group.length+250)
   const label=j===4?['Bearish cross','No cross','Bullish cross'][i]:!i?'< '+cuts[0]:i===cuts.length?'≥ '+cuts.at(-1):cuts[i-1]+' to < '+cuts[i]
   return {label,count:group.length,shift}
  })
  return {name,description,bins}
 })
}
const combinations=[
 {name:'RSI + crossover',parts:[1,4]},
 {name:'RSI + compression',parts:[1,3]},
 {name:'Crossover + compression',parts:[4,3]},
 {name:'All three',parts:[1,4,3]}
]
function adjusted(r,parts,models){
 // Keep each 2023-24 adjustment frozen and clip only the final probability.
 const change=parts.reduce((v,index)=>v+(models[index].bins[r.bins[index]]?.shift??0),0)
 return Math.max(0,Math.min(1,r.prob+change))
}
function evaluate(blocks,models){
 return blocks.map(({from,to,rows})=>{
  const outcomes=[null,...models].map((m,j)=>{
   const parts=m?(m.parts||[j-1]):[]
   const ranked=rows.map(r=>({...r,p:adjusted(r,parts,models)})).sort((a,b)=>b.p-a.p||a.k.localeCompare(b.k))
   const actual=ranked.filter(r=>r.hit!==null),picks=ranked.slice(0,10).filter(r=>r.hit!==null)
   return {error:actual.reduce((s,r)=>s+(r.hit-r.p)**2,0),hits:picks.reduce((s,r)=>s+r.hit,0),picks:picks.length,missing:rows.filter(r=>parts.some(index=>r.bins[index]<0)).length}
  })
  return {from,to,count:rows.filter(r=>r.hit!==null).length,outcomes}
 })
}
function summarize(windows){
 const count=windows.reduce((s,r)=>s+r.count,0)
 return windows[0].outcomes.map((_,j)=>{
  const sum=k=>windows.reduce((s,w)=>s+w.outcomes[j][k],0)
  const error=sum('error'),wins=windows.filter(w=>w.outcomes[j].error<w.outcomes[0].error).length
  // Paired resampling retains every stock within each window.
  let seed=421
  const hitDiffs=[];const deltas=Array.from({length:10000},()=>{
   let d=0,n=0,h=0,picks=0
   for(let i=0;i<windows.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const w=windows[Math.floor(seed/4294967296*windows.length)]
    h+=w.outcomes[j].hits-w.outcomes[0].hits;picks+=w.outcomes[j].picks
    d+=w.outcomes[j].error-w.outcomes[0].error;n+=w.count
   }
   hitDiffs.push(h/picks);return d/n
  }).sort((a,b)=>a-b)
  hitDiffs.sort((a,b)=>a-b)
  return {hitRange:[hitDiffs[50],hitDiffs[9949]],brier:error/count,hits:sum('hits'),picks:sum('picks'),count,wins,missing:sum('missing'),interval:[deltas[50],deltas[9949]]}
 })
}
if(require.main===module){
 const blocks=getBlocks(),models=fit(blocks).concat(combinations),windows=evaluate(blocks,models)
 const groups={}
 for(const key of ['2025','2026','later','early']){
  const subset=windows.filter(w=>key==='later'?w.from>='2025':key==='early'?w.to<'2025':w.from.startsWith(key))
  groups[key]={stats:summarize(subset),windows:subset.length}
  console.log(key,groups[key].stats.map(x=>[x.brier.toFixed(6),x.hits,x.wins,x.missing,x.interval.map(v=>v.toFixed(6))]))
 }
 fs.writeFileSync('src/indicator-results.json',JSON.stringify({models,groups,windows}))
}
module.exports={adjusted,combinations,fit,indicators,getBlocks,evaluate,summarize}
