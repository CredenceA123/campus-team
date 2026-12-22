const { startTestGate } = require('./gate-test-helper.cjs')
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
const __gate = await startTestGate();
const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-unsafe-swiftshader']})
const page=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:process.env.HD?2:1})
page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,1200))});page.on('pageerror',e=>console.error(e.message))
await page.goto(__gate.gameUrl,{timeout:180000})
await page.waitForFunction(()=>window.ready,null,{timeout:90000})
await page.waitForFunction(()=>{if(typeof rtEnterGame==='function'){if(window.__campusGateLocked||typeof rtState==='undefined'||!rtState.introShown)return false;rtEnterGame('walk');document.exitPointerLock?.();}return true},null,{timeout:15000});await page.waitForTimeout(120)
const assert=require('node:assert/strict')
await page.evaluate(()=>{setWinter(true);switchMode(1);actor.position.set(fx,walkY(fx,fz),fz);yaw=3.14;pitch=-.10;dirty=true})
await page.waitForFunction(()=>drifts?.visible)
const check=await page.evaluate(()=>{
 const a=drifts.geometry.attributes.position
 let suspended=0
 for(let i=0;i<a.count;i++){
 const x=a.getX(i),z=a.getZ(i)
 if(isFieldGround(x,z)&&fieldLevel(x,z)<-1&&a.getY(i)>-1)suspended++
 }
 return {suspended,vertices:a.count}
})
console.log(check);assert.equal(check.suspended,0)
await page.waitForTimeout(1800)
await page.screenshot({path:'outputs/track47.jpg'})
await page.evaluate(()=>{setWinter(false);switchMode(2);actor.position.set(fx+16,walkY(fx+16,fz+33),fz+33);pitch=-.18;dirty=true})
await page.waitForFunction(()=>!drifts.visible)
await page.evaluate(()=>setWinter(true))
await page.waitForFunction(()=>drifts.visible)
await page.waitForTimeout(1800)
await page.screenshot({path:'outputs/field47.jpg'})
const results=await page.evaluate(()=>{
 setWinter(false)
 const events=[],old=impactSound;impactSound=(kind)=>events.push(kind)
 const stats={}
 for(const key of ['KeyU','KeyL','KeyJ']){
 let n=0
 for(const [x,z] of hoops)for(const sign of [-1,1]){
  go(10);actor.position.set(x+sign*3,.061,z+sign*5)
  events.length=0;basketball.keys[key]()
  if(!basketball.busy)throw Error('blocked '+[x,z,key])
  const ball=actor.getObjectByName('篮球')
  const dt=1/[24,30,60][n%3]
  for(let i=0;basketball.busy&&i<350;i++){
   basketball.advance(dt,true);animateStudent(dt,true);basketball.pose(dt)
   if(!Number.isFinite(ball.position.length()))throw Error('pose')
  }
  if(basketball.busy||events.filter(v=>v==='swish').length!==1)throw Error(key+' '+events)
  n++
 }
 stats[key]=n
 }
 impactSound=old;return stats
})
console.log(results)
await b.close();await __gate.stop()})().catch(e=>{console.error(e);process.exit(1)})
