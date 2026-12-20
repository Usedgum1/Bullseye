let selection=0,searchId=0,debounce,firstMatch='',lastSearch=''
const valid=k=>/^[A-Z0-9][A-Z0-9.-]{0,24}$/.test(k)
function notice(message=''){$('notice').textContent=message;$('notice').hidden=!message}
function rowStamp(k){
 const label=custom.has(k)?'CSV':failed.has(k)?'Saved':!feeds[k]?'Snapshot':feeds[k].partial?'Intraday':'Close'
 return label+' · '+date(stocks[k][1].at(-1)[0],{month:'short',day:'numeric'})
}
function tableStamp(k){
 const common=!['favorites','loaded'].includes($('scope').value)&&stocks[k][1].at(-1)[0]===latestDay
 if(common&&feeds[k]&&!feeds[k].partial&&!failed.has(k)&&!custom.has(k))return ''
 return '<small class="stamp">'+rowStamp(k)+'</small>'
}
const liveQuotes={}
function livePrice(k){return liveQuotes[k]?.price||models[k]?.p.at(-1)}
function livePrev(k){
 const rows=stocks[k][1],p=models[k].p,live=liveQuotes[k]
 if(!live||p.length<2)return p.at(-2)
 return rows.at(-1)[0]===nyDate(live.time)?p.at(-2):p.at(-1)
}
function liveChange(k,full=false){
 const price=livePrice(k),prev=livePrev(k)
 if(!(price>0&&prev>0))return models[k]?change(models[k].p,full):''
 const d=price-prev,sign=d>=0?'+':'−'
 return '<span class="'+(d>0?'gain':d<0?'loss':'flat')+'">'+(full?sign+money(Math.abs(d),k)+' (':'')+sign+Math.abs(d/prev*100).toFixed(2)+'%'+(full?')':'')+'</span>'
}
function quoteAge(time){
 const sec=Math.max(0,Math.round((Date.now()-time)/1000))
 if(sec<60)return sec+'s ago'
 if(sec<3600)return Math.round(sec/60)+'m ago'
 return new Date(time).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})
}
function statusLabel(k){
 const f=feeds[k],live=liveQuotes[k]
 if(custom.has(k))return rowStamp(k)
 if(live){
  const tag=live.live?(live.session==='pre'?'Live pre-market':live.session==='post'?'Live after hours':'Live'):live.session==='pre'?'Pre-market':live.session==='post'?'After hours':'Last trade'
  const when=new Date(live.time).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'})
  return '<span>'+tag+' · '+quoteAge(live.time)+'<br>'+when+' · '+live.source+(failed.has(k)?'<br>History refresh failed · Saved prices':'')+'</span><button aria-label="Refresh quote" title="Refresh quote" onclick="refreshCurrent()">↻</button>'
 }
 const info=f?(f.partial?'Provisional · ':'')+new Date(f.asOf).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})+'<br>'+(f.exchange||'Market data'):rowStamp(k)
 return '<span>'+info+(failed.has(k)?'<br>Refresh failed · Saved prices':!f?' · Checking…':'')+'</span><button aria-label="Refresh quote" title="Refresh quote" onclick="refreshCurrent()">↻</button>'
}
async function api(path){
 const response=await fetch('/api/'+path,{cache:'no-store',signal:AbortSignal.timeout(path.startsWith('minutes')?28000:path.startsWith('dividends')?120000:14000)})
 const data=await response.json()
 if(!response.ok)throw Error(data.error||'Market data is unavailable.')
 return data
}
const pending=new Map()
async function update(k){
 if(custom.has(k))return true
 if(pending.has(k))return pending.get(k)
 const job=(async()=>{
 try{
 const prev=feeds[k],recent=prev&&Date.now()-prev.full<3600000
 let fresh=await api('prices?q='+encodeURIComponent(k)+(recent?'&recent=1':''))
 if(custom.has(k))return true
 if(!fresh.rows?.length||fresh.key!==k||fresh.asOf<(prev?.asOf||0))throw Error('Could not verify prices.')
 if(recent){
 const old=stocks[k][1]
 if(old.at(-1)[0]<fresh.rows[0][0])fresh=await api('prices?q='+encodeURIComponent(k))
 else fresh.rows=old.filter(r=>r[0]<fresh.rows[0][0]).concat(fresh.rows).slice(-1260)
 }
 if(custom.has(k))return true
 if(stocks[k]&&stocks[k][1].at(-1)[0]>fresh.rows.at(-1)[0])throw Error('Older data received.')
 feeds[k]={...fresh,full:recent?prev.full:Date.now(),checked:Date.now()}
 stocks[k]=[fresh.name,fresh.rows];recompute(k);failed.delete(k)
 return true
 }catch(e){failed.add(k);return e.message}
 })()
 pending.set(k,job)
 try{return await job}finally{pending.delete(k)}
}
async function choose(k){
 if(!valid(k))return
 const id=++selection
 ++searchId;res.hidden=true;q.blur();q.value=''
 const cached=models[k]
 if(cached){notice();display(k)}else notice('Loading '+k+' prices…')
 const result=await update(k)
 if(id!==selection)return
 if(!models[k])return notice(k+' · '+result)
 notice();display(k)
}
async function applyQuote(q){
 if(!q||q.key&&custom.has(q.key)||!(q.price>0)||!q.time)return false
 const k=q.key,prev=liveQuotes[k]
 liveQuotes[k]=q
 const f=feeds[k]
 if(f&&q.session==='regular'&&stocks[k]&&nyDate(q.time)===stocks[k][1].at(-1)[0]){
  const rows=stocks[k][1]
  if(rows.at(-1)[1]!==q.price||f.asOf!==q.time){
   rows.at(-1)[1]=q.price
   Object.assign(f,{asOf:q.time,checked:Date.now(),partial:true})
   recompute(k)
  }
 }
 return !prev||prev.price!==q.price||prev.time!==q.time
}
async function refreshQuote(k){
 if(custom.has(k)||document.hidden)return false
 try{
  return await applyQuote(await api('quote?q='+encodeURIComponent(k)))
 }catch{return false}
}
async function refreshQuotes(keys){
 const list=[...new Set(keys.filter(k=>!custom.has(k)&&models[k]))].slice(0,20)
 if(!list.length||document.hidden)return
 try{
  const data=await api('quotes?q='+encodeURIComponent(list.join(',')))
  let changed=false
  for(const item of data.items||[])if(await applyQuote(item))changed=true
  if(changed){drawWatch();screenRows();if(liveQuotes[symbol])render()}
 }catch{}
}
async function refreshCurrent(){
 if(range==='Live'&&liveQuotes[symbol])pushLiveTick('plot',liveQuotes[symbol].price,liveQuotes[symbol].time)
 const k=symbol
 if(custom.has(k))return
 const old=feeds[k]
 await update(k)
 await refreshQuote(k)
 if(k!==symbol||custom.has(k))return
 if(!old||old.asOf!==feeds[k]?.asOf||old.partial!==feeds[k]?.partial||old.rows.at(-1)[1]!==feeds[k]?.rows.at(-1)[1]||liveQuotes[k])render()

 const label=document.querySelector('.date span')
 if(label)label.parentElement.innerHTML=statusLabel(k)
 screenRows()
}
function resultsFor(list,term,tail){
 res.replaceChildren();firstMatch=list[0]?.key||'';lastSearch=term
 for(const item of list){
 const b=document.createElement('button')
 b.innerHTML='<b>'+item.key+'</b><small>'+item.name+(item.exchange?' · '+item.exchange:'')+'</small>'
 b.onclick=()=>choose(item.key);res.append(b)
 }
 if(tail){const p=document.createElement('p');p.textContent=tail;res.append(p)}
}
q.maxLength=80
q.onfocus=q.oninput=()=>{
 const term=q.value.trim(),key=term.toUpperCase(),id=++searchId
 clearTimeout(debounce);res.hidden=false;notice()
 const local=Object.keys(stocks).filter(k=>(k+' '+stocks[k][0]).toUpperCase().includes(key)).sort((a,b)=>Number(b===key)-Number(a===key)).slice(0,30).map(k=>({key:k,name:stocks[k][0],exchange:feeds[k]?.exchange}))
 resultsFor(local,term,term?'Searching exchanges…':'')
 if(!term)return
 debounce=setTimeout(async()=>{
 try{
 const matches=await api('search?q='+encodeURIComponent(term))
 if(id!==searchId)return
 const all=Array.from(new Map([...matches,...local].map(x=>[x.key,x])).values()).sort((a,b)=>Number(b.key===key)-Number(a.key===key))
 resultsFor(all,term,all.length?'':'No matches. Check the ticker or exchange suffix.')
 }catch{
 if(id===searchId)resultsFor(local,term,'Search unavailable. Enter an exact ticker and press Enter.')
 }
 },280)
}
function submitSearch(){
 const term=q.value.trim(),key=term.toUpperCase()
 if(valid(key)&&(models[key]||!firstMatch||key===firstMatch||term===key))choose(key)
 else if(firstMatch&&term===lastSearch)choose(firstMatch)
 else if(term)notice('Select a company from the search results.')
}
const universe=new Map(),scored=new Set(),starter=Object.keys(stocks)
let scanning=false,completed=0,total=0,skipped=0,latestDay='',lastScan='',problem='',missingLists=[],lastStarted=0
const nyDate=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'America/New_York'})
const clock=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
function rankedKeys(){
 const scope=$('scope').value||'market',market=!['loaded','favorites'].includes(scope)
 let keys=market?[...scored].filter(k=>!failed.has(k)&&!custom.has(k)&&(scope==='market'||universe.get(k)?.groups.includes(scope))):scope==='favorites'?favorites.filter(k=>models[k]):Object.keys(models)
 const count=keys.length
 if($('lift').checked)keys=keys.filter(k=>Math.round(models[k].prob*100)>Math.round(models[k].base*100))
 accuracyUniverse=keys
 keys=tableRows(keys,models,stocks,$('tableSearch').value,screenSort,descending)
 $('runEdit').textContent='+'+target+'% in '+days+' trading days'
 $('universe').textContent=market?count+' stocks'+(latestDay?' · '+date(latestDay):''):count+' loaded · Saved prices included'
 $('scanNow').disabled=scanning
 $('scanNow').textContent=scanning?'Scanning…':'Scan now'
 $('done').parentElement.hidden=!scanning
 $('done').style.width=(total?100*completed/total:0)+'%'
 const summary=scanning?completed+' / '+total:lastScan?'Updated '+lastScan:'Checking market lists…'
 const extra=missingLists.length?' · Missing '+missingLists.join(', ').replaceAll('_',' '):''
 const status=problem||(summary+extra+(skipped?' · '+skipped+' skipped':''))
 $('scanStatus').textContent=market?status:''
 return keys
}
$('scope').onchange=$('lift').onchange=()=>{pageNumber=1;screenRows()}
$('scanNow').onclick=()=>scan(true)
function mergePrice(item){
 const {k,price,time,partial}=item,f=feeds[k]
 if(k===symbol&&f&&Date.now()-f.checked<60000&&nyDate(f.asOf)===nyDate(time)&&!failed.has(k))return true
 if(!f||failed.has(k)||nyDate(f.asOf)!==nyDate(time)||Date.now()-f.full>3600000)return false
 if(time>=f.asOf&&(price!==f.rows.at(-1)[1]||time!==f.asOf||partial!==f.partial)){
  const rows=stocks[k][1]
  rows.at(-1)[1]=price
  Object.assign(f,{asOf:time,checked:Date.now(),partial})
  recompute(k)
 }
 return true
}
async function scan(force=false){
 if(scanning||document.hidden||(!force&&Date.now()-lastStarted<240000))return
 lastStarted=Date.now();scanning=true;problem='';screenRows()
 try{
  const data=await api('market')
  const newest=Math.max(...data.items.map(x=>x.time))
  if(!data.items.length||Date.now()-newest>5*86400000)throw Error('Stale lists')
  latestDay=nyDate(newest)
  missingLists=data.missing
  universe.clear();scored.clear()
  for(const item of data.items)if(valid(item.k))universe.set(item.k,item)
  completed=skipped=0;total=universe.size
  // Mix sources so early results include all three lists.
  const pools=['most_actives','day_gainers','day_losers'].map(group=>[...universe.values()].filter(item=>item.groups[0]===group))
  const queue=[]
  while(pools.some(pool=>pool.length))for(const pool of pools)if(pool.length)queue.push(pool.shift())
  let lastDraw=0
  async function next(){
   while(queue.length&&!document.hidden){
    const item=queue.shift(),k=item.k
    const eligible=!custom.has(k)&&nyDate(item.time)===latestDay
    let fetched=false
    if(eligible){
     if(!mergePrice(item)){fetched=true;await update(k)}
     if(!failed.has(k)&&feeds[k]&&nyDate(feeds[k].asOf)>=latestDay&&models[k]?.prob>=0&&!custom.has(k)){
      scored.add(k)
      if(k===symbol)render()
     }else skipped++
    }else skipped++
    completed++
    if(Date.now()-lastDraw>450){screenRows();drawWatch();lastDraw=Date.now()}
    if(fetched)await new Promise(done=>setTimeout(done,270))
   }
  }
  await Promise.all([next(),next(),next()])
  if(queue.length){problem='Scan paused · Resumes when visible';lastStarted=0}
  else lastScan=clock(Date.now())
 }catch{
  problem='Market lists unavailable · '+(lastScan?'Showing results from '+lastScan:'Retry or select All loaded')
  lastStarted=0
 }finally{
  scanning=false;screenRows();drawWatch()
  if(!document.hidden&&problem.startsWith('Scan paused'))setTimeout(()=>scan(true),100)
 }
}
async function refreshSaved(){
 for(const k of new Set([...favorites,...starter])){
  if(document.hidden)break
  if(k===symbol||custom.has(k)||Date.now()-(feeds[k]?.checked||0)<240000||pending.has(k))continue
  await update(k);drawWatch();screenRows()
  await new Promise(done=>setTimeout(done,650))
 }
}
calculate()
new ResizeObserver(chart).observe($('plot'))
refreshCurrent().then(scan)
setInterval(()=>{if(!document.hidden)refreshCurrent()},60000)
setInterval(()=>{if(!document.hidden&&!$('livePage').hidden){refreshQuote(symbol).then(changed=>{if(changed){render();screenRows();if(range==='Live'&&liveQuotes[symbol])pushLiveTick('plot',liveQuotes[symbol].price,liveQuotes[symbol].time)}})}},3000)
setInterval(()=>{if(!document.hidden&&!$('livePage').hidden)refreshQuotes([...favorites,symbol])},15000)
setInterval(scan,300000)
setInterval(refreshSaved,300000)
if(typeof window!=='undefined')refreshSaved()
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshCurrent();scan();refreshSaved()}})
