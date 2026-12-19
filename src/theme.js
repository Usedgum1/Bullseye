;(function(){
 const root=document.documentElement
 try{if(localStorage.getItem('runscope-theme')==='black')root.dataset.theme='black'}catch{}
 document.addEventListener('DOMContentLoaded',()=>{
  const choices=document.querySelectorAll('#preferences [data-choice]')
  function apply(theme){
   root.dataset.theme=theme
   for(const b of choices)b.setAttribute('aria-pressed',b.dataset.choice===theme)
  }
  apply(root.dataset.theme||'purple')
  for(const b of choices)b.onclick=()=>{
   apply(b.dataset.choice)
   try{localStorage.setItem('runscope-theme',b.dataset.choice)}catch{$('savedTheme').textContent='Storage unavailable. Theme applies to this tab only.'}
  }
  $('preferencesTab').onclick=()=>{
   $('livePage').hidden=$('machine').hidden=$('results').hidden=true
   $('preferences').hidden=false
   document.body.classList.add('inTime')
   for(const id of ['overview','timeTab','preferencesTab'])$(id).classList.toggle('active',id==='preferencesTab')
   window.scrollTo(0,0)
  }
 })
})()