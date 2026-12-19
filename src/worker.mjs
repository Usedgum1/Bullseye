const ticker=/^[A-Z0-9][A-Z0-9.-]{0,24}$/
const clean=s=>String(s||'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[c])).slice(0,140)
const cache=new Map()
async function getJson(url,ttl,headers={}){
 const prev=cache.get(url)
 if(prev&&prev.until>Date.now())return prev.data
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),5500)
 try{
  const r=await fetch(url,{headers:{Accept:'application/json','User-Agent':'personal market research',...headers},signal:controller.signal})
  if(!r.ok)throw Error('HTTP '+r.status)
  const data=await r.json()
  if(cache.size>=80)cache.delete(cache.keys().next().value)
  cache.set(url,{until:Date.now()+ttl,data})
  return data
 }finally{clearTimeout(timer)}
}
async function yahoo(path,ttl){
 const prev=cache.get(path)
 if(prev&&prev.until>Date.now())return prev.data
 let data,error
 for(const host of ['query1.finance.yahoo.com','query2.finance.yahoo.com']){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),5500)
  try{
   const r=await fetch('https://'+host+path,{headers:{Accept:'application/json','User-Agent':'personal market research'},signal:controller.signal})
   if(r.status===404)throw Error('missing')
   if(!r.ok){error='HTTP '+r.status;continue}
   data=await r.json()
   break
  }catch(e){
   if(e.message==='missing')throw e
   error=e.name+' '+String(e.message).slice(0,85)
  }finally{clearTimeout(timer)}
 }
 if(!data)throw Error(error)
 if(cache.size>=60)cache.delete(cache.keys().next().value)
 cache.set(path,{until:Date.now()+ttl,data})
 return data
}
async function lookup(q){
 const data=await yahoo('/v1/finance/search?q='+encodeURIComponent(q)+'&quotesCount=12&newsCount=0',120000)
 return data.quotes.filter(v=>['EQUITY','ETF'].includes(v.quoteType)&&ticker.test(v.symbol)).map(v=>({key:v.symbol,name:clean(v.longname||v.shortname),exchange:clean(v.exchDisp||v.exchange)}))
}
async function coinbaseCandles(granularity=300,ttl=8000){
 const data=await getJson('https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity='+granularity,ttl)
 if(!Array.isArray(data)||!data.length)throw Error('missing')
 const rows=data.filter(r=>r?.[0]>0&&r[4]>0).map(r=>[r[0]*1000,Number(Number(r[4]).toPrecision(8))]).sort((a,b)=>a[0]-b[0])
 if(rows.length<2)throw Error('missing')
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'UTC'})
 const session=fmt.format(new Date(rows.at(-1)[0]))
 const start=rows.findIndex(row=>fmt.format(new Date(row[0]))===session)
 const offset=Math.max(0,start-150)
 return {key:'BTC-USD',zone:'UTC',session,start:start-offset,rows:rows.slice(offset),source:'Coinbase'}
}
async function liveChart(k){
 if(k==='BTC-USD'){
  try{
   const chart=await coinbaseCandles(60,4000)
   const tick=await quote(k).catch(()=>null)
   if(tick?.price>0){
    const last=chart.rows.at(-1)
    if(tick.time>=last[0])chart.rows.push([tick.time,tick.price])
    else last[1]=tick.price
   }
   return {...chart,live:true,interval:'1m'}
  }catch{}
 }
 const data=await yahoo('/v8/finance/chart/'+k+'?range=1d&interval=1m&includePrePost=true',5000)
 const r=data.chart?.result?.[0],m=r?.meta
 if(!m?.regularMarketTime)throw Error('missing')
 const crypto=m.instrumentType==='CRYPTOCURRENCY'||k==='BTC-USD'
 const zone=crypto?'UTC':m.exchangeTimezoneName
 if(!zone)throw Error('missing')
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone})
 const session=fmt.format(new Date(m.regularMarketTime*1000))
 const rows=[]
 for(const [i,t] of (r.timestamp||[]).entries()){
  const v=r.indicators.quote[0].close[i]
  if(v>0&&t*1000<=Date.now()+60000)rows.push([t*1000,Number(v.toPrecision(8))])
 }
 if(rows.length<2)throw Error('missing')
 const start=Math.max(0,rows.findIndex(row=>fmt.format(new Date(row[0]))===session))
 return {key:k,zone,session,start,rows:rows.slice(start),source:'Yahoo Finance',live:true,interval:'1m'}
}
async function intraday(k){
 if(k==='BTC-USD'){
  try{return await coinbaseCandles(300)}catch{}
 }
 const data=await yahoo('/v8/finance/chart/'+k+'?range=5d&interval=5m&includePrePost=true',15000)
 const r=data.chart?.result?.[0],m=r?.meta
 if(!m?.regularMarketTime)throw Error('missing')
 const crypto=m.instrumentType==='CRYPTOCURRENCY'||k==='BTC-USD'
 const zone=crypto?'UTC':m.exchangeTimezoneName
 if(!zone)throw Error('missing')
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone})
 const day=t=>fmt.format(new Date(t*1000)),session=day(m.regularMarketTime)
 const rows=[]
 for(const [i,t] of (r.timestamp||[]).entries()){
  const v=r.indicators.quote[0].close[i]
  if(v>0&&t*1000<=Date.now()+60000)rows.push([t*1000,Number(v.toPrecision(8))])
 }
 const start=rows.findIndex(row=>day(row[0]/1000)===session)
 if(start<0)throw Error('missing')
 // Previous bars warm up RSI and moving averages, but stay outside the chart.
 const offset=Math.max(0,start-150)
 return {key:k,zone,session,start:start-offset,rows:rows.slice(offset),source:'Yahoo Finance'}
}
function sessionOf(period,now=Date.now()/1000){
 if(period?.regular&&now>=period.regular.start&&now<period.regular.end)return 'regular'
 if(period?.pre&&now>=period.pre.start&&now<period.pre.end)return 'pre'
 if(period?.post&&now>=period.post.start&&now<period.post.end)return 'post'
 return 'closed'
}
async function yahooQuote(k){
 const data=await yahoo('/v8/finance/chart/'+k+'?range=1d&interval=1m&includePrePost=true',3000)
 const r=data.chart?.result?.[0],m=r?.meta
 if(!m?.regularMarketPrice)throw Error('missing')
 let time=0,price=0
 for(const [i,t] of (r.timestamp||[]).entries()){
  const v=r.indicators.quote[0].close[i]
  if(v>0){time=t*1000;price=Number(v.toPrecision(8))}
 }
 if(!(price>0)){price=m.regularMarketPrice;time=m.regularMarketTime*1000}
 const crypto=m.instrumentType==='CRYPTOCURRENCY'||k==='BTC-USD'
 const session=crypto?'crypto':sessionOf(m.currentTradingPeriod)
 return {key:k,price,time,session,source:'Yahoo Finance',live:session!=='closed'&&Date.now()-time<120000,regularPrice:m.regularMarketPrice,regularTime:m.regularMarketTime*1000,currency:clean(m.currency),exchange:clean(m.fullExchangeName)}
}
async function cnbcQuote(k){
 const data=await getJson('https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols='+encodeURIComponent(k)+'&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json',3000,{'User-Agent':'Mozilla/5.0'})
 const q=data.FormattedQuoteResult?.FormattedQuote?.[0]
 if(!q||q.symbol!==k&&q.altSymbol!==k)throw Error('missing')
 const ext=q.ExtendedMktQuote
 const useExt=ext&&['PRE_MKT','POST_MKT'].includes(q.curmktstatus)&&Number(String(ext.last).replace(/,/g,''))>0
 const raw=useExt?ext.last:q.last
 const price=Number(String(raw).replace(/,/g,''))
 if(!(price>0))throw Error('missing')
 const session=q.curmktstatus==='REG_MKT'?'regular':q.curmktstatus==='PRE_MKT'?'pre':q.curmktstatus==='POST_MKT'?'post':'closed'
 const stamp=Date.parse((useExt?ext.last_time:q.last_time)+'T16:00:00-05:00')||Date.now()
 return {key:k,price,time:stamp,session,source:'CNBC',live:String(q.realTime)==='true'&&session!=='closed',regularPrice:Number(String(q.last).replace(/,/g,'')),regularTime:stamp,currency:clean(q.currencyCode),exchange:clean(q.exchange)}
}
async function yahooMinutes(){
 const data=await yahoo('/v8/finance/chart/BTC-USD?range=5d&interval=1m',20000)
 const r=data.chart?.result?.[0]
 const rows=[]
 for(const [i,t] of (r?.timestamp||[]).entries()){
  const v=r.indicators.quote[0].close[i]
  if(v>0)rows.push([t*1000,Number(v.toPrecision(8))])
 }
 if(rows.length<120)throw Error('missing')
 return {key:'BTC-USD',zone:'UTC',rows,source:'Yahoo Finance',interval:'1m'}
}
async function coinbaseMinutes(hours=48){
 const end=Math.floor(Date.now()/1000),start=end-hours*3600,spans=[]
 for(let t=start;t<end;t+=300*60)spans.push([t,Math.min(end,t+300*60)])
 const pages=[]
 for(let i=0;i<spans.length;i+=4){
  const chunk=await Promise.all(spans.slice(i,i+4).map(([a,b])=>getJson('https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60&start='+new Date(a*1000).toISOString()+'&end='+new Date(b*1000).toISOString(),20000)))
  pages.push(...chunk)
 }
 const map=new Map()
 for(const page of pages){
  if(!Array.isArray(page))continue
  for(const r of page)if(r?.[0]>0&&r[4]>0)map.set(r[0]*1000,Number(Number(r[4]).toPrecision(8)))
 }
 const rows=[...map.entries()].sort((a,b)=>a[0]-b[0])
 if(rows.length<120)throw Error('missing')
 return {key:'BTC-USD',zone:'UTC',rows,source:'Coinbase',interval:'1m'}
}
async function minutes(k){
 if(k!=='BTC-USD')throw Error('missing')
 try{return await coinbaseMinutes()}catch{return yahooMinutes()}
}
async function quote(k){
 if(k==='BTC-USD'){
  try{
   const t=await getJson('https://api.exchange.coinbase.com/products/BTC-USD/ticker',2000)
   const price=Number(t.price),time=Date.parse(t.time)
   if(price>0&&time>0)return {key:k,price,time,session:'crypto',source:'Coinbase',live:Date.now()-time<120000,bid:Number(t.bid),ask:Number(t.ask),regularPrice:price,regularTime:time,currency:'USD',exchange:'Coinbase'}
  }catch{}
 }
 try{return await yahooQuote(k)}catch{
  if(k==='BTC-USD')throw Error('missing')
  return cnbcQuote(k)
 }
}
async function quotes(list){
 const keys=[...new Set(list.filter(k=>ticker.test(k)))].slice(0,20)
 const items=await Promise.all(keys.map(k=>quote(k).catch(()=>null)))
 return {items:items.filter(Boolean)}
}
async function prices(k,short){
 const data=await yahoo('/v8/finance/chart/'+k+'?range='+(short?'5d':'5y')+'&interval=1d',25000)
 const r=data.chart.result?.[0],m=r?.meta
 const crypto=m?.instrumentType==='CRYPTOCURRENCY'
 if(!m||!(crypto||['EQUITY','ETF'].includes(m.instrumentType))||!m.regularMarketTime||!(m.regularMarketPrice>0))throw Error('missing')
 if(crypto&&k!=='BTC-USD')throw Error('missing')
 const zone=crypto?'UTC':m.exchangeTimezoneName
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
 const day=t=>fmt.format(new Date(t*1000))
 const latest=day(m.regularMarketTime),map=new Map()
 for(const [i,t] of (r.timestamp||[]).entries()){
  const price=r.indicators.quote[0].close[i]
  if(price>0&&day(t)<latest)map.set(day(t),Number(price.toPrecision(8)))
 }
 map.set(latest,m.regularMarketPrice)
 const period=m.currentTradingPeriod?.regular
 const utcToday=new Intl.DateTimeFormat('sv-SE',{timeZone:'UTC',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
 const partial=crypto?latest===utcToday:!!period&&latest===day(period.start)&&m.regularMarketTime<period.end&&Date.now()<period.end*1000+60000
 return {key:k,name:clean(m.longName||m.shortName||k),currency:clean(m.currency),exchange:clean(m.fullExchangeName),asOf:m.regularMarketTime*1000,partial,rows:Array.from(map).slice(crypto?-1830:-1260)}
}
async function discovery(){
 const groups=['most_actives','day_gainers','day_losers']
 const lists=await Promise.allSettled(groups.map(async group=>{
  const data=await yahoo('/v1/finance/screener/predefined/saved?count=100&scrIds='+group,90000)
  const quotes=data.finance.result[0].quotes
  return quotes.filter(x=>x.market==='us_market'&&x.currency==='USD'&&x.quoteType==='EQUITY'&&ticker.test(x.symbol)&&x.regularMarketTime>0&&x.regularMarketPrice>0)
 }))
 const unique=new Map(),missing=[]
 for(const [i,result] of lists.entries()){
  if(!result.value?.length){missing.push(groups[i]);continue}
  for(const x of result.value){
   const k=x.symbol,prev=unique.get(k),time=x.regularMarketTime*1000
   const row=prev&&prev.time>=time?prev:{k,time,price:x.regularMarketPrice,partial:x.marketState==='REGULAR',groups:prev?.groups||[]}
   row.groups.push(groups[i])
   unique.set(k,row)
  }
 }
 if(!unique.size)throw Error('Market lists unavailable')
 return {items:[...unique.values()],missing}
}
export default {async fetch(req){
 const {pathname,searchParams}=new URL(req.url)
 const file=pathname==='/'?'/index.html':pathname
 if(Object.hasOwn(binaries,file)){
  const raw=atob(binaries[file]),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  return new Response(bytes,{headers:{'Content-Type':'image/png','Cache-Control':'private, no-cache'}})
 }
 if(Object.hasOwn(assets,file)){
 const type=file.endsWith('.json')?'application/json':file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript'
 return new Response(assets[file],{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'private, no-cache'}})
 }
 const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}})
 try{
 const q=(searchParams.get('q')||'').trim()
 if(pathname==='/api/market')return json(await discovery())
 if(pathname==='/api/search'&&q&&q.length<=80)return json(await lookup(q))
 if(pathname==='/api/intraday'&&ticker.test(q))return json(await intraday(q))
 if(pathname==='/api/livechart'&&ticker.test(q))return json(await liveChart(q))
 if(pathname==='/api/minutes'&&ticker.test(q))return json(await minutes(q))
 if(pathname==='/api/quote'&&ticker.test(q))return json(await quote(q))
 if(pathname==='/api/quotes')return json(await quotes((searchParams.get('q')||'').split(',')))
 if(pathname==='/api/prices'&&ticker.test(q))return json(await prices(q,searchParams.get('recent')==='1'))
 return json({error:'Unknown ticker or request.'},404)
 }catch(e){
 return e.message==='missing'?json({error:'No listing found for this ticker.'},404):json({error:'Market data unavailable ('+e.message+'). Try again shortly.'},503)
 }
}}
