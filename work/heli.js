// 直升机载具：游戏风格简易建模、F 键召唤/登机/降落、W/S 前后飞行、Space/Shift 升降、G 键爆炸与坠落
let heliOut=false,heliRPM=0,parkedRPM=0,heliSpeed=0,heliVx=0,heliVz=0,heliVy=0
let heliPitch=0,heliBank=0,heliUpHeld=false,heliDownHeld=false,shakeTime=0,shakeAmp=0
const activeExplosions=[]
const heli=buildHeli('直升机 · 飞行中'),parkedHeli=buildHeli('直升机 · 停放')
heli.visible=false;parkedHeli.visible=false
actor.add(heli);land.add(parkedHeli)

// 飞行时在地面投射独立的圆形阴影，避免随飞机侧倾翘起
const heliShadow=new T.Mesh(plane,ao)
heliShadow.rotation.x=-pi/2;heliShadow.visible=false;land.add(heliShadow)

function buildHeli(label){
 const g=new T.Group();g.name=label;g.scale.setScalar(humanScale)
 const hullMat=new T.MeshPhongMaterial({color:0x2b3a4a,shininess:46})
 const darkMat=new T.MeshPhongMaterial({color:0x212932,shininess:28})
 const accentMat=new T.MeshPhongMaterial({color:0xe04f2e,shininess:52})
 const stripeMat=new T.MeshPhongMaterial({color:0xf2b632,shininess:56})
 const metalMat=new T.MeshPhongMaterial({color:0x95a4ad,shininess:82})
 const seatMat=new T.MeshPhongMaterial({color:0x363a40,shininess:18})
 const screenMat=new T.MeshBasicMaterial({color:0x38d9a9})
 const glassMat=new T.MeshPhongMaterial({color:0x8ad0f0,transparent:true,opacity:.34,shininess:120,depthWrite:false,side:T.DoubleSide})
 const redGlow=new T.MeshBasicMaterial({color:0xff3b30})
 const greenGlow=new T.MeshBasicMaterial({color:0x34c759})
 const whiteGlow=new T.MeshBasicMaterial({color:0xfff6d6})
 const blurMat=new T.MeshBasicMaterial({color:0x1b2229,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide})

 const addMesh=(geo,mt,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,parent=g)=>{
  const m=new T.Mesh(geo,mt);m.position.set(x,y,z);m.scale.set(sx,sy,sz)
  if(rx||ry||rz)m.rotation.set(rx,ry,rz,'YXZ')
  m.castShadow=mt!==glassMat&&mt!==blurMat;m.receiveShadow=m.castShadow
  parent.add(m);return m
 }
 const strut=(a,b,r,mt=darkMat,parent=g)=>{
  const p=V(...a),q=V(...b),dir=q.clone().sub(p),mid=p.add(q).multiplyScalar(.5)
  const m=addMesh(cylinder,mt,mid.x,mid.y,mid.z,r,dir.length(),r,0,0,0,parent)
  m.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());return m
 }

 // 1. 滑橇起落架（双滑橇 + 翘头 + 斜撑杆）
 for(const s of [-1,1]){
  const x=s*.68
  strut([x,.055,-1.15],[x,.055,1.08],.042,darkMat)
  strut([x,.055,-1.15],[x,.18,-1.38],.038,darkMat)
  strut([x,.055,1.08],[x,.12,1.2],.036,darkMat)
  strut([x,.055,-.62],[s*.48,.48,-.56],.032,darkMat)
  strut([x,.055,.58],[s*.48,.48,.52],.032,darkMat)
  strut([x,.27,-.59],[-x*.0+s*.54,.42,.55],.02,metalMat)
  addMesh(cube,accentMat,x,.09,-.12,.06,.045,.28)
 }

 // 2. 机舱底盘、座椅与仪表控制台（两侧开放式设计，方便看到飞行员）
 addMesh(cube,darkMat,0,.43,.06,1.18,.13,1.88)
 addMesh(cube,hullMat,0,.46,-.96,1.08,.12,.38,.18,0,0)
 // 机头流线型鼻锥
 addMesh(ball,hullMat,0,.76,-1.18,.56,.34,.52)
 addMesh(ball,accentMat,0,.69,-1.44,.34,.15,.22)
 addMesh(cube,stripeMat,0,.86,-1.28,.64,.045,.32,.22,0,0)
 // 前仪表台与发光 MFD 屏幕
 addMesh(cube,darkMat,0,.86,-.86,.74,.28,.34,.12,0,0)
 addMesh(cube,screenMat,-.14,.92,-.69,.18,.11,.02,-.28,0,0)
 addMesh(cube,screenMat,.16,.92,-.69,.18,.11,.02,-.28,0,0)
 strut([0,.49,-.52],[0,.84,-.46],.024,darkMat) // 操纵杆
 // 飞行员座椅
 addMesh(cube,seatMat,0,.59,.08,.48,.09,.44)
 addMesh(cube,seatMat,0,.92,.29,.46,.58,.1,-.12,0,0)
 addMesh(cube,accentMat,0,1.22,.33,.28,.16,.09)
 // 后舱体与两侧涂装条纹
 addMesh(cube,hullMat,0,1.12,.68,1.12,1.22,.78)
 addMesh(ball,hullMat,0,1.22,.56,.6,.56,.7)
 addMesh(cube,accentMat,0,.62,.42,1.18,.14,.98)
 addMesh(cube,stripeMat,0,.72,.42,1.2,.055,.98)
 // 顶部涡轮引擎整流罩、进气口与双排气喷管
 addMesh(cube,hullMat,0,1.82,.18,.9,.34,1.28)
 addMesh(ball,hullMat,0,1.83,-.38,.44,.18,.34)
 addMesh(cube,accentMat,0,1.84,.18,.94,.08,1.16)
 for(const s of [-1,1]){
  addMesh(cylinder,darkMat,s*.34,1.86,-.52,.11,.16,.11,pi/2,0,0)
  addMesh(cylinder,metalMat,s*.24,1.86,.92,.09,.28,.09,pi/2-.18,0,0)
  addMesh(cylinder,darkMat,s*.24,1.88,1.06,.07,.06,.07,pi/2-.18,0,0)
  // 侧舷防撞橙色护翼 & 航行灯
  addMesh(cube,hullMat,s*.68,.62,.16,.24,.09,.78)
  addMesh(ball,s<0?redGlow:greenGlow,s*.82,.63,-.16,.045,.045,.045)
 }

 // 3. 透明泡泡座舱罩与加强框架
 addMesh(new T.SphereGeometry(.62,18,12,0,tau,0,pi*.68),glassMat,0,1.22,-.46,.92,.98,1.46,-.18,0,0)
 addMesh(cube,glassMat,0,1.12,-1.04,.84,.58,.03,-.58,0,0)
 addMesh(cube,hullMat,0,1.72,-.22,.96,.08,.96)
 for(const s of [-1,1]){
  strut([s*.48,.52,-.98],[s*.44,1.72,-.56],.028,darkMat)
  strut([s*.54,.5,.4],[s*.46,1.72,.22],.034,darkMat)
  strut([s*.56,1.02,-.76],[s*.56,1.02,.32],.022,darkMat)
 }
 strut([0,.88,-1.04],[0,1.72,-.6],.022,darkMat)

 // 4. 锥形尾梁、水平尾翼、垂尾与信标灯
 const tailBeam=new T.CylinderGeometry(.11,.24,2.52,10)
 addMesh(tailBeam,hullMat,0,1.42,2.24,1,1,1,pi/2-.06,0,0)
 addMesh(cylinder,accentMat,0,1.47,2.82,.15,.22,.15,pi/2-.06,0,0)
 addMesh(cylinder,stripeMat,0,1.46,2.62,.16,.08,.16,pi/2-.06,0,0)
 // 水平尾翼及端板
 addMesh(cube,hullMat,0,1.46,2.82,1.62,.055,.32)
 addMesh(cube,accentMat,0,1.46,2.78,1.64,.062,.08)
 for(const s of [-1,1])addMesh(cube,accentMat,s*.82,1.48,2.84,.045,.28,.34)
 // 后掠垂直尾翼与腹鳍
 addMesh(cube,hullMat,0,1.86,3.44,.085,.92,.48,-.32,0,0)
 addMesh(cube,accentMat,0,2.24,3.56,.095,.16,.44,-.24,0,0)
 addMesh(cube,hullMat,0,1.26,3.3,.075,.36,.28,.35,0,0)
 addMesh(ball,whiteGlow,0,2.34,3.62,.05,.05,.05)
 addMesh(ball,redGlow,0,2.04,.35,.045,.045,.045)

 // 5. 主旋翼（4片碳纤维桨叶 + 黄色叶尖警示条 + 旋转虚影圆盘）
 const mainRotor=new T.Group();mainRotor.position.set(0,2.14,.06);g.add(mainRotor)
 addMesh(cylinder,metalMat,0,-.11,0,.068,.26,.068,0,0,0,mainRotor)
 addMesh(cylinder,darkMat,0,-.02,0,.19,.07,.19,0,0,0,mainRotor)
 addMesh(ball,accentMat,0,.05,0,.14,.08,.14,0,0,0,mainRotor)
 for(let i=0;i<4;i++){
  const blade=new T.Group();blade.rotation.y=i*pi/2;mainRotor.add(blade)
  addMesh(cube,darkMat,0,.01,-1.35,.15,.026,2.52,0,0,0,blade)
  addMesh(cube,stripeMat,0,.012,-2.42,.152,.028,.36,0,0,0,blade)
 }
 const blurDisc=new T.Mesh(new T.RingGeometry(.28,2.6,32),blurMat)
 blurDisc.rotation.x=-pi/2;blurDisc.position.y=.015;mainRotor.add(blurDisc)

 // 6. 尾旋翼（绕 X 轴高速旋转）
 const tailRotor=new T.Group();tailRotor.position.set(.13,1.92,3.48);g.add(tailRotor)
 addMesh(cylinder,metalMat,-.05,0,0,.04,.12,.04,0,0,pi/2,tailRotor)
 addMesh(ball,darkMat,.02,0,0,.065,.065,.065,0,0,0,tailRotor)
 for(let i=0;i<4;i++){
  const tb=new T.Group();tb.rotation.x=i*pi/2;tailRotor.add(tb)
  addMesh(cube,darkMat,.02,.28,0,.018,.52,.065,0,0,0,tb)
  addMesh(cube,stripeMat,.02,.5,0,.02,.08,.068,0,0,0,tb)
 }

 g.userData={mainRotor,tailRotor,blurMat}
 return g
}

