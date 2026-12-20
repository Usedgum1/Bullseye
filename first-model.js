function firstOutcome(entry,path){
 for(let j=0;j<10;j++){
  const close=path[j]
  if(!(close>0))return {result:'pending'}
  if(close>=entry*1.05)return {result:'up',day:j+1}
  if(close<=entry*.97)return {result:'down',day:j+1}
 }
 return {result:'timeout',day:10}
}
function firstReplay(a,i){
 const lists=[null,3].map(stop=>rankPast(a,i,'movers',10,5,stop).ranked)
 return lists.map(list=>list.map(r=>{
  const path=a.prices[r.k].slice(i+1,i+11)
  const outcome=firstOutcome(r.entry,path)
  return {...r,...outcome,end:path.length===10&&path[9]>0?path[9]/r.entry-1:null,
   when:outcome.day?a.dates[i+outcome.day]:null}
 }))
}
function countFirst(rows){
 const count=label=>rows.filter(r=>r.result===label).length
 const hits=count('up'),down=count('down'),timeout=count('timeout')
 return {hits,down,timeout,picks:hits+down+timeout,pending:count('pending')}
}
