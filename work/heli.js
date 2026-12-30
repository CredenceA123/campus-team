// 直升机载具：游戏风格简易建模、F 键召唤/登机/降落、W/S 前后飞行、Space/Shift 升降、G 键爆炸与坠落
let heliOut=false,heliRPM=0,parkedRPM=0,heliSpeed=0,heliVx=0,heliVz=0,heliVy=0
let heliPitch=0,heliBank=0,heliUpHeld=false,heliDownHeld=false,shakeTime=0,shakeAmp=0
let heliFall=false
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
 addMesh(cube,glassMat,0,1.12,-1.04,.84,.58,.03,-.58,0,0).name='outsideTrim'
 addMesh(cube,hullMat,0,1.72,-.22,.96,.08,.96)
 for(const s of [-1,1]){
  strut([s*.48,.52,-.98],[s*.44,1.72,-.56],.028,darkMat)
  strut([s*.54,.5,.4],[s*.46,1.72,.22],.034,darkMat)
  strut([s*.56,1.02,-.76],[s*.56,1.02,.32],.022,darkMat)
 }
 strut([0,.88,-1.04],[0,1.72,-.6],.022,darkMat).name='outsideTrim'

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
 const addHeliBox=(x,z,w,d,bottom,top,c=1,s=0,round=false)=>{
  const o={x,z,w,d,c,s,bottom,top,round}
  const ax=abs(c)*w+abs(s)*d+.5,az=abs(s)*w+abs(c)*d+.5
  for(let i=Math.floor((x-ax)/8);i<=Math.floor((x+ax)/8);i++)
   for(let j=Math.floor((z-az)/8);j<=Math.floor((z+az)/8);j++){
    const k=1024*i+j;if(!heliBuckets.has(k))heliBuckets.set(k,[]);heliBuckets.get(k).push(o)
   }
 }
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
   addHeliBox(x,z,w,d,bottom,top,c,s,round)
  }
 }
 // 雕塑多层 3D 碰撞包络（心声雕塑、孔子像、书卷碑）
 addHeliBox(0,-62,1.9,1.9,0,1.9)
 addHeliBox(0,-62,2.8,1.7,1.8,6.2)
 addHeliBox(0,-62,2.0,1.4,6.0,12.6)
 addHeliBox(0,tz+hallRadius-15.85+19.52,1.0,1.0,2.4,6.2,1,0,true)
 addHeliBox(0,-23.4,2.2,1.1,0,4.6)
}
initHeliBuckets()