// 独立的真实 3D 障碍索引（不包含任何无限高 2D blocks，彻底消除建筑上方空气墙）
const heliBuckets=new Map()
let heliBucketsReady=false
function initHeliBuckets(){
 if(heliBucketsReady)return;heliBucketsReady=true
 for(const {area,base,g,m,inst} of batches.values()){
  if(base!==land||m===ao||m===leafMat||area==='棚内车辆')continue
  if(g!==cube&&g!==cylinder&&g!==ball)continue
  const hx=g===cube?.5:1,hy=g===ball?1:.5,hz=hx
  for(const [mat] of inst){
   const e=mat.elements,x=e[12],y=e[13],z=e[14]
   const hh=abs(e[1])*hx+abs(e[5])*hy+abs(e[9])*hz
   const bottom=y-hh,top=y+hh
   if(top-bottom<.38||top<walkY(x,z)+.45)continue
   if(g===ball&&max(Math.hypot(e[0],e[2]),Math.hypot(e[8],e[10]))>5)continue
   let w,d,c=1,s=0,round=false
   if(abs(e[1])>.15||abs(e[9])>.15){
    w=abs(e[0])*hx+abs(e[4])*hy+abs(e[8])*hz
    d=abs(e[2])*hx+abs(e[6])*hy+abs(e[10])*hz
   }else{
    const sx=Math.hypot(e[0],e[2]),sz=Math.hypot(e[8],e[10])
    if(sx<.01||sz<.01)continue
    w=sx*hx;d=sz*hz;c=e[0]/sx;s=-e[2]/sx;round=g!==cube
   }
   if(min(w,d)<.35&&max(w,d)<1.2)continue
   const o={x,z,w,d,c,s,bottom,top,round}
   const ax=abs(c)*w+abs(s)*d+.5,az=abs(s)*w+abs(c)*d+.5
   for(let i=Math.floor((x-ax)/8);i<=Math.floor((x+ax)/8);i++)
    for(let j=Math.floor((z-az)/8);j<=Math.floor((z+az)/8);j++){
     const k=1024*i+j;if(!heliBuckets.has(k))heliBuckets.set(k,[]);heliBuckets.get(k).push(o)
    }
  }
 }
}
initHeliBuckets()

