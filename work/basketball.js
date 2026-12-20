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
 const handles=['组合','体前','胯下','背后','犹豫步'],finishes=['单手','双手','战斧','大风车']
 const combo=[0,1,2,0,3,1,4,1,2,3]
 let handle=0,finish=0,beat=0,side=-1
 const nextBeat=()=>handle||combo[Math.floor(phase)%combo.length]
 function ui(){
  const can=ready(),here=can&&court()
  $('dribble').hidden=!can
  $('dunk').hidden=!here
  $('skills').hidden=!can||(!active&&!here)||!!shot
  $('finish').hidden=!here
  $('handle').textContent=handles[handle]+'运球 · X'
  $('finish').textContent=finishes[finish]+'扣篮 · K'
  $('dribble').setAttribute('aria-pressed',String(active))
  $('dribble').textContent=active?'收球 · B':'运球 · B'
  $('dunk').textContent=shot?'扣篮中':'扣篮 · J'
 }
 function cycleHandle(){
  if(!ready()||shot)return
  handle=(handle+1)%handles.length
  if(!active||phase===0)beat=nextBeat()
  ui()
 }
 function cycleDunk(){
  if(!ready()||!court()||shot)return
  finish=(finish+1)%finishes.length
  ui()
 }
 function resetBeat(){phase=0;side=-1;beat=nextBeat()}
 function stop(){
  restoreNet()
  priorReady=null;shot=null;zoom=0;active=ball.visible=shadow.visible=false
  resetBeat()
 }
 stop()
 function toggle(){
  if(!ready()||shot||air||vy)return
  if(active)stop()
  else active=true
  ui()
 }
 // Change hands and accept the next move only when the ball returns to palm height.
 function advanceBeat(to){
  while(Math.floor(phase)<Math.floor(to)){
   if(beat!==0)side=-side
   phase=Math.floor(phase)+1
   beat=nextBeat()
  }
  phase=to
 }
 function rhythm(){
  const u=phase%1
  // A hesitation hangs at the outside hip before a fast crossover.
  const f=beat===4?max(0,(u-.32)/.68):u
  const wide=sin(pi*f)**2
  const hold=beat===4?sin(pi*min(1,u/.46))**2:0
  const shift=side*(beat===0?1:cos(pi*f))
  return {f,wide,hold,shift}
 }
 function bounce({f,wide,hold,shift}){
  const floor=(radius+.025)/humanScale
  const peak=1.14-.17*moving+.11*hold
  const y=floor+(peak-floor)*(1-4*min(f,1-f)**2)
  let x=shift*(.435+.14*hold),z=-.37-.095*moving
  switch(beat){
   case 0:x+=side*.085*wide;break
   case 2:{
    // Cross between the staggered ankles, then wrap outside the receiving knee.
    const behind=fade(f,.31,.625)-fade(f,.715,1)
    x*=1+1.03*behind-.60*wide
    z+=(-.24*fade(f,0,.29)+1.02*fade(f,.31,.625)-.78*fade(f,.715,1))+.095*moving*behind
    break
   }
   case 3:x*=1+1.28*wide;z+=(.78+.095*moving)*wide;break
   default:z-=.24*wide
  }
  return V(x,y,z)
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
  const mark=d=>V(x,p.y,rim.z).addScaledVector(back,d).addScaledVector(across,finish===1?0:.17)
  const launch=mark(1.76),landAt=mark(.26),distance=p.distanceTo(launch)
  for(const [a,b] of [[p,launch],[launch,landAt]]){
   for(let i=1,n=Math.ceil(a.distanceTo(b)/.15);i<=n;i++){
    const v=a.clone().lerp(b,i/n)
    if(hit(v.x,v.z)){ hint('助跑路线有障碍，请换个位置再扣篮');return }
   }
  }
  const duration=max(.8,distance/5.6)
  active=true
  const netStart=(hoops.indexOf(c)*2+(side===1?1:0))*netCount*2
  const net=Array.from({length:netCount*2},(_,k)=>{
   const mat=new T.Matrix4()
   netMesh.getMatrixAt(netStart+k,mat)
   return mat
  })
  shot={net,netStart,style:finish,t:-duration,duration,start:p.clone(),launch,landAt,angle,rim,distance,
   rise:rimHeight+.24-p.y-1.86*humanScale,phase0:phase,
   lastBeat:max(Math.ceil(phase),Math.round(phase+(duration-.43)/.48))}
  ui()
 }
 $('handle').onclick=e=>{e.currentTarget.blur();cycleHandle()}
 $('finish').onclick=e=>{e.currentTarget.blur();cycleDunk()}
 $('dribble').onclick=e=>{e.currentTarget.blur();toggle()}
 $('dunk').onclick=e=>{e.currentTarget.blur();dunk()}
 // Move through the approach, plant, flight and landing. Use elapsed time, independent of frame rate.
 function advance(dt,run){
  if(!ready()){if(active)stop();uiIfChanged();return}
  uiIfChanged()
  if(!active)return
  zoom=min(1,zoom+dt*2.7)
  if(!shot){
   if(!air&&!vy)advanceBeat(phase+dt*(1.55+moving*(run?1.02:.59))*[1,1.17,1.04,.93,.76][beat])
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
   advanceBeat(s.phase0+(s.lastBeat-s.phase0)*min(1,(t+s.duration)/(s.duration-.43)))
  }else{
   const u=clamp(t/flight,0,1)
   actor.position.lerpVectors(s.launch,s.landAt,1-(1-u)**3)
   moving=0
   if(t>=recover){restoreNet();shot=null;resetBeat();ui()}
  }
 }
 function uiIfChanged(){
  const can=!!ready(),here=can&&court()
  if(can!==priorReady||here!==priorCourt){priorReady=can;priorCourt=here;ui()}
 }
 // Deform only the struck net, keeping each upper endpoint pinned to its rim.
 function restoreNet(){
  if(!shot?.deformed)return
  shot.net.forEach((mat,i)=>netMesh.setMatrixAt(shot.netStart+i,mat))
  netMesh.instanceMatrix.needsUpdate=true
  shot.deformed=false
 }
 function swish(t){
  const a=t-release-.09
  if(a<0||a>.7){restoreNet();return}
  const pull=sin(pi*min(1,a/.23)),wave=sin(a*29)*Math.exp(-6*a)*(1-fade(a,.5,.7))
  const mat=new T.Matrix4(),end=V(0,0,0)
  shot.net.forEach((rest,i)=>{
   mat.copy(rest)
   end.set(0,-.5,0).applyMatrix4(rest).sub(shot.rim)
   end.set(end.x*.16*pull+wave*.09,-.115*pull+.06*wave,end.z*.16*pull+.06*wave)
   for(let k=0;k<3;k++){
    const offset=end.getComponent(k)
    mat.elements[4+k]-=offset
    mat.elements[12+k]+=offset*.5
   }
   netMesh.setMatrixAt(shot.netStart+i,mat)
  })
  netMesh.instanceMatrix.needsUpdate=shot.deformed=true
 }
 // Solve two arm segments, then orient the palm independently around the ball.
 function reach(l,center,normal,direction,curl,weight){
  if(weight<=0)return
  const {t,arm,fore,wrist,fingers}=l
  const inv=body.quaternion.clone().multiply(studentChest.quaternion).invert()
  const x=normal.normalize().multiplyScalar(t)
  const y=direction.addScaledVector(x,-direction.dot(x)).normalize().negate()
  const hand=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)))
  const ray=center.addScaledVector(y,.045).sub(body.position.clone().divideScalar(humanScale))
    .applyQuaternion(inv).sub(arm.position)
  const a=.303,b=.274,d=clamp(ray.length(),.05,a+b-.0001)
  ray.normalize()
  const along=(d*d+a*a-b*b)/(2*d)
  const pole=V(t*.62,-1,.85)
  pole.addScaledVector(ray,-ray.dot(pole)).normalize()
  const elbow=ray.clone().multiplyScalar(along).addScaledVector(pole,sqrt(max(0,a*a-along*along)))
  const upper=new T.Quaternion().setFromUnitVectors(down,elbow.clone().normalize())
  const lower=new T.Quaternion().setFromUnitVectors(down,ray.multiplyScalar(d).sub(elbow).normalize())
  arm.quaternion.slerp(upper,weight)
  fore.quaternion.slerp(upper.invert().multiply(lower),weight)
  wrist.quaternion.slerp(lower.invert().multiply(inv).multiply(hand),weight)
  fingers.rotation.z=-t*curl*weight
 }
 // Lock the soles in a split stance and solve the knees as the pelvis shifts.
 function plant(l,weight,split,step,spread){
  if(weight<=0)return
  const {thigh,shin,foot,t}=l
  const dx=t*(.194+.162*spread)-body.position.x/humanScale,dy=body.position.y/humanScale-.08-step
  const dz=t*split,a=.428,b=.397,d=clamp(Math.hypot(dx,dy,dz),.14,a+b-.0001)
  const knee=-Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1))
  const hip=atan2(dz,Math.hypot(dx,dy))+Math.acos(clamp((d*d+a*a-b*b)/(2*d*a),-1,1))
  const root=new T.Quaternion().setFromEuler(new T.Euler(hip,0,atan2(dx,dy),'ZXY'))
  thigh.quaternion.slerp(root,weight)
  shin.rotation.x+=(knee-shin.rotation.x)*weight
  const ankle=root.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),knee)).invert()
  foot.quaternion.slerp(ankle.multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),-t*.14)),weight)
 }
 function bend(){
  if(!active)return 0
  const {wide,hold}=rhythm()
  const crouch=(.115+wide*(beat===2?.155:.091)-hold*.064)*(1-moving*.8)
  if(!shot)return crouch*(1-fade(air,0,.12))
  const t=shot.t
  return crouch*(1-fade(t,-.43,-.2))+.245*fade(t,-.38,-.15)*(1-fade(t,-.15,.01))+
    .255*fade(t,flight-.035,flight+.095)*(1-fade(t,flight+.095,recover))+.115*fade(t,1.37,recover)
 }
 // Ball paths relative to the jumping player. All four meet the same release plane.
 const paths=[
  [[0,-.15,1.21,-.59],[.18,-.34,1.66,-.52],[.35,-.32,2.01,-.21]],
  [[0,0,1.15,-.61],[.19,0,1.61,-.56],[.36,0,1.99,-.22]],
  [[0,-.22,1.17,-.58],[.14,-.38,1.67,-.45],[.27,-.35,1.97,.03],[.36,-.29,1.9,.35],[.43,-.27,2.03,-.065]],
  [[0,-.34,1.07,-.55],[.09,-.52,.79,-.27],[.18,-.71,.92,.21],[.26,-.8,1.32,.32],[.35,-.64,1.82,.21],[.43,-.38,2.01,-.12]]
 ]
 function windup(style,t,base){
  const points=[[-.17,0,.86,-.56],...paths[style],[release,base.x,base.y,base.z]]
  let i=0
  while(i<points.length-2&&points[i+1][0]<t)i++
  const a=points[i],b=points[i+1],prev=points[max(0,i-1)],next=points[min(points.length-1,i+2)]
  const duration=b[0]-a[0],u=clamp((t-a[0])/duration,0,1)
  return V(...[1,2,3].map(k=>{
   const v0=(b[k]-prev[k])*duration/(b[0]-prev[0]),v1=(next[k]-a[k])*duration/(next[0]-a[0])
   return a[k]+(b[k]-a[k])*ease(u)+u*(1-u)*((1-u)*v0-u*v1)
  }))
 }
 function pose(dt){
  ball.visible=shadow.visible=active
  if(!active)return
  const t=shot?.t??-1,style=shot?.style,double=style===1
  const gather=fade(t,-.43,-.17),lift=fade(t,0,.23)*(1-fade(t,.81,flight))
  const finish=fade(t,1.36,recover),lean=1-gather+finish
  const beatPose=rhythm(),{wide,hold,f}=beatPose
  const shift=shot&&t>flight?-1:beatPose.shift
  const jump=shot?0:fade(air,0,.14)
  const q=bounce(beatPose),base=V(double?0:-.2125,1.86,-.546)
  const u=clamp(t/flight,0,1),rise=shot?4*u*(1-u)*shot.rise:0
  const stance=lean*(1-moving)*(1-jump)
  const twist=beat===3&&t<0?sin(tau*f)*.61:shift*.23
  const sway=stance*(shift*.105+side*.05*hold)
  body.position.x+=sway*humanScale
  studentChest.rotation.z-=sway*.94
  studentChest.rotation.x-=(.24+wide*.17-hold*.18)*lean*(1-moving*.75)
  studentChest.rotation.y+=twist*lean*(1-jump)
  studentHead.rotation.x+=.16*lean
  studentHead.rotation.y-=twist*.71*lean
  // Step into the lunge and return to the same base before the next exchange.
  const split=beat===2?fade(wide,.01,.74):0
  for(const l of legs)plant(l,stance,.09-(.09+.255*side)*split,.064*sin(pi*split),split)
  if(shot){
   swish(t)
   body.position.y+=rise
   const coil=sin(pi*fade(t,-.04,release))
   studentChest.rotation.x-=bend()*1.45+(style===2?-.23:style===3?.14:0)*coil+.16*lift*fade(t,.34,.55)
   studentChest.rotation.y+=(style===3?.58:style===2?.42:double?0:.24)*coil
   studentHead.rotation.y-=.31*studentChest.rotation.y*gather
   studentHead.rotation.x+=.32*gather*(1-fade(t,.41,.88))
   for(const l of legs){
    const drive=l.t<0
    l.thigh.rotation.x+=(double?.57+(drive?.18:0)-.53*u:drive?1.48-1.19*u:.13-.53*u)*lift
    l.thigh.rotation.z+=l.t*.17*lift
    l.shin.rotation.x-=(double?1.24:drive?1.53-.91*u:1.06+.41*sin(pi*u))*lift
    l.foot.rotation.x+=.42*lift
    l.arm.rotation.x+=lift*(drive||double?.75:-.65+.85*u)
    l.arm.rotation.z+=l.t*(drive||double?.41:1.1-.7*u)*lift
   }
   q.lerp(windup(style,t,base),gather)
   q.y+=rise/humanScale
   base.y+=rise/humanScale
   if(t>=release){
    const local=shot.rim.clone().sub(actor.position).applyAxisAngle(V(0,1,0),-shot.angle)
    const fall=clamp((t-release)/(impact-release),0,1)
    const rebound=clamp((t-impact)/(recover-impact),0,1)
    const floor=radius+.025,top=local.y+.24
    const height=t<impact?top-.87*fall-(top-floor-.87)*fall**2:
      floor+(1.14*humanScale-floor)*rebound*(2-rebound)
    const out=fade(t,release+.13,impact+.11)
    q.set(local.x+(-.435*humanScale-local.x)*out,height,local.z+(-.37*humanScale-local.z)*out).divideScalar(humanScale)
   }
  }else if(jump){
   q.lerp(V(-.34,1.08+air,-.45),jump)
  }
  for(const l of legs){
   const s=l.t,shoot=s<0||double
   const catchHand=fade(shift*s,-.55,.47)*(1-finish)+(s<0?finish:0)
   const press=sin(tau*f),guard=lean*(1-catchHand)
   l.fore.rotation.x+=.93*guard
   l.arm.rotation.z+=s*(.37+.13*wide)*guard
   l.arm.rotation.x+=(.4+.22*wide)*guard
   // The fingertips roll over the ball on the push and open before the return.
   const normal=V(s*.24*wide,1,.15+.19*press)
   const dir=V(-s*(.24+.39*wide),-.44*press,-1)
   const center=V(s*max(.29,abs(q.x)),max(.77-.08*press,q.y+.16),q.z+.035)
   if(jump){
    center.lerp(q.clone().add(V(-.1,.09,.08)),jump)
   }
   const grip=gather*(1-fade(t,shoot?.64:-.02,shoot?.94:.16))
   const curl=.22+.27*press+.32*grip
   if(grip){
    const handNormal=V(s,0,.16),handDir=V(0,.08,-1)
    if(shoot){
     const extend=fade(t,-.035,.19),snap=fade(t,.39,.57),follow=fade(t,.54,.81)
     if(double){
      handNormal.lerp(V(s*.73,-.35,.53),extend)
     }else{
      handNormal.lerp(V(-.32,-.87,.48),extend)
     }
     handNormal.lerp(V(s*(double?.63:.17),(double?-.52:.16)+.65*follow,1),snap)
     handDir.lerp(V(-s*.1,1,-.42),extend).lerp(V(0,-.12-follow,-1),snap)
     // Roll the grip around the inside of the windmill arc, from hip to shoulder.
     if(style===3){
      const arm=l.arm.position.clone().applyQuaternion(studentChest.quaternion).applyQuaternion(body.quaternion)
      const radial=arm.add(body.position.clone().divideScalar(humanScale)).sub(q).normalize()
      const arc=fade(t,-.05,.085)*(1-fade(t,.395,.52))
      handNormal.lerp(radial,arc)
      handDir.lerp(V(0,1,-.65).applyAxisAngle(V(1,0,0),(.38-t)*pi*1.8),arc)
     }
    }
    const palm=q.clone()
    if(t>=release){
     const follow=fade(t,release,.84)
     palm.copy(base).add(V(s*.25*follow,-.52*follow,.19*follow))
    }
    palm.addScaledVector(handNormal.clone().normalize(),.16)
    center.lerp(palm,gather)
    normal.lerp(handNormal,gather)
    dir.lerp(handDir,gather)
   }
   const control=catchHand*(1-jump)+(s<0?jump:0)
   reach(l,center,normal,dir,curl,max(grip,control*lean))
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
 return {keys:{KeyB:toggle,KeyJ:dunk,KeyX:cycleHandle,KeyK:cycleDunk},toggle,dunk,cycleDunk,advance,pose,bend,camera,stop,get busy(){return !!shot}}
})()
