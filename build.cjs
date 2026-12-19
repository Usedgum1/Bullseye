const fs=require('node:fs')
const assets={}
for(const f of ['index.html','style.css','data.js','app.js','feed.js','time.js','history.json','lab-model.js','lab.js','trials.json','indicator-view.js','indicator-results.json','market-view.js','market-results.json','first-model.js','first-view.js','first-results.json'])assets['/'+f]=fs.readFileSync('src/'+f,'utf8')
fs.mkdirSync('dist/server',{recursive:true})
fs.mkdirSync('dist/.openai',{recursive:true})
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+fs.readFileSync('src/worker.mjs','utf8'))
