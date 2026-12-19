// The reference +5% / 10-day forecast is a fixed input for every fitted outcome.
return function(model){
 const {p,prob,horizon,gain}=model
 const fit=params[horizon+'-'+gain]
 if(!fit||prob<0)return null
 const reference=horizon===10&&gain===5?prob:estimate(model,p.length-1,10,5).prob
 const x=features(p.slice(-137),reference)
 const logit=x.reduce((sum,v,i)=>sum+fit.b[i+1]*Math.max(-4,Math.min(4,(v-fit.center[i])/fit.scale[i])),fit.b[0])
 return 1/(1+Math.exp(-logit))
}
