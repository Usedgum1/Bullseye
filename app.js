const $=id=>document.getElementById(id), money=(x,k=symbol)=>unit(k)+x.toFixed(x>0&&x<1?4:2), pct=x=>Math.round(x*100)+'%', mean=a=>a.reduce((s,x)=>s+x,0)/a.length
const feeds={},failed=new Set(),waiting=new Set(),unit=k=>!feeds[k]||feeds[k].currency==='USD'?'$':feeds[k].currency+' '
let symbol='AAPL',days=10,target=5,range='Live',descending=true,hidden=new Set(),models={},custom=new Set()
const colors=['#9784ff','#ffc372','#40d8d1'],labels=['Close','20D SMA','50D SMA']
let favorites=['AAPL','NVDA','MSFT','TSLA','AMZN']
try{const saved=JSON.parse(localStorage.getItem('watchlist'));if(Array.isArray(saved))favorites=saved.filter(k=>typeof k==='string'&&/^[A-Z0-9][A-Z0-9.-]{0,24}$/.test(k))}catch{}
const star='<svg viewBox="0 0 24 24"><path d="m12 2 3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7.1-1Z"/></svg>'
function watchChip(k){
 const model=models[k]
 if(!model)return '<b>'+k+'</b><small>Load</small>'
 const recent=model.p.slice(-20)
 const low=Math.min(...recent),span=Math.max(...recent)-low
 const path=line(recent,i=>1+42*i/Math.max(1,recent.length-1),v=>span?19-16*(v-low)/span:11)
 const trend=recent.at(-1)>=recent[0]?'rising':'falling'
 const estimate=model.prob<0?'—':pct(model.prob)
 return '<b>'+k+'</b>'+liveChange(k)+'<svg viewBox="0 0 44 22" aria-hidden="true" class="'+trend+'"><path d="'+path+'"/></svg><small>Run '+estimate+'</small>'
}
function drawWatch(){
 const on=favorites.includes(symbol),btn=$('pin')
 btn.innerHTML=star
 btn.title=on?'Remove from watchlist':'Add to watchlist'
 btn.setAttribute('aria-label',btn.title)
 btn.setAttribute('aria-pressed',on)
 const watch=$('watch')
 const keys=favorites.join(',')
 const rebuild=watch.dataset.keys!==keys
 if(rebuild){
  watch.innerHTML='<span title="Use the left and right arrow keys to switch stocks">Watchlist</span>'+(favorites.length?favorites.map(k=>'<button data-stock="'+k+'"></button>').join(''):'<small>Star a stock to keep it here.</small>')
  watch.dataset.keys=keys
  watch.onclick=e=>{const b=e.target.closest('button');if(b)choose(b.dataset.stock)}
 }
 for(const button of watch.querySelectorAll('button')){
  const k=button.dataset.stock
  const html=watchChip(k)
  if(button._chip!==html){
   button.innerHTML=html
   button.dataset.chip=html
  }
  button.title='1-day change · 20-session trend · +'+target+'% within '+days+' trading days'
  if(button.getAttribute('aria-pressed')!==String(k===symbol))button.setAttribute('aria-pressed',k===symbol)
  if(k===symbol&&(rebuild||watch.dataset.active!==symbol)){
   const box=button.getBoundingClientRect(),rail=watch.getBoundingClientRect()
   if(box.right>rail.right)watch.scrollLeft+=box.right-rail.right+4
   else if(box.left<rail.left)watch.scrollLeft+=box.left-rail.left-4
  }
 }
 watch.dataset.active=symbol
}
function pin(){
 favorites=favorites.includes(symbol)?favorites.filter(k=>k!==symbol):[symbol,...favorites]
 try{localStorage.setItem('watchlist',JSON.stringify(favorites))}catch{}
 drawWatch();screenRows()
}
function picker(label,values,value,fmt){
 return '<select aria-label="'+label+'">'+values.map(v=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+fmt(v)+'</option>').join('')+'</select>'
}
function prepare(rows){
 let p=rows.map(r=>r[1]),returns=p.map((v,i)=>i?Math.log(v/p[i-1]):0)
 let features=p.map((v,i)=>{
 if(i<50)return null
 let a=returns.slice(i-19,i+1),vol=Math.max(.00001,Math.sqrt(mean(a.map(x=>(x-mean(a))**2))))
 return [Math.log(v/p[i-5])/vol/Math.sqrt(5),Math.log(v/p[i-20])/vol/Math.sqrt(20),Math.log(vol)]
 })
 return {p,returns,features}
}
function estimate({p,returns,features},i,windowSize=days,gain=target,downside=null){
 let hist=[],f=features[i],hits=0
 for(let j=50;j<=i-windowSize;j++){
 let g=features[j],d=(g[0]-f[0])**2+(g[1]-f[1])**2+4*(g[2]-f[2])**2
 let hit=+reached(p,j,windowSize,gain,downside);hits+=hit;hist.push([d,hit])
 }
 let base=hits/hist.length
 let near=mean(hist.sort((a,b)=>a[0]-b[0]).slice(0,60).map(x=>x[1]))
 let seed=421,count=0,limit=Math.log1p(gain/100),floor=downside===null?-Infinity:Math.log1p(-downside/100)
 for(let n=0;n<2000;n++){
 let sum=0,stopped=false
 for(let k=0;k<windowSize;k++){
 seed=(Math.imul(1664525,seed)+1013904223)>>>0
 sum+=returns[i-Math.floor(seed/4294967296*126)]
 // Consume the same random draws as the live model, even after a downside hit.
 if(sum<=floor)stopped=true
 if(sum>=limit){if(!stopped)count++;break}
 }}
 let sim=count/2000
 return {base,near,sim,prob:(near+sim)/2}
}
function reached(p,i,windowSize=days,gain=target,downside=null){
 for(let j=1;j<=windowSize;j++){
  if(downside!==null&&p[i+j]<=p[i]*(1-downside/100))return false
  if(p[i+j]>=p[i]*(1+gain/100))return true
 }
 return false
}
function recompute(k){
 const old=models[k],m=prepare(stocks[k][1]),last=m.p.length-1-Number(!!feeds[k]?.partial)
 const same=old&&old.last===last&&old.horizon===days&&old.gain===target&&m.p.every((p,i)=>i>last||p===old.p[i])
 models[k]={...m,...(m.p.length>=250?estimate(m,m.p.length-1):{prob:-1}),rsi:wilderRSI(m.p).at(-1),
  last,horizon:days,gain:target,accuracy:same?old.accuracy:undefined}
 models[k].downside=downsideProbability(models[k])
}
function calculate(){
 for(let [k,[name,rows]] of Object.entries(stocks)){
 recompute(k)
 }
 render();screenRows()
}
function logo(k){
 let icons={AAPL:'<path fill="#111" d="M22 2q0 7-7 8 0-6 7-8M16 12c-4 0-5-4-11 0-7 6 1 20 5 19 5-2 6-2 10 0 3 1 6-4 8-8-5-2-6-8-1-11-5-5-8 0-11 0"/>',MSFT:['#f35325','#81bc06','#05a6f0','#ffba08'].map((c,i)=>'<rect x="'+(2+i%2*15)+'" y="'+(2+Math.floor(i/2)*15)+'" width="13" height="13" fill="'+c+'"/>').join(''),NVDA:'<path fill="#76b900" d="M12 3h20v26H12v-4C6 24 2 19 0 16q5-8 12-9v3q-5 1-9 6 4 5 9 6v-3l-5-3 5-3v-3q9-2 16 6-7 9-16 6v3q11 2 19-9Q23 5 12 7zm0 10v6q6 3 11-3-5-5-11-3"/>',TSLA:'<path fill="#df2031" d="M2 7Q16 1 30 7L28 12L19 9L16 31L13 9L4 12ZM1 5V3Q16-2 31 3V5Q16 0 1 5"/>',META:'<path fill="none" stroke="#1675fa" stroke-width="4" d="M16 16Q6-3 3 18T16 16Q26-3 29 18T16 16"/>'}
 return '<span class="logo">'+(icons[k]?'<svg viewBox="0 0 32 32">'+icons[k]+'</svg>':k.slice(0,2))+'</span>'
}
function change(p,full=false){if(p.length<2)return '';let v=p.at(-1),d=v-p.at(-2),sign=d>=0?'+':'−'
 return '<span class="'+(d>0?'gain':d<0?'loss':'flat')+'">'+(full?sign+money(Math.abs(d))+' (':'')+sign+Math.abs(d/p.at(-2)*100).toFixed(2)+'%'+(full?')':'')+'</span>'}
