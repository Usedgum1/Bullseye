;(function(){
 let data
 const pct=v=>(v*100).toFixed(1)+'%'
 const signed=v=>(v>0?'+':'')+v
 const table=(headers,rows)=>'<div class="scroll"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'
 const metric=(name,val)=>'<div><small>'+name+'</small><b>'+val+'</b></div>'
 const message=s=>'<div class="tmMessage">'+s+'</div>'
 function draw(){
  const period=$('riskPeriod').value,d=data.periods[period],base=d.scores[0],test=d.scores[data.index]
  const n=d.picks/10,delta=test.hits-base.hits
  const headers=['Ranking','+5% first','−3% first','Neither','Hit rate']
  const row=(r,name)=>'<tr'+(r===test?' class="riskChosen"':'')+'><td>'+name+'</td><td class="gain">'+r.hits+'</td><td class="loss">'+r.down+'</td><td>'+r.timeout+'</td><td><b>'+pct(r.hits/d.picks)+'</b></td></tr>'
  const interval=d.interval.map(x=>signed(+x.toFixed(2))).join(' to ')
  $('riskSummary').innerHTML='<div class="tmMetrics">'+metric('Current',pct(base.hits/d.picks))+metric('Risk adjusted',pct(test.hits/d.picks))+metric('Change in hits',signed(delta)+' of '+d.picks)+metric('Change in −3% first',signed(test.down-base.down))+'</div>'+
   table(headers,[row(base,'Current'),row(test,'Risk adjusted')])+
   message((period==='tune'?'Tuning period. The current ranking beat all four penalties here. ':'')+'The adjusted ranking won '+d.wins+' screens, lost '+d.losses+' and tied '+(n-d.wins-d.losses)+'. The estimated 95% interval for the change in hit rate is '+interval+' percentage points.'+(d.interval[0]<=0&&d.interval[1]>=0?' It includes zero, so the improvement is uncertain.':''))+
   '<details><summary>Compare all risk penalties</summary>'+message('The 2024 test selected a '+test.weight+'× penalty among the four alternatives. Other weights are exploratory. A larger penalty moves stocks with higher estimated downside risk further down the list.')+table(headers,d.scores.map((r,i)=>row(r,i?r.weight+'×'+(r===test?' · Selected':''):'Current')))+message('Downside forecast error across '+d.n.toLocaleString('en-US')+' candidates was '+d.brier.toFixed(4)+' versus '+d.ref.toFixed(4)+' for the training average (Brier score, lower is better).')+'</details>'
  const dates=data.windows.filter(w=>period==='later'?w.from>='2025':w.from.startsWith(period==='tune'?'2024':period))
  $('riskDate').innerHTML=dates.reverse().map(w=>'<option value="'+w.from+'">'+date(w.from)+'</option>').join('')
  showDate()
 }
 function showDate(){
  const w=data.windows.find(r=>r.from===$('riskDate').value)
  if(!w)return
  const [base,test]=w.lists,added=test.filter(r=>!base.some(b=>b.k===r.k)).length
  const rank=(list,k)=>list.findIndex(r=>r.k===k)+1||'—'
  const rows=[...test,...base.filter(r=>!test.some(t=>t.k===r.k))].map(r=>{
   const before=rank(base,r.k),after=rank(test,r.k)
   return '<tr><td>'+r.k+(before==='—'?' · Added':after==='—'?' · Removed':'')+'</td><td>'+before+'</td><td>'+after+'</td><td>'+runLabel(r.prob)+'</td><td>'+pct(r.risk)+'</td><td class="'+(r.result==='up'?'gain':r.result==='down'?'loss':'')+'">'+({up:'+5% first',down:'−3% first',timeout:'Neither'})[r.result]+'</td></tr>'
  })
  const hits=list=>list.filter(r=>r.result==='up').length
  $('riskRows').innerHTML=message('Through '+date(w.to)+' · '+added+(added===1?' replacement':' replacements')+' · '+hits(base)+' current hits vs. '+hits(test)+' adjusted hits. Risk is the estimated chance of −3% first.')+table(['Stock','Current rank','New rank','Any +5%','Risk','Outcome'],rows)
 }
 $('riskDate').onchange=showDate
 $('riskPeriod').onchange=()=>{if(data)draw()}
 $('riskGuide').onclick=()=>show('Downside risk test','<p>A hit requires a close at least 5% above entry before a close 3% below it over the next ten sessions. Neither counts as a miss. Intraday moves are excluded.</p><p>Logistic regression estimates the risk of −3% first using the current forecast, past returns, volatility, downside moves, drawdowns and previous outcomes. We rerank the current top 30 by subtracting a fraction of this risk from the forecast for any +5% close. The score is used only for ranking.</p><p>We trained on 2023 and chose the penalty with the most 2024 hits among 0.25×, 0.5×, 1× and 2×. Ties favor fewer downside hits, then less penalty. We refit on 2023–24 and froze the rule for 2025–26.</p><p>We resampled whole paired screens 10,000 times to estimate uncertainty. These dates have been used in previous experiments. Results are exploratory and do not change the live screener.</p>')
 $('riskMode').onclick=async()=>{
  selectLab(false)
  $('singleReplay').hidden=$('rules').hidden=true
  $('singleMode').setAttribute('aria-pressed',false)
  $('riskView').hidden=false;$('riskMode').setAttribute('aria-pressed',true)
  document.querySelector('.tmTitle p').textContent='Compare the same ten-stock limit with and without a downside penalty.'
  try{
   if(!data){
    $('riskSummary').textContent='Loading risk forecasts…'
    const response=await fetch('/risk-results.json')
    if(!response.ok)throw Error()
    data=await response.json()
   }
   draw()
  }catch{data=null;$('riskSummary').textContent='Could not load the test. Select Downside risk again to retry.'}
 }
})()