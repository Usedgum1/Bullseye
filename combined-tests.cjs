const {run}=require('./risk-tests.cjs')
const {choose,grid,score,screen}=require('./src/combined')
const assert=require('node:assert/strict')
run(all=>{
 // Include every eligible candidate and retain the unrestricted baseline top ten.
 const windows=all.map(({from,to,candidates})=>({from,to,rows:candidates.filter((r,i)=>i<10||r.prob>=.6-1e-12)}))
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
 require('fs').writeFileSync('src/combined-results.json',JSON.stringify(windows))
})