const date=(s,fmt={month:'short',day:'numeric',year:'numeric'})=>new Date(s+'T12:00:00').toLocaleDateString('en-US',fmt)
function runHealth(prob,digits=0){
 const value=Number((100*prob).toFixed(digits))
 return value>=60?'runHigh':value>=40?'runMid':'runLow'
}
function runLabel(prob){
 return '<span class="'+runHealth(prob,1)+'">'+onePct(prob)+'</span>'
}
function updateGauge(count,prob,near,sim,base){
 const gauge=$('runGauge'),missing=prob<0
 if($('shortHistory').hidden===missing){
  $('shortHistory').hidden=!missing
  for(const id of ['scenario','runGauge','forecastStats','forecastBacktest'])$(id).toggleAttribute('hidden',missing)
 }
 if(missing){
  $('shortHistory').textContent='Forecasts need 250 daily prices. This listing has '+count+'.'
  return
 }
 const band=runHealth(prob),arc=$('runArc'),dash=prob*100+' 100'
 if(arc.getAttribute('stroke-dasharray')!==dash)arc.setAttribute('stroke-dasharray',dash)
 if(!gauge.classList.contains(band))gauge.setAttribute('class','gauge '+band)
 const values={runValue:pct(prob),runBand:{runHigh:'High',runMid:'Mid',runLow:'Low'}[band],nearValue:pct(near),simValue:pct(sim),baseValue:pct(base)}
 for(const [id,value] of Object.entries(values))if($(id).textContent!==value)$(id).textContent=value
 const [gain,windowSize]=$('scenario').querySelectorAll('select')
 if(+gain.value!==target)gain.value=target
 if(+windowSize.value!==days)windowSize.value=days
}
$('scenario').innerHTML=picker('Target gain',[2,3,5,7,10,15,20],target,v=>'+'+v+'%')+' within '+picker('Trading days',[5,10,15,20,30],days,v=>v+' trading days')
$('scenario').onchange=e=>{
 if(e.target.getAttribute('aria-label')==='Target gain')target=+e.target.value
 else days=+e.target.value
 calculate()
}
function render(){
 let [name,rows]=stocks[symbol],{p,prob,near,sim,base}=models[symbol]
 $('quote').innerHTML=logo(symbol)+'<div><h1>'+symbol+'<button id="pin" onclick="pin()"></button></h1><small>'+name+'</small></div><div class="price">'+money(livePrice(symbol))+liveChange(symbol,true)+'<small>1D</small></div><small class="date"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>'+statusLabel(symbol)+'</small>'
 drawWatch()
 updateGauge(p.length,prob,near,sim,base)
 quickRead('stockQuick','Chance of +'+target+'% in '+days+' trading days',prob)
 priceFeedback('quote',symbol,livePrice(symbol))
 refreshAccuracy()
 chart()
}
function line(a,x,y){return a.map((v,i)=>v==null?'':(i&&a[i-1]!=null?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)).join('')}
let pageNumber=1,screenSort='prob'
const headers=document.querySelectorAll('#screen [data-order]')
const phoneMetric=$('phoneMetric'),reverseSort=$('reverseSort')
const compactLabels={downside:'Downside',prob:'Run probability',advantage:'Advantage'}
for(const b of headers)phoneMetric.add(new Option(compactLabels[b.dataset.order]||b.firstChild.textContent,b.dataset.order))
phoneMetric.onchange=()=>Array.from(headers).find(b=>b.dataset.order===phoneMetric.value).click()
reverseSort.onclick=()=>Array.from(headers).find(b=>b.dataset.order===screenSort).click()
function screenRows(){
 phoneMetric.value=screenSort
 reverseSort.textContent=descending?'↓':'↑'
 reverseSort.setAttribute('aria-label',descending?'Sort ascending':'Sort descending')
 $('list').closest('table').dataset.metric=screenSort
 const keys=rankedKeys(),{page,pages,start,rows}=screenPage(keys,pageNumber)
 queueAccuracy(keys,rows)
 pageNumber=page
 for(const b of headers){
  const active=screenSort===b.dataset.order
  b.lastElementChild.textContent=active?(descending?'↓':'↑'):'↕'
  if(active)b.parentElement.setAttribute('aria-sort',descending?'descending':'ascending')
  else b.parentElement.removeAttribute('aria-sort')
 }
 $('pageCount').textContent=keys.length?(start+1)+'–'+(start+rows.length)+' of '+keys.length+' stocks':'0 stocks'
 const link=(p,label)=>'<button data-page="'+p+'" '+(p===page?'aria-current="page" ':p<1||p>pages?'disabled ':'')+'>'+label+'</button>'
 let links=link(page-1,'Previous'),prev=0
 for(let n=1;n<=pages;n++)if(n===1||n===pages||Math.abs(n-page)<=1){
  if(n>prev+1)links+='<span>…</span>'
  links+=link(n,n);prev=n
 }
 $('pageLinks').innerHTML=pages>1?links+link(page+1,'Next'):''
 $('list').innerHTML=rows.map((k,index)=>{
 let {p,prob,base}=models[k],a=p.slice(-30),min=Math.min(...a),max=Math.max(...a)
 return '<tr class="'+(k===symbol?'selected':'')+'" onclick="choose(\''+k+'\')"><td><button class="identity"><span class="rank">'+(start+index+1)+'</span>'+logo(k)+k+'<small>'+stocks[k][0]+'</small></button></td><td>'+money(livePrice(k),k)+tableStamp(k)+'</td><td>'+liveChange(k)+'</td><td><svg width="104" height="30" viewBox="0 0 104 30"><path fill="none" stroke-width="1.9" stroke="'+(a.at(-1)>=a[0]?'#36deb2':'#ff718b')+'" d="'+line(a,i=>i*3.5,v=>28-26*(v-min)/(max-min||1))+'"/></svg></td><td>'+(models[k].rsi?.toFixed(1)??"—")+'</td><td>'+(prob<0?'—':'<span class="'+runHealth(prob)+'"><span class="bar"><i style="width:'+pct(prob)+'"></i></span><b>'+pct(prob)+'</b></span>')+'</td><td>'+downsideCell(models[k])+'</td><td>'+(prob<0?'—':pct(base))+'</td><td>'+accuracyCell(models[k])+'</td><td>'+advantageCell(models[k])+'</td></tr>'
 }).join('')||'<tr><td colspan="10" class="emptyScreen">'+($('tableSearch').value?'No matching stocks.':'No stocks yet.')+'</td></tr>'
}
function display(k){if(symbol!==k)revealPanel($('history'));symbol=k;$('query').value='';$('results').hidden=true;render();screenRows();window.scrollTo(0,0)}
for(const b of headers)b.onclick=()=>{
 const key=b.dataset.order
 descending=key===screenSort?!descending:!['stock','downside'].includes(key)
 screenSort=key;pageNumber=1;screenRows()
}
$('tableSearch').oninput=()=>{pageNumber=1;screenRows()}
$('pageLinks').onclick=e=>{
 const n=Number(e.target.dataset.page)
 if(n&&n!==pageNumber){pageNumber=n;screenRows();$('screen').scrollIntoView({block:'start'})}
}
$('filterHelp').onclick=()=>show('Search the screener','<p>Type part of a company name or ticker. For exact tickers, try <b>$AAPL, $MSFT</b>. Commas separate alternatives.</p><p>Combine conditions with spaces, like <b>price &lt; 100 prob &gt;= 60%</b>.</p><p>Use price, prob, downside, advantage (percentage points), wins, accuracy, RSI, change (1D), trend (first to last chart close) or base (historical rate). Wins and accuracy use the same win rate. Percentages use unrounded values.</p>')
const dayCharts=new Map()
function loadSession(k){
 if(custom.has(k))return
 const state=dayCharts.get(k)||{}
 if(state.loading||Date.now()-(state.checked||0)<10000)return
 state.loading=true
 dayCharts.set(k,state)
 api('intraday?q='+encodeURIComponent(k)).then(data=>{
  if(data.key!==k||!data.rows?.length)throw Error()
  state.data=data;state.failed=false
 }).catch(()=>{state.failed=true}).finally(()=>{
  state.checked=Date.now();state.loading=false
  if(range==='1D'&&symbol===k)chart()
 })
}
function chart(){
 let el=$('plot'),W=el.clientWidth,H=el.clientHeight,w=W-59,h=H-38
 const panel=$('rsiPanel');panel.onpointermove=panel.onpointerleave=null
 if(range!=='Live')panel.replaceChildren()
 $('period').innerHTML=['Live','1M','3M','6M','1Y','5Y'].map(t=>'<button class="'+(t===range?'active':'')+'" onclick="range=\''+t+'\';chart()">'+t+'</button>').join('')
 if(range==='Live'){
  hidden.clear()
  $('legend').innerHTML='<small>1-minute chart · <span class="chartHint">Hover for details</span></small>'
  if(!liveViews.plot||liveViews.plot.key!==symbol)panel.replaceChildren()
  if(custom.has(symbol)){stopLiveChart('plot');$('plot').textContent='Live chart needs market prices. This CSV contains daily closes.';return}
  loadLiveChart('plot',symbol).then(()=>{
   if(range==='Live'&&liveQuotes[symbol])pushLiveTick('plot',liveQuotes[symbol].price,liveQuotes[symbol].time)
   if(range==='Live'&&liveViews.plot)drawLiveRsi(liveViews.plot)
  })
  return
 }
 stopLiveChart('plot')
 const intraday=false
 function empty(message){
  el.textContent=message;el.onpointermove=el.onpointerleave=null
  $('legend').replaceChildren()
 }
 let p=models[symbol].p,n=Math.min(p.length,{'1M':21,'3M':63,'6M':126,'1Y':252,'5Y':1260}[range])
 let rows=stocks[symbol][1].slice(-n),clockTime,caption=''
 const names=intraday?['Price','SMA 20','SMA 50']:labels
 if(intraday){
  if(custom.has(symbol))return empty('1D requires intraday prices. This CSV contains daily closes.')
  loadSession(symbol)
  const state=dayCharts.get(symbol),data=state.data
  if(!data)return empty(state.failed?'Intraday prices unavailable.':'Loading intraday prices…')
  rows=data.rows.slice(data.start)
  p=data.rows.map(r=>r[1]);n=rows.length
  const fmt=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:data.zone})
  clockTime=t=>fmt.format(new Date(t))
  caption='<small>'+date(data.session,{month:'short',day:'numeric'})+' · 5m · '+data.zone.split('/').at(-1).replaceAll('_',' ')+(state.failed?' · Cached':'')+'</small>'
 }
 if(n<2)return empty(intraday?'Waiting for the next five-minute price.':'Waiting for another trading session.')
 const a=p.slice(-n)
 let series=[a,...[20,50].map(len=>a.map((_,j)=>{let end=p.length-n+j+1;return end<len?null:mean(p.slice(end-len,end))}))]
 let vals=series.filter((_,i)=>!hidden.has(i)).flat().filter(v=>v!=null),min=Math.min(...vals),max=Math.max(...vals),span=max-min||max*.02,lo=min-span*.07,hi=max+span*.07
 const fraction=i=>intraday?(rows[i][0]-rows[0][0])/(rows.at(-1)[0]-rows[0][0]):i/(n-1)
 let x=i=>4+fraction(i)*(w-4),y=v=>6+(hi-v)/(hi-lo)*h
 $('legend').innerHTML=names.map((l,i)=>'<button '+(i?'':'disabled ')+'style="opacity:'+(hidden.has(i)?.45:1)+'" onclick="toggle('+i+')" aria-pressed="'+!hidden.has(i)+'"><i style="background:'+colors[i]+'"></i>'+l+'</button>').join('')+caption
 let s='<svg width="100%" height="100%" font-size="12" fill="#abb2c7"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#8664ff" stop-opacity=".36"/><stop offset="100%" stop-color="#8664ff" stop-opacity=".015"/></linearGradient></defs>'
 for(let i=0;i<=5;i++){
 let v=hi-(hi-lo)*i/5,Y=y(v)
 s+='<path stroke="#303440" stroke-dasharray="4 4" d="M4 '+Y+'H'+w+'"/><text x="'+(W-1)+'" text-anchor="end" y="'+(Y+4)+'">'+v.toFixed(span<10?2:0)+'</text>'
 }
 let ticks=Math.min(n-1,W<480?3:5)
 for(let i=0;i<=ticks;i++){
 let j=Math.round((n-1)*i/ticks)
 s+='<text x="'+x(j)+'" y="'+(H-4)+'" text-anchor="'+(!i?'start':i===ticks?'end':'middle')+'">'+(intraday?clockTime(rows[j][0]):date(rows[j][0],range==='5Y'?{month:'short',year:'2-digit'}:{month:'short',day:'numeric'}))+'</text>'
 }
 series.forEach((b,i)=>{if(hidden.has(i))return
 let d=line(b,x,y)
 if(!i)s+='<path d="'+d+'V'+(h+6)+'H4Z" fill="url(#fade)"/>'
 s+='<path d="'+d+'" fill="none" stroke="'+colors[i]+'" stroke-width="'+(i?1.8:2.5)+'" stroke-linejoin="round"/>'
 })
 el.innerHTML=s+'<circle class="'+(p.at(-1)>p.at(-2)?'rise':p.at(-1)<p.at(-2)?'fall':'flat')+'" cx="'+w+'" cy="'+y(a.at(-1))+'" r="5" stroke="white" stroke-width="2" fill="#9784ff"/><path id="cursor" stroke="#8696af" stroke-dasharray="4 3"/></svg><div hidden id="tip"></div>'
 const rsi=wilderRSI(p).slice(-n),ry=v=>84-.8*v
 const valueAt=j=>rsi[j]==null?'—':rsi[j].toFixed(1)
 panel.innerHTML='<div title="Wilder RSI · 14 periods">RSI (14) <b id="rsiValue">'+valueAt(n-1)+'</b></div>'+(p.length<15?'Requires 15 prices':'<svg width="100%" height="88" fill="#abb2c7" font-size="12"><rect x="4" y="28" width="'+Math.max(0,w-4)+'" height="32" fill="#9682ff12"/>'+[70,30].map(v=>'<path stroke="#626079" stroke-dasharray="4 4" d="M4 '+ry(v)+'H'+w+'"/><text x="'+(W-1)+'" y="'+(ry(v)+4)+'" text-anchor="end">'+v+'</text>').join('')+'<path stroke="#bb9aff" fill="none" stroke-width="1.8" d="'+line(rsi,x,ry)+'"/><circle cx="'+w+'" cy="'+ry(rsi.at(-1))+'" r="3" fill="#bb9aff"/><path id="rsiCursor" stroke="#8696af" stroke-dasharray="4 3"/></svg>')
 panel.onpointermove=el.onpointermove=e=>{let j=Math.max(0,Math.min(n-1,Math.round((e.clientX-el.getBoundingClientRect().left-4)/(w-4)*(n-1)))),t=$('tip');if(intraday){const pos=e.clientX-el.getBoundingClientRect().left;j=rows.reduce((best,_,i)=>Math.abs(x(i)-pos)<Math.abs(x(best)-pos)?i:best,0)}$('rsiValue').textContent=valueAt(j);$('rsiCursor')?.setAttribute('d','M'+x(j)+' 4v80');t.hidden=false;t.innerHTML=(intraday?clockTime(rows[j][0]):date(rows[j][0]))+'<br>RSI (14) '+valueAt(j)+series.map((b,i)=>hidden.has(i)||!b[j]?'':'<br>'+names[i]+' '+money(b[j])).join('');t.style.left=Math.max(0,Math.min(el.clientWidth-t.offsetWidth,x(j)>W/2?x(j)-t.offsetWidth-10:x(j)+10))+'px';$('cursor').setAttribute('d','M'+x(j)+' 6v'+h)}
 panel.onpointerleave=el.onpointerleave=()=>{$('rsiValue').textContent=valueAt(n-1);$('rsiCursor')?.removeAttribute('d');$('tip').hidden=true;$('cursor').removeAttribute('d')}
}
function toggle(i){if(!i)return;hidden.has(i)?hidden.delete(i):hidden.add(i);chart()}
function show(title,html){$('body').innerHTML='<h2>'+title+'</h2>'+html;$('modal').showModal()}
$('dismiss').onclick=()=>$('modal').close()
$('overview').onclick=()=>window.scrollTo(0,0)

