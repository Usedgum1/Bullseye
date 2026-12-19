let selection=0,searchId=0,debounce,firstMatch='',lastSearch=''
const valid=k=>/^[A-Z0-9][A-Z0-9.-]{0,24}$/.test(k)
function notice(message=''){$('notice').textContent=message;$('notice').hidden=!message}
function rowStamp(k){
 const label=custom.has(k)?'CSV':failed.has(k)?'Saved':!feeds[k]?'Snapshot':feeds[k].partial?'Intraday':'Close'
 return label+' · '+date(stocks[k][1].at(-1)[0],{month:'short',day:'numeric'})
}
function statusLabel(k){
 const f=feeds[k]
 if(custom.has(k))return rowStamp(k)
 const info=f?(f.partial?'Provisional':'Last quote')+' · '+new Date(f.asOf).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})+'<br>'+f.exchange+' · May be delayed':rowStamp(k)
 return '<span>'+info+(failed.has(k)?'<br>Refresh failed · Saved prices':!f?' · Checking…':'')+'</span><button aria-label="Refresh quote" title="Refresh quote" onclick="refreshCurrent()">↻</button>'
}
async function api(path){
 const response=await fetch('/api/'+path,{cache:'no-store',signal:AbortSignal.timeout(14000)})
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
 if(models[k]){notice();display(k)}else notice('Loading '+k+' prices…')
 const result=await update(k)
 if(id!==selection)return
 if(!models[k])return notice(k+' · '+result)
 notice();display(k)
}
async function refreshCurrent(){
 const k=symbol
 if(custom.has(k))return
 const old=feeds[k]
 await update(k)
 if(k!==symbol||custom.has(k))return
 if(!old||old.asOf!==feeds[k]?.asOf||old.partial!==feeds[k]?.partial||old.rows.at(-1)[1]!==feeds[k]?.rows.at(-1)[1])render()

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
 keys.sort((a,b)=>{
  const x=models[a].prob,y=models[b].prob
  return x<0||y<0?y-x:(y-x)*(descending?1:-1)||a.localeCompare(b)
 })
 $('runEdit').textContent='+'+target+'% in '+days+' trading days'
 $('universe').textContent=market?count+' scored · '+total+' unique US movers'+(latestDay?' · '+date(latestDay):''):count+' loaded · Includes saved prices'
 $('scanNow').disabled=scanning
 $('scanNow').textContent=scanning?'Scanning…':'Scan now'
 $('done').style.width=(total?100*completed/total:0)+'%'
 const summary=scanning?'Scanning '+completed+' of '+total:lastScan?'Scanned '+lastScan+' · Updates every 5 min':'Checking market lists…'
 const extra=missingLists.length?' · Missing '+missingLists.join(', ').replaceAll('_',' '):''
 const status=problem||(summary+extra+(skipped?' · '+skipped+' skipped':''))
 $('scanStatus').textContent=status+(!keys.length&&!scanning&&(lastScan||problem)?' · No matches':$('lift').checked?' · '+keys.length+(keys.length===1?' match':' matches'):'')
 $('more').hidden=keys.length<=visibleRows
 $('more').textContent='Show '+Math.min(20,Math.max(0,keys.length-visibleRows))+' more'
 return keys
}
$('jump').onclick=()=>$('screen').scrollIntoView({block:'start'})
$('scope').onchange=$('lift').onchange=()=>{visibleRows=10;screenRows()}
$('more').onclick=()=>{visibleRows+=20;screenRows()}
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
setInterval(scan,300000)
setInterval(refreshSaved,300000)
if(typeof window!=='undefined')refreshSaved()
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshCurrent();scan();refreshSaved()}})
