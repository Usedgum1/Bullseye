const HINTS={
 CSV:'A spreadsheet file of daily prices. You can import one to analyze a stock that is not already loaded.',
 Live:'The minute-by-minute chart of the latest trades.',
 '1M':'About one month of prices.',
 '3M':'About three months of prices.',
 '6M':'About six months of prices.',
 '1Y':'About one year of prices.',
 '5Y':'About five years of prices.',
 '1D':'The change since the previous close. For stocks, that is one trading day.',
 '1D change':'How much the price moved since the previous close, in percent.',
 '30D trend':'A small chart of the last 30 trading days, from the first close to the latest close.',
 Price:'The latest trade, or the last close if the market is shut.',
 'Price history':'Daily or live prices for the selected stock, with moving averages on the longer ranges.',
 'RSI (14)':'A 0 to 100 speedometer of recent gains versus losses. Above 70 often means a fast rise. Below 30 often means a fast drop.',
 RSI:'A 0 to 100 speedometer of recent gains versus losses. Above 70 often means a fast rise. Below 30 often means a fast drop.',
 Run:'The chance a closing price reaches your target gain within the chosen window.',
 'Run probability':'The chance a closing price reaches your target gain within the chosen window.',
 'Downside probability':'The chance of a close 3% below today before the target is reached in this window.',
 Downside:'The chance of a close 3% below today before the target is reached in this window.',
 'Historical rate':'How often this same target was reached in the past, using completed windows only.',
 Accuracy:'How often past forecasts were right. A win is a correct hit call or a correct miss call. 50% or higher predicts a hit.',
 'Backtest accuracy':'How often past forecasts were right. A win is a correct hit call or a correct miss call. 50% or higher predicts a hit.',
 'Model advantage':'How many percentage points better or worse the model did than always picking the more common past outcome.',
 Advantage:'How many percentage points better or worse the model did than always picking the more common past outcome.',
 'Similar periods':'The hit rate on the 60 past days that looked most like today.',
 'Monte Carlo':'A what-if test that remixes recent daily moves 2,000 times and counts how often the target is hit.',
 'Above historical rate':'Show only stocks whose forecast is higher than their usual hit rate.',
 Close:'The daily closing price.',
 '20D SMA':'The average close over the last 20 trading days. It smooths the chart.',
 '50D SMA':'The average close over the last 50 trading days. It smooths the chart.',
 'SMA 20':'The average close over the last 20 periods. It smooths the chart.',
 'SMA 50':'The average close over the last 50 periods. It smooths the chart.',
 SMA:'Simple moving average: the average close over a set number of days.',
 'Target gain':'How big a rise counts as a successful run.',
 'Trading days':'Market days in the forecast window. Weekends do not count for stocks.',
 'Forecast window':'How long the forecast has to come true.',
 High:'The forecast is 60% or higher.',
 Mid:'The forecast is 40% to under 60%.',
 Low:'The forecast is below 40%.',
 Watchlist:'Stocks you starred. Use the left and right arrow keys to switch between them.',
 'TTM yield':'Trailing twelve-month yield: cash dividends from the last 12 months divided by the current price.',
 Yield:'Cash dividends divided by the current price. A 4% yield means about $4 a year for every $100 invested, if payouts stay the same.',
 Score:'A 0 to 100 rank. Higher yield, growing payouts, steadier prices, and smaller drops score better.',
 'Dividend score':'A 0 to 100 rank. Higher yield, growing payouts, steadier prices, and smaller drops score better.',
 'Paid / share':'Cash dividends paid per share over the last 12 months.',
 Growth:'How the last 12 months of payouts compare with the 12 months before that.',
 'Payout growth':'How the last 12 months of payouts compare with the 12 months before that.',
 '1Y price':'How much the share price changed over the last year.',
 Volatility:'How jumpy the price has been. Higher means bigger swings.',
 'Max drawdown':'The biggest drop from a peak in the lookback period.',
 'Ex-date':'The first day a buyer no longer gets the upcoming dividend.',
 'USD per share':'Dividend cash, in US dollars, for one share.',
 USD:'US dollars.',
 Yearly:'Estimated cash from the last 12 months of dividends, using the amount or share count you entered.',
 Quarterly:'The yearly estimate divided by four. Real payments may not arrive evenly.',
 'Payments in 12 months':'How many cash dividends were paid in the last 12 months.',
 'Amount invested':'How much money you want to put into the selected stock.',
 'Shares owned':'How many shares you want to use in the payout estimate.',
 Shares:'How many shares that dollar amount would buy at the latest price.',
 Cost:'What those shares would cost at the latest price.',
 'Include flagged payouts':'Also show stocks whose dividends look irregular, incomplete, or sharply changed.',
 'Trailing 12 months':'The most recent 12 months, not a calendar year.',
 'Any yield':'Show dividend stocks at every yield.',
 '2%+ yield':'Show stocks paying at least 2% a year at the current price.',
 '4%+ yield':'Show stocks paying at least 4% a year at the current price.',
 '6%+ yield':'Show stocks paying at least 6% a year at the current price.',
 '8%+ yield':'Show stocks paying at least 8% a year at the current price.',
 '10%+ yield':'Show stocks paying at least 10% a year at the current price.',
 UTC:'World clock time, not your local timezone. A Bitcoin day rolls over at midnight UTC.',
 '5 min':'The chance this 5-minute window finishes at or above its opening price.',
 '15 min':'The chance this 15-minute window finishes at or above its opening price. Windows start on the quarter hour.',
 'BTC-USD':'Bitcoin priced in US dollars.',
 Bitcoin:'Bitcoin priced in US dollars.',
 'Brier score':'A forecast-error score. Lower is better. Zero would be a perfect forecast.',
 'Brier ↓':'A forecast-error score. Lower is better. Zero would be a perfect forecast.',
 Brier:'A forecast-error score. Lower is better. Zero would be a perfect forecast.',
 'Model Brier':'How far the model’s forecasts were from what actually happened. Lower is better.',
 'Historical Brier':'How far a simple historical hit rate was from what actually happened. Lower is better.',
 'Live Brier':'The current model’s forecast-error score. Lower is better.',
 'Test Brier':'The test model’s forecast-error score. Lower is better.',
 'Hit rate':'The share of picks that reached the target.',
 'S&P 500':'About 500 large US companies, used here as the research universe.',
 'S&P 500 movers':'A sample of S&P 500 stocks that were among the most active, biggest gainers, or biggest decliners.',
 SPY:'A fund that tracks the S&P 500, used here as a market yardstick.',
 'Walk-forward wins':'Past tests that only used prices available on each forecast date.',
 'First hit':'Whether the stock reached +5% before it fell 3%.',
 'First-hit model':'A ranking that prefers stocks more likely to hit +5% before falling 3%.',
 'Current model':'The live ranking mix used on the Stocks page.',
 pp:'Percentage points: the gap between two percentages. 60% versus 55% is 5 percentage points.',
 'percentage points':'The gap between two percentages. 60% versus 55% is 5 percentage points.',
 Wins:'Correct forecasts, including a correct call that the target would be missed.',
 'Win rate':'The share of past forecasts that were correct.',
 'Hit-call wins':'Times the model said the target would be hit, and it was.',
 'Miss-call wins':'Times the model said the target would be missed, and it was.',
 'Most common outcome':'How often you would have been right by always picking the more common result in these same windows.',
 'Runs observed':'How many of these past windows actually reached the target.',
 'Average estimate':'The average forecast percentage across these past windows.',
 'Observed rate':'How often the target was actually reached in these past windows.',
 'Observed up rate':'How often the window actually finished at or above its open.',
 'Target hits':'How many picks reached the target.',
 'Mean forecast':'The average forecast among the ranked picks.',
 Entry:'The starting price on the forecast date.',
 Forecast:'The model’s chance of a run from that date.',
 'Forecasts, backtests and screener filters':'Plain-language notes on how forecasts, wins, and the screener work.',
 Peak:'The best close in the window, versus the entry price.',
 Low:'The worst close in the window, versus the entry price.',
 'End return':'The close at the end of the window, versus the entry price.',
 'End':'The close at the end of the window, versus the entry price.',
 Outcome:'Whether the target was actually reached.',
 Call:'Whether the forecast was right.',
 Bullish:'A rising market stretch in these tests.',
 Bearish:'A falling market stretch in these tests.',
 Sideways:'A market stretch with little net direction.',
 'High volatility':'A market stretch with unusually large daily swings.',
 Tuning:'A year used to choose settings, not the final score.',
 Training:'A year used to choose settings, not the final score.',
 'Top 10':'The 10 highest-ranked picks on each screen.',
 'Hits / picks':'How many picks reached the target, out of how many were chosen.',
 'Minimum upside':'Skip a pick unless its forecast is at least this high.',
 Selectivity:'How hit rate changes when you keep only higher-forecast picks.',
 'US market movers':'A live sample of active, rising, and falling US stocks.',
 'Most active':'Stocks with the heaviest trading volume.',
 'Top gainers':'Stocks with the biggest gains today.',
 'Top decliners':'Stocks with the biggest drops today.',
 'All loaded':'Every stock currently loaded in this session, including imports.',
 'Full S&P 500':'Every S&P 500 stock in the historical archive, not just the movers.',
 'Original 18 stocks':'A fixed comparison group of 18 stocks.',
 'Reached +5%':'The share of picks that closed at least 5% higher.',
 '+5% before −5%':'The share that rose 5% before falling 5%.',
 'Ended higher':'The share that finished the window above the starting price.',
 'Ended at +5% or more':'The share that finished at least 5% higher.',
 '+5% first':'Picks that reached +5% before falling 3%.',
 '−3% first':'Picks that fell 3% before reaching +5%.',
 Neither:'Picks that hit neither the gain nor the drop in the window.',
 'Current picks':'Hit rate of the live ranking.',
 'First-hit picks':'Hit rate of the first-hit ranking.',
 'Change in hits':'How many more or fewer hits the test ranking got.',
 'All candidates':'Hit rate across every stock that could have been picked.',
 'Risk adjusted':'Hit rate after ranking down stocks with higher estimated downside.',
 Current:'Hit rate of the ranking before the extra risk penalty.',
 'Without risk cap':'Hit rate if the extra risk limit is not applied.',
 'Screens used':'How many historical screens still had enough qualifying picks.',
 Adaptive:'The research mix that can change with market conditions.',
 'vs. live':'How the test result compares with the live model.',
 'Live hits':'Hits from the live model.',
 'Test hits':'Hits from the test model.',
 Difference:'Test hits minus live hits.',
 'Model addition':'An extra signal added on top of the live model.',
 Change:'How much the error score moved after adding that signal.',
 'Top 10 hits':'How many of the top 10 picks reached the target.',
 'Extra hits':'How many more or fewer top-10 hits than the live model.',
 'SPY 20-day return':'How much the S&P 500 fund moved over the prior 20 days.',
 'Daily volatility':'How large the typical daily swing was.',
 'High volatility cutoff':'The swing size used to call a day high-volatility.',
 'Forecast date':'The day the historical forecast is made. Later prices stay hidden until you reveal results.',
 'Stock universe':'Which group of stocks the replay ranks.',
 Timeframe:'The Bitcoin forecast length: 5 minutes, 15 minutes, or a number of days.',
 'Payout calculator':'Estimates cash dividends from the last 12 months. Future payments can change.',
 'Last 12 months':'Cash dividends paid in the most recent 12 months.',
 'USD per share':'Dividend cash, in US dollars, for one share.',
 'out of 100':'A score from 0 to 100. Higher is better on this card.',
 Unscored:'This stock does not have enough clean payout history for a score.',
 'Review payouts':'This payout looks irregular, so the yield or score may be misleading.',
 Backtested:'Checked against completed past windows, using only prices available at the time.',
 Experimental:'A research estimate, not a promise or a trade signal.',
 'daily closes':'Forecasts use end-of-day prices, not every tick during the day.',
 'Yahoo Finance':'The source of the stock and dividend history.',
 Coinbase:'The source of the live Bitcoin trades.',
 '1-minute chart':'Each point is about one minute of trading.',
 'Hover for details':'Move across the chart to see the price and RSI at that time.'
}
const HINT_KEYS=Object.keys(HINTS).sort((a,b)=>b.length-a.length)
const HINT_SKIP='script,style,svg,path,circle,input,textarea,option,#hintTip,#tip,#cryptoTip,.liveTip,.liveCanvas'
let hintTip,hintTarget,hintNative='',hintTimer=0,annotateTimer=0
function hintNorm(text){
 return String(text||'').replace(/[↕↑↓]/g,'').replace(/\s+/g,' ').trim()
}
function hintEscape(text){
 return String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
}
function hintHas(text,key){
 const safe=key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
 return new RegExp('(?:^|[^A-Za-z0-9])'+safe+'(?:$|[^A-Za-z0-9])').test(text)
}
function hintLookup(text){
 const clean=hintNorm(text)
 if(!clean)return ''
 if(HINTS[clean])return HINTS[clean]
 for(const key of HINT_KEYS){
  if(clean.startsWith(key)&&/^[\s:·]*[+−$0-9A-Za-z]/.test(clean.slice(key.length))&&key.length>8)return HINTS[key]
  if(clean.startsWith(key)&&/^[\s:·]*[+−$0-9]/.test(clean.slice(key.length)))return HINTS[key]
 }
 const acronyms=['TTM yield','RSI (14)','BTC-USD','S&P 500','Monte Carlo','Brier score','Brier','RSI','SMA','UTC','CSV','USD','1D','30D','1Y','1M','3M','6M','5Y','pp']
 for(const key of acronyms)if(hintHas(clean,key))return HINTS[key]
 if(/\bpp\b/.test(clean))return HINTS.pp
 if(/%/.test(clean)&&/yield/i.test(clean))return HINTS.Yield
 return ''
}
function hintSet(el,text){
 if(!el||el.nodeType!==1||(el.matches(HINT_SKIP)&&!el.matches('svg.gauge'))||(el.closest('svg')&&!el.matches('svg.gauge')))return
 const hint=hintNorm(text)
 if(!hint)return
 if(el.dataset.hint!==hint)el.dataset.hint=hint
}
function hintFromTitle(el){
 if(!el)return ''
 const title=el.getAttribute('title')
 if(!title||title===el.getAttribute('aria-label'))return ''
 return title
}
function annotateHints(root=document){
 const scope=root.querySelectorAll?root:document
 for(const table of scope.querySelectorAll('table')){
  const heads=[...table.querySelectorAll('thead th')]
  heads.forEach(th=>{
   const btn=th.querySelector('button')||th
   hintSet(btn,hintLookup(btn.textContent)||hintLookup(th.textContent)||hintFromTitle(btn)||hintFromTitle(th))
  })
  for(const row of table.querySelectorAll('tbody tr')){
   [...row.children].forEach((cell,i)=>{
    if(cell.colSpan>1)return
    const head=heads[i]
    const col=head&&(head.querySelector('[data-hint]')?.dataset.hint||hintLookup(head.textContent)||hintFromTitle(head.querySelector('button'))||hintFromTitle(head))
    const own=hintLookup(cell.textContent)||hintFromTitle(cell)||hintFromTitle(cell.querySelector('[title]'))
    hintSet(cell,col||own)
   })
  }
 }
 const groups='.metric,.tmMetrics>div,.payoutMetrics>div,.dividendCalcOut>div,.labLine,.price,h2,.quickRead,label,select,footer,.gauge,#scenario,#cryptoScenario,#runEdit,#legend button,#period button,#cryptoPeriod button,#watch button,#rsiPanel>div,#cryptoRsi>div,.payoutBars button,.scanhead small,.filters label,.filters select'
 for(const el of scope.querySelectorAll(groups)){
  hintSet(el,(el.matches('.price')?HINTS.Price:'')||hintLookup(el.querySelector('small,span')?.childNodes[0]?.textContent||el.querySelector('small,span')?.textContent)||hintLookup(el.getAttribute('aria-label'))||hintLookup(el.textContent)||hintLookup(el.id)||hintFromTitle(el)||(el.matches('svg.gauge')?(el.closest('#dividendSummary')?HINTS['Dividend score']:HINTS['Run probability']):''))
 }
 for(const el of scope.querySelectorAll('[title]')){
  if(el.dataset.hint||el.closest('#plot,#cryptoPlot,#rsiPanel,#cryptoRsi,.liveCanvas'))continue
  hintSet(el,hintLookup(el.textContent)||hintFromTitle(el))
 }
 for(const el of scope.querySelectorAll('small,b,span,p,button,th,td')){
  if(el.dataset.hint||el.closest(HINT_SKIP)||el.querySelector('[data-hint]'))continue
  const text=hintNorm(el.textContent)
  if(!text||text.length>80)continue
  if(/[%$]|[0-9]/.test(text)||HINT_KEYS.some(key=>hintHas(text,key)))hintSet(el,hintLookup(text))
 }
}
function hintBox(){
 if(hintTip)return hintTip
 hintTip=document.createElement('div')
 hintTip.id='hintTip'
 hintTip.hidden=true
 hintTip.setAttribute('role','tooltip')
 document.body.append(hintTip)
 return hintTip
}
function hideHint(){
 clearTimeout(hintTimer)
 if(hintTarget){
  if(hintNative)hintTarget.setAttribute('title',hintNative)
  hintTarget.removeAttribute('aria-describedby')
  hintTarget=null
  hintNative=''
 }
 if(hintTip)hintTip.hidden=true
}
function placeHint(el){
 const tip=hintBox(),box=el.getBoundingClientRect(),pad=8
 tip.hidden=false
 const w=tip.offsetWidth,h=tip.offsetHeight
 let left=Math.min(window.innerWidth-w-pad,Math.max(pad,box.left))
 let top=box.bottom+8
 if(top+h>window.innerHeight-pad)top=Math.max(pad,box.top-h-8)
 tip.style.left=left+'px'
 tip.style.top=top+'px'
}
function showHint(el){
 const text=el?.dataset?.hint
 if(!text)return hideHint()
 if(hintTarget===el&&hintTip&&!hintTip.hidden)return
 hideHint()
 hintTarget=el
 hintNative=el.getAttribute('title')||''
 if(hintNative)el.removeAttribute('title')
 const tip=hintBox()
 tip.innerHTML=hintEscape(text)
 el.setAttribute('aria-describedby','hintTip')
 placeHint(el)
}
function hintFromEvent(e){
 if(e.target.closest?.('#dividendCalcValue,.dividendCalcInput'))return null
 const el=e.target.closest?.('[data-hint]')
 if(!el||el.closest('#hintTip'))return null
 return el
}
function scheduleAnnotate(){
 clearTimeout(annotateTimer)
 annotateTimer=setTimeout(()=>annotateHints(),40)
}
document.addEventListener('pointerover',e=>{
 const el=hintFromEvent(e)
 if(el)showHint(el)
})
document.addEventListener('pointerout',e=>{
 if(!hintTarget)return
 const next=e.relatedTarget
 if(next&&hintTarget.contains(next))return
 if(hintFromEvent(e)===hintTarget)hideHint()
})
document.addEventListener('focusin',e=>{
 const el=hintFromEvent(e)
 if(el)showHint(el)
})
document.addEventListener('focusout',e=>{
 if(hintTarget&&!hintTarget.contains(e.relatedTarget))hideHint()
})
document.addEventListener('scroll',hideHint,true)
window.addEventListener('resize',hideHint)
new MutationObserver(scheduleAnnotate).observe(document.documentElement,{childList:true,subtree:true,characterData:true})
annotateHints()
