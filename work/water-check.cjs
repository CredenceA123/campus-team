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
  await page.evaluate(()=>{$('rtEnter').click();const f=$('entryForm');f.elements.namedItem('className').value='TEST';f.elements.namedItem('name').value='测试';f.requestSubmit()})
  await page.waitForFunction(()=>rtState.started)
  const errors=await page.evaluate(()=>{

   const results=[]
   for(const b of teachingBlocks){
    for(let i=1;i<=5;i++){
     const name=teachingPrefix+i+'/'+b.name
     if(!land.children.some(o=>o.name.startsWith(name)))throw Error('floor '+name)
    }
    if(hit(-25.56,b.z+10.34)||!hit(-25.56,b.z+11.69))throw Error('wall '+b.name)
    const r=porchRamp
    const wallEast=-25.56+3.01/2
    for(const [dx,h] of [[.02,.083],[-.02,.189],[-.42,.344],[-.8,.499]]){
     if(Math.abs(walkY(wallEast+dx,b.z+11.12)-h)>.001)throw Error('east stair edge '+b.name)
    }
    if(walkY(-25.56,b.z+11.92)>.1)throw Error('wall ledge '+b.name)
    if(!hit(-22.9,b.z+9.42))throw Error('glass return '+b.name)
    for(const direction of [1,-1]){
     const start=direction===1?r.toe+1.35:r.top-.68,z=b.z+r.offset
     actor.position.set(start,walkY(start,z),z)
     riding=true;rideType=0;speed=0;yaw=direction*pi/2
     const finish=direction===1?r.top-.55:r.toe+1.1
     for(let n=0;n<210&&(actor.position.x-finish)*direction>0;n++)drive(1/60,0,-.29)
     if((actor.position.x-finish)*direction>0)throw Error('ramp '+[b.name,direction,actor.position.x,actor.position.y])
     riding=false;speed=0;actor.rotation.set(0,0,0)
    }
    yaw=0
    actor.position.set(teachingEntranceX,walkY(teachingEntranceX,b.z+14.75,0),b.z+14.75)
    const pair=lobbyDoors.filter(d=>Math.abs(d.z-b.z)<10)
    const door=pair[1]
    if(pair.length!==2||!hit(-34.26,door.z-.21))throw Error('central wall '+b.name)
    if(!door||!hit(door.x,door.z))throw Error('closed door '+b.name)
    move(0,-5.5)
    for(let n=0;n<50;n++)updateLobbyDoors(1/60)
    if(pair.some(d=>hit(d.x,d.z)||d.leaves.some(l=>Math.abs(l.rotation.y)<1.55))||door.open!==1||hit(door.x,door.z))throw Error('door jam '+[b.name,door.open,actor.position.z,door.z])
    move(0,-4)
    if(actor.position.z>door.z-.4)throw Error('entry '+[b.name,actor.position.z,door.z])
   }
   actor.position.set(-85,.06,-14);jump()
   if(vy!==4.55)throw Error('normal jump')
   air=vy=0
   $('quickAvatar').click()
   if(body.scale.y>=humanScale||!studentHead.getObjectByName('女生面部').visible)throw Error('avatar height/face')
   const zoom=followZoom
   screen3.dispatchEvent(new WheelEvent('wheel',{deltaY:100}))
   if(mode!==1||followZoom<=zoom)throw Error('zoom')
   followZoom=zoom
   if(!ponytail.visible)throw Error('ponytail')
   for(let a=0;a<tau;a+=.2){
    if(!heliBlockedAt(26*sin(a),tz+26*cos(a),10)||heliFloorY(0,tz,18)<15.45)throw Error('heli hall')
   }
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
    for(let i=0;i<225&&vault;i++){advanceVault(1/60);animateStudent(1/60,false)}
    if(vault||(actor.position.x+141)*side>=0)throw Error('landing')
   }
   return results
  })
  await page.evaluate(()=>changeSeason(false,true))
  await page.evaluate(()=>{if(!rainy||snowy||asphalt.roughness>.3)throw Error('rain')})
  await page.evaluate(()=>changeSeason(false))
  await page.evaluate(()=>{if(rainy||asphalt.roughness<.9)throw Error('dry')})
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
  await page.evaluate(()=>{actor.position.set(0,.1,tz+37);yaw=0;pitch=.04;switchMode(2,false)})
  await page.keyboard.press('F6')
  await page.waitForFunction(()=>campusFX.active,null,{timeout:8000})
  await page.waitForFunction(()=>scene.children.some(o=>o.name==='校园沙盒 · 火箭筒'&&o.visible&&o.getWorldDirection(V()).y<.1))
  await page.evaluate(()=>{
   const button=$('quickAvatar'),rect=button.getBoundingClientRect()
   if(!button.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)))throw Error('avatar covered '+JSON.stringify(rect))
   const gun=scene.children.find(o=>o.name==='校园沙盒 · 火箭筒'&&o.visible)
   const point=z=>gun.localToWorld(V(0,0,z)).project(cam)
   const a=point(-.665),b=point(-5)
   const mark=[...document.querySelectorAll('div')].find(o=>o.style.width==='10px'&&o.style.zIndex==='44')
   const x=parseFloat(mark.style.left)/50-1,y=1-parseFloat(mark.style.top)/50
   if(Math.abs((x-a.x)*(b.y-a.y)-(y-a.y)*(b.x-a.x))>.0001)throw Error('sight alignment')
  })
  const shoot=()=>page.evaluate(()=>{window.campusLockedPress({target:screen3,button:0});window.dispatchEvent(new Event('pointerup'))})
  await shoot()
  await page.waitForFunction(()=>campusFX.damage>0,null,{timeout:30000})
  await page.evaluate(()=>go(outdoor.length))
  await page.waitForFunction(()=>inside&&campusFX.damage===0,null,{timeout:10000})
  await page.waitForTimeout(1200)
  await shoot()
  await page.waitForFunction(()=>campusFX.damage>0,null,{timeout:22000})
  await page.keyboard.press('F7')
  await page.keyboard.press('F6')
  console.log('PASS scooter ramps both ways, teaching entries, avatars, launcher, indoor/outdoor impacts, vault both sides, pools, live jump, rock, auditorium and both garage ramps')
 }finally{await browser?.close();await gate.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
