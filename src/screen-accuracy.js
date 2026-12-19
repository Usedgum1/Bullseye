let accuracyUniverse=[],accuracyQueue=[],accuracyTimer
const replaySlots=Array.from({length:Math.min(3,Math.max(1,(navigator.hardwareConcurrency||3)-1))},()=>({}))
let useWorkers=typeof Worker==='function'
function downsideCell(m){
 if(!Number.isFinite(m.downside))return '—'
 return '<span title="−3% before +'+m.gain+'% within '+m.horizon+' trading days">'+pct(m.downside)+'</span>'
}
function advantageText(a){
 return (a>0?'+':'')+Number((100*a).toFixed(1))+' pp'
}
function advantageCell(m){
 if(m.prob<0)return '—'
 if(!m.accuracy)return '…'
 const {majority,total,advantage}=m.accuracy
 if(!Number.isFinite(advantage))return '—'
 return '<span class="'+(advantage>0?'gain':advantage<0?'loss':'')+'" title="Most common outcome · '+majority+'/'+total+' ('+pct(majority/total)+')">'+advantageText(advantage)+'</span>'
}
function accuracyCell(m){
 if(m.prob<0)return '—'
 const a=m.accuracy
 if(!a)return '<span title="Backtesting…" aria-label="Backtesting">…</span>'
 if(!a.total)return '—'
 const note=a.calls===0?'Only predicted misses':a.calls===a.total?'Only predicted hits':'Hit and miss calls'
 return '<span title="'+note+' · A win is a correct hit call or a correct miss call"><b>'+a.correct+'/'+a.total+'</b><small class="accuracySample">'+pct(a.rate)+(a.calls===0?' · Miss only':a.calls===a.total?' · Hit only':'')+'</small></span>'
}
function queueAccuracy(keys,visible){
 // Include unscored stocks even when a numeric accuracy filter currently hides them.
 const pool=/\b(?:accuracy|wins|advantage)\s*[<>=]/i.test($('tableSearch').value)?accuracyUniverse:keys
 const pending=pool.filter(k=>models[k].prob>=0&&!models[k].accuracy)
 $('accuracyProgress').textContent=pending.length?'Counting wins · '+pending.length+' left':''
 const busy=new Set(replaySlots.map(slot=>slot.job))
 accuracyQueue=[...new Set([...visible,...pending])].map(k=>models[k]).filter(m=>m.prob>=0&&!m.accuracy&&!busy.has(m))
 replaySlots.forEach(runNextAccuracy)
}
function runNextAccuracy(slot){
 if(slot.job||!accuracyQueue.length)return
 const m=slot.job=accuracyQueue.shift()
 function finish(result){
  // A settings change or a new price history replaces the model object.
  // A late result only updates the model that requested it.
  m.accuracy=result
  slot.job=null
  if(!accuracyTimer)accuracyTimer=setTimeout(()=>{accuracyTimer=null;screenRows()},220)
  runNextAccuracy(slot)
 }
 function fallback(){
  useWorkers=false
  slot.worker?.terminate()
  slot.worker=null
  const iterator=forecastWindows(m,m.last,m.horizon,m.gain),tests=[]
  function chunk(){
   const stop=performance.now()+4
   do{
    const step=iterator.next()
    if(step.done)return finish(summarizeAccuracy(tests))
    tests.push(step.value)
   }while(performance.now()<stop)
   setTimeout(chunk,0)
  }
  setTimeout(chunk,0)
 }
 if(!useWorkers)return fallback()
 try{
  slot.worker??=new Worker('/accuracy-worker.js')
  slot.worker.onmessage=e=>finish(e.data)
  slot.worker.onerror=fallback
  const {p,returns,features,last,horizon,gain}=m
  slot.worker.postMessage({p,returns,features,last,horizon,gain})
 }catch{fallback()}
}
