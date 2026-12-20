const liveViews={}
const liveMotion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches
function hexAlpha(hex,alpha){
 const n=hex.replace('#','')
 const r=parseInt(n.slice(0,2),16),g=parseInt(n.slice(2,4),16),b=parseInt(n.slice(4,6),16)
 return 'rgba('+r+','+g+','+b+','+alpha+')'
}
function liveTheme(){
 const theme=document.documentElement.dataset.theme
 if(theme==='black')return {up:'#36e28d',down:'#ff6068',grid:'#2a2a2a',text:'#b8b8b8',fill:.28,glow:'#ffffff',ink:'#07140d'}
 if(theme==='purple')return {up:'#3ee0a8',down:'#ff6f86',grid:'#2c3040',text:'#aeb6cc',fill:.32,glow:'#9d8cff',ink:'#07140d'}
 return {up:'#39ff14',down:'#ff2a2a',grid:'#242424',text:'#d0d0d0',fill:.3,glow:'#39ff14',ink:'#041204'}
}
// A press inspects a price. The browser still handles vertical scrolling and zoom.
document.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch')return
 const chart=e.target.closest('canvas.liveCanvas,#plot:not(.livePlot),#cryptoPlot:not(.livePlot),#rsiPanel,#cryptoRsi')
 chart?.onpointermove?.(e)
})
function bindLiveHover(view){
 view.canvas.onpointermove=e=>hoverLive(view,e)
 view.canvas.onpointerleave=e=>clearLiveHover(view,e)
 view.rsi.onpointermove=e=>hoverLive(view,e)
 view.rsi.onpointerleave=e=>clearLiveHover(view,e)
}
function liveView(id){
 const plot=$(id),rsi=$(id==='plot'?'rsiPanel':'cryptoRsi')
 const prev=liveViews[id]
 if(prev&&prev.canvas&&plot.contains(prev.canvas)){
  bindLiveHover(prev)
  return prev
 }
 if(prev){
  prev.running=false
  if(prev.raf)cancelAnimationFrame(prev.raf)
  prev.raf=0
 }
 plot.classList.add('livePlot')
 plot.innerHTML='<canvas class="liveCanvas" aria-label="Live price chart"></canvas><div class="liveTip" hidden></div><div class="liveBadge"><i></i><span>Live</span></div>'
 const canvas=plot.querySelector('canvas'),tip=plot.querySelector('.liveTip'),badge=plot.querySelector('.liveBadge')
 const view=liveViews[id]={
  id,plot,rsi,canvas,tip,badge,
  rows:prev?.rows||[],key:prev?.key,zone:prev?.zone||'UTC',source:prev?.source||'',
  session:prev?.session,hover:-1,shown:prev?.shown||0,target:prev?.target||0,
  raf:0,running:false,failed:false,loading:false,checked:prev?.checked||0,pad:null,rsiAt:0
 }
 bindLiveHover(view)
 if(view.rows.length){
  badge.querySelector('span').textContent=(view.source||'Live')+' · 1m'
  startLiveLoop(view)
  drawLiveRsi(view)
 }
 return view
}
function stopLiveChart(id){
 const view=liveViews[id]
 if(!view)return
 view.running=false
 if(view.raf)cancelAnimationFrame(view.raf)
 view.raf=0
 view.plot.classList.remove('livePlot')
}
function startLiveLoop(view){
 if(view.running)return
 view.running=true
 const tick=now=>{
  if(!view.running)return
  const ease=liveMotion()?.12:1
  view.shown=view.shown?view.shown+(view.target-view.shown)*ease:view.target
  if(Math.abs(view.target-view.shown)<1e-6)view.shown=view.target
  view.pulse=now
  drawLive(view)
  if(now-view.rsiAt>240){drawLiveRsi(view);view.rsiAt=now}
  view.raf=requestAnimationFrame(tick)
 }
 view.raf=requestAnimationFrame(tick)
}
function setLiveSeries(id,data){
 const view=liveView(id)
 view.rows=(data.rows||[]).map(r=>[r[0],r[1]])
 view.key=data.key
 view.zone=data.zone||'UTC'
 view.source=data.source||''
 view.session=data.session
 view.failed=false
 view.loading=false
 view.checked=Date.now()
 const last=view.rows.at(-1)?.[1]||0
 view.target=last
 if(!view.shown)view.shown=last
 view.badge.querySelector('span').textContent=(data.source||'Live')+' · 1m'
 startLiveLoop(view)
 drawLiveRsi(view)
}
function pushLiveTick(id,price,time){
 const view=liveViews[id]
 if(!view||!(price>0)||!view.rows.length)return
 const last=view.rows.at(-1)
 if(time>=last[0]&&time-last[0]<60000)last[1]=price
 else if(time>last[0])view.rows.push([time,price])
 else last[1]=price
 if(view.rows.length>960)view.rows.splice(0,view.rows.length-960)
 view.target=price
 if(!liveMotion())view.shown=price
}
function liveEmpty(id,message){
 stopLiveChart(id)
 const plot=$(id)
 plot.classList.remove('livePlot')
 plot.textContent=message
 const rsi=$(id==='plot'?'rsiPanel':'cryptoRsi')
 rsi.replaceChildren()
 if(liveViews[id]){liveViews[id].rows=[];liveViews[id].key=null;liveViews[id].shown=0;liveViews[id].target=0}
}
function liveHoverIndex(view,clientX,box){
 const pad=livePad(view),n=view.rows.length
 const span=box.width-pad.l-pad.r-10
 const t=span>0?(clientX-box.left-pad.l)/span:0
 return Math.max(0,Math.min(n-1,Math.round(t*(n-1))))
}
function hoverLive(view,e){
 const n=view.rows.length
 if(n<2)return
 const rsiCanvas=view.rsi.querySelector('canvas.liveRsi')
 const onRsi=view.rsi.contains(e.target)
 const box=(onRsi&&rsiCanvas?rsiCanvas:view.canvas).getBoundingClientRect()
 view.hover=liveHoverIndex(view,e.clientX,box)
 const row=view.rows[view.hover]
 const rsi=view.rsiSeries?.[view.hover]
 view.tip.hidden=false
 view.tip.innerHTML='<b>'+liveMoney(row[1],view.id)+'</b><span>'+liveClock(row[0],view.zone)+'</span><span>RSI (14) '+(rsi==null?'—':rsi.toFixed(1))+'</span>'
 const plotBox=view.canvas.getBoundingClientRect()
 const x=e.clientX-plotBox.left
 const left=Math.max(8,Math.min(plotBox.width-view.tip.offsetWidth-8,x+14))
 view.tip.style.left=left+'px'
 view.tip.style.top='16px'
 drawLiveRsi(view)
}
function clearLiveHover(view,e){
 if(e?.relatedTarget&&(view.plot.contains(e.relatedTarget)||view.rsi.contains(e.relatedTarget)))return
 view.hover=-1
 view.tip.hidden=true
 if(view.rows.length)drawLiveRsi(view)
}
function livePad(view){
 return view.pad||{l:12,r:86,t:28,b:30,w:view.canvas.clientWidth,h:view.canvas.clientHeight}
}
function liveClock(t,zone){
 return new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:zone})
}
function liveMoney(v,id){
 return id==='cryptoPlot'?cryptoMoney(v):money(v)
}
function liveAxis(v,id){
 if(id==='cryptoPlot')return Number(v).toLocaleString('en-US',{maximumFractionDigits:v>=1000?0:2,minimumFractionDigits:v>=1000?0:2})
 return v.toFixed(v>=1?2:4)
}
function livePoints(view,priceAtEnd){
 const pad=livePad(view),rows=view.rows,n=rows.length
 const prices=rows.map((r,i)=>i===n-1?priceAtEnd:r[1])
 let min=Math.min(...prices),max=Math.max(...prices),span=max-min||max*.01
 min-=span*.14;max+=span*.14
 const x=i=>pad.l+(n<2?0:i/(n-1))*(pad.w-pad.l-pad.r-10)
 const y=v=>pad.t+(max-v)/(max-min)*(pad.h-pad.t-pad.b)
 return {pad,prices,min,max,x,y}
}
function strokeSmooth(ctx,pts){
 if(pts.length<2)return
 ctx.beginPath()
 ctx.moveTo(pts[0].x,pts[0].y)
 for(let i=1;i<pts.length-1;i++){
  const midX=(pts[i].x+pts[i+1].x)/2,midY=(pts[i].y+pts[i+1].y)/2
  ctx.quadraticCurveTo(pts[i].x,pts[i].y,midX,midY)
 }
 const last=pts.at(-1),prev=pts.at(-2)
 ctx.quadraticCurveTo(prev.x,prev.y,last.x,last.y)
}
function roundRect(ctx,x,y,w,h,r){
 ctx.beginPath()
 ctx.moveTo(x+r,y)
 ctx.arcTo(x+w,y,x+w,y+h,r)
 ctx.arcTo(x+w,y+h,x,y+h,r)
 ctx.arcTo(x,y+h,x,y,r)
 ctx.arcTo(x,y,x+w,y,r)
 ctx.closePath()
}
function drawLive(view){
 const canvas=view.canvas,w=canvas.clientWidth,h=canvas.clientHeight
 if(w<40||h<40||view.rows.length<2)return
 const dpr=Math.min(devicePixelRatio||1,2)
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 }
 const ctx=canvas.getContext('2d')
 ctx.setTransform(dpr,0,0,dpr,0,0)
 ctx.clearRect(0,0,w,h)
 const theme=liveTheme()
 const lastPrice=view.shown||view.target
 const up=view.rows.at(-1)[1]>=view.rows[0][1]
 const color=up?theme.up:theme.down
 view.badge.querySelector('i').style.background=color
 view.badge.querySelector('i').style.boxShadow='0 0 12px '+color
 ctx.font='12px Segoe UI, sans-serif'
 const tag=liveMoney(lastPrice,view.id)
 const tagW=Math.ceil(ctx.measureText(tag).width)+16
 let labelW=0
 const probe=livePoints(view,lastPrice)
 for(let i=0;i<=4;i++)labelW=Math.max(labelW,ctx.measureText(liveAxis(probe.max-(probe.max-probe.min)*i/4,view.id)).width)
 const pad={l:12,r:Math.max(78,Math.ceil(labelW)+18,tagW+14),t:28,b:30,w,h}
 view.pad=pad
 const {min,max,x,y}=livePoints(view,lastPrice)
 ctx.fillStyle=theme.text
 ctx.strokeStyle=theme.grid
 ctx.lineWidth=1
 ctx.setLineDash([3,6])
 const lastY=y(lastPrice)
 for(let i=0;i<=4;i++){
  const v=max-(max-min)*i/4,Y=y(v)
  ctx.beginPath();ctx.moveTo(pad.l,Y);ctx.lineTo(w-pad.r,Y);ctx.stroke()
  ctx.setLineDash([])
  ctx.textAlign='right'
  if(Math.abs(Y-lastY)>13)ctx.fillText(liveAxis(v,view.id),w-8,Y+4)
  ctx.setLineDash([3,6])
 }
 ctx.setLineDash([])
 const ticks=w<420?2:w<560?3:5
 ctx.fillStyle=theme.text
 for(let i=0;i<=ticks;i++){
  const j=Math.round((view.rows.length-1)*i/ticks)
  ctx.textAlign=i===0?'left':i===ticks?'right':'center'
  ctx.fillText(liveClock(view.rows[j][0],view.zone),x(j),h-9)
 }
 const pts=view.rows.map((_,i)=>({x:x(i),y:y(i===view.rows.length-1?lastPrice:view.rows[i][1])}))
 const fill=ctx.createLinearGradient(0,pad.t,0,h-pad.b)
 fill.addColorStop(0,hexAlpha(color,theme.fill*.9))
 fill.addColorStop(.38,hexAlpha(color,theme.fill*.22))
 fill.addColorStop(1,hexAlpha(color,0))
 strokeSmooth(ctx,pts)
 ctx.lineTo(pts.at(-1).x,h-pad.b)
 ctx.lineTo(pts[0].x,h-pad.b)
 ctx.closePath()
 ctx.fillStyle=fill
 ctx.fill()
 ctx.save()
 ctx.shadowColor=hexAlpha(color,.85)
 ctx.shadowBlur=liveMotion()?22:0
 strokeSmooth(ctx,pts)
 ctx.strokeStyle=hexAlpha(color,.28)
 ctx.lineWidth=7
 ctx.lineJoin='round'
 ctx.lineCap='round'
 ctx.stroke()
 ctx.restore()
 strokeSmooth(ctx,pts)
 ctx.strokeStyle=color
 ctx.lineWidth=2.35
 ctx.lineJoin='round'
 ctx.lineCap='round'
 ctx.stroke()
 ctx.save()
 ctx.setLineDash([5,5])
 ctx.strokeStyle=hexAlpha(color,.45)
 ctx.lineWidth=1
 ctx.beginPath();ctx.moveTo(pad.l,lastY);ctx.lineTo(w-pad.r,lastY);ctx.stroke()
 ctx.restore()
 const last=pts.at(-1)
 if(liveMotion()){
  const wave=((view.pulse||0)%1500)/1500
  ctx.beginPath()
  ctx.arc(last.x,last.y,5+wave*12,0,Math.PI*2)
  ctx.strokeStyle=hexAlpha(color,.9*(1-wave))
  ctx.lineWidth=2
  ctx.stroke()
 }
 ctx.beginPath()
 ctx.arc(last.x,last.y,8,0,Math.PI*2)
 ctx.fillStyle=hexAlpha(color,.18)
 ctx.fill()
 ctx.beginPath()
 ctx.arc(last.x,last.y,4.2,0,Math.PI*2)
 ctx.fillStyle=color
 ctx.fill()
 ctx.lineWidth=2
 ctx.strokeStyle='#fff'
 ctx.stroke()
 const ty=Math.max(pad.t+10,Math.min(h-pad.b-10,lastY))
 ctx.fillStyle=color
 roundRect(ctx,w-pad.r+8,ty-11,Math.min(tagW,pad.r-12),22,7)
 ctx.fill()
 ctx.fillStyle=up?theme.ink:'#1a0709'
 ctx.font='650 12px Segoe UI, sans-serif'
 ctx.textAlign='left'
 ctx.fillText(tag,w-pad.r+16,ty+4)
 if(view.hover>=0){
  const hx=x(view.hover),hy=y(view.rows[view.hover][1])
  ctx.strokeStyle=hexAlpha('#ffffff',.35)
  ctx.setLineDash([4,4])
  ctx.beginPath();ctx.moveTo(hx,pad.t);ctx.lineTo(hx,h-pad.b);ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath();ctx.arc(hx,hy,5,0,Math.PI*2)
  ctx.fillStyle='#fff';ctx.fill()
  ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke()
 }
}
function drawLiveRsi(view){
 const p=view.rows.map(r=>r[1]),rsi=wilderRSI(p),n=p.length
 view.rsiSeries=rsi
 const last=rsi.at(-1)
 const shown=view.hover>=0?rsi[view.hover]:last
 let label=view.rsi.querySelector('.liveRsiLabel'),canvas=view.rsi.querySelector('canvas.liveRsi')
 if(!label||!canvas){
  view.rsi.innerHTML='<div class="liveRsiLabel" title="Wilder RSI · 14 one-minute prices">RSI (14) <b>'+(shown==null?'—':shown.toFixed(1))+'</b></div>'
  canvas=document.createElement('canvas')
  canvas.className='liveRsi'
  view.rsi.append(canvas)
  label=view.rsi.querySelector('.liveRsiLabel')
 }else label.innerHTML='RSI (14) <b>'+(shown==null?'—':shown.toFixed(1))+'</b>'
 if(n<15)return
 const w=view.plot.clientWidth,h=92,dpr=Math.min(devicePixelRatio||1,2)
 canvas.style.width='100%';canvas.style.height=h+'px'
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 }
 const ctx=canvas.getContext('2d')
 ctx.setTransform(dpr,0,0,dpr,0,0)
 ctx.clearRect(0,0,w,h)
 const theme=liveTheme(),pad={l:12,r:view.pad?.r||86}
 const x=i=>pad.l+i/(n-1)*(w-pad.l-pad.r-10),y=v=>86-.78*v
 const band=ctx.createLinearGradient(0,y(70),0,y(30))
 band.addColorStop(0,'#9682ff18')
 band.addColorStop(1,'#9682ff08')
 ctx.fillStyle=document.documentElement.dataset.theme==='black'?'#ffffff10':document.documentElement.dataset.theme==='purple'?band:'#39ff1414'
 ctx.fillRect(pad.l,y(70),w-pad.l-pad.r,y(30)-y(70))
 ctx.strokeStyle=theme.grid
 ctx.setLineDash([3,6])
 ctx.fillStyle=theme.text
 ctx.font='12px Segoe UI, sans-serif'
 ctx.textAlign='right'
 for(const v of [70,30]){
  ctx.beginPath();ctx.moveTo(pad.l,y(v));ctx.lineTo(w-pad.r,y(v));ctx.stroke()
  ctx.fillText(String(v),w-8,y(v)+4)
 }
 ctx.setLineDash([])
 const pts=[]
 rsi.forEach((v,i)=>{if(v!=null)pts.push({x:x(i),y:y(v)})})
 if(pts.length>1){
  strokeSmooth(ctx,pts)
  ctx.strokeStyle=document.documentElement.dataset.theme==='black'?'#e8e8e8':document.documentElement.dataset.theme==='purple'?'#c4a6ff':'#ffffff'
  ctx.lineWidth=1.9
  ctx.lineJoin='round'
  ctx.lineCap='round'
  ctx.stroke()
 }
 if(view.hover>=0){
  const hx=x(view.hover),v=rsi[view.hover]
  ctx.strokeStyle=hexAlpha('#ffffff',.35)
  ctx.setLineDash([4,4])
  ctx.beginPath();ctx.moveTo(hx,4);ctx.lineTo(hx,h-4);ctx.stroke()
  ctx.setLineDash([])
  if(v!=null){
   ctx.beginPath();ctx.arc(hx,y(v),4,0,Math.PI*2)
   ctx.fillStyle='#fff';ctx.fill()
   ctx.lineWidth=2
   ctx.strokeStyle=document.documentElement.dataset.theme==='black'?'#e8e8e8':document.documentElement.dataset.theme==='purple'?'#c4a6ff':'#ffffff'
   ctx.stroke()
  }
 }
}
async function loadLiveChart(id,key){
 const view=liveView(id)
 startLiveLoop(view)
 if(view.loading||view.key===key&&view.rows.length&&Date.now()-view.checked<8000){if(view.rows.length)drawLiveRsi(view);return view}
 if(view.key!==key){view.rows=[];view.shown=0;view.target=0}
 view.loading=true
 if(!view.rows.length)view.badge.querySelector('span').textContent='Loading'
 try{
  const data=await api('livechart?q='+encodeURIComponent(key))
  if(data.key!==key||!data.rows?.length)throw Error()
  setLiveSeries(id,data)
  return liveViews[id]
 }catch{
  view.loading=false
  view.failed=true
  if(!view.rows.length)liveEmpty(id,'Live chart unavailable.')
 }
}
