const {chromium}=require('playwright'),{startTestGate}=require('./gate-test-helper.cjs'),assert=require('node:assert/strict')
;(async()=>{
 const gate=await startTestGate()
 let browser
 try{
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 async function launch(){
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 page.on('pageerror',e=>console.error('page error',e.message.slice(0,180)))
 page.on('dialog',d=>d.accept('mobi71'))
 await page.goto(gate.gameUrl,{timeout:150000,waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>window.ready&&rtState.introShown,null,{timeout:160000})
 await page.evaluate(()=>{rtEnterGame('walk');switchMode(1,false,true);rtSetQuality(0,true);document.exitPointerLock?.()})
 await page.waitForTimeout(1200)
 return page
 }
 const a=await launch()
 console.log('mobile ready')
 const bReady=launch()
 await a.screenshot({path:'outputs/mobileA.jpg'})
 const session=await a.context().newCDPSession(a)
 const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 const button=await a.evaluate(()=>{const b=$('jump'),r=b.getBoundingClientRect();window.jumpCount=0;b.addEventListener('click',()=>window.jumpCount++);return {id:2,x:r.x+r.width/2,y:r.y+r.height/2}})
 const one={id:1,x:243,y:279},up={...one,y:222}
 console.log('touch targets',button,await a.evaluate(([a,b])=>[a,b].map(({x,y})=>document.elementFromPoint(x,y)?.id),[one,button]))
 await touch('touchStart',one);await touch('touchMove',up)
 console.log('drag',await a.evaluate(()=>[joyPointer,joyY]));await touch('touchStart',up,button);await touch('touchEnd',button)
 await a.waitForTimeout(180)
 assert.ok(await a.evaluate(()=>joyY<-.8&&air>0&&jumpCount===1));console.log('movement/action',await a.evaluate(()=>[joyPointer,joyY,jumpCount,air]))
 const look={id:3,x:511,y:253}
 const initial=await a.evaluate(()=>yaw)
 await touch('touchStart',up,look);await touch('touchMove',up,{...look,x:560})
 await a.waitForTimeout(120);assert.ok(await a.evaluate(()=>joyY<-.8&&Math.abs(yaw)>.05));console.log('look',await a.evaluate(()=>[yaw,joyY]),initial)
 await touch('touchEnd')
 assert.ok(await a.evaluate(()=>joyY===0&&joyPointer===null));console.log('reset',await a.evaluate(()=>[joyPointer,joyY]))
 const join=p=>p.evaluate(()=>document.querySelectorAll('#topCenterBar .extra')[1].click())
 const b=await bReady
 await Promise.all([join(a),join(b)])
 const state=p=>p.evaluate(()=>[document.querySelectorAll('#topCenterBar .extra')[1].textContent,project.children.find(o=>o.name==='campusVisitor')?.position.toArray()])
 await a.waitForTimeout(4500)
 console.log('link',await state(a),await state(b))
 await a.evaluate(()=>{keys.KeyW=1})
 await b.evaluate(()=>{
  window.trace=[]
  const update=window.visitFrame,start=performance.now()
  window.visitFrame=dt=>{
   update(dt)
   const p=project.children.find(o=>o.name==='campusVisitor')
   if(p&&performance.now()-start>200)trace.push([performance.now(),p.position.x,p.position.z])
  }
 })
 await a.waitForTimeout(2700)
 console.log('move',await state(a),await state(b),await b.evaluate(()=>[trace.length,trace[0],trace.at(-1),trace.filter((p,i)=>i&&p[2]===trace[i-1][2]).length]))
 await a.evaluate(()=>{keys.KeyW=0})
 await a.setViewportSize({width:390,height:844})
 await a.waitForTimeout(450)
 await a.screenshot({path:'outputs/mobileB.jpg'})
 console.log('end',await state(a))
 assert.equal(await a.evaluate(()=>jumpCount),1)
 assert.match((await state(b))[0],/直连/)
 assert.ok(await b.evaluate(()=>trace.length>10&&trace.filter((p,i)=>i&&p[2]===trace[i-1][2]).length<trace.length*.15))
 await Promise.all([join(a),join(b)])
 await Promise.all([a,b].map(p=>p.evaluate(()=>{window.RTCPeerConnection=undefined})))
 await a.waitForTimeout(300)
 await Promise.all([join(a),join(b)])
 await a.waitForTimeout(1000)
 console.log('fallback',await state(a))
 assert.match((await state(a))[0],/2人.*中转/)
 }finally{await browser?.close();await gate.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
