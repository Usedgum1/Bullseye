const fs=require('fs'),assert=require('node:assert/strict')
const src=fs.readFileSync('src/app.js','utf8')
const {prepare,estimate,forecastWindows,summarizeAccuracy}=Function('mean',src.slice(src.indexOf('function prepare'),src.indexOf('function recompute'))+src.slice(src.indexOf('function* forecastWindows'),src.indexOf('const accuracyCache'))+';return {prepare,estimate,forecastWindows,summarizeAccuracy}')(a=>a.reduce((s,x)=>s+x,0)/a.length)
assert.deepEqual(summarizeAccuracy([{prob:.5,hit:1},{prob:.4999,hit:0},{prob:.9,hit:0},{prob:.1,hit:1}]),{total:4,correct:2,rate:.5,calls:2,hits:1})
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
