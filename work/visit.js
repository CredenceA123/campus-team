;(()=>{
 const el=id=>document.getElementById(id)
 const about=el('aboutCampus'),support=el('supportBtn')
 el('aboutOpen').onclick=()=>about.showModal()
 if(support)support.style.setProperty('display','none','important')
 el('supportInside').onclick=()=>{about.close();support.click()}
 function button(text,click){
  const b=document.createElement('button')
  b.className='extra';b.textContent=text;b.onclick=click
  el('topCenterBar').append(b);return b
 }
 let snap=false
 const shoot=()=>{snap=true;dirty=true}
 button('拍照 · K',shoot)
 addEventListener('keydown',e=>{
  if(e.code==='KeyK'&&!e.repeat&&rtState.started&&!document.querySelector('dialog[open]')&&!e.target.matches?.('input,textarea'))shoot()
 })
 window.visitPhoto=()=>{
  if(!snap)return
  snap=false
  render.domElement.toBlob(blob=>{
   if(!blob)return
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob);a.download='校园漫游-'+Date.now()+'.png';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  })
 }
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,5,4),new T.MeshBasicMaterial({color:0xc6f5ff,transparent:true,opacity:.8}),36)
 const drop=new T.Object3D()
 drops.frustumCulled=false;drops.visible=false;project.add(drops)
 let wet=false,life=1
 const peers=new Map()
 const isLocalHost=h=>['localhost','127.0.0.1','[::1]'].includes(h)||/^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/.test(h)
 const cloudVisit=!isLocalHost(location.hostname)
 const iceServers=cloudVisit?[
  {urls:'stun:stun.miwifi.com:3478'},
  {urls:'stun:stun.qq.com:3478'},
  {urls:'stun:stun.cloudflare.com:3478'},
  {urls:'stun:stun.l.google.com:19302'}
 ]:[]
 let id='',roomCode='',failures=0,latency=0,timer,request,session=0
 const join=button('多人联机',()=>{
  if(roomCode){leave();return}
  document.exitPointerLock?.()
  const code=prompt('输入房间号（4–24 位数字或字母，最多 12 人）。仅同步室外移动。优先直连，同房玩家可能看到你的网络地址，请只和信任的人分享房间号。')
  if(!code)return
  if(!/^[a-zA-Z0-9]{4,24}$/.test(code))return alert('房间号格式不正确')
  id=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('')
  roomCode=code;failures=latency=0;join.textContent='连接中 · 退出'
  sync(++session)
 })
 const r1=v=>Math.round(v*10)/10,r2=v=>Math.round(v*100)/100,r3=v=>Math.round(v*1000)/1000
 const pose=()=>[r3(actor.position.x),r3(actor.position.y+air*humanScale),r3(actor.position.z),r3(actor.rotation.y)]
 const valid=p=>Array.isArray(p)&&p.length===4&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<5000)
 const validAct=a=>Array.isArray(a)&&a.length>=1&&a.length<=8&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<1000)&&Number.isInteger(a[0])&&a[0]>=0&&a[0]<=4
 function packAct(){
  if(flying)return [4,r3(heliPitch),r3(heliBank),r1(heliRPM)]
  if(riding)return [rideType+1,r2(speed),r3(actor.rotation.x),r2((wheelSets[rideType]?.[0]?.rotation.x||0)%(50*Math.PI))]
  const bs=basketball.netState?.()
  return bs?[0,...bs]:[0]
 }
 const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
 function resetPeerConn(p,isFailure){
  if(p.pc){
   p.pc.onicegatheringstatechange=null
   p.pc.onicecandidate=null
   p.pc.oniceconnectionstatechange=null
   p.pc.onconnectionstatechange=null
   p.pc.ondatachannel=null
   try{p.pc.close()}catch{}
  }
  if(p.ch){p.ch.onopen=null;p.ch.onmessage=null;try{p.ch.close()}catch{}}
  p.pc=null;p.ch=null;p.received=false;p.signal=null;p.signalSent=false;p.signalSentAt=0;p.busy=false;p.heard=-Infinity
  if(isFailure){
   p.retries=(p.retries||0)+1
   p.retryAt=performance.now()+Math.min(15000,1500*2**(p.retries-1))
  }
 }
 function remove(key){
  const p=peers.get(key)
  if(!p)return
  peers.delete(key);resetPeerConn(p,false);project.remove(p.group)
 }
 function leave(){
  session++;clearTimeout(timer);request?.abort()
  if(roomCode)navigator.sendBeacon?.('/api/visit',JSON.stringify({room:roomCode,id,leave:true}))
  roomCode='';join.textContent='多人联机';join.title=''
  for(const key of peers.keys())remove(key)
  dirty=true
 }
 window.addEventListener('pagehide',leave)
 function createPeer(key,pos){
  const group=new T.Group(),model=body.clone()
  group.name='campusVisitor'
  model.visible=true;model.getObjectByName(studentHead.name).visible=true
  model.position.set(0,.9*humanScale,0);model.rotation.set(0,0,0)
  group.add(model);project.add(group);group.position.set(...pos.slice(0,3));group.rotation.y=pos[3]
  const nodes=new Map()
  function pair(a,b){nodes.set(a,b);a.children.forEach((c,i)=>pair(c,b.children[i]))}
  pair(body,model)
  const chest=nodes.get(studentChest),head=nodes.get(studentHead)
  const limbs=legs.map(l=>({t:l.t,thigh:nodes.get(l.thigh),shin:nodes.get(l.shin),foot:nodes.get(l.foot),arm:nodes.get(l.arm),fore:nodes.get(l.fore)}))
  const p={key,group,model,chest,head,limbs,vehicles:[null,null,null],vehicleWheels:[null,null,null],bikePedals:null,heli:null,ball:null,ballShadow:null,wheelAngle:0,act:[0],samples:[],last:-Infinity,heard:-Infinity,phase:0,rtt:0,interval:65,jitter:4,retries:0,retryAt:0,signalSent:false,signalSentAt:0}
  peers.set(key,p)
  return p
 }
 function ensurePeerBall(p){
  if(p.ball)return
  p.ball=basketball.copyBall()
  p.ballShadow=new T.Mesh(plane,ao.clone())
  p.ballShadow.rotation.x=-pi/2
  p.group.add(p.ball,p.ballShadow)
 }
 function ensurePeerVehicle(p,idx){
  if(p.vehicles[idx])return
  const src=vehicleModels[idx],clone=src.clone()
  const nodes=new Map()
  function pair(a,b){nodes.set(a,b);a.children.forEach((c,i)=>{if(b.children[i])pair(c,b.children[i])})}
  pair(src,clone)
  p.vehicles[idx]=clone
  p.vehicleWheels[idx]=wheelSets[idx].map(w=>nodes.get(w)).filter(Boolean)
  if(idx===1)p.bikePedals=cyclePedals.map(({lever,platform})=>({lever:nodes.get(lever),platform:nodes.get(platform)}))
  clone.visible=false
  p.group.add(clone)
 }
 function ensurePeerHeli(p){
  if(p.heli)return
  p.heli=buildHeli('visitorHeli')
  p.heli.visible=false
  p.group.add(p.heli)
 }
 function receive(p,pos,tick,direct,act){
  if(!valid(pos)||!Number.isFinite(tick)||tick<=p.last)return
  const now=performance.now(),q=p.samples,prev=q.at(-1),cleanAct=validAct(act)?act:null
  if(prev&&(tick-p.last>2200||Math.hypot(pos[0]-prev.pos[0],pos[2]-prev.pos[2])>12)){
   q.length=0;p.group.position.set(...pos.slice(0,3));p.group.rotation.y=pos[3]
  }
  if(q.length){
   const gap=clamp(tick-p.last,15,500)
   p.jitter=.85*p.jitter+.15*Math.abs(gap-p.interval)
   p.interval=.8*p.interval+.2*gap
  }
  p.last=tick
  if(cleanAct)p.act=cleanAct
  // Keep timestamps in this browser's monotonic clock, never subtract remote wall clocks.
  const at=q.length?clamp(prev.at+tick-prev.tick,Math.max(prev.at+.1,now-35),now+35):now
  q.push({at,tick,pos,act:cleanAct});if(q.length>18)q.shift()
  if(direct)p.heard=now
  dirty=true
 }
 function attach(p,ch){
  p.ch=ch
  ch.onopen=()=>{
   if(peers.get(p.key)!==p||p.ch!==ch)return
   p.retries=0
   const tick=performance.now()
   p.ping=p.pingAt=tick
   try{ch.send(JSON.stringify({tick,pos:pose(),act:packAct(),ping:tick}))}catch{}
  }
  ch.onmessage=e=>{
   if(peers.get(p.key)!==p||typeof e.data!=='string'||e.data.length>768)return
   let msg
   try{msg=JSON.parse(e.data)}catch{return}
   if(!msg)return
   const now=performance.now()
   p.heard=now
   if(msg.echo===p.ping&&Number.isFinite(msg.echo)){
    const ms=now-p.ping
    p.rtt=p.rtt ? .65*p.rtt+.35*ms : ms;p.ping=null
   }
   if(Number.isFinite(msg.ping)&&ch.readyState==='open')try{ch.send(JSON.stringify({echo:msg.ping}))}catch{}
   receive(p,msg.pos,msg.tick,true,msg.act)
  }
 }
 async function negotiate(p,signal){
  if(!window.RTCPeerConnection||p.busy||p.ch?.readyState==='open')return
  const caller=id<p.key
  const isNewSignal=!!(signal&&signal!==p.lastRemoteSignal)
  if(!caller&&isNewSignal&&p.pc&&!connected(p))resetPeerConn(p,false)
  if(p.retryAt&&performance.now()<p.retryAt)return
  const useSignal=isNewSignal&&(!caller||!!p.pc)
  if(!caller&&!useSignal||p.pc&&(!useSignal||p.received))return
  p.busy=true
  let pc=p.pc
  try{
   if(!pc){
    pc=p.pc=new RTCPeerConnection({iceServers})
    const onState=()=>{
     if(peers.get(p.key)!==p||p.pc!==pc)return
     const ice=pc.iceConnectionState,conn=pc.connectionState
     if(ice==='connected'||ice==='completed'||conn==='connected'){p.retries=0;return}
     if(ice==='failed'||conn==='failed'||conn==='closed')resetPeerConn(p,true)
    }
    pc.oniceconnectionstatechange=onState
    pc.onconnectionstatechange=onState
    pc.ondatachannel=e=>attach(p,e.channel)
    if(caller)attach(p,pc.createDataChannel('pose',{ordered:false,maxRetransmits:0}))
   }
   if(useSignal){
    await pc.setRemoteDescription({type:caller?'answer':'offer',sdp:signal})
    if(peers.get(p.key)!==p||p.pc!==pc)return
    p.received=true;p.lastRemoteSignal=signal
    if(caller){p.signal=null;p.signalSent=true;return}
   }
   await pc.setLocalDescription(caller?await pc.createOffer():await pc.createAnswer())
   if(peers.get(p.key)!==p||p.pc!==pc)return
   if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
    let done=false,srflxTimer
    const finish=()=>{
     if(done)return
     done=true;clearTimeout(maxTimer);clearTimeout(srflxTimer)
     pc.onicegatheringstatechange=null;pc.onicecandidate=null
     resolve()
    }
    const maxTimer=setTimeout(finish,550)
    pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')finish()}
    pc.onicecandidate=e=>{
     if(!e.candidate){finish();return}
     if(!srflxTimer&&(e.candidate.type==='srflx'||/ typ srflx\b/.test(e.candidate.candidate||'')))srflxTimer=setTimeout(finish,120)
    }
   })
   if(peers.get(p.key)!==p||p.pc!==pc)return
   const sdp=pc.localDescription?.sdp
   if(sdp&&sdp.length<=12000){p.signal=sdp;p.signalSent=false}
   else resetPeerConn(p,true)
  }catch{if(peers.get(p.key)===p&&p.pc===pc)resetPeerConn(p,true)}
  finally{if(p.pc===pc)p.busy=false}
 }
 const connected=p=>p.ch?.readyState==='open'&&performance.now()-p.heard<1200
 function sendDirect(){
  if(!roomCode)return
  const tick=performance.now(),paused=!mode||inside
  for(const p of peers.values()){
   if(p.ch?.readyState!=='open'||p.ch.bufferedAmount>4096)continue
   if(paused){
    if(!p.pingAt||tick-p.pingAt>450){
     p.ping=p.pingAt=tick
     try{p.ch.send(JSON.stringify({ping:tick}))}catch{}
    }
    continue
   }
   const msg={tick,pos:pose(),act:packAct()}
   if(!p.pingAt||tick-p.pingAt>450){msg.ping=p.ping=p.pingAt=tick}
   try{p.ch.send(JSON.stringify(msg))}catch{}
  }
 }
 setInterval(sendDirect,20)
 window.__visitStats=()=>({room:roomCode,id,latency,peers:[...peers.values()].map(p=>({id:p.key,direct:connected(p),rtt:p.rtt,interval:p.interval,jitter:p.jitter,mode:p.act?.[0]??0,bState:p.act?.[0]===0?(p.act?.[1]||0):0,hasBall:!!p.ball?.visible,hasHeli:!!p.heli?.visible,vehicleIdx:p.vehicles?p.vehicles.findIndex(v=>v?.visible):-1}))})
 function showStatus(){
  const list=[...peers.values()],live=list.filter(connected)
  const direct=live.length&&live.length===list.length
  const times=live.map(p=>p.rtt).filter(Boolean)
  const value=direct?(times.length?Math.max(...times):null):latency
  const kind=direct?'直连':live.length?'混合':list.length?'中转':'房间'
  join.title='房间 '+roomCode+' · '+(direct?'玩家直连往返时间（最慢一路）':'服务器往返时间，不含玩家同步等待')+' · 点击退出'
  join.textContent=(1+list.length)+'人·'+kind+(value==null?'测量中':Math.max(1,Math.round(value))+'ms')+'·退出'
 }
 async function sync(s){
  if(s!==session||!roomCode)return
  if(!mode||inside){timer=setTimeout(()=>sync(s),250);return}
  const tick=performance.now(),signals={},sentSignals=[]
  for(const p of peers.values()){
   if(p.signal&&p.signalSent&&!connected(p)&&tick-p.signalSentAt>900)p.signalSent=false
   if(p.signal&&!p.signalSent&&!connected(p)){signals[p.key]=p.signal;sentSignals.push([p,p.signal])}
  }
  request=new AbortController()
  const controller=request,timeout=setTimeout(()=>controller.abort(),3500)
  try{
   const res=await fetch('/api/visit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:roomCode,id,pos:pose(),act:packAct(),tick,signals}),signal:controller.signal})
   if(s!==session)return
   if(res.status===409){leave();alert('房间已满');return}
   const data=await res.json()
   if(s!==session)return
   if(!res.ok||!Array.isArray(data.peers))throw Error()
   for(const [p,sig] of sentSignals)if(p.signal===sig){p.signalSent=true;p.signalSentAt=tick}
   failures=0
   const elapsed=performance.now()-tick
   latency=latency ? .8*latency+.2*elapsed : elapsed
   for(const [key,p] of peers)if(!connected(p)&&!data.peers.some(v=>v.id===key))remove(key)
   for(const {id:key,pos,tick:stamp,signal,act} of data.peers){
    if(!valid(pos)||!(/^[a-f0-9]{16}$/).test(key)||key===id)continue
    const p=peers.get(key)||createPeer(key,pos)
    if(!connected(p))receive(p,pos,stamp??performance.now(),false,act)
    negotiate(p,signal)
   }
   showStatus()
  }catch{
   if(s===session&&++failures>=3&&![...peers.values()].some(connected)){leave();alert('联机服务不可用，请检查服务器版本和网络。')}
  }finally{
   clearTimeout(timeout)
   if(s===session){
    const direct=peers.size&&[...peers.values()].every(connected)
    const poll=latency?Math.max(cloudVisit?55:28,Math.min(110,latency*.85)):(cloudVisit?55:28)
    const period=failures?800:direct?1200:poll
    timer=setTimeout(()=>sync(s),Math.max(12,period-(performance.now()-tick)))
   }
  }
 }
 function animatePeer(p,dt,now){
  const g=p.group,q=p.samples
  g.visible=!inside
  if(!q.length||inside)return
  const live=connected(p)
  const buf=live?clamp(p.interval*.65+p.jitter*1.2,16,42):clamp(p.interval*.72+p.jitter*.8,28,160)
  const time=now-buf
  while(q.length>2&&q[1].at<=time)q.shift()
  const a=q[0],b=q[1]||a
  const ahead=live?45:Math.min(130,p.interval*.6)
  const k=a===b?0:clamp((time-a.at)/Math.max(1,b.at-a.at),0,1+Math.min(.65,ahead/Math.max(1,b.at-a.at)))
  const position=i=>a.pos[i]+(b.pos[i]-a.pos[i])*k
  const x=g.position.x,z=g.position.z,alpha=1-Math.exp(-dt*(live?68:30)),attAlpha=1-Math.exp(-dt*20)
  g.position.lerp(V(position(0),position(1),position(2)),alpha)
  g.rotation.y+=angle(a.pos[3]+angle(b.pos[3]-a.pos[3])*Math.min(k,1)-g.rotation.y)*alpha
  const act=b.act||a.act||p.act||[0]
  const stateMode=act[0]|0
  if(stateMode>=1&&stateMode<=3)ensurePeerVehicle(p,stateMode-1)
  else if(stateMode===4)ensurePeerHeli(p)
  const hasBall=stateMode===0&&act.length>=5&&act[1]>0
  const wasBall=!!p.ball?.visible
  if(hasBall)ensurePeerBall(p)
  for(let i=0;i<3;i++)if(p.vehicles[i])p.vehicles[i].visible=(stateMode===i+1)
  if(p.heli)p.heli.visible=(stateMode===4)
  if(p.ball){p.ball.visible=hasBall;p.ballShadow.visible=hasBall}
  p.model.visible=(stateMode!==3)
  g.rotation.order='YXZ'
  if(stateMode===4){
   g.rotation.x+=((act[1]||0)-g.rotation.x)*attAlpha
   g.rotation.z+=((act[2]||0)-g.rotation.z)*attAlpha
   const rpm=act[3]||22
   p.heli.userData.mainRotor.rotation.y+=rpm*dt
   p.heli.userData.tailRotor.rotation.x+=rpm*1.9*dt
   p.heli.userData.blurMat.opacity=clamp((rpm-10)/26,0,.38)
   p.model.position.set(0,.72,.08).multiplyScalar(humanScale)
   p.model.rotation.set(0,0,0);p.chest.rotation.set(-.08,0,0);p.head.rotation.set(.06,0,0)
   for(const {t,thigh,shin,foot,arm,fore} of p.limbs){
    thigh.rotation.set(1.42,0,t*.22);shin.rotation.x=-1.48;foot.rotation.set(.18,0,0)
    arm.rotation.set(1.06,0,t*.2);fore.rotation.set(.56,0,0)
   }
   return
  }
  if(stateMode>=1&&stateMode<=3){
   const idx=stateMode-1
   g.rotation.x+=((act[2]||0)-g.rotation.x)*attAlpha
   g.rotation.z+=(-g.rotation.z)*attAlpha
   p.wheelAngle-=(act[1]||0)*dt/[.266,.315,.311][idx]
   if(Number.isFinite(act[3])){
    const diff=act[3]-p.wheelAngle
    if(Math.abs(diff)>3.5)p.wheelAngle=act[3]
    else p.wheelAngle+=diff*Math.min(1,dt*8)
   }
   for(const w of p.vehicleWheels[idx])w.rotation.x=p.wheelAngle
   if(stateMode===1){
    p.model.position.set(0,.889,.049)
    p.model.rotation.set(0,0,0);p.chest.rotation.set(-.14,0,0);p.head.rotation.set(.12,0,0)
    for(const {t,thigh,shin,foot,arm,fore} of p.limbs){
     const hip=1.34,knee=-1.63
     thigh.rotation.set(hip,0,t*.25);shin.rotation.x=knee;foot.rotation.set(-hip-knee,0,0)
     arm.rotation.set(1.04,0,t*.18);fore.rotation.set(.69,0,0)
    }
   }else if(stateMode===2){
    const crank=p.wheelAngle*.48
    p.model.position.set(0,.889+.012*Math.cos(2*crank),.049)
    p.model.rotation.set(0,0,0)
    p.chest.rotation.set(-.29,.045*Math.sin(crank),.047*Math.cos(crank))
    p.head.rotation.set(.255,0,0)
    for(const {t,thigh,shin,foot,arm,fore} of p.limbs){
     const pedal=p.bikePedals?.[t<0?0:1]
     if(pedal?.lever){pedal.lever.rotation.x=crank;pedal.platform.rotation.x=-crank}
     const down=(.889+.012*Math.cos(2*crank)-(.39+t*.125*Math.cos(crank)))/humanScale
     const front=(.049-(.035+t*.125*Math.sin(crank)))/humanScale
     const length=clamp(Math.hypot(down,front),.09,.8249)
     const hip=Math.atan2(front,down)+Math.acos(clamp((.428**2+length**2-.397**2)/(.856*length),-1,1))
     const knee=-Math.acos(clamp((length**2-.428**2-.397**2)/(2*.428*.397),-1,1))
     thigh.rotation.set(hip,0,t*.085);shin.rotation.x=knee;foot.rotation.set(-hip-knee,0,0)
     arm.rotation.set(1.04,0,t*.18);fore.rotation.set(.69,0,0)
    }
   }
   return
  }
  g.rotation.x=0;g.rotation.z=0
  p.model.position.set(0,.9*humanScale,0);p.model.rotation.set(0,0,0)
  p.chest.rotation.set(0,0,0);p.head.rotation.set(0,0,0)
  const distance=Math.hypot(g.position.x-x,g.position.z-z)
  p.phase+=distance*4.1
  const stride=clamp(distance/Math.max(.001,dt)/3,0,1)
  for(const {t,thigh,shin,foot,arm,fore} of p.limbs){
   const swing=t*Math.sin(p.phase)*stride
   thigh.rotation.set(.49*swing,0,0);shin.rotation.x=-.55*Math.max(0,-swing);foot.rotation.set(0,0,0)
   arm.rotation.set(-.37*swing,0,0);fore.rotation.set(0,0,0)
  }
  if(hasBall){
   const bState=act[1]|0
   let bx,by,bz
   if(a.act?.[0]===0&&a.act?.[1]>0&&a.act.length>=5&&b.act?.[0]===0&&b.act?.[1]>0&&b.act.length>=5){
    const kt=Math.min(k,1)
    bx=a.act[2]+(b.act[2]-a.act[2])*kt
    by=a.act[3]+(b.act[3]-a.act[3])*kt
    bz=a.act[4]+(b.act[4]-a.act[4])*kt
    p.ball.position.set(bx,by,bz)
   }else{
    if(!wasBall)p.ball.position.set(act[2],act[3],act[4])
    else p.ball.position.lerp(V(act[2],act[3],act[4]),Math.min(1,dt*28))
    bx=p.ball.position.x;by=p.ball.position.y;bz=p.ball.position.z
   }
   p.ball.rotation.x-=dt*(bState>=3?6:3+stride*5)
   p.ballShadow.position.set(bx,.037,bz)
   p.ballShadow.scale.setScalar(.4+Math.min(.3,Math.max(0,by)*.2))
   p.ballShadow.material.opacity=1/(1+Math.max(0,by))
   if(bState===1){
    p.chest.rotation.x=-.22*(1-stride*.5)
    const handSide=act[5]<0?-1:1,pump=clamp((1.15-by)/.85,0,1)
    for(const {t,arm,fore} of p.limbs){
     if(t===handSide){arm.rotation.set(.48+.32*pump,0,t*.3);fore.rotation.set(.9-.52*pump,0,0)}
     else{arm.rotation.set(.38,0,t*.36);fore.rotation.set(.92,0,0)}
    }
   }else if(bState===2){
    for(const {t,arm,fore} of p.limbs){
     arm.rotation.set(.85,0,-t*.22);fore.rotation.set(.95,0,0)
    }
   }else if(bState===3||bState===4){
    p.chest.rotation.x=-.15
    for(const {t,arm,fore} of p.limbs){
     arm.rotation.set(2.15,0,t*.12);fore.rotation.set(.25,0,0)
    }
   }
  }
 }
 window.visitFrame=dt=>{
  if(snap&&mode===2)window.hidePhotoWeapon?.()
  if(peers.size){
   const now=performance.now()
   for(const p of peers.values())animatePeer(p,dt,now)
  }
  const {x,z,y}=actor.position
  const level=abs(x)<2.75&&plazaPools.some(c=>abs(z-c)<8.55)?.62:max(abs(x-pondX),abs(z-pondZ))<6.08?.21:0
  const submerged=!!(mode&&!inside&&!riding&&!flying&&level&&y+air*humanScale<=level)
  if(submerged&&!wet){life=0;drops.position.set(x,level,z)}
  wet=submerged
  drops.visible=life<.62
  if(!drops.visible)return
  life+=dt
  for(let i=0;i<drops.count;i++){
   const a=i*2.4,r=.14+life*(.56+i%6*.17),h=life*(1.45+i%7*.24-5*life)
   drop.position.set(r*cos(a),h,r*sin(a));drop.scale.setScalar(h>0?.018+.006*(i%4):0);drop.scale.y*=1.6
   drop.updateMatrix();drops.setMatrixAt(i,drop.matrix)
  }
  drops.instanceMatrix.needsUpdate=true
 }
})()
