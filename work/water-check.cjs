const {chromium}=require('playwright'),{startTestGate}=require('./gate-test-helper.cjs')
;(async()=>{
 const gate=await startTestGate()
 let browser
 try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:720,height:460}})
  page.on('pageerror',e=>console.error(e.message.slice(0,200)))
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,180))})
  await page.goto(gate.gameUrl,{timeout:120000,waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.ready&&rtState.introShown,null,{timeout:100000})
  const errors=await page.evaluate(()=>{
   rtEnterGame('walk')
   const results=[]
   const check=(name,x,z,expected=false)=>{
    if(hit(x,z)!==expected)results.push([name,x,z,walkY(x,z),buckets.get(cellKey(x,z)).filter(o=>Math.abs(o.x-x)<=o.w+.4&&Math.abs(o.z-z)<=o.d+.4).map(o=>[o.x,o.z,o.w,o.d,o.top])])
   }
   for(const c of plazaPools)for(let i=-58;i<=58;i++)check('plaza',i/10,c)
   for(let i=20;i<=70;i++)check('pond',pondX+i/10,pondZ)
   check('rock',pondX,pondZ,true)
   for(let i=0;i<80;i++)check('hall',25.15*sin(i*tau/80),tz+25.15*cos(i*tau/80),true)
   for(const north of [true,false]){
    for(let i=190;i<=467;i++)check('garage',garageX,north?-187+i/10:-i/10)
    check('shutter',garageX,north?-140:-47,true)
   }
   if(rtBasins.length!==4)throw Error('water')
   for(const c of plazaPools){
    if(walkY(4.65,c)<1)throw Error('hedge gap')
    yaw=0;actor.position.set(5.92,walkY(5.92,c),c)
    move(-1.6,0)
    if(actor.position.x<5.2)throw Error('walk through hedge')
   }
   for(const side of [-1,1]){
    actor.position.set(-141+side*.8,.06,-105)
    yaw=side*pi/2
    jump()
    if(!vault)throw Error('vault start '+side)
    for(let i=0;i<150&&vault;i++){advanceVault(1/60);animateStudent(1/60,false)}
    if(vault||(actor.position.x+141)*side>=0)throw Error('landing')
   }
   return results
  })
  if(errors.length)throw Error(JSON.stringify(errors.slice(0,3)))
  await page.evaluate(()=>{
   yaw=0;actor.position.set(5.68,walkY(5.68,-34),-34)
   keys.KeyA=1;jump()
  })

  await page.waitForFunction(()=>actor.position.x<2.7,null,{timeout:16000})
  await page.evaluate(()=>{keys.KeyA=0})
  await page.waitForFunction(()=>air===0&&Math.abs(actor.position.y-.512)<.001,null,{timeout:6000})
  await page.evaluate(()=>{keys.KeyD=1;jump()})
  await page.waitForFunction(()=>actor.position.x>5.66,null,{timeout:18000})
  await page.evaluate(()=>{keys.KeyD=0})
  console.log('PASS vault both sides, pools, live jump, rock, auditorium and both garage ramps')
 }finally{await browser?.close();await gate.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