// Use the same completed, non-overlapping forecasts on the card and in Backtest.
function* forecastWindows(model,last,horizon,gain){
 for(let i=last-horizon;i>=Math.max(150+horizon,last-504);i-=horizon){
  const {prob,base}=estimate(model,i,horizon,gain)
  const hit=+reached(model.p,i,horizon,gain)
  yield {i,prob,base,hit}
 }
}
function summarizeAccuracy(tests){
 const correct=tests.filter(t=>(t.prob>=.5)===Boolean(t.hit)).length
 const calls=tests.filter(t=>t.prob>=.5)
 const positives=tests.reduce((sum,t)=>sum+t.hit,0),majority=Math.max(positives,tests.length-positives)
 return {majority,advantage:tests.length?(correct-majority)/tests.length:null,correct,total:tests.length,rate:tests.length?correct/tests.length:null,calls:calls.length,hits:calls.filter(t=>t.hit).length}
}
const accuracyCache=new Map()
let currentReplay
function refreshAccuracy(){
 const model=models[symbol],rows=stocks[symbol][1],last=rows.length-1-Number(!!feeds[symbol]?.partial)
 if(model.prob<0){currentReplay=null;return}
 const key=JSON.stringify([symbol,days,target,rows.slice(0,last+1)])
 if(currentReplay?.key===key)return
 const job=currentReplay={key,rows,last,iterator:forecastWindows(model,last,days,target),tests:[],done:false}
 if(accuracyCache.has(key)){
  job.tests=accuracyCache.get(key)
  job.done=true
  paintAccuracy(job)
  return
 }
 $('accuracyValue').textContent='…'
 $('accuracyCount').textContent='Counting wins…'
 setTimeout(()=>advanceReplay(job),0)
}
function advanceReplay(job,immediate=false){
 if(job!==currentReplay||job.done)return
 const deadline=performance.now()+8
 do{
  const step=job.iterator.next()
  if(step.done){
   job.done=true
   if(accuracyCache.size>=40)accuracyCache.delete(accuracyCache.keys().next().value)
   accuracyCache.set(job.key,job.tests)
   paintAccuracy(job)
   return
  }
  job.tests.push(step.value)
 }while(immediate||performance.now()<deadline)
 setTimeout(()=>advanceReplay(job),0)
}
function paintAccuracy(job){
 const {correct,total,rate,calls}=summarizeAccuracy(job.tests)
 $('accuracyValue').textContent=rate===null?'—':correct+'/'+total
 $('accuracyCount').textContent=total?pct(rate)+' correct'+(calls===0?' · No runs predicted':calls===total?' · Run predicted every time':''):'No completed windows'
}
function backtest(){
 if(models[symbol].p.length<250)return show('Backtest','<p>At least 250 daily prices are required.</p>')
 refreshAccuracy()
 advanceReplay(currentReplay,true)
 const {rows,last,tests}=currentReplay
 if(!tests.length)return show('Backtest','<p>No completed forecast windows.</p>')
 const {correct,total,rate,calls,hits,majority,advantage}=summarizeAccuracy(tests)
 let score=k=>mean(tests.map(t=>(t[k]-t.hit)**2))
 show(symbol+' backtest','<p>+'+target+'% within '+days+' trading days · '+tests.length+' non-overlapping forecasts from '+date(rows[tests.at(-1).i][0])+' through '+date(rows[last][0])+'.</p><p>At 50% or higher the model predicts a target hit. Below 50% it predicts a miss. A correct hit call or a correct miss call counts as a win.</p>'+[['Wins',correct+'/'+total+' · '+pct(rate)],['Hit-call wins',calls?hits+' of '+calls:'No hit calls'],['Miss-call wins',calls<total?(correct-hits)+' of '+(total-calls):'No miss calls'],['Most common outcome',pct(majority/total)+' · '+majority+'/'+total],['Model advantage',advantageText(advantage)],['Runs observed',tests.reduce((a,t)=>a+t.hit,0)+' of '+tests.length],['Average estimate',pct(mean(tests.map(t=>t.prob)))],['Observed rate',pct(mean(tests.map(t=>t.hit)))],['Model Brier score',score('prob').toFixed(4)],['Historical rate Brier score',score('base').toFixed(4)]].map(([k,v])=>'<div class="metric">'+k+'<b>'+v+'</b></div>').join('')+'<p>Lower scores mean smaller probability errors. '+(score('prob')<score('base')?'The model had lower error.':'The model did not beat the historical rate.')+' Results cover up to two years and may change with the period or settings.</p><button class="link" onclick="settings()">Change run settings</button>')
}
function settings(){
 show('Run settings','<p>A run occurs when a daily close reaches the target gain from the starting close within the selected window.</p>'+[['Target gain','gain',[2,3,5,7,10,15,20],target,'%'],['Forecast window','days',[5,10,15,20,30],days,' trading days']].map(([label,id,opts,val,u])=>'<label>'+label+'<select id="'+id+'">'+opts.map(x=>'<option value="'+x+'" '+(x===val?'selected':'')+'>'+x+u+'</option>').join('')+'</select></label>').join('')+'<button id="apply" class="link">Apply to all stocks</button>')
 $('apply').onclick=()=>{days=+$('days').value;target=+$('gain').value;$('modal').close();calculate()}
}
$('help').onclick=()=>show('Methodology','<p>The selected stock’s last trade refreshes every few seconds while visible. History still refreshes every minute. The screener refreshes every five minutes. CSV imports stay local.</p><p>The Live chart draws one-minute prices and eases each new trade into the line. Forecasts still use daily closes. During the regular session the latest trade updates that day’s provisional close. After hours, the live last trade is shown beside the completed close.</p><p>Crypto starts with Bitcoin. Those forecasts use UTC daily closes, including weekends, so the window is counted in calendar days. The stock downside model is not used for Bitcoin. Bitcoin Time Machine replays a past date with later prices hidden until you reveal the outcome.</p><p>Crypto uses one timeframe control. 5 min and 15 min estimate whether the current clock-aligned window finishes at or above its open. 15-minute windows start on quarter hours, matching Robinhood’s 15-minute Bitcoin markets. Day windows keep the +% run forecast on UTC daily closes. Minute estimates use one-minute prices and update as the window progresses. Backtested wins are forecasts made at the window open. Prediction markets may settle on a different price feed, so this is a research estimate, not a trade signal.</p><p>Run probability colors use the displayed percentage. Green is 60% or higher, orange is 40% to under 60%, and red is below 40%. These describe the forecast only. Each forecast estimates whether a closing price will gain at least '+target+'% within the next '+days+' trading days. The chart range only affects the display. SMA means simple moving average.</p><p><b>Similar periods</b> uses the hit rate among the 60 closest past dates, comparing volatility-scaled 5- and 20-day returns and twice the log of 20-day volatility.</p><p><b>Monte Carlo</b> simulates 2,000 paths by independently resampling the last 126 daily log returns with a fixed random seed.</p><p>The estimate averages these two rates. The historical rate counts hits across all completed windows after a 50-day warmup. Training windows can overlap. Simulations ignore news and may miss shifts in volatility.</p><p><b>Wins</b> count correct hit calls and correct miss calls. A forecast of 50% or more predicts a hit. Below 50% it predicts a miss. If Apple is called a miss and Apple does not reach the target, that is a win. Backtests recalculate each forecast using only then-available prices. The Brier score averages squared differences between forecasts and outcomes (1 or 0).</p><p><b>Downside probability</b> estimates a close 3% below entry before the selected gain within the forecast window. It uses 2023–24 S&amp;P 500 mover data and a separate logistic fit for each target and window. Other stocks may behave differently. Run probability includes recoveries after a drop, so the percentages can overlap.</p><p><b>Model advantage</b> subtracts the accuracy of always predicting the more common outcome in these same windows. This hindsight comparison is in percentage points (pp), not return.</p><p><b>Stock screener</b> checks up to 100 US equities each from Yahoo Finance’s most active, gainers and decliners lists. It removes duplicates and excludes stale quotes, imported files and stocks with fewer than 250 daily prices. This is a sample of market movers. High volatility can raise both the run probability and downside risk. The optional filter compares the displayed percentages. Listings that miss the latest session, fail to load or lack enough history are skipped.</p><p>Yahoo Finance supplies daily prices in the listing currency. During a session the latest regular quote stands in for the closing price, so the forecast is provisional. Backtests exclude the unfinished session. Quotes can be delayed. Saved snapshots are labeled. Imports last until reload. For research only.</p>')
$('upload').onclick=()=>{
 show('Import daily prices','<p>Choose a CSV with Date (YYYY-MM-DD) and Close columns. Include at least 250 unique trading days of split-adjusted USD prices. Only the latest 1,260 rows are used. Files stay in this tab until reload.</p><form id="import"><label>Ticker<input required id="ticker" maxlength="10" pattern="[A-Za-z][A-Za-z0-9.\\-]{0,9}"></label><input required type="file" accept=".csv" id="csv"><p id="error" role="alert"></p><button class="link">Analyze prices</button></form>')
 $('import').onsubmit=async e=>{
 e.preventDefault()
 try{
 let k=$('ticker').value.toUpperCase(),file=$('csv').files[0]
 if(file.size>4000000)throw Error('Use a file under 4 MB.')
 let lines=(await file.text()).trim().split(/\r?\n/).filter(l=>l.trim()).map(l=>l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x=>x.trim().replace(/^"|"$/g,''))),head=lines.shift().map(x=>x.toLowerCase()),di=head.indexOf('date'),ci=head.indexOf('close')
 if(di<0||ci<0)throw Error('Date and Close headers are required.')
 let data=new Map()
 for(let line of lines){let d=line[di],v=Number(line[ci]?.replace(/[$,]/g,''))
 if(!/^\d{4}-\d\d-\d\d$/.test(d)||!isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d||!Number.isFinite(v)||v<=0||data.has(d))throw Error('Check for invalid dates, duplicate dates or missing positive prices.')
 data.set(d,v)}
 if(data.size<250)throw Error('At least 250 trading days are required.')
 stocks[k]=['Imported CSV',Array.from(data).sort(([a],[b])=>a.localeCompare(b)).slice(-1260)];custom.add(k);delete feeds[k];failed.delete(k);selection++;symbol=k;calculate();$('modal').close()
 }catch(err){$('error').textContent=err.message}
 }
}
let q=$('query'),res=$('results')
document.addEventListener('click',e=>{if(!e.target.closest('.search'))res.hidden=true})
document.onkeydown=e=>{if($('livePage').hidden||$('modal').open||e.target.tagName==='SELECT'||e.target===$('tableSearch'))return;if(document.activeElement!==q&&['ArrowLeft','ArrowRight'].includes(e.key)&&favorites.length&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();const i=favorites.indexOf(symbol);choose(favorites[i<0?0:(i+(e.key==='ArrowRight'?1:-1)+favorites.length)%favorites.length]);return}if(e.key==='/'&&document.activeElement!==q){e.preventDefault();q.focus()}if(e.key==='Escape'){res.hidden=true;q.blur()}if(e.key==='Enter'&&document.activeElement===q&&!res.hidden){submitSearch()}}


