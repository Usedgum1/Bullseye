const fs=require('node:fs'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync('src/'+f,'utf8')
const js=read('app.js'),time=read('time.js')
const engine=Function('mean',js.slice(js.indexOf('function prepare'),js.indexOf('function recompute'))+time.slice(0,time.indexOf('let archive,'))+read('first-model.js')+';return {expandArchive,firstReplay,firstOutcome,countFirst,reached}')(a=>a.reduce((s,x)=>s+x,0)/a.length)
function generate(){
 const a=engine.expandArchive(JSON.parse(read('history.json')))
 const windows=require('./src/trials.json').map(({from,to,rows})=>{
  const i=a.dates.indexOf(from)
  assert.equal(a.dates[i+10],to)
  const [live,test]=engine.firstReplay(a,i)
  assert.deepEqual(live.map(r=>r.k),rows.map(r=>r[0]))
  const compare=new Map(live.map(r=>[r.k,r]))
  assert.equal(live.length,test.length)
  let err=0,reference=0,actual=0
  for(const r of test){
   const orig=compare.get(r.k)
   assert.equal(orig.result,r.result)
   assert(r.prob<=orig.prob+1e-12)
   assert.notEqual(r.result,'pending')
   const hit=+(r.result==='up')
   err+=(hit-r.prob)**2;reference+=(hit-r.base)**2;actual+=hit
  }
  const outcomes=[live,test].map(list=>engine.countFirst(list.slice(0,10)))
  return {from,to,count:live.length,actual,err,reference,original:rows.slice(0,10).reduce((s,r)=>s+r[4],0),outcomes}
 })
 const periods={}
 for(const key of ['later','2025','2026','early']){
  const w=windows.filter(r=>key==='later'?r.from>='2025':key==='early'?r.to<'2025':r.from.startsWith(key))
  const sum=f=>w.reduce((s,r)=>s+f(r),0)
  const models=[0,1].map(j=>Object.fromEntries(['hits','down','timeout','picks'].map(k=>[k,sum(r=>r.outcomes[j][k])])))
  const changes=w.map(r=>r.outcomes[1].hits-r.outcomes[0].hits)
  let seed=421
  const diffs=Array.from({length:10000},()=>sum(()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return changes[Math.floor(seed/4294967296*w.length)]})/models[0].picks).sort((a,b)=>a-b)
  const count=sum(r=>r.count)
  periods[key]={models,count,actual:sum(r=>r.actual),n:w.length,original:sum(r=>r.original),brier:sum(r=>r.err)/count,reference:sum(r=>r.reference)/count,win:changes.filter(v=>v>0).length,loss:changes.filter(v=>v<0).length,interval:[diffs[250],diffs[9749]]}
 }
 return {periods,windows}
}
if(require.main===module){
 const data=generate()
 console.log(JSON.stringify(data.periods))
 fs.writeFileSync('src/first-results.json',JSON.stringify(data))
}
module.exports=engine
