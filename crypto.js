const cryptoKey='BTC-USD'
let cryptoDays=10,cryptoTarget=5,cryptoRange='Live',cryptoHidden=new Set()
let cryptoFeed=null,cryptoFailed=false,cryptoModel=null,cryptoReplay=null,cryptoDayChart=null,cryptoLive=null
const cryptoMoney=x=>'$'+Number(x).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const cryptoRows=()=>cryptoCoins[cryptoKey][1]
const cryptoName=()=>cryptoCoins[cryptoKey][0]
const cryptoLast=()=>cryptoRows().length-1-Number(!!cryptoFeed?.partial)
function cryptoNotice(message=''){
 const el=$('cryptoNotice')
 el.textContent=message;el.hidden=!message
}
function showAppPage(page){
 const pages={stocks:'livePage',crypto:'cryptoPage',dividends:'dividendsPage',settings:'preferences',machine:'machine',cryptoMachine:'cryptoMachine'}
 const panel=$(pages[page])
 const entering=panel.hidden
 for(const id of Object.values(pages))$(id).hidden=id!==pages[page]
 if(entering)revealPanel(panel)
 document.body.classList.toggle('inTime',page==='settings'||page==='machine'||page==='cryptoMachine')
 document.body.classList.toggle('inCrypto',page==='crypto'||page==='cryptoMachine')
 document.body.classList.toggle('inDividends',page==='dividends')
 $('overview').classList.toggle('active',page==='stocks')
 $('cryptoTab').classList.toggle('active',page==='crypto')
 $('dividendsTab').classList.toggle('active',page==='dividends')
 const research=page==='machine'||page==='cryptoMachine'
 $('preferencesTab').classList.toggle('active',page==='settings')
 $('researchTab').classList.toggle('active',research)
 $('researchNav').hidden=!research
 $('timeTab').setAttribute('aria-pressed',page==='machine')
 $('cryptoTimeTab').setAttribute('aria-pressed',page==='cryptoMachine')
 for(const button of document.querySelectorAll('nav>button:not(#upload)')){
  if(button.classList.contains('active'))button.setAttribute('aria-current','page')
  else button.removeAttribute('aria-current')
 }

 $('results').hidden=true
 if(page==='machine')loadReplay()
 if(page==='crypto'){renderCrypto();refreshCrypto();refreshCryptoQuote();if(cryptoShort())loadCryptoMinutes().then(()=>{recomputeFive();renderCrypto()})}
 if(page==='dividends')loadDividends()
 if(page==='cryptoMachine')loadCryptoReplay()
 window.scrollTo(0,0)
}
function cryptoChange(p,full=false){
 if(p.length<2)return ''
 const v=p.at(-1),d=v-p.at(-2),sign=d>=0?'+':'−'
 return '<span class="'+(d>0?'gain':d<0?'loss':'flat')+'">'+(full?sign+cryptoMoney(Math.abs(d))+' (':'')+sign+Math.abs(d/p.at(-2)*100).toFixed(2)+'%'+(full?')':'')+'</span>'
}
function cryptoStatus(){
 if(cryptoLive){
  const when=new Date(cryptoLive.time).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZone:'UTC',timeZoneName:'short'})
  const age=Math.max(0,Math.round((Date.now()-cryptoLive.time)/1000))
  return '<span>'+(cryptoLive.live?'Live':'Last trade')+' · '+(age<60?age+'s ago':Math.round(age/60)+'m ago')+' · '+cryptoLive.source+'<br>'+when+(cryptoFailed?'<br>History refresh failed · Saved prices':'')+'</span><button aria-label="Refresh quote" title="Refresh quote" onclick="refreshCrypto(true)">↻</button>'
 }
 if(cryptoFeed){
  const when=new Date(cryptoFeed.asOf).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'UTC',timeZoneName:'short'})
  return '<span>'+(cryptoFeed.partial?'Provisional UTC day · ':'')+when+'<br>Yahoo Finance'+(cryptoFailed?'<br>Refresh failed · Saved prices':'')+'</span><button aria-label="Refresh quote" title="Refresh quote" onclick="refreshCrypto(true)">↻</button>'
 }
 return '<span>Snapshot · '+date(cryptoRows().at(-1)[0],{month:'short',day:'numeric'})+(cryptoFailed?' · Refresh failed':' · Checking…')+'</span><button aria-label="Refresh quote" title="Refresh quote" onclick="refreshCrypto(true)">↻</button>'
}
function applyCryptoLive(price){
 const rows=cryptoRows()
 if(!(price>0)||!rows.length)return
 rows.at(-1)[1]=price
}
function recomputeCrypto(){
 const rows=cryptoRows(),m=prepare(rows),last=cryptoLast()
 const same=cryptoModel&&cryptoModel.last===last&&cryptoModel.horizon===cryptoDays&&cryptoModel.gain===cryptoTarget&&m.p.every((p,i)=>i>last||p===cryptoModel.p[i])
 cryptoModel={...m,...(m.p.length>=250?estimate(m,last,cryptoDays,cryptoTarget):{prob:-1}),rsi:wilderRSI(m.p).at(-1),last,horizon:cryptoDays,gain:cryptoTarget,accuracy:same?cryptoModel.accuracy:undefined}
}
function updateCryptoGauge(){
 if(cryptoShort())return updateFiveGauge()
 $('cryptoPredTitle').textContent='Run probability'
 $('cryptoScenario').hidden=false
 $('cryptoFiveNote').hidden=true
 paintCryptoHorizon()
 const {p,prob,near,sim,base}=cryptoModel,missing=prob<0
 if($('cryptoShort').hidden===missing){
  $('cryptoShort').hidden=!missing
  for(const id of ['cryptoScenario','cryptoGauge','cryptoStats','cryptoBacktest'])$(id).toggleAttribute('hidden',missing)
 }
 if(missing){$('cryptoShort').textContent='Forecasts need 250 daily prices. Bitcoin has '+p.length+'.';return}
 const band=runHealth(prob),arc=$('cryptoArc'),dash=prob*100+' 100'
 if(arc.getAttribute('stroke-dasharray')!==dash)arc.setAttribute('stroke-dasharray',dash)
 if(!$('cryptoGauge').classList.contains(band))$('cryptoGauge').setAttribute('class','gauge '+band)
 const values={cryptoValue:pct(prob),cryptoBand:{runHigh:'High',runMid:'Mid',runLow:'Low'}[band],cryptoNear:pct(near),cryptoSim:pct(sim),cryptoBase:pct(base)}
 for(const [id,value] of Object.entries(values))if($(id).textContent!==value)$(id).textContent=value
}
function cryptoWindows(){
 const tests=[],last=cryptoLast()
 for(const step of forecastWindows(cryptoModel,last,cryptoDays,cryptoTarget))tests.push(step)
 return tests
}
function paintCryptoAccuracy(tests){
 const {correct,total,rate,calls}=summarizeAccuracy(tests)
 $('cryptoWins').textContent=rate===null?'—':correct+'/'+total
 $('cryptoWinCount').textContent=total?pct(rate)+' correct'+(calls===0?' · No runs predicted':calls===total?' · Run predicted every time':''):'No completed windows'
}
function refreshCryptoAccuracy(){
 if(cryptoShort())return refreshFiveAccuracy()
 if(!cryptoModel||cryptoModel.prob<0){cryptoReplay=null;return}
 const tests=cryptoWindows()
 cryptoReplay={tests,last:cryptoLast()}
 paintCryptoAccuracy(tests)
}
function cryptoBacktest(){
 if(cryptoShort())return fiveBacktest()
 if(!cryptoModel||cryptoModel.p.length<250)return show('Bitcoin backtest','<p>At least 250 daily prices are required.</p>')
 refreshCryptoAccuracy()
 const {tests,last}=cryptoReplay,rows=cryptoRows()
 if(!tests.length)return show('Bitcoin backtest','<p>No completed forecast windows.</p>')
 const {correct,total,rate,calls,hits,majority,advantage}=summarizeAccuracy(tests)
 const score=k=>mean(tests.map(t=>(t[k]-t.hit)**2))
 show('Bitcoin backtest','<p>+'+cryptoTarget+'% within '+cryptoDays+' days · '+tests.length+' non-overlapping forecasts from '+date(rows[tests.at(-1).i][0])+' through '+date(rows[last][0])+'.</p><p>Bitcoin trades every day, including weekends. A win is a correct hit call or a correct miss call at the 50% cutoff.</p>'+[['Wins',correct+'/'+total+' · '+pct(rate)],['Hit-call wins',calls?hits+' of '+calls:'No hit calls'],['Miss-call wins',calls<total?(correct-hits)+' of '+(total-calls):'No miss calls'],['Most common outcome',pct(majority/total)+' · '+majority+'/'+total],['Model advantage',advantageText(advantage)],['Runs observed',tests.reduce((a,t)=>a+t.hit,0)+' of '+tests.length],['Average estimate',pct(mean(tests.map(t=>t.prob)))],['Observed rate',pct(mean(tests.map(t=>t.hit)))],['Model Brier score',score('prob').toFixed(4)],['Historical rate Brier score',score('base').toFixed(4)]].map(([k,v])=>'<div class="metric">'+k+'<b>'+v+'</b></div>').join('')+'<p>Lower scores mean smaller probability errors. '+(score('prob')<score('base')?'The model had lower error.':'The model did not beat the historical rate.')+' Results cover up to two years of daily closes and may change with the period or settings. The stock downside model is not used for Bitcoin.</p>')
}
function loadCryptoSession(){
 if(cryptoDayChart?.loading||Date.now()-(cryptoDayChart?.checked||0)<10000)return
 cryptoDayChart=cryptoDayChart||{}
 cryptoDayChart.loading=true
 api('intraday?q='+cryptoKey).then(data=>{
  if(data.key!==cryptoKey||!data.rows?.length)throw Error()
  cryptoDayChart.data=data;cryptoDayChart.failed=false
 }).catch(()=>{cryptoDayChart.failed=true}).finally(()=>{
  cryptoDayChart.checked=Date.now();cryptoDayChart.loading=false
  if(cryptoRange==='1D'&&!$('cryptoPage').hidden)cryptoChart()
 })
}
function cryptoChart(){
 const el=$('cryptoPlot'),W=el.clientWidth,H=el.clientHeight,w=W-59,h=H-38
 if(W<40||H<40)return
 const panel=$('cryptoRsi');panel.onpointermove=panel.onpointerleave=null
 if(cryptoRange!=='Live')panel.replaceChildren()
 $('cryptoPeriod').innerHTML=['Live','1M','3M','6M','1Y','5Y'].map(t=>'<button class="'+(t===cryptoRange?'active':'')+'" onclick="cryptoRange=\''+t+'\';cryptoChart()">'+t+'</button>').join('')
 if(cryptoRange==='Live'){
  cryptoHidden.clear()
  $('cryptoLegend').innerHTML='<small>1-minute chart · <span class="chartHint">Hover for details</span></small>'
  if(!liveViews.cryptoPlot||!liveViews.cryptoPlot.rows.length)panel.replaceChildren()
  loadLiveChart('cryptoPlot',cryptoKey).then(()=>{
   if(cryptoRange==='Live'&&cryptoLive)pushLiveTick('cryptoPlot',cryptoLive.price,cryptoLive.time)
   if(cryptoRange==='Live'&&liveViews.cryptoPlot)drawLiveRsi(liveViews.cryptoPlot)
  })
  return
 }
 stopLiveChart('cryptoPlot')
 const intraday=false
 function empty(message){el.textContent=message;el.onpointermove=el.onpointerleave=null;$('cryptoLegend').replaceChildren()}
 let p=cryptoModel.p,n=Math.min(p.length,{'1M':30,'3M':90,'6M':180,'1Y':365,'5Y':1830}[cryptoRange])
 let rows=cryptoRows().slice(-n),clockTime,caption=''
 const names=intraday?['Price','SMA 20','SMA 50']:labels
 if(intraday){
  loadCryptoSession()
  const data=cryptoDayChart?.data
  if(!data)return empty(cryptoDayChart?.failed?'Intraday prices unavailable.':'Loading intraday prices…')
  rows=data.rows.slice(data.start)
  p=data.rows.map(r=>r[1]);n=rows.length
  const fmt=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:data.zone})
  clockTime=t=>fmt.format(new Date(t))
  caption='<small>'+date(data.session,{month:'short',day:'numeric'})+' · 5m · UTC'+(cryptoDayChart.failed?' · Cached':'')+'</small>'
 }
 if(n<2)return empty(intraday?'Waiting for the next five-minute price.':'Waiting for another daily close.')
 const a=p.slice(-n)
 const series=[a,...[20,50].map(len=>a.map((_,j)=>{const end=p.length-n+j+1;return end<len?null:mean(p.slice(end-len,end))}))]
 const vals=series.filter((_,i)=>!cryptoHidden.has(i)).flat().filter(v=>v!=null),min=Math.min(...vals),max=Math.max(...vals),span=max-min||max*.02,lo=min-span*.07,hi=max+span*.07
 const fraction=i=>intraday?(rows[i][0]-rows[0][0])/(rows.at(-1)[0]-rows[0][0]):i/(n-1)
 const x=i=>4+fraction(i)*(w-4),y=v=>6+(hi-v)/(hi-lo)*h
 $('cryptoLegend').innerHTML=names.map((l,i)=>'<button '+(i?'':'disabled ')+'style="opacity:'+(cryptoHidden.has(i)?.45:1)+'" onclick="toggleCrypto('+i+')" aria-pressed="'+!cryptoHidden.has(i)+'"><i style="background:'+colors[i]+'"></i>'+l+'</button>').join('')+caption
 let s='<svg width="100%" height="100%" font-size="12" fill="#abb2c7"><defs><linearGradient id="cryptoFade" x2="0" y2="1"><stop stop-color="#8664ff" stop-opacity=".36"/><stop offset="100%" stop-color="#8664ff" stop-opacity=".015"/></linearGradient></defs>'
 for(let i=0;i<=5;i++){
  const v=hi-(hi-lo)*i/5,Y=y(v)
  s+='<path stroke="#303440" stroke-dasharray="4 4" d="M4 '+Y+'H'+w+'"/><text x="'+(W-1)+'" text-anchor="end" y="'+(Y+4)+'">'+v.toFixed(span<10?2:0)+'</text>'
 }
 const ticks=Math.min(n-1,W<480?3:5)
 for(let i=0;i<=ticks;i++){
  const j=Math.round((n-1)*i/ticks)
  s+='<text x="'+x(j)+'" y="'+(H-4)+'" text-anchor="'+(!i?'start':i===ticks?'end':'middle')+'">'+(intraday?clockTime(rows[j][0]):date(rows[j][0],cryptoRange==='5Y'?{month:'short',year:'2-digit'}:{month:'short',day:'numeric'}))+'</text>'
 }
 series.forEach((b,i)=>{if(cryptoHidden.has(i))return
  const d=line(b,x,y)
  if(!i)s+='<path d="'+d+'V'+(h+6)+'H4Z" fill="url(#cryptoFade)"/>'
  s+='<path d="'+d+'" fill="none" stroke="'+colors[i]+'" stroke-width="'+(i?1.8:2.5)+'" stroke-linejoin="round"/>'
 })
 el.innerHTML=s+'<circle class="'+(p.at(-1)>p.at(-2)?'rise':p.at(-1)<p.at(-2)?'fall':'flat')+'" cx="'+w+'" cy="'+y(a.at(-1))+'" r="5" stroke="white" stroke-width="2" fill="#9784ff"/><path id="cryptoCursor" stroke="#8696af" stroke-dasharray="4 3"/></svg><div hidden id="cryptoTip"></div>'
 const rsi=wilderRSI(p).slice(-n),ry=v=>84-.8*v
 const valueAt=j=>rsi[j]==null?'—':rsi[j].toFixed(1)
 panel.innerHTML='<div title="Wilder RSI · 14 periods">RSI (14) <b id="cryptoRsiValue">'+valueAt(n-1)+'</b></div>'+(p.length<15?'Requires 15 prices':'<svg width="100%" height="88" fill="#abb2c7" font-size="12"><rect x="4" y="28" width="'+Math.max(0,w-4)+'" height="32" fill="#9682ff12"/>'+[70,30].map(v=>'<path stroke="#626079" stroke-dasharray="4 4" d="M4 '+ry(v)+'H'+w+'"/><text x="'+(W-1)+'" y="'+(ry(v)+4)+'" text-anchor="end">'+v+'</text>').join('')+'<path stroke="#bb9aff" fill="none" stroke-width="1.8" d="'+line(rsi,x,ry)+'"/><circle cx="'+w+'" cy="'+ry(rsi.at(-1))+'" r="3" fill="#bb9aff"/><path id="cryptoRsiCursor" stroke="#8696af" stroke-dasharray="4 3"/></svg>')
 panel.onpointermove=el.onpointermove=e=>{
  let j=Math.max(0,Math.min(n-1,Math.round((e.clientX-el.getBoundingClientRect().left-4)/(w-4)*(n-1)))),t=$('cryptoTip')
  if(intraday){const pos=e.clientX-el.getBoundingClientRect().left;j=rows.reduce((best,_,i)=>Math.abs(x(i)-pos)<Math.abs(x(best)-pos)?i:best,0)}
  $('cryptoRsiValue').textContent=valueAt(j);$('cryptoRsiCursor')?.setAttribute('d','M'+x(j)+' 4v80')
  t.hidden=false;t.innerHTML=(intraday?clockTime(rows[j][0]):date(rows[j][0]))+'<br>RSI (14) '+valueAt(j)+series.map((b,i)=>cryptoHidden.has(i)||!b[j]?'':'<br>'+names[i]+' '+cryptoMoney(b[j])).join('')
  t.style.left=Math.max(0,Math.min(el.clientWidth-t.offsetWidth,x(j)>W/2?x(j)-t.offsetWidth-10:x(j)+10))+'px';$('cryptoCursor').setAttribute('d','M'+x(j)+' 6v'+h)
 }
 panel.onpointerleave=el.onpointerleave=()=>{$('cryptoRsiValue').textContent=valueAt(n-1);$('cryptoRsiCursor')?.removeAttribute('d');$('cryptoTip').hidden=true;$('cryptoCursor').removeAttribute('d')}
}
function toggleCrypto(i){if(!i)return;cryptoHidden.has(i)?cryptoHidden.delete(i):cryptoHidden.add(i);cryptoChart()}
function renderCrypto(){
 if(!cryptoModel)recomputeCrypto()
 const p=cryptoModel.p
 const shown=cryptoLive?.price||p.at(-1)
 $('cryptoQuote').innerHTML='<span class="logo bitcoinLogo">₿</span><div><h1>Bitcoin</h1><small>'+cryptoName()+' · BTC-USD</small></div><div class="price">'+cryptoMoney(shown)+cryptoChange(p,true)+'<small>1D</small></div><small class="date"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>'+cryptoStatus()+'</small>'
 updateCryptoGauge()
 const short=cryptoShort()
 const forecast=short?cryptoFive:cryptoModel
 quickRead('cryptoQuick',short?cryptoWindowMin+' min · At or above open':'Chance of +'+cryptoTarget+'% in '+cryptoDays+' days',forecast?.prob)
 priceFeedback('cryptoQuote',cryptoKey,shown)
 refreshCryptoAccuracy()
 cryptoChart()
}
async function refreshCrypto(force=false){
 if(document.hidden)return
 if(!force&&cryptoFeed&&Date.now()-cryptoFeed.checked<50000)return
 try{
  const prev=cryptoFeed,recent=prev&&Date.now()-prev.full<3600000
  let fresh=await api('prices?q='+cryptoKey+(recent?'&recent=1':''))
  if(!fresh.rows?.length||fresh.key!==cryptoKey||fresh.asOf<(prev?.asOf||0))throw Error('Could not verify prices.')
  if(recent){
   const old=cryptoRows()
   if(old.at(-1)[0]<fresh.rows[0][0])fresh=await api('prices?q='+cryptoKey)
   else fresh.rows=old.filter(r=>r[0]<fresh.rows[0][0]).concat(fresh.rows).slice(-1830)
  }
  cryptoFeed={...fresh,full:recent?prev.full:Date.now(),checked:Date.now()}
  cryptoCoins[cryptoKey]=[fresh.name,fresh.rows]
  if(cryptoLive?.price)applyCryptoLive(cryptoLive.price)
  cryptoFailed=false
  recomputeCrypto()
  if(!$('cryptoPage').hidden)renderCrypto()
  if(!$('cryptoMachine').hidden)loadCryptoReplay()
  cryptoNotice()
 }catch(e){
  cryptoFailed=true
  if(!$('cryptoPage').hidden){cryptoNotice('Bitcoin prices unavailable. Showing saved history.');renderCrypto()}
 }
}
$('cryptoScenario').innerHTML='<select aria-label="Timeframe"><option value="5m">5 min</option><option value="15m">15 min</option>'+[5,10,15,20,30].map(v=>'<option value="'+v+'" '+(v===cryptoDays?'selected':'')+'>'+v+' days</option>').join('')+'</select><span id="cryptoWithin"> · '+picker('Target gain',[2,3,5,7,10,15,20],cryptoTarget,v=>'+'+v+'%')+'</span>'
$('cryptoScenario').onchange=e=>{
 if(e.target.getAttribute('aria-label')==='Target gain'){cryptoTarget=+e.target.value;recomputeCrypto();renderCrypto();if(!$('cryptoMachine').hidden)loadCryptoReplay()}
 else setCryptoHorizon(e.target.value)
}
$('cryptoBacktest').onclick=cryptoBacktest
$('researchTab').onclick=()=>showAppPage(!$('cryptoPage').hidden||!$('cryptoMachine').hidden?'cryptoMachine':'machine')
$('cryptoTab').onclick=()=>showAppPage('crypto')
$('overview').onclick=()=>showAppPage('stocks')
$('cryptoOpenMachine').onclick=()=>showAppPage('cryptoMachine')
$('cryptoTimeTab').onclick=()=>showAppPage('cryptoMachine')
recomputeCrypto()
new ResizeObserver(()=>{if(!$('cryptoPage').hidden)cryptoChart()}).observe($('cryptoPlot'))
async function refreshCryptoQuote(){
 if(document.hidden||($('cryptoPage').hidden&&$('cryptoMachine').hidden))return
 try{
  const quote=await api('quote?q='+cryptoKey)
  if(quote.key!==cryptoKey||!(quote.price>0)||!quote.time)return
  const changed=!cryptoLive||cryptoLive.price!==quote.price||cryptoLive.time!==quote.time
  cryptoLive=quote
  if(changed){applyCryptoLive(quote.price);recomputeCrypto();if(cryptoShort())recomputeFive()}
  if(changed&&!$('cryptoPage').hidden)renderCrypto()
  if(cryptoRange==='Live')pushLiveTick('cryptoPlot',quote.price,quote.time)
 }catch{}
}
setInterval(()=>{if(!document.hidden&&(!$('cryptoPage').hidden||!$('cryptoMachine').hidden))refreshCrypto()},60000)
setInterval(()=>{if(!document.hidden&&!$('cryptoPage').hidden&&cryptoShort())loadCryptoMinutes().then(()=>{recomputeFive();renderCrypto()})},20000)
setInterval(refreshCryptoQuote,3000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(!$('cryptoPage').hidden||!$('cryptoMachine').hidden)){refreshCrypto(true);refreshCryptoQuote()}})
