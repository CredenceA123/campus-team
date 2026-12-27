const { startTestGate } = require('./gate-test-helper.cjs')
const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const __gate = await startTestGate();
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1100,height:750}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
   const raf=requestAnimationFrame
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)
  })
  await p.goto(__gate.gameUrl,{timeout:180000})
  await p.waitForFunction(()=>window.ready,null,{timeout:60000})
  await p.waitForFunction(()=>{if(typeof rtEnterGame==='function'){if(window.__campusGateLocked||typeof rtState==='undefined'||!rtState.introShown)return false;rtEnterGame('walk');document.exitPointerLock?.();}return true},null,{timeout:15000});await p.waitForTimeout(120)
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
  const paths=[]
  for(const [index,label] of ['体前','胯下','背后','犹豫步'].entries()){
   await p.evaluate(()=>{go(10);tick()})
   await p.keyboard.press('x')
   assert((await p.textContent('#handle')).startsWith(label))
   await p.keyboard.press('b')
   paths.push(await p.evaluate(()=>{
    const ball=actor.getObjectByName('篮球')
    let bottom=1,depth=0,width=0,clearance=1,step=0,prev
    for(let i=0;i<115;i++){
     tick()
     const {x,y,z}=ball.position
     if(y<bottom){bottom=y;depth=z}
     width=max(width,abs(x))
     actor.updateMatrixWorld(true)
     const joint=o=>actor.worldToLocal(o.getWorldPosition(V(0,0,0)))
     for(const l of legs)for(const [a,b] of [[l.thigh,l.shin],[l.shin,l.foot]]){
      const point=new T.Line3(joint(a),joint(b)).closestPointToPoint(ball.position,true,V(0,0,0))
      clearance=min(clearance,point.distanceTo(ball.position)/humanScale)
     }
     const feet=legs.map(l=>actor.worldToLocal(l.foot.getWorldPosition(V(0,0,0))))
     if(prev)step=max(step,...feet.map((v,j)=>v.distanceTo(prev[j])))
     prev=feet
    }
    return {bottom,depth,width,step,clearance}
   }))
  }
  assert(paths[0].depth<-.4&&Math.abs(paths[1].depth)<.04&&paths[2].depth>.28&&paths[3].width>.435)
  assert(paths.every(p=>p.clearance>.23&&p.step<.09&&p.bottom>=.138&&p.bottom<.185),JSON.stringify(paths))
  await p.keyboard.press('x')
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
   const contact=[],net=netMesh.instanceMatrix.array.slice()
   for(let style=0;style<4;style++){
   let minPalm=1,maxPalm=0,flexed=false
   for(const [x,z] of hoops)for(const sign of [-1,1]){
    go(10)
    actor.position.set(x+sign*3,.061,z+sign*5)
    basketball.dunk()
    if(!basketball.busy)throw Error('Blocked '+[x,z,sign])
    const dt=1/[24,30,60][attempts++%3]
    let high=0,scored=false
    for(let i=0;basketball.busy&&i<320;i++){
     basketball.advance(dt,true);animateStudent(dt,true);basketball.pose(dt)
     if(!flexed&&net.some((x,k)=>netMesh.instanceMatrix.array[k]!==x))flexed=true
     const v=ball.position.clone().applyQuaternion(actor.quaternion).add(actor.position)
     if(!Number.isFinite(v.length())||!Number.isFinite(legs[0].arm.quaternion.w))throw Error('Non-finite pose')
     if(v.y>rimHeight+.18&&high<v.y){
      actor.updateMatrixWorld(true)
      for(const l of legs)if(style===1||l.t<0){
       const palm=actor.worldToLocal(l.wrist.localToWorld(V(0,-.045,0)))
       const gap=palm.distanceTo(ball.position)/humanScale
       minPalm=min(minPalm,gap);maxPalm=max(maxPalm,gap)
      }
     }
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
   if(!flexed||!net.every((x,k)=>netMesh.instanceMatrix.array[k]===x))throw Error('Net did not flex or reset')
   contact.push([minPalm,maxPalm])
   basketball.cycleDunk()
   }
   return {scores,attempts,worstOffset,contact}
  })
  assert.equal(result.attempts,17*2*4)
  assert.equal(result.scores,result.attempts)
  assert(result.contact.every(([low,high])=>low>.12&&high<.212),JSON.stringify(result))
  await p.setViewportSize({width:390,height:844})
  await p.evaluate(()=>{go(10);tick()})
  await p.click('#dribble')
  await p.click('#handle')
  await p.click('#finish')
  assert((await p.textContent('#handle')).startsWith('体前')&&(await p.textContent('#finish')).startsWith('双手'))
  await p.click('#dunk')
  assert(await p.evaluate(()=>basketball.busy))
  assert(await p.evaluate(()=>{
   home(true);tick()
   return !basketball.busy&&!actor.getObjectByName('篮球').visible
  }))
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({report,paths,result,errors}))
 }finally{await browser.close();await __gate.stop()}
})().catch(e=>{console.error(e);process.exit(1)})
