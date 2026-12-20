// Coordinates here use the same local court and player scales as the walking controller.
const basketball=(()=>{
 const radius=.114,down=V(0,-1,0)
 const ease=t=>(t=clamp(t,0,1),t*t*(3-2*t))
 const fade=(t,a,b)=>ease((t-a)/(b-a))
 const turn=(a,b,f)=>a+atan2(sin(b-a),cos(b-a))*f
 const leather=texture(512,256,(ctx,w,h)=>{
  ctx.fillStyle='#e46a1f';ctx.fillRect(0,0,w,h)
  ctx.fillStyle='#7d2e1355'
  for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4)ctx.fillRect(x+y%8/2,y,2,2)
  ctx.strokeStyle='#291913';ctx.lineWidth=4
  ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2)
  for(let x of [w/4,3*w/4]){ctx.moveTo(x,0);ctx.lineTo(x,h)}
  for(let s of [-1,1])for(let i=0;i<=w;i++){
   const y=h*(.5+s*(.125+.22*sin(i*tau/w)**2))
   if(i)ctx.lineTo(i,y);else ctx.moveTo(i,y)
  }
  ctx.stroke()
 })
 const ball=new T.Mesh(new T.SphereGeometry(radius,32,24),new T.MeshStandardMaterial({map:leather,roughness:.77}))
 const shadow=new T.Mesh(plane,ao.clone())
 ball.name='篮球';shadow.rotation.x=-pi/2;actor.add(ball,shadow)
 let priorReady,priorCourt
 let active=false,zoom=0,phase=0,shot=null
 const flight=1.06,release=.54,impact=1.12,recover=1.65
 const ready=()=>mode&&!inside&&!riding&&!flying
 function court(){
  const p=actor.position
  return hoops.find(([x,z])=>abs(x-p.x)<=7.6&&abs(z-p.z)<=14.05)
 }
 function ui(){
  $('dribble').hidden=!ready()
  $('dunk').hidden=!ready()||!court()
  $('dribble').setAttribute('aria-pressed',String(active))
  $('dribble').textContent=active?'收球 · B':'运球 · B'
  $('dunk').textContent=shot?'扣篮中':'扣篮 · J'
 }
 function stop(){
  priorReady=null;shot=null;zoom=0;active=ball.visible=shadow.visible=false;phase=0
 }
 stop()
 function toggle(){
  if(!ready()||shot||air||vy)return
  if(active)stop()
  else active=true
  ui()
 }
 // One bounce runs from one touch at the top to the next. Cross on alternate beats.
 function bounce(q){
  const i=Math.floor(q),u=q-i,side=k=>Math.floor(k/2)%2?1:-1
  const from=side(i),to=side(i+1),hand=from+(to-from)*fade(u,.12,.88)
  const high=(.91-.13*moving)*humanScale
  return V(hand*.415,(radius+.025+(high-radius-.025)*(2*u-1)**2)/humanScale,-.38-.18*(1-abs(hand))-.09*moving)
 }
 function hint(message){
  $('help').textContent=message
  setTimeout(()=>{if($('help').textContent===message)actions()},2300)
 }
 function dunk(){
  if(!ready()||shot||air||vy)return
  const c=court()
  if(!c){hint('请从地图进入篮球场，再按 J 扣篮');return}
  const p=actor.position,[x,z]=c
  const side=abs(p.z-z)<.1?(cos(yaw)>0?-1:1):Math.sign(p.z-z)
  const rim=V(x,rimHeight,z+side*rimOffset)
  // Keep approach and landing on the playing side of the backboard.
  const angle=atan2(clamp(p.x-x,-4,4),-side*max(3,abs(p.z-rim.z)))
  const back=V(sin(angle),0,cos(angle)),across=V(cos(angle),0,-sin(angle))
  const mark=d=>V(x,p.y,rim.z).addScaledVector(back,d).addScaledVector(across,.17)
  const launch=mark(1.76),landAt=mark(.26),distance=p.distanceTo(launch)
  for(const [a,b] of [[p,launch],[launch,landAt]]){
   for(let i=1,n=Math.ceil(a.distanceTo(b)/.15);i<=n;i++){
    const v=a.clone().lerp(b,i/n)
    if(hit(v.x,v.z)){ hint('助跑路线有障碍，请换个位置再扣篮');return }
   }
  }
  const duration=max(.8,distance/5.6)
  active=true
  shot={t:-duration,duration,start:p.clone(),launch,landAt,angle,rim,distance,
   rise:rimHeight+.24-p.y-1.86*humanScale,phase0:phase,
   lastBeat:Math.round(phase+(duration-.43)/.48)}
  ui()
 }
 $('dribble').onclick=e=>{e.currentTarget.blur();toggle()}
 $('dunk').onclick=e=>{e.currentTarget.blur();dunk()}
 // Move through the approach, plant, flight and landing. Use elapsed time, independent of frame rate.
 function advance(dt,run){
  if(!ready()){if(active)stop();uiIfChanged();return}
  uiIfChanged()
  if(!active)return
  zoom=min(1,zoom+dt*2.7)
  if(!shot){
   if(!air&&!vy)phase+=dt*(1.55+moving*(run?1.02:.59))
   return
  }
  const s=shot,t=s.t+=dt
  const progress=clamp(1+t/s.duration,0,1)
  actor.rotation.y=turn(actor.rotation.y,s.angle,min(1,dt*13+progress**6))
  yaw=turn(yaw,s.angle,min(1,dt*7+progress**8))
  pitch+=(.085-pitch)*min(1,dt*6)
  if(t<0){
   actor.position.lerpVectors(s.start,s.launch,progress)
   moving=clamp(s.distance/s.duration/4,0,1)*(1-fade(t,-.19,0))
   steps+=dt*12*moving
   phase=s.phase0+(s.lastBeat-s.phase0)*min(1,(t+s.duration)/(s.duration-.43))
  }else{
   const u=clamp(t/flight,0,1)
   actor.position.lerpVectors(s.launch,s.landAt,1-(1-u)**3)
   moving=0
   if(t>=recover){shot=null;phase=0;ui()}
  }
 }
 function uiIfChanged(){
  const can=!!ready(),here=can&&court()
  if(can!==priorReady||here!==priorCourt){priorReady=can;priorCourt=here;ui()}
 }
 // Solve shoulder and elbow in chest space, using a rearward elbow pole.
 function reach(limb,hand,weight){
  if(weight<=0)return
  const {t,arm,fore}=limb
  const ray=hand.clone().sub(body.position.clone().divideScalar(humanScale))
    .applyQuaternion(body.quaternion.clone().invert()).applyQuaternion(studentChest.quaternion.clone().invert()).sub(arm.position)
  const d=clamp(ray.length(),.05,.637),a=.303,b=.335
  ray.normalize()
  const along=(d*d+a*a-b*b)/(2*d)
  const pole=V(t*.48,-1,.75)
  pole.addScaledVector(ray,-ray.dot(pole)).normalize()
  const elbow=ray.clone().multiplyScalar(along).addScaledVector(pole,sqrt(max(0,a*a-along*along)))
  const upper=new T.Quaternion().setFromUnitVectors(down,elbow.clone().normalize())
  const lower=new T.Quaternion().setFromUnitVectors(down,ray.multiplyScalar(d).sub(elbow).normalize())
  arm.quaternion.slerp(upper,weight)
  fore.quaternion.slerp(upper.invert().multiply(lower),weight)
 }
 // Lower the pelvis before the normal leg solver places the feet on the floor.
 function bend(){
  if(!active)return 0
  if(!shot)return (.09+.05*sin(phase*pi)**2)*(1-moving*.78)
  const t=shot.t
  return .21*fade(t,-.37,-.15)*(1-fade(t,-.15,.02))+
    .23*fade(t,flight-.04,flight+.09)*(1-fade(t,flight+.09,recover))+.08*fade(t,1.37,recover)
 }
 function pose(dt){
  ball.visible=shadow.visible=active
  if(!active)return
  const t=shot?.t??-1
  const gather=fade(t,-.43,-.18),takeoff=fade(t,-.18,.18),lift=fade(t,0,.24)*(1-fade(t,.79,flight))
  const finish=fade(t,1.37,recover)
  const q=bounce(phase)
  const lean=1-gather+finish
  const base=V(-.212,1.86,-.545)
  if(shot){
   const u=clamp(t/flight,0,1)
   const rise=4*u*(1-u)*shot.rise
   body.position.y+=rise
   studentChest.rotation.x-=bend()*1.5
   studentHead.rotation.x+=.25*gather*(1-fade(t,.4,.85))
   for(const l of legs){
    const drive=l.t<0
    l.thigh.rotation.x+=(drive?1.27-.8*u:.12-.48*u)*lift
    l.shin.rotation.x-=(drive?1.44-.68*u:.95+.31*sin(pi*u))*lift
    l.foot.rotation.x+=.14*lift
    l.arm.rotation.x+=lift*(drive?.8:-.94+.68*u)
    l.arm.rotation.z+=l.t*.46*lift
   }
   // Gather with both palms, lift past the right shoulder, then reach over the rim.
   q.lerp(V(0,.86,-.59),gather)
   q.lerp(V(-.28,1.46,-.63),takeoff)
   q.lerp(V(-.29,1.98,-.08),fade(t,.07,.34))
   q.lerp(base,fade(t,.34,release))
   q.y+=rise/humanScale
   base.y+=rise/humanScale
   if(t>=release){
    const local=shot.rim.clone().sub(actor.position).applyAxisAngle(V(0,1,0),-shot.angle)
    const fall=clamp((t-release)/(impact-release),0,1)
    const rebound=clamp((t-impact)/(recover-impact),0,1)
    const floor=radius+.025,top=local.y+.24
    const height=t<impact?top-.87*fall-(top-floor-.87)*fall**2:
      floor+(.91*humanScale-floor)*rebound*(2-rebound)
    const out=fade(t,release+.14,recover)
    q.set(local.x+(-.415*humanScale-local.x)*out,height,local.z+(-.38*humanScale-local.z)*out).divideScalar(humanScale)
   }
  }else if(air||vy){
   q.set(-.34,1.08+air,-.45)
  }
  studentChest.rotation.x-=.21*lean
  studentHead.rotation.x+=.16*lean
  const sway=q.x*.12*lean*(1-moving)
  body.position.x+=sway*humanScale
  studentChest.rotation.z+=sway
  for(const l of legs){
   const tSide=l.t
   // Shift weight toward the active hand. The other arm guards the ball.
   const stance=(1-moving)*lean*(air||vy?0:1)
   l.thigh.rotation.z=l.t*.145*stance
   l.foot.rotation.z=-l.thigh.rotation.z
   l.fore.rotation.x+=.64*stance
   l.arm.rotation.z+=l.t*.19*stance
   const following=fade(q.x*tSide,-.25,.27)
   const dribble=V(tSide*(.24+.385*abs(q.x)),max(.79,q.y+.142),q.z+.015)
   if(!shot&&(air||vy))dribble.set(-.41,q.y+.095,q.z)
   const palm=q.clone().add(V(tSide*.15,0,.01))
   if(tSide<0){
    palm.lerp(q.clone().add(V(-.024,-.095,.096)),takeoff)
    const follow=fade(t,release,.83)
    palm.lerp(base.clone().add(V(-.21*follow,-.38*follow,.15+.17*follow)),fade(t,.31,release))
   }
   const hold=gather*(1-fade(t,tSide<0?release+.13:.01,tSide<0?.96:.25))
   dribble.lerp(palm,gather*(1-finish))
   reach(l,dribble,max(hold,following*lean))
  }
  ball.position.copy(q).multiplyScalar(humanScale)
  ball.rotation.x-=dt*(shot?6:3+moving*6)
  ball.rotation.z+=dt*q.x*9
  shadow.position.set(ball.position.x,.037,ball.position.z)
  shadow.scale.setScalar(.4+min(.3,ball.position.y*.2))
  shadow.material.opacity=1/(1+ball.position.y)
 }
 function camera(p,back){
  if(mode===1)back.multiplyScalar(1-.29*zoom)
  if(!shot)return
  const t=shot.t,u=clamp(t/flight,0,1)
  const blend=fade(t,-.51,.17)*(1-fade(t,1.02,recover))
  if(mode===2){p.y+=4*u*(1-u)*shot.rise;return}
  p.y+=blend*.32+4*u*(1-u)*shot.rise*.65
  back.applyAxisAngle(V(0,1,0),-1.34*blend)
 }
 return {toggle,dunk,advance,pose,bend,camera,stop,get busy(){return !!shot}}
})()
