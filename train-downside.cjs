const fs=require('node:fs')
const {expandArchive}=require('./first-tests.cjs')
const {fit,features}=require('./risk-tests.cjs')
const a=expandArchive(require('./src/history.json'))
const training=require('./src/trials.json').filter(w=>w.to<'2025').flatMap(w=>{
 const i=a.dates.indexOf(w.from)
 return w.rows.map(([k,n,s])=>{
  const p=a.prices[k]
  return {i,p,x:features(p.slice(i-136,i+1),(n/60+s/2000)/2)}
 })
})
const params={}
for(const days of [5,10,15,20,30])for(const gain of [2,3,5,7,10,15,20]){
 const rows=[]
 for(const {i,p,x} of training){
  if(a.dates[i+days]>='2025')continue
  let result='timeout'
  for(let j=i+1;j<=i+days;j++){
   if(!(p[j]>0)){result=null;break}
   if(p[j]<=p[i]*.97){result='down';break}
   if(p[j]>=p[i]*(1+gain/100)){result='up';break}
  }
  if(result)rows.push({x,result})
 }
 params[days+'-'+gain]=fit(rows).params
}
fs.writeFileSync('src/downside-params.json',JSON.stringify(params))
console.log('Trained',Object.keys(params).length,'downside models')
