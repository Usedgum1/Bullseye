const fs=require('node:fs')
const assets={}
for(const f of ['index.html','style.css','data.js','crypto-data.js','theme.js','table.js','app.js','combined.js','combined-view.js','combined-results.json','risk-view.js','risk-results.json','select.js','select-picks.json','screen-accuracy.js','feed.js','live-chart.js','time.js','history.json','lab-model.js','lab.js','trials.json','indicator-view.js','indicator-results.json','market-view.js','market-results.json','first-model.js','first-view.js','first-results.json','crypto-five.js','crypto.js','crypto-time.js'])assets['/'+f]=fs.readFileSync('src/'+f,'utf8')
// The worker uses the dashboard estimator and scoring code verbatim.
const app=assets['/app.js']
function section(start,end){
 const i=app.indexOf(start),j=app.indexOf(end,i)
 if(i<0||j<=i)throw Error('Missing worker source '+start)
 return app.slice(i,j)
}
assets['/accuracy-worker.js']='const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;\n'+
 section('function estimate(', 'function recompute(')+
 section('function* forecastWindows(', 'const accuracyCache')+
 fs.readFileSync('src/accuracy-worker.js','utf8')
// Share Time Machine feature extraction with live downside forecasts.
const riskSource=fs.readFileSync('risk-tests.cjs','utf8')
assets['/downside.js']='const downsideProbability=(()=>{\n'+
 assets['/first-model.js'].split('function firstReplay')[0]+
 riskSource.slice(riskSource.indexOf('function features('),riskSource.indexOf('function fit('))+
 'const params='+fs.readFileSync('src/downside-params.json','utf8')+';\n'+
 fs.readFileSync('src/downside.js','utf8')+'\n})()'
// Generate theme remaps for the existing palette, including alpha.
const palette=new Map(),logoPalette=new Map()
function logoInk(r,g,b){
 const max=Math.max(r,g,b),min=Math.min(r,g,b),lum=.3*r+.55*g+.15*b,sat=max?(max-min)/max:0
 if(lum<24)return '#000000'
 if(lum<48)return '#0c0c0c'
 if(lum<90)return '#1a1a1a'
 if(r>180&&g>140&&b<150)return '#ffffff'
 if(sat>.32){
  if(g>=r&&g>=b)return '#39ff14'
  if(r>=g&&r>=b)return '#ff2a2a'
  return lum>150?'#ffffff':'#39ff14'
 }
 if(lum<150)return '#c8c8c8'
 return '#ffffff'
}
assets['/style.css']=assets['/style.css'].replace(/#([a-f0-9]{6}(?:[a-f0-9]{2})?)\b/gi,(color,hex)=>{
 const [r,g,b]=hex.match(/../g).map(x=>parseInt(x,16))
 const gray=Math.round(.3*r+.55*g+.15*b).toString(16).padStart(2,'0')
 palette.set(hex,'--ink'+hex+':#'+gray.repeat(3)+hex.slice(6))
 logoPalette.set(hex,'--ink'+hex+':'+logoInk(r,g,b)+hex.slice(6))
 return 'var(--ink'+hex+','+color+')'
})+'\nhtml[data-theme=black]{'+[...palette.values()].join(';')+'}\nhtml[data-theme=logo]{'+[...logoPalette.values()].join(';')+'}\n'+fs.readFileSync('src/themes.css','utf8')
const binaries={'/logo.png':fs.readFileSync('src/logo.png').toString('base64')}
fs.mkdirSync('dist/server',{recursive:true})
fs.mkdirSync('dist/.openai',{recursive:true})
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\nconst binaries='+JSON.stringify(binaries)+';\n'+fs.readFileSync('src/worker.mjs','utf8'))
