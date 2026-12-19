const liveMix=[50,50,0],testedMix=[0,25,75]
let trials,periodKey='later',pickCount=10,labLoading=false
function selectLab(on){
 $('comboMode').setAttribute('aria-pressed',false);$('comboView').hidden=true
 $('riskMode').setAttribute('aria-pressed',false);$('riskView').hidden=true
 $('selectMode').setAttribute('aria-pressed',false);$('selectView').hidden=true
 $('firstMode').setAttribute('aria-pressed',false);$('firstView').hidden=true
 $('marketMode').setAttribute('aria-pressed',false);$('marketView').hidden=true
 $('indicatorMode').setAttribute('aria-pressed',false);$('indicatorView').hidden=true
 $('singleReplay').hidden=on;$('lab').hidden=!on
 $('singleMode').setAttribute('aria-pressed',!on);$('labMode').setAttribute('aria-pressed',on)
 document.querySelector('.tmTitle p').textContent=on?'Change the model weights and compare the same historical screens.':'Rank stocks at a past close, then reveal what happened.'
 $('rules').hidden=on
 if(on)loadLab()
}
$('singleMode').onclick=()=>selectLab(false)
$('labMode').onclick=()=>selectLab(true)
async function loadLab(){
 if(trials||labLoading)return
 labLoading=true
 try{
  const response=await fetch('/trials.json')
  if(!response.ok)throw Error()
  trials=await response.json()
  paintLab()
 }catch{
  trials=null
  $('labSummary').innerHTML='<p>Results could not load.</p><button onclick="loadLab()">Retry</button>'
 }finally{labLoading=false}
}
$('labGuide').onclick=()=>show('Test design','<p>Each screen ranks that day’s reconstructed S&amp;P 500 movers for a 5% closing gain within 10 trading sessions. We start on the first trading day of each year and advance by 10 sessions. Partial windows at year-end are dropped.</p><p>We compared 15 weight combinations in 25-point steps on 2023–24. The lowest average squared probability error gave the tested mix of 75% historical rate and 25% Monte Carlo. We checked it separately in 2025 and 2026.</p><p>Lower Brier scores mean better probability estimates across all scored stocks. The hit rate counts each model’s own highest-ranked picks. Incomplete outcomes are excluded after ranking. Hits are not investment returns.</p><p>Stocks share market conditions. Small differences can be noise. If you adjust weights after viewing later results, those years become exploratory. Test your revised model on fresh dates before trusting it.</p>')
function getMix(){
 const h=+$('historyWeight').value
 $('similarWeight').max=100-h
 const s=Math.min(+$('similarWeight').value,100-h)
 return [s,100-h-s,h]
}
function mixLabels(){
 const [s,m,h]=getMix()
 $('historyValue').textContent=h+'%';$('similarValue').textContent=s+'%';$('monteValue').textContent=m+'%'
 $('mixStrip').innerHTML=[h,s,m].map(n=>'<i style="width:'+n+'%"></i>').join('')
}
$('restoreWeights').onclick=()=>{$('historyWeight').value=testedMix[2];$('similarWeight').value=0;mixLabels();paintLab()}
let labTimer
for(const key of ['historyWeight','similarWeight'])$(key).oninput=()=>{mixLabels();clearTimeout(labTimer);labTimer=setTimeout(paintLab,90)}
mixLabels()
function paintLab(){
 if(!trials)return
 const mix=getMix(),periods={later:'2025–26',check:'2025',follow:'2026',early:'2023–24'}
 const blocks=trials.filter(x=>periodKey==='early'?x.to<'2025':periodKey==='later'?x.from>='2025':x.from.startsWith(periods[periodKey]))
 const live=compareBlocks(blocks,liveMix,pickCount),test=compareBlocks(blocks,mix,pickCount),base=compareBlocks(blocks,[0,0,100],pickCount)
 const delta=test.brier-live.brier,points=100*(test.rate-live.rate)
 const headline=Math.abs(delta)<.000005?'Same forecast error':delta<0?'Lower forecast error':'Higher forecast error'
 const change=Math.abs(points)<.005?'Hit rate tied':Math.abs(points).toFixed(1)+' points '+(points>0?'higher':'lower')+' hit rate'
 const customMix=mix.some((v,i)=>v!==testedMix[i])
 const head='<div class="labHeader"><b>'+periods[periodKey]+(periodKey==='early'?' · Development':' · Later dates')+'</b><small>'+blocks.length+' windows</small></div>'
 const row=(label,v)=>'<div class="labLine"><span>'+label+'</span><b>'+v.brier.toFixed(5)+'</b><b>'+onePct(v.rate)+'</b><span>'+v.hits+'/'+v.selected+'</span></div>'
 $('labSummary').innerHTML=head+'<h2>'+headline+' · '+change+'</h2><div class="labLine"><small>Model</small><small>Brier ↓</small><small>Top '+pickCount+'</small><small>Hits</small></div>'+row('Live',live)+row('Test',test)+row('History',base)+'<p>'+live.count.toLocaleString('en-US')+' forecasts · '+live.missing+' incomplete. Lower Brier is better.</p>'
 const selector='<div class="actions"><select id="labPeriod" aria-label="Evaluation period">'+Object.entries(periods).map(([key,name])=>'<option value="'+key+'" '+(key===periodKey?'selected':'')+'>'+name+(key==='early'?' · Development':'')+'</option>').join('')+'</select><select id="labTop" aria-label="Picks per window">'+[5,10,25,50].map(v=>'<option value="'+v+'" '+(v===pickCount?'selected':'')+'>Top '+v+'</option>').join('')+'</select></div>'
 const details=live.windows.map((v,i)=>{
  const other=test.windows[i],diff=other.hits-v.hits
  return '<tr><td><button data-index="'+i+'">'+date(v.from)+'</button></td><td>'+date(v.to)+'</td><td>'+v.hits+'/'+v.selected+'</td><td>'+other.hits+'/'+other.selected+'</td><td class="'+(diff>0?'gain':diff<0?'loss':'')+'">'+(diff>0?'+':'')+diff+'</td><td>'+(v.error/v.count).toFixed(4)+'</td><td>'+(other.error/other.count).toFixed(4)+'</td></tr>'
 }).join('')
 $('labDetail').innerHTML='<div class="tmBar"><div><h2>Window results</h2><p>Select a start date to compare picks.</p></div>'+selector+'</div><p class="tmMessage">'+(customMix?'Custom mix · These results are exploratory. Changing weights here leaves the live screener unchanged.':'The tested mix was selected on 2023–24 by lowest Brier score. The 2025 and 2026 results were evaluated afterward.')+'</p><div class="scroll"><table><thead><tr><th>Start</th><th>End</th><th>Live hits</th><th>Test hits</th><th>Difference</th><th>Live Brier</th><th>Test Brier</th></tr></thead><tbody>'+details+'</tbody></table></div>'
 $('labPeriod').onchange=e=>{periodKey=e.target.value;paintLab()}
 $('labTop').onchange=e=>{pickCount=+e.target.value;paintLab()}
 $('labDetail').onclick=e=>{
  const button=e.target.closest('button[data-index]')
  if(!button)return
  const i=+button.dataset.index,x=live.windows[i],y=test.windows[i]
  const item=r=>'<span>'+r.k+' <small>'+runLabel(r.p)+'</small> <b class="'+(r.hit?'gain':'loss')+'">'+(r.hit===null?'N/A':r.hit?'Hit':'Miss')+'</b></span>'
  show(date(x.from),'<p>+5% through '+date(x.to)+' · Ranked by forecast</p><div class="pair"><b>Live</b><b>Test</b>'+x.picks.map((r,j)=>item(r)+item(y.picks[j])).join('')+'</div>')
 }
}
