const {chromium}=require('playwright'),{startTestGate}=require('./gate-test-helper.cjs')
const fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const gate=await startTestGate()
 let browser
 try{
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
  const p=await browser.newPage({viewport:{width:800,height:500}})
  const errors=[]
  p.on('pageerror',e=>{console.log(e.stack?.slice(0,500));errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,780));errors.push(m.text().slice(0,100))}})
  await p.goto(gate.gameUrl,{timeout:180000,waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.ready&&rtState.introShown,null,{timeout:150000})
  await p.evaluate(()=>{rtEnterGame('walk');document.exitPointerLock?.()})
  const report=await p.evaluate(()=>{
   const key=code=>window.dispatchEvent(new KeyboardEvent('keydown',{code}))
   rtOpenPanel(true);$('fxToggle').click()
   const results=[],frames=[]
   for(const [x,z,X,Z] of [[-64,-68,-64,-92],[0,-160,0,-205],[-80,-330,-80,-355],[70,-318,110,-318]]){
    cam.position.set(x,6,z).multiplyScalar(siteScale);cam.lookAt(V(X,7,Z).multiplyScalar(siteScale));cam.updateMatrixWorld()
    for(const p of staticParts)p.o.visible=true
    if(x===0)window.campusLockedPress({target:screen3,button:0})
    else screen3.dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true}))
    window.dispatchEvent(new PointerEvent('pointerup'))
    for(let i=0;i<52;i++){
     campusFX.update(.05)
     if(x===-64&&(i===9||i===51)){
      render.render(scene,cam)
      frames.push(screen3.toDataURL('image/jpeg',.93))
     }
    }
    results.push(campusFX.damage)
   }
   render.render(scene,cam)
   const url=screen3.toDataURL('image/jpeg',.9)
   key('F6');const walk=!campusFX.active
   key('F6');const restore=campusFX.damage
   key('F7')
   return {results,url,frames,walk,restore,reset:campusFX.damage}
  })
  const {url,frames,...state}=report
  frames.forEach((f,i)=>fs.writeFileSync('outputs/web-'+(i?'settled':'burst')+'.jpg',Buffer.from(f.split(',')[1],'base64')))
  console.log(state)
  fs.writeFileSync('outputs/destruction-web.jpg',Buffer.from(url.split(',')[1],'base64'))
  assert(state.walk&&state.restore>0&&!state.reset)
  assert(state.results.every((v,i)=>v>(state.results[i-1]||0)))
  assert.deepEqual(errors,[])
 }finally{await browser?.close();await gate.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
