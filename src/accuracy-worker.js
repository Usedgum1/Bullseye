self.onmessage=({data:m})=>{
 const tests=Array.from(forecastWindows(m,m.last,m.horizon,m.gain))
 self.postMessage(summarizeAccuracy(tests))
}
