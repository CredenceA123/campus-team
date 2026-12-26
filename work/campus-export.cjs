// Export final campus-local transforms, after courtyard and dormitory offsets.
const {chromium}=require('playwright'),{startTestGate}=require('./gate-test-helper.cjs')
const fs=require('node:fs')
;(async()=>{
 const gate=await startTestGate()
 let browser
 try{
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
  const p=await browser.newPage({viewport:{width:960,height:600}})
  p.on('pageerror',e=>console.error(e.message))
  await p.goto(gate.gameUrl,{timeout:180000,waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.ready,null,{timeout:120000})
  const result=await p.evaluate(()=>{
   const rows=[],zones=[],counts={}
   const emit=(name,x,y,z,w,h,d,yaw,c,kind)=>{
    if(![x,y,z,w,h,d,yaw].every(Number.isFinite)||Math.min(w,h,d)<=0)return
    if(!zones.includes(name))zones.push(name)
    counts[name]=(counts[name]||0)+1
    rows.push([zones.indexOf(name),x,y,z,w,h,d,yaw,c,kind].map(v=>Math.round(v*10000)/10000))
   }
   for(const {area:name,base,g,m,inst} of batches.values()){
    if(base!==land||/^(介子楼$|沥青局部沉陷|棚内车辆)/.test(name))continue
    for(const [mat,col] of inst){
     const p=V(),q=new T.Quaternion(),s=V()
     mat.decompose(p,q,s)
     const {x,y,z}=p,{x:w,y:h,z:d}=s
     // Road and sidewalk planes may have their origin baked into the vertices.
     if(g.type==='PlaneGeometry'&&!m.transparent&&y>=0&&y<.4){
      const v=g.attributes.position
      const pt=i=>V().fromBufferAttribute(v,i).applyMatrix4(mat)
      const a=pt(0),b=pt(1),e=pt(2),center=b.clone().lerp(e,.5)
      const width=a.distanceTo(b),depth=a.distanceTo(e)
      if(v.count===4&&Math.max(width,depth)<600&&Math.min(width,depth)>.06&&Math.abs(a.y-e.y)<.001&&Math.abs(a.y-b.y)<.001)
       emit(name,center.x,y,center.z,width,.01,depth,Math.atan2(a.z-b.z,b.x-a.x),m===brickWalk?0xcbb7a1:m===wornRoad?0x57595d:col.getHex(),3)
      continue
     }
     if(name==='地面')continue
     if(Math.abs(q.x)+Math.abs(q.z)>.01||x< -275||x>230||z< -445||z>110)continue
     const c=col.getHex(),yaw=2*Math.atan2(q.y,q.w)
     if(g===cube){
      if(Math.max(w,h,d)<.35||Math.max(w,h,d)>180||Math.min(w,h,d)<.018||y+h/2<.14||y>55)continue
      emit(name,x,y,z,w,h,d,yaw,c,m===pane?1:Math.min(w,h,d)<.14?2:0)
     }else if(g.type==='CylinderGeometry'&&h>1&&w<.9){
      emit(name,x,y,z,w*1.6,h,d*1.6,0,c,2)
     }else if(g.type==='CylinderGeometry'&&name==='礼堂 · 剧场'&&w>8&&y>1){
      for(let i=0;i<48;i++){
       const a=i*Math.PI/24
       emit(name,x+w*Math.sin(a),y,z+w*Math.cos(a),w*.133,h,.32,a,c,0)
      }
      if(h<1)for(let i=-10;i<=10;i++)emit(name,x,y,z+i*w/11,2*Math.sqrt(w*w-(i*w/11)**2),h,w/11,0,c,0)
     }
    }
   }
   return {zones,rows,counts}
  })
  const {zones,rows,counts}=result
  console.log(rows.length,counts)
  if(rows.length<1000)throw Error('Incomplete campus')
  fs.writeFileSync('UE/Content/Data/Campus.json',JSON.stringify({zones,rows}))
 }finally{await browser?.close();await gate.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
