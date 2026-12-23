// Capture the campus before Three.js batches are combined. Does not alter the admission flow.
const {chromium}=require('playwright'),{startTestGate}=require('./gate-test-helper.cjs')
const fs=require('node:fs'), assert=require('node:assert/strict')
;(async()=>{
 const gate=await startTestGate()
 let browser
 try{
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
  const p=await browser.newPage({viewport:{width:1200,height:780}})
  p.on('pageerror',e=>console.error(e.message))
  await p.addInitScript(()=>{
   window.parts=[]
   window.campusComponentSink=(id,type,x,y,z,w,h,d,c,a)=>{
    if(z< -68||z> -19||x> -19||x< -120)return
    parts.push({id,kind:type,p:[x,y,z],s:[w,h,d],c,yaw:a})
   }
  })
  await p.goto(gate.gameUrl,{timeout:180000})
  await p.waitForFunction(()=>window.ready,{},{timeout:90000})
  await p.waitForFunction(()=>{if(window.__campusGateLocked||!rtState.introShown)return false;rtEnterGame('walk');document.exitPointerLock?.();return true},null,{timeout:30000})
  const data=await p.evaluate(()=>window.parts)
  const ids=new Set(), counts=new Map()
  for(const a of data){
   const key=a.kind+'_'+a.p.map(v=>Math.round(v*1000)).join('_')
   const n=counts.get(key)||0
   counts.set(key,n+1); if(!a.id)a.id=key+'_'+n
   assert(!ids.has(a.id));ids.add(a.id)
   assert(a.s.every(x=>x>0)&&a.p.every(Number.isFinite))
  }
  assert.equal(data.filter(a=>a.id.startsWith('south/')&&a.kind==='glass').length,64)
  assert(data.length>500)
  const target='UE/Content/Data/Jiezi.json'
  fs.mkdirSync('UE/Content/Data',{recursive:true})
  const doc=JSON.stringify({schema:1,axes:'Three Y up, metres before site root scaling',parts:data},(k,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v)
  if(process.argv.includes('--check'))assert.equal(fs.readFileSync(target,'utf8'),doc)
  else fs.writeFileSync(target,doc)
  // Glyph scan lines use the same local typeface as the Three.js building sign.
  const glyphs=await p.evaluate(()=>{
   const canvas=document.createElement('canvas')
   canvas.width=112;canvas.height=336
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   ctx.font='bold 92px STXingkai,KaiTi,serif';ctx.textAlign='center';ctx.textBaseline='middle'
   Array.from('介子楼').forEach((ch,i)=>ctx.fillText(ch,56,i*112+58))
   const pix=ctx.getImageData(0,0,112,336).data,rows=[]
   for(let y=0;y<336;y++){
    let start=-1
    for(let x=0;x<=112;x++){
     const on=x<112&&pix[(x+112*y)*4+3]>=128
     if(on&&start<0)start=x
     if(!on&&start>=0){rows.push([y,start,x]);start=-1}
    }
   }
   return rows
  })
  assert(glyphs.length>200)
  if(!process.argv.includes('--check'))fs.writeFileSync('UE/Content/Data/Sign.json',JSON.stringify(glyphs))
  console.log(data.length,'components,',ids.size,'distinct ids')
  const jpg=await p.evaluate(()=>{
    timePhase=1;light()
    for(const part of staticParts)part.o.visible=true
    cam.position.set(-13,6,-10).multiplyScalar(siteScale)
    cam.lookAt(new T.Vector3(-31,10,-35).multiplyScalar(siteScale))
    cam.fov=52;cam.updateProjectionMatrix()
    render.render(scene,cam)
    return render.domElement.toDataURL('image/jpeg',.94).split(',')[1]
  })
  fs.mkdirSync('outputs',{recursive:true})
  fs.writeFileSync('outputs/Jiezi-web.jpg',Buffer.from(jpg,'base64'))
 }finally{await browser?.close();await gate.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
