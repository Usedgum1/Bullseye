const fs=require('fs'),assert=require('node:assert/strict')
const src=fs.readFileSync('src/app.js','utf8')
const {prepare,estimate,forecastWindows,summarizeAccuracy}=Function('mean',src.slice(src.indexOf('function prepare'),src.indexOf('function recompute'))+src.slice(src.indexOf('function* forecastWindows'),src.indexOf('const accuracyCache'))+';return {prepare,estimate,forecastWindows,summarizeAccuracy}')(a=>a.reduce((s,x)=>s+x,0)/a.length)
assert.deepEqual(summarizeAccuracy([{prob:.5,hit:1},{prob:.4999,hit:0},{prob:.9,hit:0},{prob:.1,hit:1}]),{majority:2,advantage:0,total:4,correct:2,rate:.5,calls:2,hits:1})
assert.equal(summarizeAccuracy([]).rate,null)
const rows=Function(fs.readFileSync('src/data.js','utf8')+';return stocks.AAPL[1]')()
for(const [days,target] of [[10,5],[30,2],[5,10]]){
 const model=prepare(rows),last=rows.length-1
 const tests=[...forecastWindows(model,last,days,target)]
 assert.equal(tests.length,Math.floor(504/days))
 for(const r of tests){
  assert.equal(r.hit,+model.p.slice(r.i+1,r.i+days+1).some(p=>p>=model.p[r.i]*(1+target/100)))
 }
 const t=tests.at(-1)
 assert.equal(t.prob,estimate(prepare(rows.slice(0,t.i+1)),t.i,days,target).prob)
 assert.deepEqual([...forecastWindows(prepare([...rows,['incomplete',1]]),last,days,target)],tests)
 console.log(days,target,summarizeAccuracy(tests))
}

const calls=Array.from({length:15},(_,i)=>({hit:+(i<13),prob:i===0?.47:.7}))
assert.equal(summarizeAccuracy(calls).advantage,-1/15)
assert.equal(summarizeAccuracy(calls).majority,13)
const {expandArchive}=require('./first-tests.cjs')
const a=expandArchive(require('./src/history.json'))
const code=fs.readFileSync('dist/server/index.js','utf8').split(';\n')[0]
const assets=JSON.parse(code.slice(code.indexOf('{')))
const downside=Function('mean','estimate',assets['/downside.js']+';return downsideProbability')(v=>v.reduce((s,x)=>s+x,0)/v.length,estimate)
const data=require('./src/combined-results.json').filter(w=>w.from>='2025')
let count=0
for(const w of data){
 const i=a.dates.indexOf(w.from)
 for(const r of w.rows){
  const p=a.prices[r.k].slice(0,i+1)
  assert(Math.abs(downside({p,prob:r.prob,horizon:10,gain:5})-r.risk)<1e-10)
  count++
 }
}
const model=prepare(rows)
for(const horizon of [5,10,15,20,30])for(const gain of [2,3,5,7,10,15,20]){
 const risk=downside({...model,prob:.5,horizon,gain})
 assert(risk>0&&risk<1)
}
console.log(count,'Time Machine forecasts matched. All 35 settings passed.')
