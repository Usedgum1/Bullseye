const fs=require('node:fs')
const vm=require('node:vm')
const app=fs.readFileSync('src/app.js','utf8')
function section(start,end){
 const i=app.indexOf(start),j=app.indexOf(end,i)
 if(i<0||j<=i)throw Error('Missing '+start)
 return app.slice(i,j)
}
const context={mean:a=>a.reduce((s,x)=>s+x,0)/a.length,days:10,target:5}
vm.createContext(context)
vm.runInContext(section('function prepare(','function recompute(')+section('function* forecastWindows(','const accuracyCache')+`
function summarizeAccuracy(tests){
 const correct=tests.filter(t=>(t.prob>=.5)===Boolean(t.hit)).length
 const calls=tests.filter(t=>t.prob>=.5)
 const positives=tests.reduce((sum,t)=>sum+t.hit,0),majority=Math.max(positives,tests.length-positives)
 return {majority,advantage:tests.length?(correct-majority)/tests.length:null,correct,total:tests.length,rate:tests.length?correct/tests.length:null,calls:calls.length,hits:calls.filter(t=>t.hit).length}
}
`,context)

const snapshot=fs.readFileSync('src/crypto-data.js','utf8')
const coinBox={}
vm.runInNewContext(snapshot+'\nthis.cryptoCoins=cryptoCoins',coinBox)
const rows=coinBox.cryptoCoins['BTC-USD'][1]
if(rows.length<250)throw Error('Bitcoin snapshot is too short')
if(rows.some((r,i)=>i&&r[0]<=rows[i-1][0]))throw Error('Bitcoin dates are not strictly increasing')
const weekend=rows.find(r=>[0,6].includes(new Date(r[0]+'T12:00:00Z').getUTCDay()))
if(!weekend)throw Error('Bitcoin history should include weekend closes')

const last=rows.at(-1)[0]==='2026-12-19'?rows.length-2:rows.length-1
const model=context.prepare(rows)
const live=context.estimate(model,last,10,5)
if(!(live.prob>=0&&live.prob<=1))throw Error('Live Bitcoin forecast is out of range')

const leaked=rows.map((r,i)=>i>last?[r[0],r[1]*1.5]:r)
const leakedModel=context.prepare(leaked)
const isolated=context.estimate(leakedModel,last,10,5)
if(Math.abs(isolated.prob-live.prob)>1e-12)throw Error('Future Bitcoin prices changed the forecast')

const hitRows=[['2026-01-01',100],['2026-01-02',101],['2026-01-03',106]]
if(!context.reached(hitRows.map(r=>r[1]),0,2,5))throw Error('Exact +5% close should count as a hit')
if(context.reached([100,104,104.9],0,2,5))throw Error('A close below the target should miss')

const tests=[]
for(const step of context.forecastWindows(model,last,10,5))tests.push(step)
if(tests.length<20)throw Error('Expected a multi-year Bitcoin walk-forward')
const summary=context.summarizeAccuracy(tests)
const brier=k=>context.mean(tests.map(t=>(t[k]-t.hit)**2))
const worker=fs.readFileSync('src/worker.mjs','utf8')
if(!worker.includes("CRYPTOCURRENCY")||!worker.includes("BTC-USD"))throw Error('Worker does not allow Bitcoin prices')
if(!fs.readFileSync('src/index.html','utf8').includes('id="cryptoTab"'))throw Error('Crypto navigation is missing')

console.log(JSON.stringify({
 rows:rows.length,
 first:rows[0][0],
 lastCompleted:rows[last][0],
 live:+live.prob.toFixed(4),
 near:+live.near.toFixed(4),
 sim:+live.sim.toFixed(4),
 base:+live.base.toFixed(4),
 windows:tests.length,
 wins:summary.correct+'/'+summary.total,
 winRate:+summary.rate.toFixed(4),
 hits:tests.reduce((s,t)=>s+t.hit,0),
 hitCalls:summary.calls,
 hitCallWins:summary.hits,
 meanForecast:+context.mean(tests.map(t=>t.prob)).toFixed(4),
 brier:+brier('prob').toFixed(4),
 baseBrier:+brier('base').toFixed(4)
},null,2))