function heliGroundY(x,z){
 let y=walkY(x,z)
 if(x>=-118&&x<=55&&z>=-330&&z<=-270)y=max(y,hill(x,z)+.04)
 return y
}
function heliFloorY(x,z,curY){
 initHeliBuckets()
 let f=heliGroundY(x,z)
 const list=heliBuckets.get(cellKey(x,z))
 if(list)for(const o of list){
  const dx=x-o.x,dz=z-o.z,u=abs(dx*o.c-dz*o.s),v=abs(dx*o.s+dz*o.c)
  if(u<o.w+.22&&v<o.d+.22&&curY>=o.top-.18)f=max(f,o.top+.05)
 }
 return f
}
function heliBlockedAt(x,z,y){
 initHeliBuckets()
 const list=heliBuckets.get(cellKey(x,z))
 if(!list)return false
 const rad=.32
 for(const o of list){
  if(y+.18>=o.top||y+1.15<=o.bottom)continue
  const dx=x-o.x,dz=z-o.z,u=abs(dx*o.c-dz*o.s),v=abs(dx*o.s+dz*o.c)
  if(u>o.w+rad||v>o.d+rad)continue
  if(o.round){if((u/(o.w+rad))**2+(v/(o.d+rad))**2<1)return true}
  else if(max(0,u-o.w)**2+max(0,v-o.d)**2<rad*rad)return true
 }
 return false
}

