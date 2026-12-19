// Historical replay uses a separate archive and never consults the live mover lists.
const originalTickers='NVDA AAPL MSFT TSLA AMZN GOOGL META AMD AVGO NFLX PLTR JPM COST WMT DIS INTC ORCL CRM'.split(' ')
function expandArchive(a){
 for(const series of Object.values(a.prices)){
  let value=0
  for(let i=0;i<series.length;i++)if(series[i]!==null)series[i]=(value+=series[i])/10000
 }
 return a
}
function priorSession(dates,d){return dates.findLastIndex(x=>x<=d)}
function rankPast(a,i,pool,n,gain,downside=null){
 const asOf=a.dates[i],members=a.changes[Object.keys(a.changes).filter(x=>x<=asOf).sort().at(-1)]
 const active=a.active[i],moves=members.filter(k=>a.prices[k]?.[i]>0&&a.prices[k][i-1]>0)
  .map(k=>[k,a.prices[k][i]/a.prices[k][i-1]-1]).sort((x,y)=>y[1]-x[1])
 const gainers=moves.filter(x=>x[1]>0).slice(0,100).map(x=>x[0])
 const losers=moves.filter(x=>x[1]<0).slice(-100).map(x=>x[0])
 const keys={all:members,active,gainers,losers,original:originalTickers,movers:[...new Set([...active,...gainers,...losers])]}[pool]
 const ranked=[]
 for(const k of keys){
  const p=a.prices[k]?.slice(0,i+1)
  if(!p||!p[i]||p.length<Math.max(250,n+110))continue
  const start=p.lastIndexOf(null)+1
  if(p.length-start<Math.max(250,n+110))continue
  const hist=prepare(p.slice(start).map(v=>[null,v]))
  const result=estimate(hist,hist.p.length-1,n,gain,downside)
  ranked.push({k,entry:p[i],...result})
 }
 ranked.sort((x,y)=>y.prob-x.prob||x.k.localeCompare(y.k))
 return {ranked,i,n,gain,universe:keys.length,coverage:moves.length,members:members.length}
}
function scorePast(a,run){
 const {ranked,i,n,gain}=run
 return ranked.map(r=>{
  const closes=a.prices[r.k].slice(i+1,i+1+n)
  if(closes.length!==n||closes.includes(null))return {...r,pending:true}
  const hit=closes.findIndex(v=>v>=r.entry*(1+gain/100))
  const returns=closes.map(v=>100*(v/r.entry-1))
  return {...r,hit:+(hit>=0),first:hit>=0?a.dates[i+hit+1]:null,peak:Math.max(...returns),low:Math.min(...returns),end:returns.at(-1)}
 })
}
function accuracy(rows){
 const tested=rows.filter(r=>!r.pending)
 if(!tested.length)return null
 const brier=k=>mean(tested.map(r=>(r[k]-r.hit)**2))
 return {count:tested.length,hits:tested.reduce((s,r)=>s+r.hit,0),expected:mean(tested.map(r=>r.prob)),brier:brier('prob'),base:brier('base')}
}
let archive,fetching,run,results,limit=10
const tmOptions=(a,label)=>a.map(x=>'<option value="'+x+'">'+label(x)+'</option>').join('')
$('goal').innerHTML=tmOptions([2,3,5,7,10,15,20],v=>'+'+v+'%')
$('horizon').innerHTML=tmOptions([5,10,15,20,30],v=>v+' trading days')+'<option value="date">Through date</option>'
$('goal').value=5;$('horizon').value=10
async function loadReplay(){
 if(fetching||archive)return
 fetching=true
 try{
  const r=await fetch('/history.json')
  if(!r.ok)throw Error()
  archive=expandArchive(await r.json())
  $('asOf').min=archive.dates[249];$('asOf').max=$('until').max=archive.dates.at(-1)
  $('runReplay').disabled=false;resetReplay();if(!$('firstView').hidden)enableFirst()
 }catch{
  $('tmNote').innerHTML='History could not load. <button onclick="loadReplay()">Retry</button>'
 }finally{fetching=false}
}
function timePage(on){
 $('preferences').hidden=true;$('preferencesTab').classList.remove('active')
 $('livePage').hidden=on;$('machine').hidden=!on
 document.body.classList.toggle('inTime',on)
 $('overview').classList.toggle('active',!on);$('timeTab').classList.toggle('active',on)
 $('results').hidden=true
 if(on)loadReplay()
 window.scrollTo(0,0)
}
$('timeTab').onclick=()=>timePage(true)
$('overview').onclick=()=>timePage(false)
$('jump').onclick=()=>{timePage(false);$('screen').scrollIntoView({block:'start'})}
$('rules').onclick=()=>show('How replay works','<p>Each replay uses the latest session on or before your chosen date. Rankings use only closes through that session. A run requires at least one subsequent close at or above the target.</p><p>Movers combine up to 100 most active stocks by share volume, 100 biggest gainers and 100 biggest decliners from that day’s S&amp;P 500 membership. The original 18 are a fixed comparison group. Neither recreates the exact Yahoo market-wide list.</p><p>Each stock needs at least 250 consecutive closes, or the window length plus 110 if greater. Missing or incomplete outcomes are excluded from accuracy calculations. Forecasts are retrospective, using currently available historical data.</p><p>The score is the mean squared difference between probabilities and outcomes (Brier score). Lower is better. The benchmark uses historical hit rates at the same horizon. Longer windows are experimental.</p>')
function resetReplay(){
 const through=$('horizon').value==='date'
 $('untilBox').hidden=!through;$('until').disabled=!through;$('until').required=through
 run=results=null;limit=10
 if(!archive)return
 $('tmNote').textContent='Available '+date(archive.dates[249])+' – '+date(archive.dates.at(-1))+' · Non-trading dates use the preceding close.'
 $('replayBody').innerHTML='<article class="tmEmpty"><svg viewBox="0 0 76 52" fill="none" stroke="#ae9bff" stroke-width="3" stroke-linecap="round"><path d="M13 18a21 21 0 1 1 1 20M13 7v12h12M34 13v14l10 5"/><path d="M4 28h14M8 36h9" opacity=".6"/></svg><h2>Ready to replay</h2><p>Run the screener to lock in the rankings. Future prices stay hidden until you reveal the results.</p></article>'
}
$('replayForm').oninput=resetReplay
$('replayForm').onsubmit=async e=>{
 e.preventDefault()
 if(!archive)return
 const i=priorSession(archive.dates,$('asOf').value),pool=$('pool').value
 const n=$('horizon').value==='date'?priorSession(archive.dates,$('until').value)-i:+$('horizon').value
 if(i<249||n<1||n>252){$('tmNote').textContent='Choose an end date between 1 and 252 trading sessions after the starting close.';return}
 $('runReplay').disabled=true;$('tmNote').textContent='Calculating forecasts…'
 const gain=+$('goal').value
 try{
  run=rankPast(archive,i,pool,n,gain)
  run.pool=pool;results=null;limit=10
  $('tmNote').textContent=(pool==='original'?'Fixed comparison group':run.coverage+' of '+run.members+' index listings with price data')+' · '+run.ranked.length+' of '+run.universe+' candidates ranked · '+(run.universe-run.ranked.length)+' skipped for missing history.'
  renderReplay()
 }finally{$('runReplay').disabled=false}
}
const onePct=x=>(100*x).toFixed(1)+'%'
const signed=x=>'<span class="'+(x>=0?'gain':'loss')+'">'+(x>=0?'+':'')+x.toFixed(2)+'%</span>'
function renderReplay(){
 const {i,n,gain,ranked}=run,rows=results||ranked,deadline=archive.dates[i+n]
 const selected=rows.slice(0,limit),metrics=results&&accuracy(selected)
 const title=results?'Results':'Locked predictions'
 const count=selected.length
 let html='<article class="tmResults"><div class="tmBar"><div><h2>'+title+' · '+date(archive.dates[i])+'</h2><p>+'+gain+'% within '+n+' trading days'+(deadline?' · Through '+date(deadline):' · Window still open')+'</p></div><div class="actions"><select aria-label="Rank cutoff" id="cutoff">'+tmOptions([5,10,25,50,100,10000],v=>v===10000?'All ranked':'Top '+v)+'</select>'
 if(deadline&&rows.length)html+='<button class="link" id="reveal">'+(results?'Hide outcomes':'Reveal outcomes')+'</button>'
 html+='</div></div>'
 if(!rows.length)html+='<p class="tmMessage">Insufficient history. Try a later date or a shorter forecast window.</p>'
 else if(!deadline) html+='<p class="tmMessage">Only '+(archive.dates.length-1-i)+' of '+n+' sessions are in the archive. Choose an earlier date to measure accuracy.</p>'
 else if(metrics){
  const {hits,count:tested,expected,brier,base}=metrics
  html+='<div class="tmMetrics">'+[['Target hits',hits+' / '+tested],['Hit rate',onePct(hits/tested)],['Mean forecast',onePct(expected)],['Model Brier',brier.toFixed(4)],['Historical Brier',base.toFixed(4)]].map(([name,v])=>'<div><small>'+name+'</small><b>'+v+'</b></div>').join('')+'</div><p class="tmMessage">'+(Math.abs(brier-base)<.00005?'The scores were effectively tied.':brier<base?'The model beat the historical rate for this group.':'The historical rate was more accurate for this group.')+' Lower Brier scores are better. '+(tested<count?(count-tested)+' incomplete outcomes excluded.':'')+'</p>'
 }else if(results)html+='<p class="tmMessage">No complete outcomes for this group.</p>'
 if(rows.length){
 html+='<div class="scroll"><table><thead><tr><th>Stock</th><th>Entry</th><th>Forecast</th>'+(results?'<th>First hit</th><th>Peak</th><th>Low</th><th>End return</th>':'<th>Similar periods</th><th>Monte Carlo</th><th>Historical rate</th>')+'</tr></thead><tbody>'
 html+=selected.map((r,j)=>'<tr><td><div class="identity"><span class="rank">'+(j+1)+'</span>'+r.k+'<small>'+archive.names[r.k]+'</small></div></td><td>$'+r.entry.toFixed(2)+'</td><td><b>'+runLabel(r.prob)+'</b></td>'+(results?(r.pending?'<td colspan="4">Incomplete</td>':'<td>'+(r.hit?'<span class="gain">'+date(r.first,{month:'short',day:'numeric'})+'</span>':'Miss')+'</td><td>'+signed(r.peak)+'</td><td>'+signed(r.low)+'</td><td>'+signed(r.end)+'</td>'):'<td>'+onePct(r.near)+'</td><td>'+onePct(r.sim)+'</td><td>'+onePct(r.base)+'</td>')+'</tr>').join('')
 html+='</tbody></table></div>'
 }
 $('replayBody').innerHTML=html+'</article>'
 $('cutoff').value=limit
 $('cutoff').onchange=e=>{limit=+e.target.value;renderReplay()}
 if($('reveal'))$('reveal').onclick=()=>{results=results?null:scorePast(archive,run);renderReplay()}
}
