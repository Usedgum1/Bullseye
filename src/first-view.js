let firstData,firstGroup=1,firstLists,firstIndex,firstShown=false
const firstNames=['Current model','First-hit model']
$('firstMode').onclick=async()=>{
 selectLab(false)
 $('singleReplay').hidden=true;$('singleMode').setAttribute('aria-pressed',false)
 $('firstView').hidden=false;$('firstMode').setAttribute('aria-pressed',true)
 $('rules').hidden=true
 document.querySelector('.tmTitle p').textContent='Which came first, the target or the downside limit?'
 try{
  if(!firstData){
   const response=await fetch('/first-results.json')
   if(!response.ok)throw Error()
   firstData=await response.json()
  }
  paintFirst()
  if(archive)enableFirst()
  else if(!fetching)await loadReplay()
 }catch{$('firstScore').textContent='Unable to load comparison. Select First hit to retry.'}
}
$('firstGuide').onclick=()=>show('First-hit test','<p>Both models use the same candidates, forecast dates and 50/50 blend of 60 similar periods and 2,000 simulated paths. The current model predicts any +5% close. The new model only counts it if no earlier close reached −3% or lower.</p><p>We rank each model separately at entry, then score both top tens against the stricter rule over the next ten daily closes. The first threshold reached decides the result. Neither threshold is a timeout. A timeout counts as a non-hit. Intraday moves and trade execution are not modeled.</p><p>The aggregate uses the same non-overlapping windows as Model lab. Single-date comparisons are independent of the period selector. Incomplete paths without a decisive close stay pending. The 95% interval resamples paired windows 10,000 times. These historical dates have been explored previously.</p><p>Because the two models forecast different events, we compare their stock picks directly. We compare first-hit probability error with each stock’s historical first-hit rate, using all eligible candidates. Lower Brier scores are better.</p>')
$('firstPeriod').onchange=()=>{if(firstData)paintFirst()}
function paintFirst(){
 const d=firstData.periods[$('firstPeriod').value], [live,test]=d.models
 const diff=test.hits-live.hits
 const row=(s,j)=>'<tr><td>'+firstNames[j]+'</td><td class="gain">'+s.hits+'</td><td class="loss">'+s.down+'</td><td>'+s.timeout+'</td><td><b>'+onePct(s.hits/s.picks)+'</b></td></tr>'
 $('firstScore').innerHTML='<div class="tmMetrics"><div><small>Current picks</small><b>'+onePct(live.hits/live.picks)+'</b></div><div><small>First-hit picks</small><b>'+onePct(test.hits/test.picks)+'</b></div><div><small>Change in hits</small><b>'+(diff>0?'+':'')+diff+' of '+live.picks+'</b></div><div><small>All candidates</small><b>'+onePct(d.actual/d.count)+'</b></div></div><div class="scroll"><table><thead><tr><th>Ranking</th><th>+5% first</th><th>−3% first</th><th>Neither</th><th>Hit rate</th></tr></thead><tbody>'+d.models.map(row).join('')+'</tbody></table></div><p>Of the current model’s '+d.original+' picks that reached +5%, '+(d.original-live.hits)+' had already fallen 3%. The first-hit model won '+d.win+' of '+d.n+' windows, lost '+d.loss+' and tied '+(d.n-d.win-d.loss)+'.</p><details><summary>Forecast error and uncertainty</summary><p>Across '+d.count.toLocaleString('en-US')+' forecasts, first-hit Brier was '+d.brier.toFixed(5)+' versus '+d.reference.toFixed(5)+' for the historical first-hit rate. The estimated 95% range for the difference in top-ten hit rates was '+d.interval.map(points).join(' to ')+'.</p></details>'
}
function enableFirst(){
 $('firstDate').min=archive.dates[249];$('firstDate').max=archive.dates.at(-1)
 $('firstRun').disabled=false
 if(!firstLists)$('firstList').innerHTML='<p>Choose a date and run the comparison to see each model’s top ten.</p>'
}
$('firstDate').oninput=()=>{firstLists=null;$('firstList').textContent=''}
$('firstForm').onsubmit=async e=>{
 e.preventDefault()
 const i=priorSession(archive.dates,$('firstDate').value)
 if(i<249)return
 $('firstRun').disabled=true;$('firstDate').disabled=true
 $('firstList').innerHTML='<p>Ranking stocks at the '+date(archive.dates[i])+' close…</p>'
 await new Promise(resolve=>setTimeout(resolve,30))
 try{
  firstIndex=i;firstShown=false;firstGroup=1
  firstLists=firstReplay(archive,i).map(list=>list.slice(0,10))
  drawFirstPicks()
 }catch{$('firstList').innerHTML='<p>Could not rank this date. Please try again.</p>'}
 finally{$('firstRun').disabled=false;$('firstDate').disabled=false}
}
function drawFirstPicks(){
 const list=firstLists[firstGroup],last=archive.dates[firstIndex+10]
 let markup='<div class="tmBar"><div class="actions">'+firstNames.map((name,i)=>'<button data-list="'+i+'" aria-pressed="'+(firstGroup===i)+'">'+name+'</button>').join('')+'</div><button class="link" id="toggleFirst">'+(firstShown?'Hide outcomes':'Reveal outcomes')+'</button></div>'
 markup+='<p>'+date(archive.dates[firstIndex])+' · '+(last?'Through '+date(last):'Window incomplete')+' · Forecast means '+(firstGroup?'+5% before −3%.':'any +5% close, even after a drop.')+'</p>'
 if(firstShown)markup+='<p>'+firstLists.map((a,i)=>{const s=countFirst(a);return firstNames[i]+' · '+s.hits+' hits, '+s.down+' downside first, '+s.timeout+' timeouts'+(s.pending?', '+s.pending+' pending':'')}).join('<br>')+'</p>'
 markup+='<div class="scroll"><table><thead><tr><th>Stock</th><th>Entry</th><th>Forecast</th><th>+5% target</th><th>−3% limit</th>'+(firstShown?'<th>First hit</th><th>Date</th><th>End return</th>':'')+'</tr></thead><tbody>'
 markup+=list.map((r,i)=>'<tr><td>'+(i+1)+' · '+r.k+'</td><td>$'+r.entry.toFixed(2)+'</td><td>'+runLabel(r.prob)+'</td><td>$'+(r.entry*1.05).toFixed(2)+'</td><td>$'+(r.entry*.97).toFixed(2)+'</td>'+(firstShown?'<td class="'+(r.result==='up'?'gain':r.result==='down'?'loss':'')+'">'+({up:'+5%',down:'−3%',timeout:'Neither',pending:'Pending'})[r.result]+'</td><td>'+(r.when&&r.result!=='timeout'?date(r.when,{month:'short',day:'numeric'}):'—')+'</td><td>'+(r.end===null?'—':signed(r.end*100))+'</td>':'')+'</tr>').join('')
 $('firstList').innerHTML=markup+'</tbody></table></div>'
 $('toggleFirst').onclick=()=>{firstShown=!firstShown;drawFirstPicks()}
 for(const button of $('firstList').querySelectorAll('[data-list]'))button.onclick=()=>{firstGroup=+button.dataset.list;drawFirstPicks()}
}
