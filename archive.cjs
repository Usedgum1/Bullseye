// Run after refreshing the bundled stock snapshot, from the project directory.
const fs=require('node:fs'),zlib=require('node:zlib')
const base=Function(fs.readFileSync('src/data.js','utf8')+';return stocks')()
const dates=base.SPY[1].map(r=>r[0]),end=dates.at(-1)
const url='https://raw.githubusercontent.com/chinobing/historical_sp500_constituents/main/sp_500_historical_components.csv'
async function build(){
 const source=await (await fetch(url)).text()
 const changes={},codes=new Set(),vol=dates.map(()=>[]),names={},prices={}
 let last='',lastDay=''
 for(const line of source.split(/\r?\n/)){
  const d=line.slice(0,10)
  if(d<dates[0]||d>end)continue
  lastDay=d
  const list=line.slice(11).replaceAll('"','').replaceAll('.','-').split(',').filter(k=>/^[A-Z0-9-]+$/.test(k)).sort()
  if(list.length<450)throw Error('Invalid membership file')
  if(list.join()!==last){changes[d]=list;last=list.join()}
  list.forEach(k=>codes.add(k))
 }
 if(lastDay!==end)throw Error('Refresh membership archive through '+end)
 const queue=[...codes].sort(),miss=[]
 console.log('Loading',queue.length,'symbols for',Object.keys(changes).length,'membership snapshots')
 async function load(){
  while(queue.length){
   const k=queue.shift()
   let chart
   for(const host of ['query1','query2']){
    try{
     const r=await fetch('https://'+host+'.finance.yahoo.com/v8/finance/chart/'+k+'?range=5y&interval=1d',{signal:AbortSignal.timeout(10000)})
     if(r.ok){chart=(await r.json()).chart.result[0];break}
    }catch{}
   }
   if(!chart?.timestamp||chart.meta.currency!=='USD'){miss.push(k);continue}
   const q=chart.indicators.quote[0],map=new Map(chart.timestamp.map((t,i)=>[new Date(t*1000).toISOString().slice(0,10),i]))
   let prev=0
   prices[k]=dates.map((d,i)=>{
    const j=map.get(d),value=Math.round(q.close[j]*10000)
    if(!(value>0))return null
    if(q.volume[j]>0)vol[i].push([k,q.volume[j]])
    const diff=value-prev;prev=value;return diff
   })
   names[k]=(chart.meta.longName||chart.meta.shortName||k).replace(/[<>&]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;'}[c]))
   if(!(queue.length%100))console.log('Remaining',queue.length)
   await new Promise(r=>setTimeout(r,180))
  }
 }
 await Promise.all([load(),load(),load()])
 if(Object.keys(prices).length<475)throw Error('Insufficient coverage')
 const active=dates.map((d,i)=>{
  if(i<249)return []
  const members=new Set(changes[Object.keys(changes).filter(x=>x<=d).at(-1)])
  return vol[i].filter(([k])=>members.has(k)).sort((a,b)=>b[1]-a[1]).slice(0,100).map(a=>a[0])
 })
 const data=JSON.stringify({dates,changes,names,prices,active})
 console.log('Misses',miss,'bytes',data.length,'compressed',zlib.gzipSync(data).length)
 fs.writeFileSync('src/history.json',data)
}
build()