function heliGroundY(x,z){
 let y=walkY(x,z)
 if(x>=-118&&x<=55&&z>=-330&&z<=-270)y=max(y,hill(x,z)+.04)
 return y
}
// Allow clearance for the rotor disk around the drum and roof lip.
function hallFlightFloor(x,z){
 const r=Math.hypot(x,z-tz)-4.2
 return r<hallRoof?15.55:r<hallRadius+.39?12.98:0
}
function heliFloorY(x,z,curY){
 initHeliBuckets()
 let f=max(heliGroundY(x,z),hallFlightFloor(x,z))
 const list=heliBuckets.get(cellKey(x,z))
 if(list)for(const o of list){
  const dx=x-o.x,dz=z-o.z,u=abs(dx*o.c-dz*o.s),v=abs(dx*o.s+dz*o.c)
  if(u<o.w+.22&&v<o.d+.22&&curY>=o.top-.18)f=max(f,o.top+.05)
 }
 return f
}
function heliBlockedAt(x,z,y){
 if(y<hallFlightFloor(x,z)&&hallFlightFloor(x,z)>0)return true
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
  if(activeRPM<.15||muted||inside||document.hidden){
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
 if(basketball.busy)return
 if(inside){$('help').textContent='室内无法召唤直升机，请先到室外再按 F';return}
 initRotorAudio()
 if(!mode)switchMode(1)
 const p=actor.position
 if(flying){
  const gY=heliFloorY(p.x,p.z,p.y)
  if(p.y-gY>2.6||hit(p.x,p.z)){
   $('help').textContent=window.__campusNoExplosions?'请按 Shift / C 下降到空地后再按 F 下机':'请按 Shift / C 下降到空地后再按 F 下机，或按 G 引爆跳机';return
  }
  parkedHeli.position.set(p.x,gY,p.z);parkedHeli.rotation.set(0,yaw,0,'YXZ')
  parkedHeli.visible=true;heliOut=true;parkedRPM=heliRPM
  flying=false;heli.visible=false;heliShadow.visible=false;contact.visible=true
  heliSpeed=heliVx=heliVz=heliVy=heliPitch=heliBank=0
  actor.rotation.set(0,yaw,0,'YXZ');p.set(p.x,walkY(p.x,p.z),p.z)
  let foundLanding=false
  for(const r of [1.85,2.4,3.1]){
   for(let k=0;k<12;k++){
    const a=yaw+k*pi/6,x=p.x+r*cos(a),z=p.z-r*sin(a)
    if(!hit(x,z)&&abs(walkY(x,z)-gY)<.35){p.set(x,walkY(x,z),z);foundLanding=true;break}
   }
   if(foundLanding)break
  }
  stop();actions();dirty=true;light();return
 }
 if(heliNear()){
  if(riding)park(false)
  air=vy=0;moving=0;heliFall=false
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
 $('help').textContent=window.__campusNoExplosions?'直升机已召唤！靠近按 F 登机起飞':'直升机已召唤！靠近按 F 登机起飞，按 G 可引爆'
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
 if(!hitZ&&!heliBlockedAt(p.x,nz,ny))p.z=nz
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
// 共享的体积烟雾与火焰光晕程序贴图（全局仅生成一次）
const smokeCloudTex=(()=>{
 const c=document.createElement('canvas');c.width=c.height=128
 const g=c.getContext('2d')
 const lobes=[[64,64,46,.95],[42,58,34,.75],[86,60,32,.72],[58,40,30,.68],[74,82,30,.66],[48,80,26,.55],[82,44,24,.5]]
 for(const [x,y,r,a] of lobes){
  const f=g.createRadialGradient(x,y,r*.12,x,y,r)
  f.addColorStop(0,`rgba(255,255,255,${a})`)
  f.addColorStop(.52,`rgba(255,255,255,${a*.55})`)
  f.addColorStop(1,'rgba(255,255,255,0)')
  g.fillStyle=f;g.fillRect(0,0,128,128)
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
})()
const flameGlowTex=(()=>{
 const c=document.createElement('canvas');c.width=c.height=128
 const g=c.getContext('2d')
 const f=g.createRadialGradient(64,64,4,64,64,62)
 f.addColorStop(0,'rgba(255,255,235,1)')
 f.addColorStop(.26,'rgba(255,210,95,.95)')
 f.addColorStop(.58,'rgba(255,98,20,.68)')
 f.addColorStop(.84,'rgba(210,36,8,.22)')
 f.addColorStop(1,'rgba(120,10,0,0)')
 g.fillStyle=f;g.fillRect(0,0,128,128)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
})()
const expRingGeo=new T.TorusGeometry(1,.14,8,32)
const expSoftCurve=(()=>{
 const n=1024,arr=new Float32Array(n)
 for(let i=0;i<n;i++){const x=i*2/(n-1)-1;arr[i]=Math.tanh(x*2.4)}
 return arr
})()

// 爆炸音频缓冲与精简特效对象池预先生成并常驻复用，避免引爆瞬间动态建材质/重编译着色器引起 1~2 秒卡顿
let expAudioCache=null
function ensureExpAudio(ac){
 if(expAudioCache&&expAudioCache.sr===ac.sampleRate)return expAudioCache
 const sr=ac.sampleRate
 const crackBuf=ac.createBuffer(1,Math.floor(sr*.12),sr),cc=crackBuf.getChannelData(0)
 for(let i=0;i<cc.length;i++)cc[i]=(Math.random()*2-1)*Math.exp(-i/(sr*.022))
 const roarLen=Math.floor(sr*2.0),roarBuf=ac.createBuffer(1,roarLen,sr),rc=roarBuf.getChannelData(0)
 let b0=0,b1=0
 for(let i=0;i<roarLen;i++){
  const t=i/sr,w=Math.random()*2-1
  b0=(b0+.08*w)/1.08;b1=(b1+.02*w)/1.02
  const env=Math.exp(-t/.52)+.72*Math.exp(-Math.pow((t-.14)/.11,2))
  rc[i]=(w*.32+b0*1.45+b1*2.4)*env
 }
 const crLen=Math.floor(sr*2.1),crBuf=ac.createBuffer(1,crLen,sr),kc=crBuf.getChannelData(0)
 for(let i=0;i<crLen;i++){
  const t=i/sr
  if(Math.random()<(.018*Math.exp(-t/1.15))){
   const burst=(Math.random()>.5?1:-1)*(.4+Math.random()*.6)*Math.exp(-t/1.5)
   for(let k=0;k<48&&i+k<crLen;k++)kc[i+k]+=burst*Math.exp(-k/11)
  }
 }
 expAudioCache={sr,crackBuf,roarBuf,crBuf}
 return expAudioCache
}

function playExplosionSound(){
 if(window.__campusNoExplosions)return
 try{
  const ac=getHeliAC();if(!ac)return
  const {crackBuf,roarBuf,crBuf}=ensureExpAudio(ac),now=ac.currentTime

  // 主总线：软削波饱和器增强低频冲击力，避免数字破音
  const shaper=ac.createWaveShaper();shaper.curve=expSoftCurve
  const master=ac.createGain();master.gain.setValueAtTime(.528,now)
  shaper.connect(master);master.connect(ac.destination)

  // 1. 超音速爆轰脆响（0..0.09s）
  const crack=ac.createBufferSource();crack.buffer=crackBuf
  const crackBp=ac.createBiquadFilter();crackBp.type='bandpass';crackBp.Q.value=.9
  crackBp.frequency.setValueAtTime(1500,now);crackBp.frequency.exponentialRampToValueAtTime(340,now+.09)
  const crackGain=ac.createGain();crackGain.gain.setValueAtTime(1.15,now);crackGain.gain.exponentialRampToValueAtTime(.001,now+.11)
  crack.connect(crackBp);crackBp.connect(crackGain);crackGain.connect(shaper);crack.start(now)

  const snap=ac.createOscillator(),snapGain=ac.createGain()
  snap.type='sawtooth';snap.frequency.setValueAtTime(380,now);snap.frequency.exponentialRampToValueAtTime(48,now+.055)
  snapGain.gain.setValueAtTime(.55,now);snapGain.gain.exponentialRampToValueAtTime(.001,now+.07)
  snap.connect(snapGain);snapGain.connect(shaper);snap.start(now);snap.stop(now+.08)

  // 2. 胸口共振级超低音冲击波（0..1.05s）
  for(const [type,f0,f1,amp,dur] of [['sine',96,22,.95,1.05],['triangle',78,19,.55,.85]]){
   const sub=ac.createOscillator(),sg=ac.createGain()
   sub.type=type;sub.frequency.setValueAtTime(f0,now);sub.frequency.exponentialRampToValueAtTime(f1,now+dur*.82)
   sg.gain.setValueAtTime(amp,now);sg.gain.exponentialRampToValueAtTime(.001,now+dur)
   sub.connect(sg);sg.connect(shaper);sub.start(now);sub.stop(now+dur+.05)
  }

  // 3. 双阶段宽频爆炸 + 燃油二次轰燃咆哮（0..2.0s）
  const roar=ac.createBufferSource();roar.buffer=roarBuf
  const roarLp=ac.createBiquadFilter();roarLp.type='lowpass'
  roarLp.frequency.setValueAtTime(3600,now)
  roarLp.frequency.exponentialRampToValueAtTime(620,now+.42)
  roarLp.frequency.exponentialRampToValueAtTime(140,now+1.95)
  const roarGain=ac.createGain();roarGain.gain.setValueAtTime(.95,now);roarGain.gain.exponentialRampToValueAtTime(.001,now+2.0)
  roar.connect(roarLp);roarLp.connect(roarGain);roarGain.connect(shaper);roar.start(now)

  // 4. 燃爆碎屑噼啪声 + 室外建筑群回声尾音
  const crSrc=ac.createBufferSource();crSrc.buffer=crBuf
  const crBp=ac.createBiquadFilter();crBp.type='bandpass';crBp.frequency.value=2200;crBp.Q.value=.7
  const crGain=ac.createGain();crGain.gain.setValueAtTime(.42,now+.08);crGain.gain.exponentialRampToValueAtTime(.001,now+2.1)
  crSrc.connect(crBp);crBp.connect(crGain);crGain.connect(master);crSrc.start(now+.08)

  const delay=ac.createDelay(.5);delay.delayTime.value=.19
  const elp=ac.createBiquadFilter();elp.type='lowpass';elp.frequency.value=360
  const eg=ac.createGain();eg.gain.value=.32
  roarGain.connect(delay);delay.connect(elp);elp.connect(eg);eg.connect(master)
 }catch{}
}

// 懒初始化爆炸对象池（无 PointLight 动态重编译，不拖慢首屏加载）
let _explosionPool=null
function getExplosionPool(){
 if(_explosionPool)return _explosionPool
 const group=new T.Group();group.name='直升机爆炸特效池';group.visible=false;group.frustumCulled=false
 if(window.__campusNoExplosions)return (_explosionPool={group,fireballs:[],debris:[],smokes:[],trailPool:[],trailIdx:0,age:0,life:2.9,cx:0,cy:0,cz:0,active:false})
 land.add(group)
 const coreMat=new T.MeshBasicMaterial({color:0xfff9d6,transparent:true,opacity:1,depthWrite:false,blending:T.AdditiveBlending})
 const core=new T.Mesh(ball,coreMat);core.frustumCulled=false;group.add(core)

 // 白炽体积闪光精灵（代替实时 PointLight，零着色器重编译开销且保留强光冲击感）
 const haloMat=new T.SpriteMaterial({map:flameGlowTex,color:0xffb85c,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending})
 const halo=new T.Sprite(haloMat);halo.frustumCulled=false;group.add(halo)

 const fireballs=[]
 for(let i=0;i<7;i++){
  const fm=new T.SpriteMaterial({map:flameGlowTex,color:i<2?0xfff1a8:i<5?0xff8c24:0xff4410,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending})
  const sp=new T.Sprite(fm);sp.frustumCulled=false;group.add(sp)
  fireballs.push({sp,fm,vx:0,vy:0,vz:0,base:1.5,spin:0})
 }

 const ringMat=new T.MeshBasicMaterial({color:0xffcb5c,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
 const ringMesh=new T.Mesh(expRingGeo,ringMat);ringMesh.rotation.x=pi/2;ringMesh.frustumCulled=false;group.add(ringMesh)
 const vaporMat=new T.MeshBasicMaterial({color:0xe8ecee,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide})
 const vaporRing=new T.Mesh(expRingGeo,vaporMat);vaporRing.rotation.x=pi/2;vaporRing.frustumCulled=false;group.add(vaporRing)

 // 26 个飞溅碎片（14 块带火苗机身残骸 + 12 颗高速火星）
 const debris=[],dColors=[0x263240,0xe04f2e,0xf2b632,0x1d2329]
 for(let i=0;i<26;i++){
  const isEmber=i>=14
  if(isEmber){
   const dm=new T.SpriteMaterial({map:flameGlowTex,color:i%2?0xffe066:0xff7718,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending})
   const mesh=new T.Sprite(dm);mesh.frustumCulled=false;group.add(mesh)
   debris.push({mesh,dm,flame:null,flameMat:null,isEmber:true,vx:0,vy:0,vz:0,rx:0,ry:0,rz:0,trailCd:0,baseFlame:.28})
  }else{
   const dm=new T.MeshBasicMaterial({color:dColors[i%4],transparent:true,opacity:0})
   const mesh=new T.Mesh(cube,dm);mesh.frustumCulled=false
   const flameMat=new T.SpriteMaterial({map:flameGlowTex,color:i%3?0xff7b1c:0xffc13b,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending})
   const flame=new T.Sprite(flameMat);flame.frustumCulled=false;mesh.add(flame)
   group.add(mesh)
   debris.push({mesh,dm,flame,flameMat,isEmber:false,vx:0,vy:0,vz:0,rx:0,ry:0,rz:0,trailCd:0,baseFlame:.8,sx:1,sy:1,phase:0})
  }
 }

 // 18 团体积烟云
 const smokes=[]
 for(let i=0;i<18;i++){
  const role=i<5?'hot':i<12?'ring':'ash'
  const sm=new T.SpriteMaterial({map:smokeCloudTex,color:0x5b5d61,transparent:true,opacity:0,depthWrite:false})
  const sp=new T.Sprite(sm);sp.frustumCulled=false;group.add(sp)
  smokes.push({sp,sm,role,vx:0,vy:0,vz:0,baseScale:1.5,spin:0})
 }

 // 24 个火焰与浓烟拖尾精灵
 const trailPool=[]
 for(let i=0;i<24;i++){
  const tm=new T.SpriteMaterial({map:smokeCloudTex,color:0xff7f24,transparent:true,opacity:0,depthWrite:false})
  const sp=new T.Sprite(tm);sp.visible=false;sp.frustumCulled=false;group.add(sp)
  trailPool.push({sp,tm,active:false,age:0,life:.6,vy:0,baseScale:.55,hot:true})
 }

 return (_explosionPool={group,core,coreMat,halo,haloMat,fireballs,ringMesh,ringMat,vaporRing,vaporMat,debris,smokes,trailPool,trailIdx:0,age:0,life:2.9,cx:0,cy:0,cz:0,active:false})
}

function spawnExplosion(cx0,cy0,cz0){
 if(window.__campusNoExplosions)return
 const ex=getExplosionPool()
 ex.cx=cx0;ex.cy=cy0;ex.cz=cz0;ex.age=0;ex.trailIdx=0;ex.active=true
 ex.group.position.set(cx0,cy0,cz0);ex.group.visible=true
 ex.core.scale.setScalar(.75);ex.coreMat.opacity=1
 ex.halo.scale.set(9.5,9.5,1);ex.haloMat.opacity=.92
 ex.ringMesh.scale.setScalar(1);ex.ringMat.opacity=.9
 ex.vaporRing.scale.setScalar(1);ex.vaporMat.opacity=.46

 for(const fb of ex.fireballs){
  const a=rand()*tau,r=rand()*.85
  fb.sp.position.set(cos(a)*r,(rand()-.2)*.75,sin(a)*r)
  fb.base=1.45+rand()*1.55;fb.sp.scale.set(fb.base,fb.base,1)
  fb.fm.rotation=rand()*tau;fb.fm.opacity=.92
  fb.vx=cos(a)*(1.8+rand()*3.5);fb.vy=1.2+rand()*3.0;fb.vz=sin(a)*(1.8+rand()*3.5)
  fb.spin=(rand()-.5)*3.8
 }

 for(let i=0;i<ex.debris.length;i++){
  const d=ex.debris[i]
  d.mesh.position.set(0,0,0)
  if(d.isEmber){
   const sc=.24+rand()*.3;d.mesh.scale.set(sc,sc,1);d.dm.opacity=1;d.baseFlame=sc
   const a=rand()*tau,elev=(rand()-.18)*1.3,spd=11+rand()*15,hSpd=cos(elev)*spd
   d.vx=cos(a)*hSpd;d.vy=sin(elev)*spd+2.4;d.vz=sin(a)*hSpd;d.trailCd=rand()*.06
  }else{
   if(i<3)d.mesh.scale.set(.16,.04,1.08+rand()*.65)
   else if(i<6)d.mesh.scale.set(.08,.08,.72+rand()*.5)
   else d.mesh.scale.set(.22+rand()*.42,.08+rand()*.15,.24+rand()*.54)
   d.sx=d.mesh.scale.x;d.sy=d.mesh.scale.y;d.mesh.rotation.set(0,0,0);d.dm.opacity=1
   d.baseFlame=.74+rand()*.58;d.phase=rand()*tau
   d.flame.scale.set(d.baseFlame/d.sx,d.baseFlame/d.sy,1);d.flameMat.opacity=.92
   const a=rand()*tau,elev=(rand()-.12)*1.18,spd=6+rand()*14,hSpd=cos(elev)*spd
   d.vx=cos(a)*hSpd;d.vy=sin(elev)*spd+3.0;d.vz=sin(a)*hSpd
   d.rx=(rand()-.5)*15;d.ry=(rand()-.5)*15;d.rz=(rand()-.5)*15;d.trailCd=rand()*.07
  }
 }

 for(const s of ex.smokes){
  const role=s.role
  s.sm.color.setHex(role==='hot'?0xff6b1a:role==='ring'?0x2a2726:0x5b5d61)
  s.sm.opacity=role==='hot'?.84:role==='ring'?.78:.6
  const a=rand()*tau,rad=role==='ring'?(1+rand()*1.7):rand()*1.3
  s.sp.position.set(cos(a)*rad,role==='hot'?(rand()*1.2):role==='ring'?(rand()-.3)*.75:rand()*1.5,sin(a)*rad)
  s.baseScale=role==='hot'?(1.35+rand()*1.2):role==='ring'?(1.55+rand()*1.35):(1.85+rand()*1.65)
  s.sp.scale.set(s.baseScale,s.baseScale,1);s.sm.rotation=rand()*tau
  const hVel=role==='ring'?(4.0+rand()*4.5):role==='hot'?(1.1+rand()*2.2):(1.5+rand()*2.8)
  s.vx=cos(a)*hVel;s.vz=sin(a)*hVel
  s.vy=role==='hot'?(3.8+rand()*4.0):role==='ring'?(1.0+rand()*2.0):(2.3+rand()*3.3)
  s.spin=(rand()-.5)*(role==='hot'?1.3:.7)
 }

 for(const tr of ex.trailPool){tr.active=false;tr.sp.visible=false;tr.tm.opacity=0}

 if(!activeExplosions.includes(ex))activeExplosions.push(ex)
 shakeTime=.26;shakeAmp=.068
 playExplosionSound()
}
function emitTrail(ex,x,y,z,hot,scale){
 const tr=ex.trailPool[ex.trailIdx]
 ex.trailIdx=(ex.trailIdx+1)%ex.trailPool.length
 tr.active=true;tr.age=0;tr.life=hot?(.44+rand()*.24):(.5+rand()*.3)
 tr.hot=hot;tr.vy=.9+rand()*1.3;tr.baseScale=scale
 tr.sp.visible=true;tr.sp.position.set(x,y,z);tr.sp.scale.set(scale,scale,1)
 tr.tm.rotation=rand()*tau
 tr.tm.color.setHex(hot?0xff8c28:0x363434)
 tr.tm.opacity=hot?.72:.46
}
function heliExplode(){
 if(window.__campusNoExplosions)return
 if(!flying&&!heliOut){$('help').textContent='当前没有可引爆的直升机（先按 F 召唤）';return}
 const p=actor.position
 if(flying){
  const hx=p.x,hy=p.y,hz=p.z
  spawnExplosion(hx,hy+1.1*humanScale,hz)
  flying=false;heli.visible=false;heliOut=false;parkedHeli.visible=false
  heliShadow.visible=false;contact.visible=true;contact.position.set(0,.023,0);body.visible=true
  heliSpeed=heliVx=heliVz=heliVy=heliPitch=heliBank=heliRPM=parkedRPM=0
  actor.rotation.set(0,yaw,0,'YXZ')
  // 无缝转换为高空头朝下自由落体：actor.position.y + air * humanScale === hy
  const gY=heliGroundY(hx,hz)
  p.set(hx,gY,hz)
  air=max(.65,(hy-gY)/humanScale)
  vy=2.6
  heliFall=true
  $('help').textContent='直升机已引爆！正在头朝下坠落…'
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
 flying=false;heliFall=false;heli.visible=false;heliOut=false;parkedHeli.visible=false
 heliShadow.visible=false;contact.visible=true;body.visible=true;body.rotation.set(0,0,0)
 heliSpeed=heliVx=heliVz=heliVy=heliPitch=heliBank=heliRPM=parkedRPM=0
 actor.rotation.z=0
}
function heliTick(dt){
 if(!flying&&heliFall&&air<=.05){heliFall=false;body.rotation.set(0,0,0)}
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
   ex.active=false;ex.group.visible=false
   for(const tr of ex.trailPool){tr.active=false;tr.sp.visible=false}
   activeExplosions.splice(i,1);dirty=true;continue
  }
  const f1=min(1,ex.age/.34)
  ex.core.scale.setScalar(.75+f1*4.0)
  ex.coreMat.opacity=max(0,1-ex.age/.3)
  const hs=9.5+min(1,ex.age/.36)*10.5
  ex.halo.scale.set(hs,hs,1)
  ex.haloMat.opacity=max(0,.92*(1-ex.age/.38))
  for(const fb of ex.fireballs){
   fb.sp.position.x+=fb.vx*dt;fb.sp.position.y+=fb.vy*dt;fb.sp.position.z+=fb.vz*dt
   fb.vx*=.93;fb.vy*=.95;fb.vz*=.93
   fb.fm.rotation+=fb.spin*dt
   const sc=fb.base*(1+min(1,ex.age/.6)*2.3)
   fb.sp.scale.set(sc,sc,1)
   fb.fm.opacity=max(0,.92-ex.age/.82)
  }
  ex.ringMesh.scale.setScalar(1+min(1,ex.age/.55)*10.0)
  ex.ringMat.opacity=max(0,.9-ex.age/.58)
  ex.vaporRing.scale.setScalar(1+min(1,ex.age/.68)*12.5)
  ex.vaporMat.opacity=max(0,.46-ex.age/.7)

  for(const d of ex.debris){
   d.vy-=15*dt
   d.mesh.position.x+=d.vx*dt;d.mesh.position.y+=d.vy*dt;d.mesh.position.z+=d.vz*dt
   const gy=walkY(ex.cx+d.mesh.position.x,ex.cz+d.mesh.position.z)-ex.cy
   if(d.mesh.position.y<gy+.08){d.mesh.position.y=gy+.08;d.vy=abs(d.vy)*.32;d.vx*=.7;d.vz*=.7}
   if(d.isEmber){
    d.dm.opacity=max(0,1-max(0,(t-.35)/.45))
   }else{
    d.mesh.rotation.x+=d.rx*dt;d.mesh.rotation.y+=d.ry*dt;d.mesh.rotation.z+=d.rz*dt
    d.dm.opacity=max(0,1-max(0,(t-.72)/.28))
    const flick=.82+.32*sin(ex.age*25+d.phase)+.16*sin(ex.age*41+d.phase*2)
    const burnFade=max(0,1-max(0,(t-.18)/.6))
    const fs=d.baseFlame*flick*(.55+.45*burnFade)
    d.flame.scale.set(fs/d.sx,fs/d.sy,1)
    d.flameMat.opacity=burnFade*.92
    d.flameMat.rotation+=dt*8.5
   }
   d.trailCd-=dt
   if(d.trailCd<=0&&t<.7){
    const spdSq=d.vx*d.vx+d.vy*d.vy+d.vz*d.vz
    if(d.isEmber){
     if(spdSq>14)emitTrail(ex,d.mesh.position.x,d.mesh.position.y,d.mesh.position.z,true,.34)
     d.trailCd=.09+rand()*.06
    }else if(t<.62){
     emitTrail(ex,d.mesh.position.x,d.mesh.position.y,d.mesh.position.z,t<.4,.62+rand()*.3)
     d.trailCd=.075+rand()*.05
    }
   }
  }
  for(const tr of ex.trailPool){
   if(!tr.active)continue
   tr.age+=dt;const u=tr.age/tr.life
   if(u>=1){tr.active=false;tr.sp.visible=false;continue}
   tr.sp.position.y+=tr.vy*dt
   const sc=tr.baseScale*(1+u*2.0)
   tr.sp.scale.set(sc,sc,1)
   if(tr.hot){
    tr.tm.color.setRGB(1-.78*min(1,u*1.7),max(.19,.56-.42*u*1.8),max(.18,.16+.04*u))
    tr.tm.opacity=(1-u)*.72
   }else{
    tr.tm.opacity=(1-u)*.46
   }
  }
  for(const s of ex.smokes){
   s.sp.position.x+=s.vx*dt;s.sp.position.y+=s.vy*dt;s.sp.position.z+=s.vz*dt
   s.vx*=s.role==='ring'?.94:.97;s.vz*=s.role==='ring'?.94:.97;s.vy*=.985
   s.sm.rotation+=s.spin*dt
   const sc=s.baseScale*(1+t*(s.role==='ring'?2.8:s.role==='hot'?3.1:2.6))
   s.sp.scale.set(sc,sc,1)
   if(s.role==='hot'){
    const cMix=min(1,t*2.4)
    s.sm.color.setRGB(1-.8*cMix,.42-.24*cMix,.1+.08*cMix)
    s.sm.opacity=max(0,.84*(1-max(0,(t-.18)/.76)))
   }else if(s.role==='ring'){
    const gMix=min(1,t*1.2)
    s.sm.color.setRGB(.16+.18*gMix,.15+.19*gMix,.15+.2*gMix)
    s.sm.opacity=max(0,.78*(1-max(0,(t-.16)/.78)))
   }else{
    s.sm.opacity=max(0,.6*(1-max(0,(t-.24)/.76)))
   }
  }
  dirty=true
 }
}
function heliCamShake(pos){
 if(shakeTime<=0)return
 const s=shakeAmp*(shakeTime/.78)
 pos.x+=(rand()-.5)*s;pos.y+=(rand()-.5)*s;pos.z+=(rand()-.5)*s
}
$('heliBtn').onclick=e=>{e.currentTarget.blur();heliToggle()}
const boomBtnEl=$('boomBtn')
if(boomBtnEl){
 if(window.__campusNoExplosions)boomBtnEl.hidden=true
 boomBtnEl.onclick=e=>{e.currentTarget.blur();heliExplode()}
}

const cockpitTrim=heli.children.filter(o=>o.name==='outsideTrim')
