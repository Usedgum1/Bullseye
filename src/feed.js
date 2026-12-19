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
 const local=Object.keys(stocks).filter(k=>(k+' '+stocks[k][0]).toUpperCase().includes(key)).sort((a,b)=>Number(b===key)-Number(a===key)).map(k=>({key:k,name:stocks[k][0]}))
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
let scanning=false
async function scan(){
 if(scanning||document.hidden)return
 scanning=true
 try{
 const keys=[...new Set([...favorites,...Object.keys(stocks)])].filter(k=>k!==symbol&&!custom.has(k)&&Date.now()-(feeds[k]?.checked||0)>240000)
 for(const k of keys){
 if(document.hidden)break
 await update(k)
 if(k!==symbol){drawWatch();screenRows()}
 await new Promise(done=>setTimeout(done,600))
 }
 }finally{scanning=false}
}
calculate()
new ResizeObserver(chart).observe($('plot'))
refreshCurrent().then(scan)
setInterval(()=>{if(!document.hidden)refreshCurrent()},60000)
setInterval(scan,300000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshCurrent();scan()}})
