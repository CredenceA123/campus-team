const fs=require('fs')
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

 const post=async(id,room='test')=> (await fetch(new URL('/api/visit',gate.gameUrl),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:id.repeat(16),room,pos:[1,2,3,0]})})).json()
 await post('a')
 if((await post('b')).peers.length!==1||(await post('c','else')).peers.length)throw Error('room isolation')
 console.log('relay OK')
 page.on('dialog',d=>d.accept('1234'))
 if(!(await page.evaluate(()=>{
  $('aboutOpen').click();$('supportInside').click();const ok=$('donateDlg').open;$('donateDlg').close()
  $('rtEnter').click();if(!$('entryChoice').open)throw Error('login missing');$('guestAccess').click();document.exitPointerLock?.()
  return ok&&typeof window.visitFrame==='function'&&typeof window.visitPhoto==='function'
 })))throw Error('visit initialization')
 await page.evaluate(()=>document.querySelectorAll('#topCenterBar .extra')[1].click())
 await Promise.all(['a','b','c'].map(id=>post(id,'1234')))
 await page.waitForFunction(()=>project.children.filter(o=>o.name==='campusVisitor').length===3,null,{timeout:20000})
 console.log('four users OK')
 for(const width of [1366,960,390]){
  await page.setViewportSize({width,height:760})
  await page.evaluate(()=>{
   const rect=id=>document.getElementById(id).getBoundingClientRect()
   const bar=rect('topCenterBar')
   for(const id of ['nav','weather','rtCompass','header']){
    const r=rect(id)
    if(r.width&&r.left<bar.right&&r.right>bar.left&&r.top<bar.bottom&&r.bottom>bar.top)throw Error('toolbar overlaps '+id)
   }
  })
 }
 await page.evaluate(()=>switchMode(2,false,true))
 const download=page.waitForEvent('download',{timeout:45000}).catch(()=>null)
 await page.evaluate(()=>document.querySelector("#topCenterBar .extra").click())
 console.log('photo bytes',fs.statSync(await (await download).path()).size)
 }finally{await browser?.close();await gate.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
