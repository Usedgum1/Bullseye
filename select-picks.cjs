const engine=require('./first-tests.cjs'),a=engine.expandArchive(require('./src/history.json'))
const windows=require('./src/trials.json').map(({from,to})=>{
 const i=a.dates.indexOf(from)
 if(i<0||a.dates[i+10]!==to)throw Error(from)
 const lists=engine.firstReplay(a,i).map(list=>list.slice(0,10).map(({k,prob,result})=>({k,prob,result})))
 return {from,to,lists}
})
require('fs').writeFileSync('src/select-picks.json',JSON.stringify(windows))