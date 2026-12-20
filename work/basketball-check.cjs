const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1100,height:750}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await p.goto(require('url').pathToFileURL(process.cwd()+'/outputs/介休一中·校园漫游.html').href)
  await p.waitForFunction(()=>window.ready,null,{timeout:60000})
  await p.evaluate(()=>{
   go(10)
   render.render=()=>{}
   window.tick=()=>frame(last+1000/60)
   tick()
  })
  await p.keyboard.press('b')
  const report=await p.evaluate(()=>{
   const ball=actor.getObjectByName('篮球')
   let low=1,high=0,left=0,right=0
   for(let i=0;i<190;i++){
    tick()
    const {x,y}=ball.position
    low=min(low,y);high=max(high,y);left=min(left,x);right=max(right,x)
   }
   return {low,high,left,right,visible:ball.visible}
  })
  assert(report.visible&&report.low<.17&&report.low>=.135&&report.high>.71&&report.left<-.31&&report.right>.31)
  await p.keyboard.down('w')
  await p.evaluate(()=>{for(let i=0;i<24;i++)tick()})
  await p.keyboard.up('w')
  assert(await p.evaluate(()=>actor.position.z< -103))
  await p.keyboard.press('j')
  assert(await p.evaluate(()=>basketball.busy))
  await p.keyboard.press('Space')
  assert(await p.evaluate(()=>!vy))
  const result=await p.evaluate(()=>{
   const ball=actor.getObjectByName('篮球')
   let scores=0,attempts=0,worstOffset=0
   for(const [x,z] of hoops)for(const sign of [-1,1]){
    go(10)
    actor.position.set(x+sign*3,.061,z+sign*5)
    basketball.dunk()
    if(!basketball.busy)throw Error('Blocked '+[x,z,sign])
    const dt=1/[24,30,60][attempts++%3]
    let high=0,scored=false
    for(let i=0;basketball.busy&&i<320;i++){
     basketball.advance(dt,true);animateStudent(dt,true);basketball.pose(dt)
     const v=ball.position.clone().applyQuaternion(actor.quaternion).add(actor.position)
     if(!Number.isFinite(v.length())||!Number.isFinite(legs[0].arm.quaternion.w))throw Error('Non-finite pose')
     if(!scored&&high>rimHeight+.15&&v.y<=rimHeight){
      const offset=Math.hypot(v.x-x,v.z-z-sign*rimOffset)
      worstOffset=max(offset,worstOffset)
      if(offset+.114<.24-.029)scores++
      scored=true
     }
     high=max(high,v.y)
    }
    if(basketball.busy||abs(actor.position.y-.061)>.001||body.position.y>.8)throw Error('Landing '+[x,z,sign])
   }
   return {scores,attempts,worstOffset}
  })
  assert.equal(result.scores,34)
  await p.setViewportSize({width:390,height:844})
  await p.evaluate(()=>{go(10);tick()})
  await p.click('#dribble')
  await p.click('#dunk')
  assert(await p.evaluate(()=>basketball.busy))
  assert(await p.evaluate(()=>{
   home();tick()
   return !basketball.busy&&!actor.getObjectByName('篮球').visible
  }))
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({report,result,errors}))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
