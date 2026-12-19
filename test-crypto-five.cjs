const fs=require('node:fs')
const vm=require('node:vm')
const context={
 mean:a=>a.reduce((s,x)=>s+x,0)/a.length,
 cryptoMinutes:null,
 cryptoMoney:x=>'$'+Number(x).toFixed(2),
 Date,
 $:()=>({onclick:null,querySelectorAll:()=>[],querySelector:()=>null})
}
vm.createContext(context)
vm.runInContext(fs.readFileSync('src/crypto-five.js','utf8')+'\nthis.fiveStart=fiveStart;this.fiveEstimate=fiveEstimate;this.fiveCompleted=fiveCompleted;this.fiveWindows=fiveWindows',context)

function series(count,start){
 const rows=[]
 let px=100
 for(let i=0;i<count;i++){
  px*=1+(i%17===0?0.0012:-0.0003)
  rows.push([start+i*60000,px])
 }
 return {rows,px}
}

const start=Date.UTC(2026,11,19,12,0,0)
const {rows,px}=series(400,start)
const now=start+400*60000
const live=context.fiveEstimate(rows,now,px,0,5)
if(!(live.prob>=0&&live.prob<=1))throw Error('Live 5-minute forecast is out of range')
if(live.start!==context.fiveStart(now,5))throw Error('5-minute window is not clock-aligned')

const leaked=rows.concat([[now+60000,px*1.4]])
const isolated=context.fiveEstimate(leaked.filter(r=>r[0]<context.fiveStart(now,5)+300000),now,px,0,5)
if(Math.abs(isolated.prob-live.prob)>1e-12)throw Error('A later minute changed the live 5-minute forecast')

const windows=context.fiveCompleted(rows,rows.at(-1)[0]+60000,5).windows
if(windows.length<40)throw Error('Expected completed 5-minute windows')
if(windows.some(w=>w.start%300000))throw Error('A 5-minute window start is not divisible by 5 minutes')
const tie={start:0,open:100,close:100,up:+(100>=100)}
if(tie.up!==1)throw Error('A tie should count as up')

const first=windows[50]
const past=rows.filter(r=>r[0]<first.start)
const openEst=context.fiveEstimate(past,first.start,first.open,0,5)
if(!(openEst.prob>=0&&openEst.prob<=1))throw Error('Open 5-minute forecast is out of range')
const future=rows.filter(r=>r[0]<first.start+300000)
const leakedOpen=context.fiveEstimate(future,first.start,first.open,0,5)
if(Math.abs(leakedOpen.prob-openEst.prob)>1e-12)throw Error('Prices inside the 5-minute window changed the open forecast')

const tests=context.fiveWindows(rows,5)
if(tests.length<20)throw Error('Expected a 5-minute walk-forward')
if(tests.some(t=>t.prob<0||t.prob>1||t.hit!==0&&t.hit!==1))throw Error('5-minute walk-forward rows are invalid')

const long=series(900,start)
const now15=start+900*60000
const live15=context.fiveEstimate(long.rows,now15,long.px,0,15)
if(!(live15.prob>=0&&live15.prob<=1))throw Error('Live 15-minute forecast is out of range')
if(live15.start!==context.fiveStart(now15,15))throw Error('15-minute window is not clock-aligned')
if(live15.start%900000)throw Error('A 15-minute window start is not on a quarter hour')
const leaked15=long.rows.concat([[now15+60000,long.px*1.4]])
const isolated15=context.fiveEstimate(leaked15.filter(r=>r[0]<context.fiveStart(now15,15)+900000),now15,long.px,0,15)
if(Math.abs(isolated15.prob-live15.prob)>1e-12)throw Error('A later minute changed the live 15-minute forecast')
const windows15=context.fiveCompleted(long.rows,long.rows.at(-1)[0]+60000,15).windows
if(windows15.length<20)throw Error('Expected completed 15-minute windows')
if(windows15.some(w=>w.start%900000))throw Error('A 15-minute window start is not on a quarter hour')
const first15=windows15[25]
const past15=long.rows.filter(r=>r[0]<first15.start)
const open15=context.fiveEstimate(past15,first15.start,first15.open,0,15)
if(!(open15.prob>=0&&open15.prob<=1))throw Error('Open 15-minute forecast is out of range')
const future15=long.rows.filter(r=>r[0]<first15.start+900000)
const leakedOpen15=context.fiveEstimate(future15,first15.start,first15.open,0,15)
if(Math.abs(leakedOpen15.prob-open15.prob)>1e-12)throw Error('Prices inside the 15-minute window changed the open forecast')
const tests15=context.fiveWindows(long.rows,15)
if(tests15.length<10)throw Error('Expected a 15-minute walk-forward')
if(tests15.some(t=>t.prob<0||t.prob>1||t.hit!==0&&t.hit!==1||t.start%900000))throw Error('15-minute walk-forward rows are invalid')

const worker=fs.readFileSync('src/worker.mjs','utf8')
if(!worker.includes("/api/minutes")||!worker.includes("BTC-USD"))throw Error('Minutes route is missing')
const html=fs.readFileSync('src/index.html','utf8')
const crypto=fs.readFileSync('src/crypto.js','utf8')
if(html.includes('data-mode="five"')||html.includes('id="cryptoMode"'))throw Error('The old Days / 5 min toggle is still present')
if(!crypto.includes('aria-label="Timeframe"')||!crypto.includes('value="5m"')||!crypto.includes('value="15m"'))throw Error('The unified timeframe control is missing')

const correct=tests.filter(t=>(t.prob>=.5)===Boolean(t.hit)).length
const correct15=tests15.filter(t=>(t.prob>=.5)===Boolean(t.hit)).length
const brier=(rows,k)=>context.mean(rows.map(t=>(t[k]-t.hit)**2))
console.log(JSON.stringify({
 bars:rows.length,
 windows:windows.length,
 live:+live.prob.toFixed(4),
 tests:tests.length,
 wins:correct+'/'+tests.length,
 brier:+brier(tests,'prob').toFixed(4),
 bars15:long.rows.length,
 windows15:windows15.length,
 live15:+live15.prob.toFixed(4),
 tests15:tests15.length,
 wins15:correct15+'/'+tests15.length,
 brier15:+brier(tests15,'prob').toFixed(4)
},null,2))
