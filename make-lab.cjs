const fs=require('node:fs'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync('src/'+f,'utf8')
const js=read('app.js'),time=read('time.js')
const {expandArchive,rankPast,scorePast}=Function('mean',js.slice(js.indexOf('function prepare'),js.indexOf('function recompute'))+time.slice(0,time.indexOf('let archive,'))+';return {expandArchive,rankPast,scorePast}')(a=>a.reduce((s,x)=>s+x,0)/a.length)
const a=expandArchive(JSON.parse(read('history.json')))
const blocks=[]
for(const year of [2023,2024,2025,2026]){
 let i=a.dates.findIndex(d=>d.startsWith(String(year)))
 assert.ok(i>=249)
 for(;a.dates[i+10]?.startsWith(String(year));i+=10){
  const run=rankPast(a,i,'movers',10,5)
  const rows=scorePast(a,run).map(r=>[r.k,Math.round(r.near*60),Math.round(r.sim*2000),r.base,r.hit??null])
  assert.ok(rows.length>=100)
  blocks.push({from:a.dates[i],to:a.dates[i+10],rows})
 }
 console.log(year,blocks.length)
}
fs.writeFileSync('src/trials.json',JSON.stringify(blocks))
