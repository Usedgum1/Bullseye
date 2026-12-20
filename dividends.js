let dividendData=null,dividendPick=null,dividendLoading=false,dividendPage=1
let dividendDescending=true,dividendRequest=0
const dividendMoney=x=>x==null?'—':'$'+Number(x).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const dividendPct=x=>x==null?'—':Number(x).toFixed(2)+'%'
const dividendSigned=x=>x==null?'—':'<span class="'+(x>0?'gain':x<0?'loss':'flat')+'">'+(x>0?'+':'')+dividendPct(x)+'</span>'
const dividendColumns=[
 ['key','Stock'],['price','Price',dividendMoney],['yieldPct','TTM yield',v=>'<b class="gain">'+dividendPct(v)+'</b>'],
 ['score','Score',v=>'<b>'+(v??'—')+'</b>'],['payout','Paid / share',dividendMoney],['growth','Payout growth',dividendSigned],
 ['annual','1Y price',dividendSigned],['vol','Volatility',dividendPct],['draw','Max drawdown',dividendPct]
]
const dividendSort=$('dividendSort')
for(const [key,label] of dividendColumns){
 dividendSort.add(new Option(label,key))
 const th=document.createElement('th')
 th.scope='col'
 th.innerHTML='<button>'+label+'<span aria-hidden="true"></span></button>'
 th.firstChild.onclick=()=>sortDividends(key,key===dividendSort.value)
 $('dividendHeaders').append(th)
}
dividendSort.value='score'
function sortDividends(key,reverse){
 dividendDescending=reverse?!dividendDescending:!['key','vol'].includes(key)
 dividendSort.value=key
 resetDividendPage()
}
function dividendRows(){
 if(!dividendData)return []
 const q=$('dividendSearch').value.trim().toLowerCase()
 const key=dividendSort.value,floor=+$('dividendFloor').value,flags=$('dividendFlags').checked
 return dividendData.rows.filter(r=>r.payout>0&&r.yieldPct>=floor&&(flags||!r.flagged)&&
  (r.key+' '+r.name).toLowerCase().includes(q)).sort((a,b)=>{
   if(a[key]==null||b[key]==null)return Number(a[key]==null)-Number(b[key]==null)
   return (dividendDescending?-1:1)*(key==='key'?a.key.localeCompare(b.key):a[key]-b[key])
  })
}
function renderDividends(){
 const list=dividendRows()
 const {page,pages,start,rows}=screenPage(list,dividendPage)
 dividendPage=page
 const metric=dividendSort.value
 const extra=['key','price','yieldPct'].includes(metric)?'score':metric
 Array.from($('dividendHeaders').children).forEach((th,i)=>{
  const key=dividendColumns[i][0],active=metric===key
  th.classList.toggle('extra',key===extra)
  th.querySelector('span').textContent=active?(dividendDescending?'↓':'↑'):'↕'
  if(active)th.setAttribute('aria-sort',dividendDescending?'descending':'ascending')
  else th.removeAttribute('aria-sort')
 })
 $('dividendReverse').textContent=dividendDescending?'↓':'↑'
 $('dividendReverse').setAttribute('aria-label',dividendDescending?'Sort ascending':'Sort descending')
 $('dividendUniverse').textContent=dividendData?dividendData.rows.length+' stocks':''
 if(!dividendLoading)$('dividendStatus').textContent=dividendData?.asOf?'Updated '+new Date(dividendData.asOf).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})+(dividendData.missing?.length?' · '+dividendData.missing.length+' unavailable':''):''
 $('dividendPageCount').textContent=list.length?(start+1)+'–'+(start+rows.length)+' of '+list.length+' stocks':'0 stocks'
 const link=(p,label)=>'<button data-page="'+p+'" '+(p===page?'aria-current="page" ':p<1||p>pages?'disabled ':'')+'>'+label+'</button>'
 let links=link(page-1,'Previous'),prev=0
 for(let n=1;n<=pages;n++)if(n===1||n===pages||Math.abs(n-page)<=1){
  if(n>prev+1)links+='<span>…</span>'
  links+=link(n,n);prev=n
 }
 $('dividendPageLinks').innerHTML=pages>1?links+link(page+1,'Next'):''
 $('dividendList').innerHTML=rows.map((r,i)=>{
  const cells=dividendColumns.slice(1).map(([key,,format])=>'<td'+(key===extra?' class="extra"':'')+'>'+format(r[key])+'</td>').join('')
  return '<tr data-key="'+r.key+'" class="'+(r.key===dividendPick?'selected':'')+'"><td><button class="identity"><span class="rank">'+(start+i+1)+'</span>'+logo(r.key)+r.key+(r.flagged?'<span title="Review payouts" aria-label="Flagged">⚑</span>':'')+'<small>'+r.name+'</small></button></td>'+cells+'</tr>'
 }).join('')||'<tr><td colspan="9" class="emptyScreen">'+(dividendLoading?'Scanning…':'No matching stocks.')+'</td></tr>'
}
function resetDividendPage(){
 dividendPage=1
 renderDividends()
}
let dividendCalcMode='amount'
function dividendCalcShares(r){
 const n=Number($('dividendCalcValue').value)
 if(!r||!Number.isFinite(n)||n<0)return null
 return dividendCalcMode==='amount'?(r.price>0?n/r.price:null):n
}
function renderDividendCalc(){
 const r=dividendData?.rows.find(x=>x.key===dividendPick)
 $('dividendCalcStock').textContent=r?r.key+' · '+r.name+' · '+dividendMoney(r.price):'Select a stock in the screener.'
 $('dividendCalcLabel').textContent=dividendCalcMode==='amount'?'Amount invested':'Shares owned'
 $('dividendCalcPrefix').hidden=dividendCalcMode!=='amount'
 $('dividendCalcPrefix').textContent='$'
 for(const b of $('dividendCalcMode').children)b.setAttribute('aria-pressed',b.dataset.mode===dividendCalcMode)
 const shares=dividendCalcShares(r)
 if(!r){$('dividendCalcOut').innerHTML='<div><small>Yearly</small><b>—</b></div><div><small>Quarterly</small><b>—</b></div>';return}
 if(shares==null){$('dividendCalcOut').innerHTML='<div><small>Yearly</small><b>—</b></div><div><small>Quarterly</small><b>—</b></div><p class="dividendCalcNote">Enter an amount or share count.</p>';return}
 const yearly=shares*r.payout,quarterly=yearly/4,payments=r.events?.length||0
 const sharesText=shares.toLocaleString('en-US',{maximumFractionDigits:4})
 $('dividendCalcOut').innerHTML=
  '<div><small>'+(dividendCalcMode==='amount'?'Shares':'Cost')+'</small><b>'+(dividendCalcMode==='amount'?sharesText:dividendMoney(shares*r.price))+'</b></div>'+
  '<div><small>Yearly</small><b>'+dividendMoney(yearly)+'</b></div>'+
  '<div><small>Quarterly</small><b>'+dividendMoney(quarterly)+'</b></div>'+
  '<div><small>Payments in 12 months</small><b>'+payments+'</b></div>'+
  (r.payout>0?'':'<p class="dividendCalcNote">No cash dividends in the last 12 months.</p>')+
  (r.flagged?'<p class="dividendCalcNote">This payout is flagged, so the estimate may be irregular.</p>':'')
}
function setDividendCalcMode(mode){
 const r=dividendData?.rows.find(x=>x.key===dividendPick)
 const shares=dividendCalcShares(r)
 if(shares!=null&&mode!==dividendCalcMode){
  $('dividendCalcValue').value=mode==='shares'?String(Number(shares.toFixed(4))):String(Number((shares*r.price).toFixed(2)))
 }
 dividendCalcMode=mode
 renderDividendCalc()
}
function showDividend(key,scroll=true){
 const r=dividendData?.rows.find(x=>x.key===key)
 $('dividendDetail').hidden=!r
 dividendPick=r?.key??null
 if(!r){renderDividendCalc();return}
 $('dividendQuote').innerHTML=logo(key)+'<div><h1>'+key+'</h1><small>'+r.name+'</small></div><div class="price">'+dividendMoney(r.price)+dividendSigned(r.annual)+'<small>1Y</small></div>'+(r.flagged?'<button id="reviewPayout">⚑ Review payouts</button>':'')
 if(r.flagged)$('reviewPayout').onclick=dividendGuide
 const events=r.events
 const peak=Math.max(...events.map(e=>e[1]),0)
 const info='<small>Last 12 months · USD per share</small>'
 $('payoutChart').innerHTML=events.length?info+'<div class="payoutBars">'+events.map(([d,v],i)=>
  '<button aria-label="'+date(d)+' $'+v.toFixed(4)+'" aria-pressed="'+(i===events.length-1)+'"><i style="height:calc((100% - 32px) * '+v/peak+')"></i><span>'+date(d,{month:'short'})+'</span></button>').join('')+'</div><div id="payoutReadout" aria-live="polite"></div>':'<p>No cash dividends in the last 12 months.</p>'
 const bars=$('payoutChart').querySelectorAll('button')
 if(bars.length&&!$('payoutChart').hidden)bars[0].parentElement.scrollLeft=bars[0].parentElement.scrollWidth
 function inspect(i){
  const [d,v]=events[i]
  bars.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  $('payoutReadout').innerHTML='Ex-date · '+date(d)+' <b>$'+v.toFixed(4)+'</b>'
 }
 bars.forEach((b,i)=>{b.onclick=b.onfocus=()=>inspect(i);b.onpointerenter=e=>{if(e.pointerType==='mouse')inspect(i)}})
 if(events.length)inspect(events.length-1)
 $('payoutTable').innerHTML=events.length?'<table><thead><tr><th>Ex-date</th><th>USD per share</th></tr></thead><tbody>'+events.slice().reverse().map(([d,v])=>'<tr><td>'+date(d)+'</td><td>$'+v.toFixed(4)+'</td></tr>').join('')+'</tbody></table>':'<p>No cash dividends in the last 12 months.</p>'
 const score=r.score
 quickRead('dividendQuick','Dividend score · '+dividendPct(r.yieldPct)+' yield',score,true)
 $('dividendStats').innerHTML='<svg class="gauge" viewBox="0 0 270 154" role="img" aria-label="'+(score==null?'Unscored':score+' out of 100')+'"><g fill="none" stroke-width="14" stroke-linecap="round"><path d="M25 126a110 110 0 0 1 220 0" stroke="#ffffff20"/>'+(score>0?'<path d="M25 126a110 110 0 0 1 220 0" stroke="var(--accent,#9784ff)" pathLength="100" stroke-dasharray="'+score+' 100"/>':'')+'</g><text x="135" y="107" text-anchor="middle" fill="currentColor" font-size="'+(score==null?24:48)+'" font-weight="650">'+(score??'Unscored')+'</text><text x="135" y="132" text-anchor="middle" font-size="13" fill="currentColor">'+(score==null?'':'out of 100')+'</text></svg><div class="payoutMetrics"><div>TTM yield<b>'+dividendPct(r.yieldPct)+'</b></div><div>Paid / share<b>'+dividendMoney(r.payout)+'</b></div><div>Growth<b>'+dividendSigned(r.growth)+'</b></div></div>'
 $('viewStock').textContent='View '+key+' in Stocks'
 $('viewStock').onclick=()=>{showAppPage('stocks');choose(key)}
 renderDividendCalc()
 for(const row of $('dividendList').querySelectorAll('tr[data-key]'))row.classList.toggle('selected',row.dataset.key===key)
 if(scroll&&!$('dividendsPage').hidden)window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
function dividendGuide(){
 show('Dividend screener','<p>Filter by company or ticker. Press Enter to look up a ticker outside the list.</p><p>Trailing yield divides the last 12 months of cash dividends by the latest price. Growth compares that total with the previous 12 months.</p><p>The score ranks stocks by yield (40%), payout growth (25%), lower volatility (20%) and shallower drawdown (15%). Only eligible stocks in the scan receive a score.</p><p>⚑ Check for irregular payouts, limited history or large changes. Special dividends and timing can distort the score.</p>')
}
async function loadDividends(force=false){
 if(dividendLoading||dividendData?.asOf&&!force)return
 dividendLoading=true
 $('dividendScan').disabled=true
 $('dividendScan').textContent='Scanning…'
 $('dividendStatus').textContent='Loading payout history…'
 renderDividends()
 try{
  const data=await api('dividends'+(force?'?fresh=1':''))
  if(!data.rows.length&&data.missing?.length)throw Error('No dividend data available')
  const prior=dividendData?.rows.find(r=>r.key===dividendPick)
  if(!force&&prior&&!data.rows.some(r=>r.key===prior.key))data.rows.push(prior)
  dividendData=data
  dividendLoading=false
  const current=data.rows.find(r=>r.key===dividendPick)
  showDividend(current?.key??dividendRows()[0]?.key,false)
  renderDividends()
 }catch(e){
  $('dividendStatus').textContent='Scan failed. Try scanning again.'
  if(!dividendData)$('dividendList').replaceChildren()
 }finally{
  dividendLoading=false
  $('dividendScan').disabled=false
  $('dividendScan').textContent='Scan now'
 }
}
async function lookupDividend(){
 const q=$('dividendSearch').value.trim().toUpperCase()
 if(!valid(q))return
 const id=++dividendRequest
 try{
  let row=dividendData?.rows.find(r=>r.key===q)
  if(!row){
   $('dividendStatus').textContent='Looking up '+q+'…'
   row=await api('dividend?q='+encodeURIComponent(q))
   if(id!==dividendRequest)return
   if(!dividendData)dividendData={rows:[],missing:[]}
   if(!dividendData.rows.some(r=>r.key===row.key))dividendData.rows.push(row)
  }
  resetDividendPage()
  showDividend(row.key)
 }catch(e){
  if(id!==dividendRequest)return
  $('dividendStatus').textContent=e.message||'No listing found.'
 }
}
$('dividendList').onclick=e=>{
 const row=e.target.closest('tr[data-key]')
 if(row)showDividend(row.dataset.key)
}
$('payoutMode').onclick=e=>{
 if(!e.target.matches('button'))return
 const list=e.target===$('payoutMode').lastElementChild
 $('payoutChart').hidden=list
 $('payoutTable').hidden=!list
 const bars=$('payoutChart').querySelector('.payoutBars')
 if(!list&&bars)bars.scrollLeft=bars.scrollWidth
 for(const b of $('payoutMode').children)b.setAttribute('aria-pressed',b===e.target)
}
$('dividendsTab').onclick=()=>showAppPage('dividends')
$('dividendScan').onclick=()=>loadDividends(true)
$('dividendHelp').onclick=dividendGuide
$('dividendSearch').oninput=()=>{dividendRequest++;resetDividendPage()}
$('dividendSearch').onkeydown=e=>{if(e.key==='Enter')lookupDividend()}
dividendSort.onchange=()=>sortDividends(dividendSort.value,false)
$('dividendReverse').onclick=()=>sortDividends(dividendSort.value,true)
$('dividendFloor').onchange=$('dividendFlags').onchange=resetDividendPage
$('dividendCalcValue').oninput=renderDividendCalc
$('dividendCalcMode').onclick=e=>{
 const button=e.target.closest('button[data-mode]')
 if(button)setDividendCalcMode(button.dataset.mode)
}
renderDividendCalc()
$('dividendPageLinks').onclick=e=>{
 const n=Number(e.target.dataset.page)
 if(n&&n!==dividendPage){dividendPage=n;renderDividends();$('dividendScreen').scrollIntoView({block:'start'})}
}
