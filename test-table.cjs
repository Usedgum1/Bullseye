const assert=require('node:assert/strict')
const {screenPage,tableRows,wilderRSI}=require('./src/table')
const keys=Array.from({length:43},(_,i)=>'T'+i)
assert.deepEqual(screenPage(keys,2).rows,keys.slice(20,40))
assert.equal(screenPage(keys,9).rows.length,3)
assert.equal(screenPage([],8).page,1)
const models={ABC:{p:[8,10],prob:.55,base:.6,rsi:40},XYZ:{p:[25,20],prob:.8,base:.3,rsi:60},DEF:{p:[15,18],prob:-1,rsi:null}}
const find=(q,key='prob',desc=true)=>tableRows(Object.keys(models),models,{ABC:['First Stock'],XYZ:['Second'],DEF:['Third']},q,key,desc)
assert.deepEqual(find('fir stoc'),['ABC'])
assert.deepEqual(find('price < 21 prob>=60%'),['XYZ'])
assert.deepEqual(find('$abc, $xyz'),['XYZ','ABC'])
assert.deepEqual(find('rsi<50'),['ABC'])
for(const k of ['prob','price','rsi'])assert.equal(find('',k)[0],'XYZ')
for(const k of ['stock','base','change','trend'])assert.equal(find('',k,k!=='stock')[0],'ABC')
assert.deepEqual(find('','prob',false),['ABC','XYZ','DEF'])
for(const step of [1,0,-1]){
 const r=wilderRSI(Array.from({length:15},(_,i)=>20+step*i))
 assert.equal(r[13],null);assert.equal(r[14],50+50*step)
}
assert(Math.abs(wilderRSI([...Array.from({length:15},(_,i)=>20+i),33])[15]-100*13/14)<1e-8)
const {score,grid}=require('./src/select'),data=require('./src/select-picks')
for(const m of [0,1]){
 const g=grid(data,m,'later')
 assert.equal(g[3].hits,m?211:212);assert.equal(g[3].n,480)
 for(const [i,r] of g.entries()){
  if(i>=4)assert(r.n<=g[i-4].n)
  assert(r.active<=r.total&&r.active<=r.n)
 }
 for(const w of data){
  const list=w.lists[m]
  assert(list.every((v,i)=>['up','down','timeout'].includes(v.result)&&(!i||v.prob<=list[i-1].prob)))
 }
}
console.log('Table, RSI and selectivity checks passed')
models.ABC.accuracy={rate:.78}
models.XYZ.accuracy={rate:1}
assert.deepEqual(find('','accuracy'),['XYZ','ABC','DEF'])
assert.deepEqual(find('','accuracy',false),['ABC','XYZ','DEF'])
assert.deepEqual(find('accuracy >= 80%'),['XYZ'])
assert.deepEqual(find('wins >= 80%'),['XYZ'])
assert.deepEqual(find('accuracy >= 70% price < 15'),['ABC'])
const batch=Object.fromEntries(keys.map((k,i)=>[k,{p:[1,2],accuracy:{rate:i/50}}]))
const names=Object.fromEntries(keys.map(k=>[k,[k]]))
assert.deepEqual(screenPage(tableRows(keys,batch,names,'','accuracy',true),2).rows,keys.slice().reverse().slice(20,40))
console.log('Accuracy sorting, search and paging passed')

models.ABC.downside=.45
models.XYZ.downside=.2
models.ABC.accuracy.advantage=-1/15
models.XYZ.accuracy.advantage=.06
for(const [field,desc] of [['advantage',true],['downside',false]]){
 assert.deepEqual(find('',field,desc),['XYZ','ABC','DEF'])
 assert.deepEqual(find('',field,!desc),['ABC','XYZ','DEF'])
}
assert.deepEqual(find('advantage < 0 downside >= 40%'),['ABC'])
console.log('Downside and advantage sorting and filters passed')
