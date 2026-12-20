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
