let marketData,marketIndex=0
const marketLabels=['Reached +5%','+5% before −5%','Ended higher','Ended at +5% or more','Brier score']
const measures=['hits','first','higher','held','brier']
function marketValue(s,key){
 return key==='brier'?s.brier.toFixed(6):s[key]+' / '+s.picks+' · '+onePct(s[key]/s.picks)
}
$('marketMode').onclick=async()=>{
 selectLab(false)
 $('singleReplay').hidden=true;$('singleMode').setAttribute('aria-pressed',false)
 $('marketView').hidden=false;$('marketMode').setAttribute('aria-pressed',true)
 $('rules').hidden=true
 document.querySelector('.tmTitle p').textContent='Compare stock movements across four market conditions.'
 try{
  if(!marketData){
   const response=await fetch('/market-results.json')
   if(!response.ok)throw Error()
   marketData=await response.json()
  }
  showSwitching();showMarket()
 }catch{$('marketScore').textContent='Unable to load results. Select Market conditions to retry.'}
}
$('marketGuide').onclick=()=>show('Market condition test','<p>At each forecast close, we use SPY’s past 20 sessions. High volatility takes priority when the standard deviation of daily log returns exceeds the 75th percentile of the previous 252 available readings (or all earlier readings if fewer).</p><p>Otherwise, a 20-session return of +2% or more is bullish, −2% or less is bearish, and the rest is sideways. Each screen belongs to one group.</p><p>Using 2023–24 only, the adaptive rule chooses the signal with the most top-ten hits among those that also beat live probability error. Ties use lower Brier scores. It keeps the live model unless both measures improve and at least five training windows are available.</p><p>We froze those choices for 2025–26. Results use the same reconstructed S&amp;P 500 movers and 48 non-overlapping windows. We have explored these dates before. The best signal shown for a group is a hindsight comparison.</p><p>All movement tests use daily closes relative to entry. A stock can reach +5% and still end lower. Brier measures forecast error for the original +5% target across all candidates, lower is better. The other measures describe the top ten picks. They are not separate model targets.</p>')
function showSwitching(){
 const {overall,years,interval,hitRange}=marketData,live=overall[0],adaptive=overall.at(-1)
 const summary=measures.slice(0,4).map((key,i)=>'<div><small>'+marketLabels[i]+'</small><b>'+onePct(adaptive[key]/adaptive.picks)+'</b><small>Live '+onePct(live[key]/live.picks)+'</small></div>').join('')
 $('marketScore').innerHTML='<div class="tmMetrics">'+summary+'</div><p><b>Adaptive '+adaptive.hits+'/'+adaptive.picks+' vs. live '+live.hits+'/'+live.picks+'.</b> Switching signals found one fewer run across 48 windows. Brier improved from '+live.brier.toFixed(6)+' to '+adaptive.brier.toFixed(6)+' across '+live.count.toLocaleString('en-US')+' forecasts. Neither change was conclusive.</p><details><summary>Annual results and uncertainty</summary><div class="scroll"><table><thead><tr><th>Period</th><th>Live hits</th><th>Adaptive hits</th><th>Live Brier</th><th>Adaptive Brier</th></tr></thead><tbody>'+years.map((y,i)=>'<tr><td>'+(2025+i)+'</td><td>'+marketValue(y[0],'hits')+'</td><td>'+marketValue(y.at(-1),'hits')+'</td><td>'+marketValue(y[0],'brier')+'</td><td>'+marketValue(y.at(-1),'brier')+'</td></tr>').join('')+'</tbody></table></div><p>Approximate 99% ranges for adaptive minus live, from 10,000 paired resamples of whole windows. Hit rate '+hitRange.map(points).join(' to ')+'. Brier '+interval.map(errDelta).join(' to ')+'. Both include zero.</p></details>'
}
$('marketMetric').onchange=showMarket
function showMarket(){
 const {groups,names}=marketData,key=$('marketMetric').value,metric=marketLabels[measures.indexOf(key)]
 function order(group){
  return group.scores.slice(0,-1).map((s,i)=>({...s,i})).sort((a,b)=>key==='brier'?a.brier-b.brier:b[key]-a[key]||a.brier-b.brier)
 }
 $('marketGroups').innerHTML=groups.map((g,i)=>{
  const sorted=order(g),best=sorted[0],n=sorted.filter(s=>s[key]===best[key]).length
  return '<button data-group="'+i+'" aria-pressed="'+(marketIndex===i)+'">'+g.title+'<small class="'+(best.n<5?'warn':'')+'">'+best.n+' windows'+(best.n<5?' · Very limited':'')+'</small><span>'+marketValue(best,key)+'</span><small>'+(n>1?n+' models tied':names[best.i])+'</small></button>'
 }).join('')
 const g=groups[marketIndex],ranked=order(g),live=g.scores[0],choice=g.scores[g.selected]
 const extra=key==='brier'?'hits':'brier'
 const head='<tr><th>Model</th><th>'+metric+'</th><th>vs. live</th><th>'+(extra==='hits'?'Reached +5%':'Brier ↓')+'</th></tr>'
 $('marketDetails').innerHTML='<p><b>'+g.title+' · '+g.training+' training windows.</b> The adaptive rule chose '+names[g.selected]+' using 2023–24 data. It scored '+marketValue(choice,key)+' on the later screens. '+(live.n<5?'Too few windows to judge a winner. ':'')+'The table ranks models in hindsight. “All three” combines RSI, crossover and volatility compression.</p><div class="scroll"><table><thead>'+head+'</thead><tbody>'+ranked.map(s=>{
  const diff=s[key]-live[key],better=key==='brier'?diff<0:diff>0
  return '<tr class="'+(s.i===g.selected?'selected':'')+'"><td>'+names[s.i]+(s.i===g.selected?' <small>· Chosen</small>':'')+'</td><td>'+marketValue(s,key)+'</td><td class="'+(diff===0?'':better?'gain':'loss')+'">'+(key==='brier'?errDelta(diff):(diff>0?'+':'')+diff)+'</td><td>'+marketValue(s,extra)+'</td></tr>'
 }).join('')+'</tbody></table></div><details><summary>View '+g.title.toLowerCase()+' screen dates</summary><div class="scroll"><table><thead><tr><th>Forecast date</th><th>SPY 20-day return</th><th>Daily volatility</th><th>High volatility cutoff</th></tr></thead><tbody>'+g.dates.map(x=>'<tr><td>'+date(x.date)+'</td><td>'+onePct(x.move)+'</td><td>'+(x.vol*100).toFixed(3)+'%</td><td>'+(x.threshold*100).toFixed(3)+'%</td></tr>').join('')+'</tbody></table></div></details>'
}
$('marketGroups').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 marketIndex=+b.dataset.group;showMarket()
 $('marketGroups').querySelector('[aria-pressed=true]').focus({preventScroll:true})
}
