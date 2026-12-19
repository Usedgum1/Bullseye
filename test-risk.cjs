const assert=require('node:assert/strict')
const {rank,features}=require('./risk-tests.cjs')
const data=require('./src/risk-results.json'),trial=require('./src/trials.json')
assert.equal(data.index,2)
const flat=features(Array(137).fill(100),.5)
assert(flat.every(Number.isFinite))
assert.equal(flat.at(-1),0)
for(const w of data.windows){
 const actual=trial.find(x=>x.from===w.from)
 assert.deepEqual(w.lists[0].map(r=>r.k),actual.rows.slice(0,10).map(r=>r[0]))
 const pool=actual.rows.slice(0,30).map(r=>r[0])
 for(const list of w.lists){
  assert.equal(new Set(list.map(r=>r.k)).size,10)
  assert(list.every(r=>pool.includes(r.k)&&r.risk>=0&&r.risk<=1))
  const flipped=list.map(r=>({...r,result:r.result==='up'?'down':'up'}))
  assert.deepEqual(rank(flipped,.5).map(r=>r.k),rank(list,.5).map(r=>r.k))
 }
}
for(const [key,d] of Object.entries(data.periods)){
 const windows=data.windows.filter(w=>key==='later'?w.from>='2025':w.from.startsWith(key==='tune'?'2024':key))
 assert.equal(d.picks,windows.length*10)
 for(const [i,index] of [0,data.index].entries()){
  const picks=windows.flatMap(w=>w.lists[i])
  for(const [label,field] of [['up','hits'],['down','down'],['timeout','timeout']])assert.equal(picks.filter(r=>r.result===label).length,d.scores[index][field])
 }
}
console.log('Verified rankings, risk estimates and outcomes for '+data.windows.length+' screens')