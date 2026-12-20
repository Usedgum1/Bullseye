function wilderRSI(p){
 const values=p.map(()=>null)
 let gain=0,loss=0
 for(let i=1;i<p.length;i++){
  const d=p[i]-p[i-1]
  gain=(i<=14?gain:gain*13/14)+Math.max(d,0)/14
  loss=(i<=14?loss:loss*13/14)+Math.max(-d,0)/14
  if(i>=14)values[i]=gain+loss?100*gain/(gain+loss):50
 }
 return values
}
function tableRows(keys,models,stocks,query,sort,desc){
 const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
 const groups=query.toLowerCase().split(',').filter(s=>s.trim()).map(part=>{
  const tests=[]
  const words=part.replace(/\b(downside|advantage|accuracy|wins|rsi|price|probability|prob|change|1d|trend|30d|base|history|historical)\s*(>=|<=|>|<|=)\s*\$?([+-]?(?:\d*\.?\d+))%?/g,(_,field,op,value)=>{
   const key=({probability:'prob','1d':'change','30d':'trend',history:'base',historical:'base',wins:'accuracy'})[field]||field
   tests.push(row=>{
    const x=row[key],v=Number(value)
    return Number.isFinite(x)&&(op==='>'?x>v:op==='<'?x<v:op==='>='?x>=v:op==='<='?x<=v:x===v)
   })
   return ' '
  }).trim().split(/\s+/).filter(Boolean)
  return row=>tests.every(test=>test(row))&&words.every(w=>w.startsWith('$')?row.stock.toLowerCase()===w.slice(1):normalize(w)&&row.text.includes(normalize(w)))
 })
 const rows=keys.map(stock=>{
  const {p,prob,base}=models[stock],price=p.at(-1)
  const {downside,accuracy}=models[stock]
  return {stock,price,downside:Number.isFinite(downside)?100*downside:NaN,
   advantage:Number.isFinite(accuracy?.advantage)?100*accuracy.advantage:NaN,accuracy:Number.isFinite(models[stock].accuracy?.rate)?100*models[stock].accuracy.rate:NaN,rsi:models[stock].rsi,text:normalize(stock+' '+stocks[stock][0]),change:100*(price/p.at(-2)-1),trend:100*(price/p.slice(-30)[0]-1),prob:prob>=0?100*prob:NaN,base:prob>=0?100*base:NaN}
 }).filter(row=>!groups.length||groups.some(match=>match(row)))
 return rows.sort((a,b)=>{
  const x=a[sort],y=b[sort]
  if(sort!=='stock'&&(!Number.isFinite(x)||!Number.isFinite(y)))return Number(Number.isFinite(y))-Number(Number.isFinite(x))||a.stock.localeCompare(b.stock)
  return (sort==='stock'?x.localeCompare(y):x-y)*(desc?-1:1)||a.stock.localeCompare(b.stock)
 }).map(r=>r.stock)
}
function screenPage(keys,page){
 const pages=Math.max(1,Math.ceil(keys.length/20))
 page=Math.max(1,Math.min(page,pages))
 const start=(page-1)*20
 return {page,pages,start,rows:keys.slice(start,start+20)}
}
if(typeof module!=='undefined')module.exports={wilderRSI,tableRows,screenPage}