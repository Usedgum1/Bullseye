let indicatorData,chosenIndicator=9,combined=true
const points=v=>(v>0?'+':'')+(100*v).toFixed(2)+' pp'
const errDelta=v=>(v>0?'+':'')+v.toFixed(6)
$('indicatorMode').onclick=async()=>{
 selectLab(false)
 $('singleReplay').hidden=true;$('singleMode').setAttribute('aria-pressed',false)
 $('indicatorView').hidden=false;$('indicatorMode').setAttribute('aria-pressed',true)
 $('rules').hidden=true
 document.querySelector('.tmTitle p').textContent='Compare individual signals and combinations against the live model.'
 try{
  if(!indicatorData){
   const r=await fetch('/indicator-results.json')
   if(!r.ok)throw Error()
   indicatorData=await r.json()
  }
  paintIndicators()
 }catch{$('indicatorSummary').textContent='Could not load results. Select Indicators to retry.'}
}
$('indicatorGuide').onclick=()=>show('Indicator test design','<p>Every test starts with the unchanged live model, using equal weights for similar periods and Monte Carlo. Signals use data through the forecast close. The candidates and dates are identical across models.</p><p>Using only 2023–24, we grouped each signal into ranges. For each range, we measured how much actual hit rates exceeded predicted rates, subtracted the average error across all ranges, and shrank that adjustment toward zero using 250 extra observations with no adjustment. For combinations, we add the original adjustments together and limit the final probability to 0–100%. Missing signals contribute zero. We did not fit new weights or interactions.</p><p>We fixed these adjustments before scoring 2025 and 2026. Lower Brier scores mean more accurate probabilities across all stocks. Top 10 hits count each model’s own ten highest-ranked stocks per window. A hit is a close at least 5% above entry within 10 sessions.</p><p>The approximate 99% intervals use 10,000 paired resamples of whole windows. We chose these combinations after looking at individual results on the same dates, so treat the comparisons as exploratory. Neighbors in time can still be related. These periods were already explored in Model lab. Verify promising changes on fresh dates.</p>')
$('indicatorPeriod').onchange=paintIndicators
function signalMode(on){
 combined=on;chosenIndicator=on?9:5
 $('comboTests').setAttribute('aria-pressed',on)
 $('singleTests').setAttribute('aria-pressed',!on)
 paintIndicators()
}
$('comboTests').onclick=()=>signalMode(true)
$('singleTests').onclick=()=>signalMode(false)
function paintIndicators(){
 if(!indicatorData)return
 const key=$('indicatorPeriod').value,{models,groups}=indicatorData,{stats,windows}=groups[key],base=stats[0]
 const labels=['Live model',...models.map(m=>m.name)]
 const indices=combined?[0,6,7,8,9]:[0,1,2,3,4,5]
 const best=indices.reduce((j,i)=>stats[i].brier<stats[j].brier?i:j,0)
 const mostHits=Math.max(...indices.map(i=>stats[i].hits))
 const tied=indices.filter(i=>stats[i].hits===mostHits)
 const winner=tied.length===1?labels[tied[0]]:tied.length+' tied at '+mostHits+' hits'
 $('indicatorSummary').innerHTML='<div><small>Forecasts · '+windows+' windows</small><b>'+base.count.toLocaleString('en-US')+'</b></div><div><small>Lowest Brier score</small><b>'+labels[best]+'</b></div><div><small>Most top 10 hits</small><b>'+winner+'</b></div>'
 $('indicatorTable').innerHTML='<table><thead><tr><th>Model addition</th><th>Brier ↓</th><th>Change</th><th>Top 10 hits</th><th>Hit rate</th><th>Extra hits</th></tr></thead><tbody>'+indices.map(i=>{
  const s=stats[i]
  const d=s.brier-base.brier,h=s.hits-base.hits
  return '<tr data-choice="'+i+'" class="'+(chosenIndicator===i?'selected':'')+'"><td>'+(i?'<button aria-pressed="'+(i===chosenIndicator)+'">'+labels[i]+'</button>':labels[i])+'</td><td>'+s.brier.toFixed(6)+'</td><td class="'+(d<0?'gain':d>0?'loss':'')+'">'+(i?errDelta(d):'—')+'</td><td>'+s.hits+' / '+s.picks+'</td><td>'+onePct(s.hits/s.picks)+'</td><td class="'+(h>0?'gain':h<0?'loss':'')+'">'+(i?(h>0?'+':'')+h:'—')+'</td></tr>'
 }).join('')+'</tbody></table>'
 $('indicatorTable').onclick=e=>{
  const i=Number(e.target.closest('tr')?.dataset.choice)
  if(i){chosenIndicator=i;paintIndicators();$('indicatorTable').querySelector('[aria-pressed=true]').focus({preventScroll:true})}
 }
 const m=models[chosenIndicator-1],s=stats[chosenIndicator]
 const components=m.parts?m.parts.map(index=>models[index]):[m]
 const description=m.parts?components.map(x=>x.name).join(' + ')+'. Each adjustment is added to the live forecast.':m.description
 const details=components.map(x=>'<h3>'+x.name+'</h3><p>'+x.description+'</p>'+x.bins.map(b=>'<div class="metric"><span>'+b.label+' · '+b.count.toLocaleString('en-US')+' forecasts</span><b>'+points(b.shift)+'</b></div>').join('')).join('')
 const singles=[1,2,3,4,5]
 const leader=singles.reduce((a,b)=>stats[a].hits>=stats[b].hits?a:b)
 const comparison=combined?'<p>Best single signal by hits · '+labels[leader]+' had '+stats[leader].hits+' of '+stats[leader].picks+'. These combinations reuse the same evaluation dates.</p>':''
 const uncertain=[s.interval,s.hitRange].every(([lo,hi])=>lo<=0&&hi>=0)
 $('indicatorDetail').innerHTML='<h2>'+m.name+'</h2><p>'+description+'</p>'+comparison+'<div class="indStats"><div><small>Lower error than live</small><b>'+s.wins+' of '+windows+' windows</b></div><div><small>99% range · Brier change</small><b>'+s.interval.map(errDelta).join(' to ')+'</b></div><div><small>99% range · Hit rate change</small><b>'+s.hitRange.map(points).join(' to ')+'</b></div></div><p>'+(key==='early'?'These dates were used to fit the adjustments.':uncertain?'Both ranges include zero. This test cannot establish a reliable difference.':'These results need confirmation on new dates.')+(s.missing?' '+s.missing+' missing signal'+(s.missing===1?' used':'s used')+' the live forecast.':'')+'</p><details><summary>See adjustments learned in 2023–24</summary><p>Changes are in percentage points (pp). Each is added to the live probability.</p>'+details+'</details>'
}