// 旋翼与涡轮引擎合成音效（WebAudio，无需外部音频文件）
let heliAC=null,rotorAudio=null
function getHeliAC(){
 try{
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null
  if(!heliAC)heliAC=new AC()
  if(heliAC.state==='suspended')heliAC.resume?.().catch?.(()=>{})
  return heliAC
 }catch{return null}
}
function initRotorAudio(){
 if(rotorAudio)return rotorAudio
 const ac=getHeliAC();if(!ac)return null
 try{
  const masterGain=ac.createGain();masterGain.gain.value=0;masterGain.connect(ac.destination)
  const chopGain=ac.createGain();chopGain.gain.value=.48;chopGain.connect(masterGain)

  // 1. 气流拍打噪声
  const buf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),ch=buf.getChannelData(0)
  let lastOut=0
  for(let i=0;i<ch.length;i++){
   const white=Math.random()*2-1
   lastOut=(lastOut+.06*white)/1.06
   ch[i]=white*.45+lastOut*1.6
  }
  const noise=ac.createBufferSource();noise.buffer=buf;noise.loop=true
  const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=180;bp.Q.value=1.3
  const noiseGain=ac.createGain();noiseGain.gain.value=.9
  noise.connect(bp);bp.connect(noiseGain);noiseGain.connect(chopGain);noise.start()

  // 2. 低频旋翼重拍
  const thump=ac.createOscillator();thump.type='triangle';thump.frequency.value=48
  const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=145
  const thumpGain=ac.createGain();thumpGain.gain.value=.42
  thump.connect(lp);lp.connect(thumpGain);thumpGain.connect(chopGain);thump.start()

  // 3. 桨叶通过调制（whop-whop-whop 节奏）
  const lfo=ac.createOscillator();lfo.type='sine';lfo.frequency.value=6
  const lfoGain=ac.createGain();lfoGain.gain.value=.45
  lfo.connect(lfoGain);lfoGain.connect(chopGain.gain);lfo.start()

  // 4. 涡轮引擎微鸣
  const turb=ac.createOscillator();turb.type='sine';turb.frequency.value=220
  const turbGain=ac.createGain();turbGain.gain.value=.018
  turb.connect(turbGain);turbGain.connect(masterGain);turb.start()

  rotorAudio={masterGain,bp,thump,lfo,turb}
  return rotorAudio
 }catch{return null}
}
function updateRotorAudio(){
 if(!rotorAudio||!heliAC)return
 try{
  const now=heliAC.currentTime
  const activeRPM=flying?heliRPM:(heliOut&&parkedHeli.visible?parkedRPM:0)
  if(activeRPM<.15||inside||document.hidden){
   rotorAudio.masterGain.gain.setTargetAtTime(0,now,.06);return
  }
  const frac=clamp(activeRPM/28,0,1)
  let vol=.14+.16*frac
  if(flying){
   const load=clamp(abs(heliSpeed)/26+abs(heliVy)/11,0,1)
   vol=.18+.18*frac+.06*load
   rotorAudio.bp.frequency.setTargetAtTime(160+160*frac+55*load,now,.05)
  }else{
   const dist=parkedHeli.position.distanceTo(actor.position)
   vol*=clamp(1-dist/42,0,1)*.72
   rotorAudio.bp.frequency.setTargetAtTime(150+150*frac,now,.05)
  }
  rotorAudio.thump.frequency.setTargetAtTime(46+28*frac,now,.05)
  rotorAudio.lfo.frequency.setTargetAtTime(4.5+11.5*frac,now,.05)
  rotorAudio.turb.frequency.setTargetAtTime(210+230*frac,now,.05)
  rotorAudio.masterGain.gain.setTargetAtTime(vol,now,.05)
 }catch{}
}
window.addEventListener('pointerdown',()=>{if(flying||heliOut)getHeliAC()})
window.addEventListener('keydown',()=>{if(flying||heliOut)getHeliAC()})
function heliNear(){
 return heliOut&&parkedHeli.visible&&parkedHeli.position.distanceTo(actor.position)<4.8
}
function heliToggle(){
 if(inside){$('help').textContent='室内无法召唤直升机，请先到室外再按 F';return}
 initRotorAudio()
 if(!mode)switchMode(1)
 const p=actor.position
 if(flying){
  const gY=heliFloorY(p.x,p.z,p.y)
  if(p.y-gY>2.6||hit(p.x,p.z)){
   $('help').textContent='请按 Shift / C 下降到空地后再按 F 下机，或按 G 引爆跳机';return
  }
  parkedHeli.position.set(p.x,gY,p.z);parkedHeli.rotation.set(0,yaw,0,'YXZ')
  parkedHeli.visible=true;heliOut=true;parkedRPM=heliRPM
  flying=false;heli.visible=false;heliShadow.visible=false;contact.visible=true
  heliSpeed=heliVx=heliVz=heliVy=heliPitch=heliBank=0
  actor.rotation.set(0,yaw,0,'YXZ');p.set(p.x,walkY(p.x,p.z),p.z)
  for(const r of [1.85,2.4,3.1])for(let k=0;k<12;k++){
   const a=yaw+k*pi/6,x=p.x+r*cos(a),z=p.z-r*sin(a)
   if(!hit(x,z)&&abs(walkY(x,z)-gY)<.35){p.set(x,walkY(x,z),z);r=99;break}
  }
  stop();actions();dirty=true;light();return
 }
 if(heliNear()){
  if(riding)park(false)
  air=vy=0;moving=0
  const hp=parkedHeli.position
  actor.position.set(hp.x,hp.y,hp.z);yaw=parkedHeli.rotation.y
  actor.rotation.set(0,yaw,0,'YXZ')
  parkedHeli.visible=false;heliOut=false
  flying=true;heli.visible=true;contact.visible=false;heliShadow.visible=true
  heliRPM=max(parkedRPM,12);heliSpeed=heliVx=heliVz=0;heliVy=3.2;heliPitch=heliBank=0
  pitch=max(pitch,.14);stop();actions();dirty=true;light();return
 }
 // 在玩家前方或周围开阔地面召唤直升机
 let placed=false
 for(const r of [3.6,4.8,6.2,7.8]){
  for(const k of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6]){
   const a=yaw+k*pi/6,x=p.x-r*sin(a),z=p.z-r*cos(a)
   if(x<-276||x>142||z<-429||z>23)continue
   if(hit(x,z)||heliBlockedAt(x,z,heliGroundY(x,z)+.5))continue
   const gY=heliGroundY(x,z)
   if(abs(gY-p.y)>1.6)continue
   parkedHeli.position.set(x,gY,z);parkedHeli.rotation.set(0,yaw+pi/2,0,'YXZ')
   parkedHeli.visible=true;heliOut=true;parkedRPM=18;placed=true;break
  }
  if(placed)break
 }
 if(!placed){$('help').textContent='附近空地不足，请走到开阔处再按 F 召唤直升机';return}
 $('help').textContent='直升机已召唤！靠近按 F 登机起飞，按 G 可引爆'
 actions();dirty=true
}
function flyHeli(dt,dx,dz){
 heliRPM=min(28,heliRPM+dt*16)
 const {mainRotor,tailRotor,blurMat}=heli.userData
 mainRotor.rotation.y+=heliRPM*dt;tailRotor.rotation.x+=heliRPM*1.9*dt
 blurMat.opacity=clamp((heliRPM-10)/26,0,.38)

 const steer=clamp(dx+(keys.ArrowRight||0)-(keys.ArrowLeft||0),-1,1)
 yaw-=steer*dt*1.75
 const throttle=clamp(-dz,-1,1)
 const goalSpeed=throttle*(throttle>0?26:12)
 const accel=dt*(throttle!==0?16:10)
 heliSpeed+=clamp(goalSpeed-heliSpeed,-accel,accel)

 const up=(keys.Space||keys.KeyR||keys.PageUp||heliUpHeld)?1:0
 const down=(keys.ShiftLeft||keys.ShiftRight||keys.KeyC||keys.ControlLeft||keys.ControlRight||keys.PageDown||heliDownHeld)?1:0
 const goalVy=up?11:down?-9.5:0
 const vyAccel=dt*(up||down?15:11)
 heliVy+=clamp(goalVy-heliVy,-vyAccel,vyAccel)

 const p=actor.position
 const fx=-sin(yaw)*heliSpeed*dt,fz=-cos(yaw)*heliSpeed*dt
 const nx=clamp(p.x+fx,-276,142),nz=clamp(p.z+fz,-429,23)
 const floorHere=heliFloorY(p.x,p.z,p.y)
 const ny=clamp(p.y+heliVy*dt,floorHere,110)
 const hitX=heliBlockedAt(nx,p.z,ny),hitZ=heliBlockedAt(p.x,nz,ny)
 if(!hitX)p.x=nx
 if(!hitZ)p.z=nz
 if(hitX&&hitZ)heliSpeed*=.85
 const finalFloor=heliFloorY(p.x,p.z,ny)
 p.y=max(finalFloor,ny)
 if(p.y<=finalFloor+.001&&heliVy<0)heliVy=0

 // 平滑姿态俯仰与转弯侧倾
 const targetPitch=clamp(-heliSpeed*.009,-.24,.18)
 const targetBank=clamp(-steer*.26,-.3,.3)
 heliPitch+=(targetPitch-heliPitch)*min(1,dt*6)
 heliBank+=(targetBank-heliBank)*min(1,dt*6)
 actor.rotation.order='YXZ';actor.rotation.set(heliPitch,yaw,heliBank)

 // 更新地面投影阴影
 const alt=max(0,p.y-finalFloor)
 heliShadow.visible=true
 heliShadow.position.set(p.x,finalFloor+.03,p.z)
 const ss=clamp(3.6-alt*.045,1.2,3.6)
 heliShadow.scale.set(ss,ss*1.3,1)

 if(p.distanceTo(sun.target.position)>34)light()
 dirty=true
}
function playExplosionSound(){
 try{
  const ac=getHeliAC();if(!ac)return
  const now=ac.currentTime
  const osc=ac.createOscillator(),g1=ac.createGain()
  osc.type='sawtooth';osc.frequency.setValueAtTime(118,now);osc.frequency.exponentialRampToValueAtTime(24,now+.55)
  g1.gain.setValueAtTime(.22,now);g1.gain.exponentialRampToValueAtTime(.001,now+.72)
  osc.connect(g1);g1.connect(ac.destination);osc.start(now);osc.stop(now+.75)
  const buf=ac.createBuffer(1,Math.floor(ac.sampleRate*.75),ac.sampleRate),ch=buf.getChannelData(0)
  for(let i=0;i<ch.length;i++)ch[i]=(Math.random()*2-1)*Math.exp(-i/(ac.sampleRate*.22))
  const noise=ac.createBufferSource();noise.buffer=buf
  const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(920,now)
  const g2=ac.createGain();g2.gain.setValueAtTime(.28,now);g2.gain.exponentialRampToValueAtTime(.001,now+.75)
  noise.connect(lp);lp.connect(g2);g2.connect(ac.destination);noise.start(now)
 }catch{}
}
function spawnExplosion(cx0,cy0,cz0){
 const group=new T.Group();group.position.set(cx0,cy0,cz0);land.add(group)
 const mats=[]
 const mkMat=(type,opts)=>{const m=new type(opts);mats.push(m);return m}
 // 1. 白炽闪光核 & 火球
 const coreMat=mkMat(T.MeshBasicMaterial,{color:0xfff6c2,transparent:true,opacity:1,depthWrite:false})
 const core=new T.Mesh(ball,coreMat);core.scale.setScalar(.7);group.add(core)
 const fireMat=mkMat(T.MeshBasicMaterial,{color:0xff6a1a,transparent:true,opacity:.95,depthWrite:false})
 const fire=new T.Mesh(ball,fireMat);fire.scale.setScalar(.9);group.add(fire)
 // 2. 冲击波火环
 const ringMat=mkMat(T.MeshBasicMaterial,{color:0xffc857,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide})
 const ringMesh=new T.Mesh(new T.TorusGeometry(1,.14,8,28),ringMat)
 ringMesh.rotation.x=pi/2;group.add(ringMesh)
 // 3. 瞬态点光源闪光
 const flash=new T.PointLight(0xff8a2b,22,42)
 group.add(flash)
 // 4. 22 块飞溅碎片（机身、旋翼、火花）
 const debris=[],dColors=[0x2b3a4a,0xe04f2e,0xf2b632,0x1f252c,0xff7a1a]
 for(let i=0;i<22;i++){
  const isEmber=i>15
  const dm=mkMat(T.MeshBasicMaterial,{color:isEmber?0xff9d2e:dColors[i%4],transparent:true,opacity:1})
  const mesh=new T.Mesh(isEmber?ball:cube,dm)
  if(isEmber)mesh.scale.setScalar(.12+rand()*.14)
  else mesh.scale.set(.18+rand()*.48,.08+rand()*.18,.22+rand()*.64)
  const a=rand()*tau,spd=4+rand()*11,vy0=3+rand()*10
  group.add(mesh)
  debris.push({mesh,dm,vx:cos(a)*spd,vy:vy0,vz:sin(a)*spd,rx:(rand()-.5)*14,ry:(rand()-.5)*14,rz:(rand()-.5)*14})
 }
 // 5. 16 团滚滚浓烟与火云
 const smokes=[]
 for(let i=0;i<16;i++){
  const hot=i<6
  const sm=mkMat(T.MeshBasicMaterial,{color:hot?0xff5e1a:0x343436,transparent:true,opacity:hot?.85:.68,depthWrite:false})
  const mesh=new T.Mesh(ball,sm)
  const a=rand()*tau,rad=rand()*1.4
  mesh.position.set(cos(a)*rad,rand()*.9,sin(a)*rad)
  const baseScale=.55+rand()*.65;mesh.scale.setScalar(baseScale)
  group.add(mesh)
  smokes.push({mesh,sm,vx:cos(a)*(1.2+rand()*2.4),vy:2.2+rand()*3.8,vz:sin(a)*(1.2+rand()*2.4),baseScale,hot})
 }
 activeExplosions.push({group,mats,core,coreMat,fire,fireMat,ringMesh,ringMat,flash,debris,smokes,age:0,life:2.35,cx:cx0,cy:cy0,cz:cz0})
 shakeTime=.58;shakeAmp=.72
 playExplosionSound()
}
function heliExplode(){
 if(!flying&&!heliOut){$('help').textContent='当前没有可引爆的直升机（先按 F 召唤）';return}
 const p=actor.position
 if(flying){
  const hx=p.x,hy=p.y,hz=p.z
  spawnExplosion(hx,hy+1.1*humanScale,hz)
  flying=false;heli.visible=false;heliOut=false;parkedHeli.visible=false
  heliShadow.visible=false;contact.visible=true;contact.position.set(0,.023,0);body.visible=true
  heliSpeed=heliVx=heliVz=heliVy=heliPitch=heliBank=heliRPM=parkedRPM=0
  actor.rotation.set(0,yaw,0,'YXZ')
  // 无缝转换为高空自由落体：actor.position.y + air * humanScale === hy
  const gY=heliGroundY(hx,hz)
  p.set(hx,gY,hz)
  air=max(.45,(hy-gY)/humanScale)
  vy=2.4
  $('help').textContent='直升机已引爆！正在自由坠落…'
 }else{
  const hp=parkedHeli.position.clone()
  spawnExplosion(hp.x,hp.y+1.1*humanScale,hp.z)
  heliOut=false;parkedHeli.visible=false;parkedRPM=0
  if(p.distanceTo(hp)<7)vy=max(vy,4.8)
  $('help').textContent='直升机已引爆！按 F 可重新召唤'
 }
 actions();dirty=true
}
function heliReset(){
 flying=false;heli.visible=false;heliOut=false;parkedHeli.visible=false
 heliShadow.visible=false;contact.visible=true;body.visible=true
 heliSpeed=heliVx=heliVz=heliVy=heliPitch=heliBank=heliRPM=parkedRPM=0
 actor.rotation.z=0
}
function heliTick(dt){
 if(heliOut&&parkedHeli.visible){
  if(parkedRPM>.05){
   parkedRPM=max(0,parkedRPM-dt*1.8)
   const {mainRotor,tailRotor,blurMat}=parkedHeli.userData
   mainRotor.rotation.y+=parkedRPM*dt;tailRotor.rotation.x+=parkedRPM*1.9*dt
   blurMat.opacity=clamp((parkedRPM-10)/26,0,.38)
   dirty=true
  }
 }
 updateRotorAudio()
 if(shakeTime>0){shakeTime=max(0,shakeTime-dt);dirty=true}
 for(let i=activeExplosions.length-1;i>=0;i--){
  const ex=activeExplosions[i];ex.age+=dt;const t=ex.age/ex.life
  if(t>=1){
   land.remove(ex.group)
   for(const m of ex.mats)m.dispose?.()
   activeExplosions.splice(i,1);dirty=true;continue
  }
  const f1=min(1,ex.age/.45)
  ex.core.scale.setScalar(.7+f1*3.8)
  ex.coreMat.opacity=max(0,1-ex.age/.36)
  ex.fire.scale.setScalar(.9+min(1,ex.age/.65)*5.6)
  ex.fireMat.opacity=max(0,.95-ex.age/.75)
  ex.ringMesh.scale.setScalar(1+min(1,ex.age/.6)*8.2)
  ex.ringMat.opacity=max(0,.9-ex.age/.62)
  ex.flash.intensity=max(0,22*(1-ex.age/.42))
  for(const d of ex.debris){
   d.vy-=15*dt
   d.mesh.position.x+=d.vx*dt;d.mesh.position.y+=d.vy*dt;d.mesh.position.z+=d.vz*dt
   const gy=walkY(ex.cx+d.mesh.position.x,ex.cz+d.mesh.position.z)-ex.cy
   if(d.mesh.position.y<gy+.08){d.mesh.position.y=gy+.08;d.vy=abs(d.vy)*.32;d.vx*=.68;d.vz*=.68}
   d.mesh.rotation.x+=d.rx*dt;d.mesh.rotation.y+=d.ry*dt;d.mesh.rotation.z+=d.rz*dt
   d.dm.opacity=max(0,1-max(0,(t-.65)/.35))
  }
  for(const s of ex.smokes){
   s.mesh.position.x+=s.vx*dt;s.mesh.position.y+=s.vy*dt;s.mesh.position.z+=s.vz*dt
   s.vx*=.98;s.vz*=.98
   s.mesh.scale.setScalar(s.baseScale*(1+t*2.8))
   s.sm.opacity=max(0,(s.hot?.85:.68)*(1-max(0,(t-(s.hot?.15:.25))/(s.hot?.55:.75))))
  }
  dirty=true
 }
}
function heliCamShake(pos){
 if(shakeTime<=0)return
 const s=shakeAmp*(shakeTime/.58)
 pos.x+=(rand()-.5)*s;pos.y+=(rand()-.5)*s;pos.z+=(rand()-.5)*s
}
$('heliBtn').onclick=e=>{e.currentTarget.blur();heliToggle()}
$('boomBtn').onclick=e=>{e.currentTarget.blur();heliExplode()}
