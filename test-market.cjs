const assert=require('node:assert/strict')
const {generate,compare,classify,movement,selectRules}=require('./market-tests.cjs')
const data=generate(),result=compare(data)
assert.deepEqual(result,require('./src/market-results.json'))
assert.deepEqual(selectRules(data.windows),selectRules(data.windows.filter(w=>w.to<'2025')))
assert.deepEqual(result.groups.map(g=>g.scores[0].n),[15,2,16,15])
assert.equal(result.overall[0].hits,284)
assert.equal(result.overall.at(-1).hits,283)
for(const key of ['hits','count','picks','higher','held','first']){
 assert.equal(result.overall.at(-1)[key],result.groups.reduce((s,g)=>s+g.scores[g.selected][key],0))
}
assert.deepEqual(movement(100,[95,105,104,104,101,100,100,100,100,99]),{hit:1,first:0,higher:0,held:0})
assert.deepEqual(movement(100,[105,95,100,100,100,100,100,100,100,106]),{hit:1,first:1,higher:1,held:1})
const p=Function(require('node:fs').readFileSync('src/data.js','utf8')+';return stocks.SPY[1]')()
for(const w of data.windows){
 const i=p.findIndex(r=>r[0]===w.from)
 assert.equal(w.regime,classify(p.slice(0,i+1).map(r=>r[1]),i).regime)
}
console.log('Market dates, movement paths, training cutoff and later scores verified')
