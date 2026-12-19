const assert=require('node:assert/strict')
const blocks=require('./src/trials.json')
const {compareBlocks,chooseWeights}=require('./src/lab-model.js')
const win=chooseWeights(blocks)[0]
assert.deepEqual(win.weights,[0,25,75])
const later=blocks.filter(w=>w.from>='2025')
assert.deepEqual(chooseWeights(blocks.filter(w=>w.to<'2025'))[0],win)
for(let i=1;i<blocks.length;i++)assert.ok(blocks[i].from>=blocks[i-1].to)
for(const year of ['2025','2026','']){
 const sample=later.filter(w=>w.from.startsWith(year))
 const a=compareBlocks(sample,[50,50,0]),b=compareBlocks(sample,win.weights)
 assert.equal(a.count,b.count)
 if(!year){assert.equal(a.count,11807);assert.equal(a.hits,284);assert.equal(b.hits,284)}
 console.log(year||'Combined',a.count,a.hits,b.hits,a.brier,b.brier,'lower error in',b.windows.filter((w,i)=>w.error<a.windows[i].error).length,'of',sample.length)
}
const fake=[{rows:[['ZZZ',60,2000,.2,null],['ABC',40,1800,.2,1]]}]
assert.equal(compareBlocks(fake,[50,50,0],1).selected,0)
