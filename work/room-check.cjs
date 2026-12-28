const {startTestGate}=require('./gate-test-helper.cjs')
const assert=require('node:assert/strict')
;(async()=>{
 const gate=await startTestGate()
 try{
  const url=new URL('/api/visit',gate.gameUrl),rtt=[],age=[],interval=[]
  async function client(i){
   const id=i.toString(16).padStart(16,'0'),room=i===4?'3456':'1234'
   let previous=0
   const start=performance.now()
   for(let n=0;n<41;n++){
    const t=performance.now()
    const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,id,pos:[i,t-origin,n,0]})})
    const {peers}=await res.json()
    const now=performance.now()
    if(n>1){
     assert.equal(peers.length,i===4?0:3)
     assert.equal(new Set(peers.map(p=>p.id)).size,peers.length)
     if(i<4){
      rtt.push(now-t);interval.push(now-previous)
      for(const p of peers){
       assert(p.pos[0]!==i&&p.pos[0]<4)
       age.push(now-origin-p.pos[1])
      }
     }
    }
    previous=now
    await new Promise(r=>setTimeout(r,Math.max(0,start+(n+1)*100-performance.now())))
   }
  }
  const origin=performance.now()
  await Promise.all([0,1,2,3,4].map(client))
  for(const [name,arr] of Object.entries({rtt,age,interval})){
   arr.sort((a,b)=>a-b); console.log(name,arr.length,'p50',arr[Math.floor(arr.length*.5)].toFixed(1),'p95',arr[Math.floor(arr.length*.95)].toFixed(1))
  }
 }finally{await gate.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
