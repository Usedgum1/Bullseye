const FIVE_MIN=60000
let cryptoHorizon='10',cryptoWindowMin=0,cryptoMinutes=null,cryptoFive=null,cryptoFiveFailed=false,cryptoFiveChecked=0
const cryptoShort=()=>cryptoWindowMin===5||cryptoWindowMin===15
const fiveStart=(t,mins=cryptoWindowMin||5)=>Math.floor(t/(mins*FIVE_MIN))*(mins*FIVE_MIN)
function fiveClock(t){
 return new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'UTC'})+' UTC'
}
function fivePriceAt(map,t){
 if(map.has(t-FIVE_MIN))return map.get(t-FIVE_MIN)
 const times=map.times||[]
 let lo=0,hi=times.length-1,best=-1
 while(lo<=hi){
  const mid=(lo+hi)>>1
  if(times[mid]<t){best=mid;lo=mid+1}else hi=mid-1
 }
 return best<0?null:map.get(times[best])
}
function fiveMap(rows){
 const map=new Map(rows.map(r=>[r[0],r[1]]))
 map.times=rows.map(r=>r[0])
 return map
}
function fiveCompleted(rows,now=Date.now(),mins=cryptoWindowMin||5){
 const map=fiveMap(rows),span=mins*FIVE_MIN
 const first=fiveStart(rows[0][0],mins)+span,last=fiveStart(now,mins)
 const windows=[]
 for(let start=first;start<last;start+=span){
  const open=fivePriceAt(map,start),close=fivePriceAt(map,start+span)
  if(open>0&&close>0)windows.push({start,open,close,up:+(close>=open)})
 }
 return {map,windows}
}
function fiveFeatures(p,returns,i){
 if(i<50)return null
 const a=returns.slice(i-19,i+1),vol=Math.max(1e-8,Math.sqrt(mean(a.map(x=>(x-mean(a))**2))))
 return [Math.log(p[i]/p[i-5])/vol/Math.sqrt(5),Math.log(p[i]/p[i-20])/vol/Math.sqrt(20),Math.log(vol)]
}
function fiveIndexAt(rows,t){
 let i=-1
 for(let j=0;j<rows.length;j++){if(rows[j][0]<t)i=j;else break}
 return i
}
function fiveEstimate(rows,now,livePrice,elapsedWanted=0,mins=cryptoWindowMin||5){
 if(!rows||rows.length<80)return {prob:-1}
 const p=rows.map(r=>r[1]),returns=p.map((v,i)=>i?Math.log(v/p[i-1]):0)
 const {map,windows}=fiveCompleted(rows,now,mins)
 const start=fiveStart(now,mins),span=mins*FIVE_MIN,open=fivePriceAt(map,start)
 const current=livePrice>0?livePrice:p.at(-1)
 const need=mins===15?20:40
 if(!(open>0)||!(current>0)||windows.length<need)return {prob:-1,open,current,start,end:start+span,mins}
 const elapsed=Math.max(0,Math.min(mins-1,elapsedWanted||Math.floor((now-start)/FIVE_MIN)))
 const remain=Math.max(1,Math.ceil((start+span-now)/FIVE_MIN))
 const i=Math.max(50,fiveIndexAt(rows,now))
 const f=fiveFeatures(p,returns,i)
 if(!f)return {prob:-1}
 const move=Math.log(current/open)
 const hist=[]
 let hits=0
 for(const w of windows){
  if(w.start>=start)continue
  const mark=w.start+elapsed*FIVE_MIN
  const px=elapsed?fivePriceAt(map,mark):w.open
  const j=fiveIndexAt(rows,mark)
  const g=fiveFeatures(p,returns,j)
  if(!(px>0)||!g)continue
  const d=(g[0]-f[0])**2+(g[1]-f[1])**2+4*(g[2]-f[2])**2+8*(Math.log(px/w.open)-move)**2
  hits+=w.up
  hist.push([d,w.up])
 }
 if(hist.length<need)return {prob:-1}
 const base=hits/hist.length
 const near=mean(hist.sort((a,b)=>a[0]-b[0]).slice(0,60).map(x=>x[1]))
 let seed=421,count=0
 const look=Math.min(126,i)
 for(let n=0;n<2000;n++){
  let px=current
  for(let k=0;k<remain;k++){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0
   px*=Math.exp(returns[i-Math.floor(seed/4294967296*look)]||0)
  }
  if(px>=open)count++
 }
 const sim=count/2000
 return {prob:(near+sim)/2,near,sim,base,open,current,start,end:start+span,elapsed,remain,windows:windows.length,mins,source:cryptoMinutes?.source||''}
}
function fiveWindows(rows,mins=cryptoWindowMin||5){
 const tests=[]
 const end=(rows.at(-1)?.[0]||0)+FIVE_MIN
 const {windows}=fiveCompleted(rows,end,mins)
 for(let n=windows.length-1;n>=0;n--){
  const w=windows[n]
  const past=rows.filter(r=>r[0]<w.start)
  const est=fiveEstimate(past,w.start,w.open,0,mins)
  if(est.prob<0)continue
  tests.push({start:w.start,prob:est.prob,base:est.base,hit:w.up,open:w.open,close:w.close})
 }
 return tests
}
function fiveNote(est){
 const mins=est?.mins||cryptoWindowMin||5
 if(!est||est.prob<0)return 'The '+mins+'-minute forecast needs recent one-minute Bitcoin prices.'
 const vs=est.current>=est.open?'at or above':'below'
 const align=mins===15?' Quarter-hour windows match Robinhood’s 15-minute Bitcoin markets.':''
 return 'Up if this window finishes <b>at or above</b> the open. Window '+fiveClock(est.start)+'–'+fiveClock(est.end)+'. Open <b>'+cryptoMoney(est.open)+'</b> · now <b>'+cryptoMoney(est.current)+'</b>, '+vs+' the open. Uses one-minute prices. Prediction markets may settle on a different feed.'+align
}
async function loadCryptoMinutes(force=false){
 if(!force&&cryptoMinutes&&Date.now()-cryptoFiveChecked<20000)return cryptoMinutes
 try{
  const data=await api('minutes?q='+cryptoKey)
  if(data.key!==cryptoKey||!data.rows?.length)throw Error()
  cryptoMinutes=data
  cryptoFiveFailed=false
 }catch{
  cryptoFiveFailed=true
 }
 cryptoFiveChecked=Date.now()
 return cryptoMinutes
}
function recomputeFive(){
 const rows=cryptoMinutes?.rows||[]
 cryptoFive=fiveEstimate(rows,Date.now(),cryptoLive?.price||rows.at(-1)?.[1],0,cryptoWindowMin||5)
}
function updateFiveGauge(){
 const missing=!cryptoFive||cryptoFive.prob<0
 if($('cryptoShort').hidden===missing){
  $('cryptoShort').hidden=!missing
  for(const id of ['cryptoGauge','cryptoStats','cryptoBacktest'])$(id).toggleAttribute('hidden',missing)
 }
 $('cryptoScenario').hidden=false
 $('cryptoFiveNote').hidden=false
 $('cryptoFiveNote').innerHTML=fiveNote(cryptoFive)
 $('cryptoPredTitle').textContent=cryptoWindowMin+'-minute up'
 paintCryptoHorizon()
 if(missing){
  $('cryptoShort').hidden=false
  $('cryptoShort').textContent=cryptoFiveFailed?'Minute prices unavailable.':'Loading one-minute Bitcoin prices…'
  return
 }
 const {prob,near,sim,base}=cryptoFive,band=runHealth(prob),arc=$('cryptoArc'),dash=prob*100+' 100'
 if(arc.getAttribute('stroke-dasharray')!==dash)arc.setAttribute('stroke-dasharray',dash)
 if(!$('cryptoGauge').classList.contains(band))$('cryptoGauge').setAttribute('class','gauge '+band)
 const values={cryptoValue:pct(prob),cryptoBand:{runHigh:'High',runMid:'Mid',runLow:'Low'}[band],cryptoNear:pct(near),cryptoSim:pct(sim),cryptoBase:pct(base)}
 for(const [id,value] of Object.entries(values))if($(id).textContent!==value)$(id).textContent=value
}
let cryptoFiveTests=null,cryptoFiveTestKey='',cryptoFiveTesting=false
function refreshFiveAccuracy(){
 if(!cryptoMinutes?.rows||!cryptoFive||cryptoFive.prob<0){$('cryptoWins').textContent='…';return}
 const key=cryptoMinutes.rows.length+':'+cryptoFive.start+':'+cryptoWindowMin
 if(cryptoFiveTests&&cryptoFiveTestKey===key){paintFiveAccuracy(cryptoFiveTests);return}
 if(cryptoFiveTesting)return
 cryptoFiveTesting=true
 $('cryptoWins').textContent='…'
 $('cryptoWinCount').textContent='Counting wins…'
 const mins=cryptoWindowMin
 setTimeout(()=>{
  cryptoFiveTests=fiveWindows(cryptoMinutes.rows,mins)
  cryptoFiveTestKey=key
  cryptoFiveTesting=false
  if(cryptoShort()&&cryptoWindowMin===mins)paintFiveAccuracy(cryptoFiveTests)
 },0)
}
function paintFiveAccuracy(tests){
 const {correct,total,rate,calls}=summarizeAccuracy(tests)
 $('cryptoWins').textContent=rate===null?'—':correct+'/'+total
 $('cryptoWinCount').textContent=total?pct(rate)+' win rate at window open'+(calls===0?' · Only predicted downs':calls===total?' · Only predicted ups':''):'No completed windows'
}
function fiveBacktest(){
 const mins=cryptoWindowMin||5
 if(!cryptoMinutes?.rows)return show('Bitcoin '+mins+'-minute backtest','<p>One-minute prices are required.</p>')
 const tests=cryptoFiveTests&&cryptoFiveTestKey.endsWith(':'+mins)?cryptoFiveTests:fiveWindows(cryptoMinutes.rows,mins)
 if(!tests.length)return show('Bitcoin '+mins+'-minute backtest','<p>No completed '+mins+'-minute windows.</p>')
 const {correct,total,rate,calls,hits,majority,advantage}=summarizeAccuracy(tests)
 const score=k=>mean(tests.map(t=>(t[k]-t.hit)**2))
 const align=mins===15?' These windows start on quarter hours, matching Robinhood’s 15-minute Bitcoin markets.':''
 show('Bitcoin '+mins+'-minute backtest','<p>Up if the window close is at or above the open · '+tests.length+' completed windows from '+fiveClock(tests.at(-1).start)+' through '+fiveClock(tests[0].start)+'.</p><p>Each forecast is made at the window open, using only earlier one-minute prices. A win is a correct up call or a correct down call at the 50% cutoff. Ties count as up. This uses exchange one-minute prices, not a prediction-market settlement feed.'+align+'</p>'+[['Wins',correct+'/'+total+' · '+pct(rate)],['Up-call wins',calls?hits+' of '+calls:'No up calls'],['Down-call wins',calls<total?(correct-hits)+' of '+(total-calls):'No down calls'],['Most common outcome',pct(majority/total)+' · '+majority+'/'+total],['Model advantage',advantageText(advantage)],['Up windows',tests.reduce((a,t)=>a+t.hit,0)+' of '+tests.length],['Average estimate',pct(mean(tests.map(t=>t.prob)))],['Observed up rate',pct(mean(tests.map(t=>t.hit)))],['Model Brier score',score('prob').toFixed(4)],['Historical rate Brier score',score('base').toFixed(4)]].map(([k,v])=>'<div class="metric">'+k+'<b>'+v+'</b></div>').join('')+'<p>Lower scores mean smaller probability errors. '+(score('prob')<score('base')?'The model had lower error.':'The model did not beat the historical rate.')+' Short-window direction is close to a coin flip, so a high win rate is hard. Experimental, not a trade signal.</p>')
}
function paintCryptoHorizon(){
 const horizon=$('cryptoScenario').querySelector('[aria-label="Timeframe"]')
 const gain=$('cryptoScenario').querySelector('[aria-label="Target gain"]')
 if(horizon&&horizon.value!==cryptoHorizon)horizon.value=cryptoHorizon
 if(gain){
  gain.hidden=cryptoShort()
  if(+gain.value!==cryptoTarget)gain.value=cryptoTarget
 }
 const within=$('cryptoWithin')
 if(within)within.hidden=cryptoShort()
}
function setCryptoHorizon(value){
 cryptoHorizon=String(value)
 if(value==='5m'||value==='15m'){
  cryptoWindowMin=value==='15m'?15:5
  cryptoFiveTests=null
  recomputeFive()
  renderCrypto()
  loadCryptoMinutes().then(()=>{recomputeFive();if(!$('cryptoPage').hidden)renderCrypto()})
 }else{
  cryptoWindowMin=0
  cryptoDays=+value
  recomputeCrypto()
  renderCrypto()
  if(!$('cryptoMachine').hidden)loadCryptoReplay()
 }
}
