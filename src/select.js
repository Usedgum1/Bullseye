;(function(){
const limits=[1,3,5,10],cuts=[0,30,35,40,45,50,55,60,65,70,75,80]
function score(data,model,period,limit,cut){
 const windows=data.filter(w=>period==='later'?w.from>='2025':period==='early'?w.to<'2025':w.from.startsWith(period))
 const lists=windows.map(w=>w.lists[model].slice(0,limit).filter(x=>x.prob>=cut/100))
 const picks=lists.flat(),hits=picks.filter(x=>x.result==='up').length,down=picks.filter(x=>x.result==='down').length
 return {limit,cut,n:picks.length,hits,down,timeout:picks.length-hits-down,active:lists.filter(x=>x.length).length,total:windows.length,rate:picks.length?hits/picks.length:null}
}
const grid=(data,m,p)=>cuts.flatMap(c=>limits.map(l=>score(data,m,p,l,c)))
if(typeof module!=='undefined'){module.exports={grid,score};return}
let data,limit=10,cut=0
const rate=r=>r.n?(100*r.rate).toFixed(1)+'%':'—'
function draw(){
 const m=+$('pickModel').value,p=$('pickPeriod').value,all=grid(data,m,p),r=score(data,m,p,limit,cut),ref=score(data,m,p,limit,0)
 const delta=100*(r.rate-ref.rate)
 $('pickGrid').innerHTML='<div class="pickNote">Each cell shows accuracy and pick count. Select a cell for details. The minimum applies to the forecast for '+(m?'+5% before −3%':'any +5% close')+'. Both models are scored on +5% before −3% using daily closes. Timeouts count as misses.</div><div class="pickInfo"><strong>Top '+limit+' · '+(cut?cut+'% minimum':'No minimum')+' · '+rate(r)+'</strong><div>'+r.hits+' hits / '+r.n+' picks · '+r.down+' fell first · '+r.timeout+' timed out · '+(r.total-r.active)+' of '+r.total+' screens skipped</div><div>'+(r.n&&cut?(delta>0?'+':'')+delta.toFixed(1)+' percentage points vs. no minimum. ':'')+(r.n<50?'Small sample. ':'')+(p==='later'?['2025','2026'].map(y=>y+' · '+rate(score(data,m,y,limit,cut))).join(' &nbsp; '):'')+'</div></div><div class="scroll"><table><thead><tr><th>Minimum</th>'+limits.map(l=>'<th>Top '+l+'</th>').join('')+'</tr></thead><tbody>'+cuts.map(c=>'<tr><td>'+(c?c+'%':'None')+'</td>'+all.filter(x=>x.cut===c).map(x=>'<td><button aria-pressed="'+(limit===x.limit&&cut===c)+'" data-limit="'+x.limit+'" data-cut="'+c+'">'+rate(x)+' <small>'+x.n+' picks</small></button></td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
$('pickGrid').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 limit=+b.dataset.limit;cut=+b.dataset.cut
 const left=$('pickGrid').querySelector('.scroll').scrollLeft
 draw()
 $('pickGrid').querySelector('.scroll').scrollLeft=left
 $('pickGrid').querySelector('[aria-pressed=true]').focus({preventScroll:true})
 if($('pickGrid').getBoundingClientRect().top<0)$('pickGrid').scrollIntoView()
}
$('pickPeriod').onchange=$('pickModel').onchange=()=>{if(data)draw()}
$('selectMode').onclick=async()=>{
 selectLab(false)
 $('singleReplay').hidden=true;$('singleMode').setAttribute('aria-pressed',false)
 $('selectView').hidden=false;$('selectMode').setAttribute('aria-pressed',true)
 $('rules').hidden=true
 document.querySelector('.tmTitle p').textContent='Compare accuracy with how often you get a pick.'
 try{
  if(!data){$('pickGrid').textContent='Loading screens…';data=await (await fetch('/select-picks.json')).json()}
  draw()
 }catch{data=null;$('pickGrid').textContent='Could not load results. Select the tab to retry.'}
}
})()