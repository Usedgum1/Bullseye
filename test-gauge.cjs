const fs=require('node:fs'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync('src/'+f,'utf8')
const source=read('app.js'),feed=read('feed.js')
const selects=[{value:5},{value:10}]
let changes=0
const elements=new Map()
function $(id){
 if(!elements.has(id)){
  const attrs={}
  elements.set(id,{hidden:id==='shortHistory',querySelectorAll:()=>selects,
   setAttribute(k,v){attrs[k]=v;changes++},getAttribute:k=>attrs[k],
   classList:{contains:c=>attrs.class?.split(' ').includes(c)},
   toggleAttribute(k,v){this[k]=v;changes++},
   set textContent(v){attrs.text=v;changes++},get textContent(){return attrs.text}})
 }
 return elements.get(id)
}
const updateGauge=Function('$','target','days','pct',source.slice(source.indexOf('function runHealth'),source.indexOf("$('scenario').innerHTML"))+';return updateGauge')($,5,10,x=>Math.round(x*100)+'%')
updateGauge(300,.72,.7,.74,.4)
const initial=changes
for(let i=0;i<5;i++)updateGauge(300,.72,.7,.74,.4)
assert.equal(changes,initial)
updateGauge(300,.28,.3,.26,.4)
assert.equal($('runValue').textContent,'28%')
assert.equal($('runArc').getAttribute('stroke-dasharray'),.28*100+' 100')
updateGauge(20,-1)
assert($('runGauge').hidden)
updateGauge(300,.72,.7,.74,.4)
assert(!$('runGauge').hidden)
assert(!source.includes("$('prediction').innerHTML"))
assert(!read('style.css').includes('animation:sweep'))
assert(!read('index.html').includes('id="jump"'))
const events=[],jobs={}
const choose=Function('events','jobs',`
 let symbol,selection=0,searchId=0
 const valid=()=>true,models={A:1,B:1},q={blur(){}},res={},notice=()=>{},screenRows=()=>{}
 const display=k=>{symbol=k;events.push(k)},render=()=>events.push(symbol)
 const update=k=>new Promise(done=>jobs[k]=done)
 ${feed.slice(feed.indexOf('async function choose'),feed.indexOf('async function refreshCurrent'))}
 return choose`)(events,jobs)
;(async()=>{
 const a=choose('A'),b=choose('B')
 jobs.B(true);await b
 jobs.A(true);await a
 assert.deepEqual(events,['A','B','B'])
 console.log('Gauge updates, missing history and late quotes passed')
})()
