const fs=require('fs'),{chromium}=require('playwright'),{startTestGate}=require('./gate-test-helper.cjs')
;(async()=>{
 const gate=await startTestGate(),browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:1600,height:720}})
 p.on('pageerror',e=>console.log(e.message))
 await p.goto(gate.gameUrl,{timeout:120000,waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.ready&&rtState.introShown,null,{timeout:120000})
 await p.evaluate(()=>{rtEnterGame('walk');switchMode(0,false,true);rtSetHudless(true);rtSetQuality(2,true);window.requestAnimationFrame=()=>0})
 await p.waitForTimeout(800)
 fs.mkdirSync('outputs/reel',{recursive:true})
 const shots=[[0,4,-1,-.16,.12,33,9],[0,5,-61,.17,.29,66,11],[-30,7,-35,.58,-.05,25,13],[-65,7,-96,.65,.58,105,15],[-198,0,-330,-.64,.72,116,16],[0,6,-189,.26,.24,58,17.6],[-56,0,-183,.49,.62,285,17.95]]
 const N=Number(process.argv[2]||120)
 for(let i=0;i<7;i++)for(let k=0;k<N;k++){
 const data=await p.evaluate(([shot,u])=>{
 const [x,y,z,a,b,r,h]=shot;rtSetTime(h,true);uTime.value=(h+u)*4;target.set(x,y,z);yaw=a+u*.24;pitch=b+u*.04;dist=r*(1-u*.25)
 cam.position.copy(target).addScaledVector(V(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)),dist)
 cam.lookAt(target);cam.position.multiplyScalar(siteScale);cam.updateMatrixWorld()
 actor.visible=false;world.visible=true;for(const part of staticParts)part.o.visible=true
 scene.fog.density=.00055/siteScale;render.render(scene,cam)
 return render.domElement.toDataURL('image/jpeg',.96).split(',')[1]
 },[shots[i],k/N-.5])
 fs.writeFileSync('outputs/reel/'+i+'-'+k+'.jpg',Buffer.from(data,'base64'))
 if(!k)console.log(i,Date.now())
 }
 }finally{await browser.close();await gate.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
