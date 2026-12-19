const fs=require('node:fs')
const assets={}
for(const f of ['index.html','style.css','data.js','theme.js','table.js','app.js','combined.js','combined-view.js','combined-results.json','risk-view.js','risk-results.json','select.js','select-picks.json','screen-accuracy.js','feed.js','time.js','history.json','lab-model.js','lab.js','trials.json','indicator-view.js','indicator-results.json','market-view.js','market-results.json','first-model.js','first-view.js','first-results.json'])assets['/'+f]=fs.readFileSync('src/'+f,'utf8')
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
// Generate neutral equivalents for the existing palette, including alpha.
const palette=new Map()
assets['/style.css']=assets['/style.css'].replace(/#([a-f0-9]{6}(?:[a-f0-9]{2})?)\b/gi,(color,hex)=>{
 const [r,g,b]=hex.match(/../g).map(x=>parseInt(x,16))
 const gray=Math.round(.3*r+.55*g+.15*b).toString(16).padStart(2,'0')
 palette.set(hex,'--ink'+hex+':#'+gray.repeat(3)+hex.slice(6))
 return 'var(--ink'+hex+','+color+')'
})+'\nhtml[data-theme=black]{'+[...palette.values()].join(';')+'}\n'+fs.readFileSync('src/themes.css','utf8')
fs.mkdirSync('dist/server',{recursive:true})
fs.mkdirSync('dist/.openai',{recursive:true})
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+fs.readFileSync('src/worker.mjs','utf8'))
