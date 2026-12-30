;(function setupCampusCharacterActions(){
 const gameRig={bodyNode:body,chestNode:studentChest,headNode:studentHead,legNodes:legs,restBodyY:.901*humanScale}
 const studio=()=>window.__jxyzCharacterStudio
 const onFoot=()=>mode&&!riding&&!flying
 const in647=()=>inside&&roomName==='教室'&&onFoot()
 const button=(id,label,action)=>{
  const node=document.createElement('button')
  node.id=id;node.textContent=label;node.hidden=true
  node.onclick=()=>{node.blur();action()}
  $('actions').prepend(node)
  return node
 }
 let current=null,seated=null,lastIn647=false,cameraOffset=0
 const motion=createStudentMotion()
 const upper=[studentChest,studentHead,...legs.flatMap(l=>[l.arm,l.fore,l.wrist,l.fingers])]
 let transition=null
 function startBlend(){
  transition={elapsed:0,from:upper.map(node=>node.quaternion.clone())}
 }
 function blend(dt){
  if(!transition)return
  const u=clamp((transition.elapsed+=dt)/.24,0,1)
  upper.forEach((node,i)=>node.quaternion.slerp(transition.from[i],1-u*u*(3-2*u)))
  if(u===1)transition=null
 }
 const roll=new T.Mesh(new T.CylinderGeometry(.013,.014,.205,28,1,true),
  new T.MeshStandardMaterial({color:0xf7f6ed,roughness:.85,side:T.DoubleSide}))
 roll.name='学生 · 卷起的讲义'
 roll.visible=false
 roll.position.set(-.029,-.071,0)
 roll.rotation.x=pi/2
 legs.find(l=>l.t>0).wrist.add(roll)
 const gestures=['fold','pockets','notes']
 const labels=['抱臂','插袋','拿讲义','恢复站立']
 const gestureButton=button('classGesture','',()=>{
  const gesture=gestures[gestures.indexOf(current?.gesture)+1]
  if(gesture)apply({gesture})
  else{finishPose();dirty=true}
 })
 const seatButton=button('classSeat','坐下 · Z',toggleSeat)
 const feedback=text=>rtToast(text,1800)

 const mapBall=basketball.copyBall()
 mapBall.visible=false;mapBall.name='地图动作 · 持球'
 actor.add(mapBall)
 function refreshButtons(){
  gestureButton.hidden=!in647()
  gestureButton.textContent=labels[gestures.indexOf(current?.gesture)+1]
  seatButton.hidden=!in647()
  seatButton.textContent=seated?'起身 · Z':'坐下 · Z'
 }
 function finishPose(restore=true){
  if(current?.gesture)startBlend()
  roll.visible=false
  current=null;mapBall.visible=false
  if(seated&&restore){
   actor.position.copy(seated.returnPosition)
   actor.rotation.y=yaw=seated.returnYaw
  }
  seated=null;cameraOffset=0
  refreshButtons()
 }
 function nearestSeat(){
  return classroomSeats.reduce((best,seat)=>{
   const d=Math.hypot(actor.position.x-seat.x,actor.position.z-seat.z)
   return d<best.distance?{seat,distance:d}:best
  },{seat:null,distance:1.90}).seat
 }
 function apply(studioPose){
  if(!studioPose||!onFoot()||air||vy||basketball.busy||window.__classroomActivities?.busy){
   feedback('请在地面站稳后再应用姿势')
   return false
  }
  if(basketball.dribbling)basketball.stop()
  const seat=studioPose.seated?(seated?.seat||(in647()?nearestSeat():null)):null
  if(studioPose.seated&&!seat){feedback('请靠近647教室里空着的凳子');return false}
  window.__classroomActivities?.dropProp()
  if(!studioPose.seated&&seated)finishPose()
  if(seat&&!seated){
   seated={seat,returnPosition:actor.position.clone(),returnYaw:yaw}
   actor.position.set(seat.x,walkY(seat.x,seat.z),seat.z)
   actor.rotation.y=yaw=seat.yaw
  }
  if(studioPose.gesture)startBlend()
  else transition=null
  roll.visible=studioPose.gesture==='notes'
  current={...studioPose,angle:actor.rotation.y,started:performance.now()}
  refreshButtons()
  dirty=true
  return true
 }
 function toggleSeat(){
  if(seated){finishPose();return true}
  return apply(studio()?.readMapPose('sit'))
 }
 function alignFeet(rig){
  actor.updateWorldMatrix(true,true)
  let minY=Infinity
  for(const leg of rig.legNodes){
   for(const z of [-.17,-.08,.04])minY=min(minY,actor.worldToLocal(leg.foot.localToWorld(V(0,-.08,z))).y)
  }
  rig.bodyNode.position.y-=minY
 }
 function sit(rig){
  const scale=rig.bodyNode.scale.y
  const seatHeight=seated.seat.top-actor.position.y
  const hipY=seatHeight+scale*.074
  rig.bodyNode.position.y=hipY
  const down=hipY/scale-.080,front=.37
  const a=.428,b=.397,d=clamp(Math.hypot(down,front),.15,.8249)
  const hip=atan2(front,down)+Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1))
  const knee=-Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1))
  for(const leg of rig.legNodes){
   leg.thigh.rotation.set(hip,0,leg.thigh.rotation.z)
   leg.shin.rotation.set(knee,0,0)
   leg.foot.rotation.set(-hip-knee,0,0)
  }
 }
 let magnification=1
 const canZoom=()=>mode===2&&!riding&&!flying
 const zoomButton=button('firstZoom','放大 · +',()=>setZoom(magnification===4?1:magnification*2))
 zoomButton.title='第一人称放大或缩小（+ / −），点击循环 1×、2×、4×'
 function setZoom(value){
  magnification=canZoom()?clamp(value,1,4):1
  zoomButton.textContent=magnification===1?'放大 · +':magnification===2?'2× · 放大':'4× · 还原'
  dirty=true
 }
 window.__campusCharacterActions={
  updateZoom(dt){
   const active=canZoom()
   if(zoomButton.hidden===active)zoomButton.hidden=!active
   if(!active&&magnification!==1)setZoom(1)
   cam.zoom=active?cam.zoom+(magnification-cam.zoom)*(1-Math.exp(-18*dt)):1
   if(Math.abs(cam.zoom-magnification)<.001)cam.zoom=magnification
  },
  get eyeOffset(){return cameraOffset},
  get posing(){return !!current},
  apply,
  releasePose(){if(current)finishPose()},
  reset(){setZoom(1);cam.zoom=1;finishPose(false);transition=null},
  key(event){
   if(event.target?.closest?.('input,textarea,select,[contenteditable]'))return false
   if(canZoom()&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
    const plus=event.code==='Equal'||event.code==='NumpadAdd'
    if(plus||event.code==='Minus'||event.code==='NumpadSubtract'){
     event.preventDefault()
     if(!event.repeat)setZoom(magnification*(plus?2:.5))
     return true
    }
   }
   if(event.code==='KeyZ'&&in647()){
    event.preventDefault();if(!event.repeat)toggleSeat()
    return true
   }
   if(current&&!event.repeat&&/^(Space|Digit[1-8]|Key[BEFLNUY])$/.test(event.code))finishPose()
   return false
  },
  prepare(dx,dz){
   const available=in647()
   if(available!==lastIn647){lastIn647=available;refreshButtons()}
   if(current&&(!onFoot()||(!available&&current.gesture)||air||vy||basketball.busy||window.__classroomActivities?.busy||
      Math.hypot(dx,dz)>.07))finishPose(onFoot())
  },
  pose(dt){
   cameraOffset=0
   const activity=window.__classroomActivities
   if(activity?.heldObject||activity?.followThrough||basketball.dribbling||basketball.busy||!onFoot())transition=null
   if(activity?.heldObject){
    motion.grip(activity.heldType,studentChest.worldToLocal(activity.heldObject.getWorldPosition(V())))
   }else if(activity?.followThrough){
    const {origin,progress}=activity.followThrough
    motion.grip('ball',studentChest.worldToLocal(room.localToWorld(origin.clone())),progress)
   }else if(activity?.cast&&!current){
    const {type,origin,progress}=activity.cast
    motion.grip(type,studentChest.worldToLocal(actor.localToWorld(origin.clone())),progress)
   }
   if(!current){blend(dt);return}
   const rig=gameRig
   actor.rotation.y=current.angle
   if(current.gesture)motion.posture(current.gesture)
   else studio()?.applyMapPose(rig,current.pose)
   blend(dt)
   if(seated)sit(rig)
   else alignFeet(rig)
   cameraOffset=rig.bodyNode.position.y-rig.restBodyY+(studentVariants.profile==='girl'?.04*humanScale:0)
   if(current.preset==='wave'){
    const arm=rig.legNodes[0]
    arm.fore.rotation.y+=.23*sin((performance.now()-current.started)*.009)
   }
   mapBall.visible=!!current.ball
   if(mapBall.visible){
    actor.updateWorldMatrix(true,true)
    const palms=rig.legNodes.map(leg=>actor.worldToLocal(leg.wrist.localToWorld(V(0,-.08,-.02))))
    mapBall.position.copy(palms[0]).lerp(palms[1],.5)
    mapBall.position.z-=.085
   }
  }
 }
})(); // end setupCampusCharacterActions
