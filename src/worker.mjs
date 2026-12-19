const ticker=/^[A-Z0-9][A-Z0-9.-]{0,24}$/
const clean=s=>String(s||'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[c])).slice(0,140)
const cache=new Map()
async function yahoo(path,ttl){
 const prev=cache.get(path)
 if(prev&&prev.until>Date.now())return prev.data
 let data,error
 for(const host of ['query1.finance.yahoo.com','query2.finance.yahoo.com']){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),5500)
  try{
   const r=await fetch('https://'+host+path,{headers:{Accept:'application/json','User-Agent':'RunScope/1.0 (personal market research)'},signal:controller.signal})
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
async function intraday(k){
 const data=await yahoo('/v8/finance/chart/'+k+'?range=5d&interval=5m',25000)
 const r=data.chart?.result?.[0],m=r?.meta
 if(!m?.exchangeTimezoneName||!m.regularMarketTime)throw Error('missing')
 const zone=m.exchangeTimezoneName,fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone})
 const day=t=>fmt.format(new Date(t*1000)),session=day(m.regularMarketTime)
 const rows=[]
 for(const [i,t] of (r.timestamp||[]).entries()){
  const v=r.indicators.quote[0].close[i]
  if(v>0&&t<=m.regularMarketTime)rows.push([t*1000,Number(v.toPrecision(8))])
 }
 const start=rows.findIndex(row=>day(row[0]/1000)===session)
 if(start<0)throw Error('missing')
 // Previous bars warm up RSI and moving averages, but stay outside the chart.
 const offset=Math.max(0,start-150)
 return {key:k,zone,session,start:start-offset,rows:rows.slice(offset)}
}
async function prices(k,short){
 const data=await yahoo('/v8/finance/chart/'+k+'?range='+(short?'5d':'5y')+'&interval=1d',25000)
 const r=data.chart.result?.[0],m=r?.meta
 if(!m||!['EQUITY','ETF'].includes(m.instrumentType)||!m.regularMarketTime||!(m.regularMarketPrice>0))throw Error('missing')
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:m.exchangeTimezoneName,year:'numeric',month:'2-digit',day:'2-digit'})
 const day=t=>fmt.format(new Date(t*1000))
 const latest=day(m.regularMarketTime),map=new Map()
 for(const [i,t] of (r.timestamp||[]).entries()){
  const price=r.indicators.quote[0].close[i]
  if(price>0&&day(t)<latest)map.set(day(t),Number(price.toPrecision(8)))
 }
 map.set(latest,m.regularMarketPrice)
 const period=m.currentTradingPeriod?.regular
 const partial=!!period&&latest===day(period.start)&&m.regularMarketTime<period.end&&Date.now()<period.end*1000+60000
 return {key:k,name:clean(m.longName||m.shortName||k),currency:clean(m.currency),exchange:clean(m.fullExchangeName),asOf:m.regularMarketTime*1000,partial,rows:Array.from(map).slice(-1260)}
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
 if(pathname==='/api/prices'&&ticker.test(q))return json(await prices(q,searchParams.get('recent')==='1'))
 return json({error:'Unknown ticker or request.'},404)
 }catch(e){
 return e.message==='missing'?json({error:'No equity or ETF found for this ticker.'},404):json({error:'Market data unavailable ('+e.message+'). Try again shortly.'},503)
 }
}}
