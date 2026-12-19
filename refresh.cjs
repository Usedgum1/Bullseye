const fs=require('node:fs'), {execFileSync}=require('node:child_process')
const data={}
for(const ticker of 'NVDA AAPL MSFT TSLA AMZN GOOGL META AMD AVGO NFLX PLTR JPM SPY QQQ COST WMT DIS INTC ORCL CRM'.split(' ')){
 try{
 const r=JSON.parse(execFileSync('curl',['-fsSL','--max-time','15','-A','Mozilla/5.0','https://query1.finance.yahoo.com/v8/finance/chart/'+ticker+'?range=5y&interval=1d'],{maxBuffer:4000000})).chart.result[0]
 const rows=r.timestamp.map((t,i)=>[new Date(t*1000).toISOString().slice(0,10),+r.indicators.quote[0].close[i]?.toFixed(4)]).filter(x=>x[1]>0)
 console.log(ticker,rows.length,rows.at(-1))
 if(rows.length>500)data[ticker]=[r.meta.longName||ticker,rows]
 }catch(e){console.error(ticker,e.message.slice(0,70))}
}
if(data.NVDA)fs.writeFileSync('dist/data.js','const stocks='+JSON.stringify(data))
