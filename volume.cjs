const fs=require('node:fs'),blocks=require('./src/trials.json'),{dates,prices}=require('./src/history.json')
const queue=[...new Set(blocks.flatMap(b=>b.rows.map(r=>r[0])))].sort(),data={},miss=[]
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
  if(!chart?.timestamp){miss.push(k);continue}
  const q=chart.indicators.quote[0],map=new Map(chart.timestamp.map((t,i)=>[new Date(t*1000).toISOString().slice(0,10),i]))
  let p=0
  data[k]=dates.map((d,i)=>{
   p+=prices[k][i]||0
   const j=map.get(d)
   return prices[k][i]!==null&&q.volume[j]>0&&Math.abs(q.close[j]*10000-p)<Math.max(2,p*.001)?q.volume[j]:null
  })
  await new Promise(r=>setTimeout(r,160))
 }
}
Promise.all([load(),load(),load()]).then(()=>{
 console.log('Volume downloaded',Object.keys(data).length,'missing',miss)
 if(Object.keys(data).length<500)throw Error('Too many missing histories')
 fs.writeFileSync('volume.json.gz',require('node:zlib').gzipSync(JSON.stringify(data)))
})
