const combinedTest=(()=>{
 const limits=[1,3,5,10],floors=[60,65,70,75,80],caps=[30,35,40,45,50,55,60,65,70,100]
 function screen(rows,k,min,max){
  return rows.filter(r=>r.prob+1e-12>=min/100&&r.risk<=max/100+1e-12).slice(0,k)
 }
 function score(windows,k,min,max){
  const groups=windows.map(w=>screen(w.rows,k,min,max))
  const picks=groups.flat(),n=picks.length,h=picks.filter(r=>r.result==='up').length,d=picks.filter(r=>r.result==='down').length
  return {k,min,max,n,h,d,t:n-h-d,active:groups.filter(g=>g.length).length,total:groups.length,rate:n?h/n:null}
 }
 const grid=windows=>floors.flatMap(min=>caps.flatMap(max=>limits.map(k=>score(windows,k,min,max))))
 const choose=windows=>grid(windows.filter(w=>w.from.startsWith('2024'))).filter(r=>r.max<100&&r.n>=30&&r.active>=13).sort((a,b)=>b.rate-a.rate||b.n-a.n||b.active-a.active)[0]
 function priorGroups(windows){
  const early=windows.filter(w=>w.from.startsWith('2024'))
  const {k,min,max}=choose(early)
  const baseline=score(early,k,min,max)
  return [0,1,2,3].filter(i=>{
   const s=score(early.filter(w=>w.regime===i),k,min,max)
   return s.n>=10&&s.active>=4&&s.rate>baseline.rate
  })
 }
 return {limits,floors,caps,screen,score,grid,choose,priorGroups}
})()
if(typeof module!=='undefined')module.exports=combinedTest