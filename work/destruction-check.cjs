const {chromium}=require('playwright-core'),{startTestGate}=require('./gate-test-helper.cjs')
const assert=require('node:assert/strict')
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
  for(const view of [1,2]){
   const result=await p.evaluate(view=>{
    switchMode(view,false)
    const keys=['F6','F7'].map(code=>window.dispatchEvent(new KeyboardEvent('keydown',{code,key:code,cancelable:true,bubbles:true})))
    return {keys,available:typeof campusFX!=='undefined'||!!window.campusLockedPress,
     launcher:!!scene.getObjectByName('校园沙盒 · 火箭筒'),hint:document.body.textContent.includes('破坏模式')}
   },view)
   assert.deepEqual(result,{keys:[true,true],available:false,launcher:false,hint:false})
  }
  assert.deepEqual(errors,[])
  console.log('PASS white UI: F6/F7 unbound, no launcher or fire handler')
 }finally{await browser?.close();await gate.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
