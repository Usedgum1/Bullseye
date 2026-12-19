;(function(){
 const {score,grid,choose,limits,caps,floors}=combinedTest
 let windows,frozen,consistency,selected={k:10,min:70,max:60}
 const pct=r=>r.n?(100*r.rate).toFixed(1)+'%':'—'
 const cap=x=>x===100?'No cap':x+'%'
 const metric=(name,value)=>'<div><small>'+name+'</small><b>'+value+'</b></div>'
 const msg=text=>'<div class="tmMessage">'+text+'</div>'
 const same=r=>r.k===selected.k&&r.min===selected.min&&r.max===selected.max
 const period=y=>windows.filter(w=>y==='later'?w.from>='2025':w.from.startsWith(y))
 function draw(){
  if(!windows)return
  const {k,min,max}=selected,year=$('comboYear').value,blocks=period(year)
  const r=score(blocks,k,min,max),ref=score(blocks,k,min,100)
  $('comboMin').value=min
  $('comboFrozen').setAttribute('aria-pressed',same(frozen))
  $('comboExplore').setAttribute('aria-pressed',same({k:10,min:70,max:60}))
  const yearly=['2024','2025','2026'].map(y=>{
   const s=score(period(y),k,min,max)
   return y+(y==='2024'?' tuning':'')+' · '+pct(s)+' ('+s.h+'/'+s.n+')'
  })
  const label=same(frozen)?'Selected on 2024':'Exploratory'
  $('comboSummary').innerHTML=msg('<strong>'+label+' · Top '+k+' · Upside ≥ '+min+'% · '+(max===100?'No risk cap':'Risk ≤ '+max+'%')+'</strong>')+
   '<div class="tmMetrics">'+metric(year==='later'?'2025–26 hit rate':year+' hit rate',pct(r))+metric('Hits / picks',r.h+' / '+r.n)+metric('Without risk cap',pct(ref)+' · '+ref.h+'/'+ref.n)+metric('Screens used',r.active+' / '+r.total)+'</div>'+
   msg(yearly.join(' &nbsp; • &nbsp; ')+'<br>'+r.d+' fell first · '+r.t+' timed out · '+(r.total-r.active)+' screens skipped. '+(r.n<50?'Fewer than 50 picks. ':'')+consistency)
  const results=grid(blocks).filter(x=>x.min===min)
  $('comboGrid').innerHTML='<div class="scroll"><table><thead><tr><th>Max risk</th>'+limits.map(l=>'<th>Top '+l+'</th>').join('')+'</tr></thead><tbody>'+
   [...caps].reverse().map(c=>'<tr><td>'+cap(c)+'</td>'+results.filter(s=>s.max===c).map(s=>'<td><button class="'+(s.rate>.6?'over':'')+'" aria-pressed="'+same(s)+'" data-k="'+s.k+'" data-max="'+c+'" aria-label="Top '+s.k+', '+cap(c)+' maximum risk, '+pct(s)+', '+s.h+' of '+s.n+'">'+pct(s)+' <small>'+s.h+' / '+s.n+'</small></button></td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
   msg('Highlighted cells exceed 60%. A dash means no qualifying stocks. Several filters can select the same picks.')
 }
 $('comboMin').innerHTML=floors.map(x=>'<option value="'+x+'">'+x+'%</option>').join('')
 $('comboMin').onchange=e=>{selected.min=+e.target.value;draw()}
 $('comboYear').onchange=draw
 $('comboGrid').onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  selected.k=+b.dataset.k;selected.max=+b.dataset.max
  const left=$('comboGrid').querySelector('.scroll').scrollLeft
  draw()
  $('comboGrid').querySelector('.scroll').scrollLeft=left
  $('comboGrid').querySelector('[aria-pressed=true]').focus({preventScroll:true})
  if($('comboSummary').getBoundingClientRect().top<0)$('comboView').scrollIntoView()
 }
 $('comboFrozen').onclick=()=>{if(frozen){selected={...frozen};$('comboYear').value='later';draw()}}
 $('comboExplore').onclick=()=>{selected={k:10,min:70,max:60};$('comboYear').value='later';draw()}
 $('comboGuide').onclick=()=>show('Combined filters','<p>Upside predicts any +5% close. Risk estimates whether −3% comes first. These events can overlap, so the two forecasts need not add to 100%.</p><p>Apply both inclusive thresholds to all movers before taking up to 1, 3, 5 or 10 by upside probability. We use unrounded forecasts. A hit requires +5% before −3% over ten daily closes. Timeouts count as misses. A skipped screen contributes no picks.</p><p>We fit the downside model on 2023. For 2024 we chose the highest hit rate among capped rules with at least 30 picks and 13 active screens, breaking ties by pick count then coverage. We refit the model on 2023–24 for the 48 later screens.</p><p>We explored 180 combined rules and 20 uncapped comparisons. The 70 / 60 example was identified after looking at 2025–26. These results need fresh data for validation.</p>')
 $('comboMode').onclick=async()=>{
  selectLab(false)
  $('singleReplay').hidden=$('rules').hidden=true
  $('singleMode').setAttribute('aria-pressed',false)
  $('comboView').hidden=false;$('comboMode').setAttribute('aria-pressed',true)
  document.querySelector('.tmTitle p').textContent='Filter by upside and downside before ranking qualifying stocks.'
  try{
   if(!windows){
    const response=await fetch('/combined-results.json')
    if(!response.ok)throw Error()
    windows=await response.json()
    frozen=choose(windows)
    const years=['2025','2026'].map(y=>grid(period(y)))
    const both=years[0].filter((r,i)=>r.max<100&&r.rate>.6&&years[1][i].rate>.6).length
    consistency=(both?both+' combined rules':'No combined rule')+' exceeded 60% in both 2025 and 2026.'
   }
   draw()
  }catch{windows=null;$('comboSummary').textContent='Could not load results. Select Combined filters to retry.'}
 }
})()