let accuracyUniverse=[],accuracyQueue=[],accuracyTimer
const replaySlots=Array.from({length:Math.min(3,Math.max(1,(navigator.hardwareConcurrency||3)-1))},()=>({}))
let useWorkers=typeof Worker==='function'
function accuracyCell(m){
 if(m.prob<0)return '—'
 const a=m.accuracy
 if(!a)return '<span title="Backtesting…" aria-label="Backtesting">…</span>'
 if(!a.total)return '—'
 const note=a.calls===0?'Only predicted misses':a.calls===a.total?'Only predicted hits':'Hit and miss calls'
 return '<span title="'+note+' · Backtested at a 50% cutoff"><b>'+pct(a.rate)+'</b><small class="accuracySample">'+a.correct+'/'+a.total+(a.calls===0?' · Miss only':a.calls===a.total?' · Hit only':'')+'</small></span>'
}
function queueAccuracy(keys,visible){
 // Include unscored stocks even when a numeric accuracy filter currently hides them.
 const pool=/\baccuracy\s*[<>=]/i.test($('tableSearch').value)?accuracyUniverse:keys
 const pending=pool.filter(k=>models[k].prob>=0&&!models[k].accuracy)
 $('accuracyProgress').textContent=pending.length?'Backtesting · '+pending.length+' left':''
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
