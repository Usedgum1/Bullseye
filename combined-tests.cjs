const {run}=require('./risk-tests.cjs')
const {choose,grid,score,screen,priorGroups}=require('./src/combined')
const assert=require('node:assert/strict')
const {classify}=require('./market-tests.cjs')
const spy=Function(require('fs').readFileSync('src/data.js','utf8')+';return stocks.SPY[1]')()
const closes=spy.map(r=>r[1])
function condition(from){
 const i=spy.findIndex(r=>r[0]===from)
 assert(i>=249)
 const info=classify(closes.slice(0,i+1),i)
 assert.deepEqual(info,classify(closes,i))
 return info
}
run(all=>{
 // Include every eligible candidate and retain the unrestricted baseline top ten.
 const windows=all.map(({from,to,candidates})=>({from,to,...condition(from),rows:candidates.filter((r,i)=>i<10||r.prob>=.6-1e-12)}))
 for(const [i,w] of windows.entries()){
  assert(w.rows.every((r,j)=>r.risk>=0&&r.risk<=1&&(!j||w.rows[j-1].prob>=r.prob-1e-12)))
  for(const r of grid([w])){
   const picks=screen(all[i].candidates,r.k,r.min,r.max)
   assert.deepEqual(screen(w.rows,r.k,r.min,r.max),picks)
   assert.equal(r.n,picks.length)
   assert(r.n<=r.k&&picks.every(p=>['down','up','timeout'].includes(p.result)))
  }
 }
 const frozen=choose(windows)
 assert(frozen)
 console.log('2024 selection',frozen)
 const later=windows.filter(w=>w.from>='2025')
 const g=grid(later)
 assert.equal(g.length,200)
 assert.equal(score(later,10,0,100).h,212)
 for(const [i,k] of [1,3,5,10].entries())assert.equal(score(later,k,70,100).h,[18,39,54,66][i])
 const sorted=g.filter(r=>r.rate>.6&&r.max<100).sort((a,b)=>b.n-a.n||b.rate-a.rate)
 console.log('Above 60',sorted.length,'at least 50',sorted.filter(r=>r.n>=50).length)
 for(const r of [frozen,...sorted.slice(0,6),...sorted.filter(r=>r.n>=30).sort((a,b)=>b.rate-a.rate).slice(0,3)]){
  console.log([r.k,r.min,r.max],['2024','2025','2026','later','uncapped'].map(y=>{
   const s=score(y.length===4?windows.filter(w=>w.from.startsWith(y)):later,r.k,r.min,y==='uncapped'?100:r.max)
   return s.h+'/'+s.n+' ('+s.active+')'
  }).join(' '))
 }
 const prior=priorGroups(windows)
 assert.deepEqual(prior,priorGroups(windows.filter(w=>w.from<'2025')))
 const output=[['Year','Condition','Limit','Minimum upside (%)','Maximum risk (%)','Hits','Picks','Accuracy (%)','Down first','Timeouts','Active screens','Available screens']]
 for(const year of ['2024','2025','2026','2025-26']){
  const part=windows.filter(w=>year==='2025-26'?w.from>='2025':w.from.startsWith(year))
  const split=[0,1,2,3].map(i=>grid(part.filter(w=>w.regime===i)))
  const groups=[...split,grid(part.filter(w=>prior.includes(w.regime))),grid(part)]
  groups[5].forEach((row,i)=>{
   for(const key of ['n','h','d','t','active','total'])assert.equal(row[key],split.reduce((n,g)=>n+g[i][key],0))
  })
  groups.forEach((group,i)=>{
   const name=['Bullish','Bearish','Sideways','High volatility','Above average in 2024','All'][i]
   for(const r of group)output.push([year,name,r.k,r.min,r.max===100?'None':r.max,r.h,r.n,r.n?(100*r.rate).toFixed(2):'',r.d,r.t,r.active,r.total])
  })
 }
 if(process.argv.includes('--csv'))require('fs').writeFileSync('../Market-conditions.csv',output.map(r=>r.join(',')).join('\r\n'))
 require('fs').writeFileSync('src/combined-results.json',JSON.stringify(windows))
})