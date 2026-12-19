// Keep selection independent of outcomes. Missing results never promote lower-ranked picks.
function compareBlocks(blocks,weights,top=10){
 const windows=[]
 for(const block of blocks){
  const rows=block.rows.map(([k,n,s,b,hit])=>({k,hit,b,p:weights[0]/100*(n/60)+weights[1]/100*(s/2000)+weights[2]/100*b}))
  rows.sort((a,b)=>b.p-a.p||a.k.localeCompare(b.k))
  const picks=rows.slice(0,top),tested=rows.filter(r=>r.hit!==null),closed=picks.filter(r=>r.hit!==null)
  const sum=(a,f)=>a.reduce((v,r)=>v+f(r),0)
  windows.push({from:block.from,to:block.to,count:tested.length,missing:rows.length-tested.length,
   error:sum(tested,r=>(r.p-r.hit)**2),ref:sum(tested,r=>(r.b-r.hit)**2),
   hits:sum(closed,r=>r.hit),selected:closed.length,picks})
 }
 const total=k=>windows.reduce((s,w)=>s+w[k],0)
 return {windows,count:total('count'),missing:total('missing'),brier:total('error')/total('count'),reference:total('ref')/total('count'),
  hits:total('hits'),selected:total('selected'),rate:total('hits')/total('selected')}
}
function chooseWeights(blocks){
 const early=blocks.filter(w=>w.to<'2025-01-01')
 if(!early.length)throw Error('Missing development data')
 const grid=[]
 for(let near=0;near<=100;near+=25)for(let sim=0;sim<=100-near;sim+=25){
  const weights=[near,sim,100-near-sim]
  grid.push({weights,brier:compareBlocks(early,weights).brier})
 }
 return grid.sort((x,y)=>x.brier-y.brier)
}
if(typeof module!=='undefined')module.exports={compareBlocks,chooseWeights}
