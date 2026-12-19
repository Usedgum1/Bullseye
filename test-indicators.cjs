const assert=require('node:assert/strict')
const {combinations,adjusted,fit,indicators,getBlocks,evaluate,summarize}=require('./indicators.cjs')
const {compareBlocks}=require('./src/lab-model.js')
const data=require('./src/indicator-results.json'),trials=require('./src/trials.json')
const blocks=getBlocks(),models=fit(blocks)
assert.deepEqual(models,fit(blocks.filter(w=>w.to<'2025')))
assert.deepEqual(data.models,models.concat(combinations))
const windows=evaluate(blocks,models.concat(combinations))
assert.deepEqual(windows,data.windows)
const later=windows.filter(w=>w.from>='2025')
const ref=compareBlocks(trials.filter(w=>w.from>='2025'),[50,50,0])
const stats=summarize(later)
assert.deepEqual(stats,data.groups.later.stats)
assert.equal(stats[0].hits,ref.hits)
assert.ok(Math.abs(stats[0].brier-ref.brier)<1e-12)
assert.ok(stats.every(s=>s.count===ref.count&&s.picks===ref.selected))
const up=Array.from({length:80},(_,i)=>100+i),v=Array(20).fill(100).concat(Array(5).fill(200))
const test=indicators(up,v,up)
assert.deepEqual(test.slice(0,3),[2,100,0])
assert.equal(indicators(up,[],up)[0],null)
assert.equal(indicators(Array(76).fill(20).concat([21,22,23,24]),v,up)[4],1)
assert.equal(indicators(Array(76).fill(20).concat([19,18,17,16]),v,up)[4],-1)
console.log('Indicator formulas, training split, matching candidates, results and live reference verified')

assert.deepEqual(combinations.map(m=>m.parts),[[1,4],[1,3],[4,3],[1,4,3]])
assert.deepEqual(stats.map(x=>x.hits),[284,284,285,281,285,289,287,287,287,287])
assert.equal(stats[9].brier.toFixed(6),'0.211523')
for(const combo of combinations){
 for(const r of blocks[0].rows){
  let p=r.prob
  for(const j of combo.parts)p+=models[j].bins[r.bins[j]].shift
  assert.ok(Math.abs(adjusted(r,combo.parts,models)-Math.min(1,Math.max(0,p)))<1e-12)
 }
}
console.log('All four sums, original results and comparable sample sizes verified')
