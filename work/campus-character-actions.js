;(function setupCampusCharacterActions(createGuest){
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
 const guest=createGuest?.({button,in647,apply,finishPose,getPose:()=>current})
 const seatButton=button('classSeat','坐下 · Z',toggleSeat)
 const feedback=text=>rtToast(text,1800)

 const mapBall=basketball.copyBall()
 mapBall.visible=false;mapBall.name='地图动作 · 持球'
 actor.add(mapBall)
 function refreshButtons(){
  guest?.refreshButtons()
  seatButton.hidden=!in647()
  seatButton.textContent=seated?'起身 · Z':'坐下 · Z'
 }
 function finishPose(restore=true){
  guest?.rig?.clearReference()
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
  guest?.rig?.clearReference()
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
 window.__campusCharacterActions={
  get teacher(){return !!guest?.rig},
  get eyeOffset(){return cameraOffset+(guest?.eyeOffset??0)},
  get posing(){return !!current},
  apply,
  releasePose(){if(current)finishPose()},
  reset(){finishPose(false);guest?.prepare(in647())},
  key(event){
   if(event.target?.closest?.('input,textarea,select,[contenteditable]'))return false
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
   guest?.prepare(available)
   if(current&&(!onFoot()||air||vy||basketball.busy||window.__classroomActivities?.busy||
      Math.hypot(dx,dz)>.07))finishPose(onFoot())
  },
  pose(){
   guest?.pose()
   cameraOffset=0
   if(!current)return
   const rig=guest?.rig??gameRig
   actor.rotation.y=current.angle
   if(current.reference&&rig.referencePose)rig.referencePose(current.reference)
   else studio()?.applyMapPose(rig,current.pose)
   if(seated)sit(rig)
   else alignFeet(rig)
   cameraOffset=rig.bodyNode.position.y-rig.restBodyY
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
  },
  visibility(firstPerson){guest?.visibility(firstPerson)}
 }
})(/*CLASSIC_AVATAR*/); // end setupCampusCharacterActions
