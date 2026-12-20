(function(){
 const root=document.documentElement
 const allowed=new Set(['logo','purple','black'])
 try{
  const saved=localStorage.getItem('theme')||localStorage.getItem('runscope-theme')
  root.dataset.theme=allowed.has(saved)?saved:'logo'
  try{if(saved){localStorage.setItem('theme',saved);localStorage.removeItem('runscope-theme')}}catch{}
 }catch{root.dataset.theme='logo'}
 document.addEventListener('DOMContentLoaded',()=>{
  const choices=document.querySelectorAll('#preferences [data-choice]')
  function apply(theme){
   root.dataset.theme=theme
   for(const b of choices)b.setAttribute('aria-pressed',b.dataset.choice===theme)
  }
  apply(allowed.has(root.dataset.theme)?root.dataset.theme:'logo')
  for(const b of choices)b.onclick=()=>{
   apply(b.dataset.choice)
   try{localStorage.setItem('theme',b.dataset.choice);localStorage.removeItem('runscope-theme')}catch{$('savedTheme').textContent='Storage unavailable. Theme applies to this tab only.'}
  }
  $('preferencesTab').onclick=()=>showAppPage('settings')
 })
})()

// Shared dashboard interactions. Keep quoted prices and probabilities exact during motion.
const reducedUI = matchMedia('(prefers-reduced-motion: reduce)')
function revealPanel(panel){
 if(!reducedUI.matches && panel.animate){
  panel.animate([{opacity:.68,transform:'translateY(4px)'},{opacity:1,transform:'none'}],
    {duration:190,easing:'ease-out'})
 }
}
function quickRead(id,label,amount,score=false){
 const button=$(id)
 const available=Number.isFinite(amount)&&amount>=0
 const value=available?(score?amount+' / 100':pct(amount)):'—'
 const band=!score&&available?runHealth(amount):''
 const markup='<span>'+label+'</span><b class="'+band+'">'+value+'</b><span aria-hidden="true">›</span>'
 if(button._summary!==markup){
  button._summary=markup
  button.innerHTML=markup
  button.setAttribute('aria-label',label+' · '+value+' · View details')
 }
 button.hidden=false
}
const lastPrices=new Map()
function priceFeedback(id,key,value){
 const previous=lastPrices.get(id)
 lastPrices.set(id,{key,value})
 if(!previous||previous.key!==key||previous.value===value||reducedUI.matches)return
 const price=$(id).querySelector('.price')
 const shade=getComputedStyle(price).getPropertyValue(value>previous.value?'--up':'--down')
 price.animate?.([{color:shade},{color:getComputedStyle(price).color}],{duration:460,easing:'ease-out'})
}
document.addEventListener('DOMContentLoaded',()=>{
 for(const button of document.querySelectorAll('.quickRead')){
  button.onclick=()=>{
   const card=$(button.getAttribute('aria-controls'))
   card.tabIndex=-1
   card.focus({preventScroll:true})
   card.scrollIntoView({behavior:reducedUI.matches?'instant':'smooth',block:'start'})
  }
 }
 for(const id of ['period','cryptoPeriod']){
  $(id).addEventListener('click',e=>{
   if(e.target.matches('button:not(.active)'))revealPanel($(id==='period'?'plot':'cryptoPlot'))
  },true)
 }
})
