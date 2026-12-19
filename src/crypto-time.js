let cryptoRun=null,cryptoResults=null,cryptoReplayReady=false
function cryptoHistory(){
 const rows=cryptoRows(),last=cryptoLast()
 return rows.slice(0,last+1)
}
function cryptoIndex(rows,d){return rows.findLastIndex(r=>r[0]<=d)}
function scoreCryptoRun(rows,run){
 const closes=rows.slice(run.i+1,run.i+1+run.n).map(r=>r[1])
 if(closes.length!==run.n)return {...run,pending:true}
 const hit=closes.findIndex(v=>v>=run.entry*(1+run.gain/100))
 const returns=closes.map(v=>100*(v/run.entry-1))
 return {...run,hit:+(hit>=0),first:hit>=0?rows[run.i+hit+1][0]:null,peak:Math.max(...returns),low:Math.min(...returns),end:returns.at(-1)}
}
function cryptoWalkForward(){
 const rows=cryptoHistory(),model=prepare(rows),last=model.p.length-1,tests=[]
 for(const step of forecastWindows(model,last,cryptoDays,cryptoTarget))tests.push({...step,date:rows[step.i][0]})
 return tests
}
function paintCryptoWalk(){
 const tests=cryptoWalkForward()
 if(!tests.length){$('cryptoWalk').innerHTML='<p class="tmMessage">No completed windows yet.</p>';return}
 const {correct,total,rate,calls,hits}=summarizeAccuracy(tests)
 const score=k=>mean(tests.map(t=>(t[k]-t.hit)**2))
 const observed=tests.reduce((s,t)=>s+t.hit,0)
 $('cryptoWalk').innerHTML='<div class="tmMetrics">'+[['Wins',correct+' / '+total],['Win rate',pct(rate)],['Hit-call wins',calls?hits+' / '+calls:'None'],['Mean forecast',pct(mean(tests.map(t=>t.prob)))],['Model Brier',score('prob').toFixed(4)]].map(([name,v])=>'<div><small>'+name+'</small><b>'+v+'</b></div>').join('')+'</div><p class="tmMessage">'+tests.length+' non-overlapping +'+cryptoTarget+'% / '+cryptoDays+'-day forecasts. Observed hits '+observed+' of '+tests.length+'. Historical-rate Brier '+score('base').toFixed(4)+'. A correct miss also counts as a win. This reuses the live 50/50 estimator and does not change stock ranking.</p>'
}
function loadCryptoReplay(){
 const rows=cryptoHistory()
 if(rows.length<250){$('cryptoTmNote').textContent='Bitcoin history is still loading.';return}
 $('cryptoAsOf').min=rows[249][0]
 $('cryptoAsOf').max=rows.at(-1)[0]
 $('cryptoGoal').value=cryptoTarget
 $('cryptoHorizon').value=cryptoDays
 if(!cryptoReplayReady){
  const fallback=rows[Math.max(249,rows.length-1-cryptoDays)][0]
  $('cryptoAsOf').value=fallback
  cryptoReplayReady=true
 }
 $('cryptoRun').disabled=false
 $('cryptoTmNote').textContent='History · '+date(rows[249][0])+' – '+date(rows.at(-1)[0])+' · UTC daily closes, weekends included.'
 paintCryptoWalk()
}
function resetCryptoReplay(){
 cryptoRun=cryptoResults=null
 $('cryptoReplayBody').replaceChildren()
 if(cryptoReplayReady)loadCryptoReplay()
}
function renderCryptoReplay(){
 const rows=cryptoHistory(),{i,n,gain}=cryptoRun,result=cryptoResults,deadline=rows[i+n]?.[0]
 let html='<article class="tmResults"><div class="tmBar"><div><h2>'+(result?'Results':'Locked prediction')+' · '+date(rows[i][0])+'</h2><p>+'+gain+'% within '+n+' days'+(deadline?' · Through '+date(deadline):' · Window still open')+'</p></div><div class="actions">'
 if(deadline)html+='<button class="link" id="cryptoReveal">'+(result?'Hide outcomes':'Reveal outcomes')+'</button>'
 html+='</div></div>'
 if(!deadline)html+='<p class="tmMessage">Only '+(rows.length-1-i)+' of '+n+' days are available. Choose an earlier date to score the forecast.</p>'
 else if(result&&!result.pending){
  const win=(result.prob>=.5)===Boolean(result.hit)
  html+='<div class="tmMetrics">'+[['Forecast',pct(result.prob)],['Outcome',result.hit?'Hit':'Miss'],['Call',win?'Win':'Missed call'],['Peak',(result.peak>=0?'+':'')+result.peak.toFixed(2)+'%'],['End',(result.end>=0?'+':'')+result.end.toFixed(2)+'%']].map(([name,v])=>'<div><small>'+name+'</small><b>'+v+'</b></div>').join('')+'</div><p class="tmMessage">'+(result.hit?'Bitcoin first closed at the target on '+date(result.first)+'.':'No close reached the target in this window.')+' Low '+(result.low>=0?'+':'')+result.low.toFixed(2)+'%. Similar periods '+pct(result.near)+' · Monte Carlo '+pct(result.sim)+' · Historical rate '+pct(result.base)+'.</p>'
 }
 html+='<div class="scroll"><table><thead><tr><th>Coin</th><th>Entry</th><th>Forecast</th>'+(result?'<th>First hit</th><th>Peak</th><th>Low</th><th>End return</th>':'<th>Similar periods</th><th>Monte Carlo</th><th>Historical rate</th>')+'</tr></thead><tbody>'
 const row=result||cryptoRun
 html+='<tr><td><div class="identity">BTC-USD<small>Bitcoin USD</small></div></td><td>'+cryptoMoney(row.entry)+'</td><td><b>'+runLabel(row.prob)+'</b></td>'
 html+=result?(result.pending?'<td colspan="4">Incomplete</td>':'<td>'+(result.hit?'<span class="gain">'+date(result.first,{month:'short',day:'numeric'})+'</span>':'Miss')+'</td><td>'+signed(result.peak)+'</td><td>'+signed(result.low)+'</td><td>'+signed(result.end)+'</td>'):'<td>'+onePct(row.near)+'</td><td>'+onePct(row.sim)+'</td><td>'+onePct(row.base)+'</td>'
 html+='</tr></tbody></table></div></article>'
 $('cryptoReplayBody').innerHTML=html
 if($('cryptoReveal'))$('cryptoReveal').onclick=()=>{cryptoResults=cryptoResults?null:scoreCryptoRun(rows,cryptoRun);renderCryptoReplay()}
}
$('cryptoGoal').innerHTML=[2,3,5,7,10,15,20].map(v=>'<option value="'+v+'">+'+v+'%</option>').join('')
$('cryptoHorizon').innerHTML=[5,10,15,20,30].map(v=>'<option value="'+v+'">'+v+' days</option>').join('')
$('cryptoGoal').value=5;$('cryptoHorizon').value=10
$('cryptoReplayForm').oninput=resetCryptoReplay
$('cryptoReplayForm').onsubmit=e=>{
 e.preventDefault()
 const rows=cryptoHistory(),i=cryptoIndex(rows,$('cryptoAsOf').value),n=+$('cryptoHorizon').value,gain=+$('cryptoGoal').value
 if(i<249||n<1){$('cryptoTmNote').textContent='Choose a date with at least 250 earlier daily closes.';return}
 cryptoTarget=gain;cryptoDays=n
 if(!cryptoShort())cryptoHorizon=String(n)
 recomputeCrypto()
 const hist=prepare(rows.slice(0,i+1).map(r=>[r[0],r[1]]))
 const forecast=estimate(hist,hist.p.length-1,n,gain)
 cryptoRun={i,n,gain,entry:rows[i][1],...forecast}
 cryptoResults=null
 $('cryptoTmNote').textContent='Forecast uses only closes through '+date(rows[i][0])+'. Later prices stay hidden until you reveal outcomes.'
 renderCryptoReplay()
 paintCryptoWalk()
}
$('cryptoRules').onclick=()=>show('How Bitcoin replay works','<p>Pick a past UTC date. The forecast uses only Bitcoin closes through that date. Later prices stay hidden until you reveal outcomes.</p><p>Bitcoin trades every day, including weekends. A run means at least one of the next N daily closes reaches the target. The live estimate still averages similar periods and Monte Carlo equally. The historical rate is Bitcoin’s own completed-window hit rate.</p><p>Wins count correct hit calls and correct miss calls at the 50% cutoff. Walk-forward scores use non-overlapping windows and exclude the unfinished UTC day. This machine does not change stock ranking.</p>')
$('cryptoBackToCoin').onclick=()=>showAppPage('crypto')
