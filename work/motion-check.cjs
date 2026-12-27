const { startTestGate } = require('./gate-test-helper.cjs')
const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const __gate = await startTestGate();
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1260,height:800}})
 await p.goto(__gate.gameUrl,{timeout:180000})
 await p.waitForFunction(()=>window.ready,null,{timeout:90000})
 await p.waitForFunction(()=>{if(typeof rtEnterGame==='function'){if(window.__campusGateLocked||typeof rtState==='undefined'||!rtState.introShown)return false;rtEnterGame('walk');document.exitPointerLock?.();}return true},null,{timeout:15000});await p.waitForTimeout(120)
 const ev=f=>p.evaluate(f)
 const E=()=>p.keyboard.press('e')
 await ev(()=>go(9))
 await E()
 assert(await ev(()=>!riding&&nearby()&&fleet.every(b=>b.visible)))
 await p.waitForFunction(()=>!dirty);await p.screenshot({path:'outputs/pickup.jpg'})
 await E();assert(await ev(()=>riding&&currentBike===fleet[0]))
 await ev(()=>{for(let i=0;i<18;i++)drive(.05,0,-1);speed=0;dirty=true})
 await p.waitForFunction(()=>!dirty);await p.screenshot({path:'outputs/ride.jpg'})
 await E();assert(await ev(()=>!riding&&nearby()))
 await p.waitForFunction(()=>!dirty);await p.screenshot({path:'outputs/parked.jpg'})
 await E();assert(await ev(()=>riding))
 await ev(()=>{go(outdoor.length);mount();if(riding)throw Error('indoor');go(33)})
 await p.setViewportSize({width:390,height:844})
 await p.click('#ride');assert(await ev(()=>!riding&&nearby()&&personal===fleet[0]))
 await p.click('#ride');assert(await ev(()=>riding&&currentBike===fleet[0]))
  await ev(()=>{home(true);go(9)})
 await p.keyboard.press('Space');await p.waitForFunction(()=>air>.25);await p.waitForFunction(()=>!air)
 console.log(await ev(()=>{
  go(11);actor.position.set(fx,walkY(fx,fz+32),fz+32);yaw=0;mount();mount()
  if(!riding)throw Error('mount')
  for(let i=0;i<125;i++)drive(1/60,0,-1)
  let top=speed,z=actor.position.z
  if(top!==9||fz+32-z<7)throw Error('speed')
  for(let i=0;i<26;i++)drive(1/60,0,1)
  let braking=z-actor.position.z
  if(speed>0||braking>4)throw Error('braking')
  for(let i=0;i<40;i++)drive(1/60,0,1)
  if(speed!==-3)throw Error('reverse')
  return {top,braking,reverse:speed}
 }))
 }finally{await b.close();await __gate.stop()}
})().catch(e=>{console.error(e);process.exit(1)})
