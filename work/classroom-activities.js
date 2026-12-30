;(function setupClassroomActivities() {
 const toolbarStyle=document.createElement('style')
 toolbarStyle.textContent=`
  #actions.classroom-active{
   max-height:max(84px,calc((100dvh - 440px) / var(--campus-ui-scale,1)));
   overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin
  }
  #actions.classroom-active button{flex:none}
 `
 document.head.append(toolbarStyle)
 const group=new T.Group()
 group.name='647班 · 互动道具'
 group.visible=false
 room.add(group)
 const rear=4.79+rearExtension
 const bin=V(2.86,.55,10.02+extra647)
 const hoop=V(3.22,2.38,rear-.51)
 const rimRadius=.213
 const gravity=9.81
 const inClassroom=()=>inside&&roomName==='教室'&&mode&&!riding&&!flying
 const axis=V(0,1,0)
 const material=(color,options={})=>new T.MeshStandardMaterial({color,...options})
 function mesh(parent,geometry,mat,x=0,y=0,z=0){
  const object=new T.Mesh(geometry,mat)
  object.position.set(x,y,z)
  parent.add(object)
  return object
 }
 function box(parent,mat,w,h,d,x=0,y=0,z=0){
  return mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z)
 }

 const brass=material(0xd35222,{roughness:.35,metalness:.52})
 const boardMaterial=material(0xeae7dd)
 box(group,boardMaterial,.72,.47,.03,hoop.x,hoop.y+.245,hoop.z+.268)
 for(const sign of [-1,1]){
  box(group,brass,.012,.226,.008,hoop.x+sign*.177,hoop.y+.164,hoop.z+.246)
  box(group,brass,.35,.012,.008,hoop.x,hoop.y+.164+sign*.113,hoop.z+.246)
 }
 const ring=mesh(group,new T.TorusGeometry(rimRadius,.012,8,48),brass,...hoop.toArray())
 ring.rotation.x=pi/2
 const net=[]
 for(let i=0;i<12;i++)for(const side of [-1,1]){
  const a=i*tau/12,b=a+side*tau/24
  net.push(hoop.x+rimRadius*cos(a),hoop.y,hoop.z+rimRadius*sin(a),
   hoop.x+.12*cos(b),hoop.y-.235,hoop.z+.12*sin(b))
 }
 const netGeo=new T.BufferGeometry()
 netGeo.setAttribute('position',new T.Float32BufferAttribute(net,3))
 group.add(new T.LineSegments(netGeo,new T.LineBasicMaterial({color:0xe8e2d6})))

 const switchMaterial=material(0xf9e9d5)
 const switchPos=V(3.884,1.27,-2.43)
 box(group,material(0x4a5458),.045,.142,.103,...switchPos.toArray())
 const rocker=box(group,switchMaterial,.021,.081,.060,3.853,1.27,-2.43)
 let lightsOn=true,held=null,shot=null,cast=null,wasInClassroom=false
 const paper=new T.BufferGeometry()
 paper.setAttribute('position',new T.Float32BufferAttribute([
  0,.009,-.157, -.137,.014,.105, -.024,.005,.060,
  0,.009,-.157, .024,.005,.060, .137,.014,.105,
  0,.009,-.157, -.024,.005,.060, 0,-.041,.075,
  0,.009,-.157, 0,-.041,.075, .024,.005,.060
 ],3))
 paper.computeVertexNormals()
 const planeModel=new T.Mesh(paper,material(0xf1f3e9,{side:T.DoubleSide}))
 const bottleModel=new T.Group()
 const plastic=material(0x8abfca,{transparent:true,opacity:.74,roughness:.24})
 mesh(bottleModel,new T.LatheGeometry([[.029,-.102],[.036,-.091],[.034,-.053],[.034,.056],[.019,.085],[.017,.097]].map(([r,y])=>new T.Vector2(r,y)),22),plastic)
 mesh(bottleModel,new T.CylinderGeometry(.035,.035,.068,22),material(0xf1f3eb),0,-.002)
 mesh(bottleModel,new T.CylinderGeometry(.020,.020,.024,20),material(0x3c90ad),0,.104)
 const props={
  ball:{name:'篮球',object:basketball.copyBall(),home:V(1.96,1.08,rear-.29),radius:.114,bounce:.73},
  plane:{name:'纸飞机',object:planeModel,home:V(.93,.965,rear-.32),radius:.031,bounce:.21},
  bottle:{name:'塑料瓶',object:bottleModel,home:V(1.39,1.055,rear-.30),radius:.054,bounce:.37}
 }
 for(const prop of Object.values(props)){
  prop.object.name='647班 · '+prop.name
  prop.object.position.copy(prop.home)
  prop.velocity=V()
  prop.moving=false
  group.add(prop.object)
 }
 function button(id,text,action){
  const element=document.createElement('button')
  element.id=id
  element.textContent=text
  element.hidden=true
  element.onclick=()=>{element.blur();action()}
  $('actions').append(element)
  return element
 }
 const lighting=button('classLights','关灯 · L',toggleLights)
 const pickupBall=button('classBall','拿篮球 · B',()=>pick('ball'))
 const pickupPlane=button('classPlane','拿纸飞机 · 4',()=>pick('plane'))
 const pickupBottle=button('classBottle','拿塑料瓶 · 5',()=>pick('bottle'))
 const toss=button('classThrow','投掷 · Y',()=>throwHeld())
 const techniques={
  fade:{name:'后仰跳投',key:'6',prepare:.38,time:.65,rise:.39,drift:.58,step:0,accuracy:.64},
  pull:{name:'干拔',key:'7',prepare:.23,time:.57,rise:.46,drift:0,step:0,accuracy:.69},
  step:{name:'后撤步',key:'8',prepare:.47,time:.59,rise:.36,drift:.12,step:.85,accuracy:.66}
 }
 const styleButtons=Object.entries(techniques).map(([type,style])=>
  button('classShot-'+type,style.name+' · '+style.key,()=>startShot(type)))
 const pickupButtons={ball:pickupBall,plane:pickupPlane,bottle:pickupBottle}
 const propKeys={ball:'B',plane:'4',bottle:'5'}
 function updateControls(active=inClassroom()){
  $('actions').classList.toggle('classroom-active',!!active)
  for(const element of [lighting,...Object.values(pickupButtons),...styleButtons])element.hidden=!active
  for(const [type,element] of Object.entries(pickupButtons)){
   element.setAttribute('aria-pressed',String(type===held))
   element.textContent=(type===held?'放下':'拿')+props[type].name+' · '+propKeys[type]
  }
  toss.hidden=!active||!held
  if(held)toss.textContent='扔'+props[held].name+' · Y'
  for(const element of styleButtons)element.disabled=!!shot||props.ball.moving
 }
 function feedback(text){rtToast(text,1650)}
 function toggleLights(){
  if(!inClassroom())return
  lightsOn=!lightsOn
  classroomTubes.color.setHex(lightsOn?0xffffff:0x5d6060)
  rocker.rotation.z=lightsOn?.17:-.17
  lighting.textContent=(lightsOn?'关灯':'开灯')+' · L'
  lighting.setAttribute('aria-pressed',String(lightsOn))
  dirty=true
 }
 function forward(y=0){
  return V(-sin(yaw)*cos(y),-sin(y),-cos(yaw)*cos(y))
 }
 function hand(){
  const both=held==='ball'
  const h=body.scale.y
  const height=.901*humanScale+(mode===2?.505:.32)*h-(studentVariants.profile==='girl'?.04*humanScale:0)
  return actor.position.clone().add(V(0,height+air*humanScale,0))
   .addScaledVector(forward(clamp(pitch,-.46,.60)),.48*humanScale)
   .addScaledVector(V(cos(yaw),0,-sin(yaw)),both?.035:.15)
 }
 function release(type,origin,velocity,attempt=null){
  const prop=props[type]
  prop.object.position.copy(origin)
  prop.velocity.copy(velocity)
  prop.caught=false
  prop.moving=true
  prop.attempt=attempt
  held=null
  updateControls()
 }
 function drop(){
  if(held)release(held,props[held].object.position,V())
 }
 function pick(type){
  if(!inClassroom()||shot)return
  window.__campusCharacterActions?.releasePose()
  if(held===type){drop();return}
  if(props[type].moving){feedback('等'+props[type].name+'停稳再拿');return}
  drop()
  cast=null
  held=type
  props[type].object.position.copy(hand())
  updateControls()
 }
 function trajectory(from,target,time,acceleration=gravity){
  const velocity=target.clone().sub(from).divideScalar(time)
  velocity.y+=acceleration*time*.5
  return velocity
 }
 function throwHeld(){
  if(!inClassroom()||!held||shot)return
  const type=held,origin=props[held].object.position.clone(),direction=forward(pitch)
  const velocity=direction.clone().multiplyScalar(type==='plane'?5.5:4.8)
  velocity.y+=type==='plane'?.38:.31
  if(type==='bottle'){
   const aim=bin.clone().sub(origin)
   const distance=aim.length()
   const aligned=aim.normalize().dot(direction)
   if(distance<4.8&&aligned>.925){
    const target=bin.clone()
    target.x+=(Math.random()-.5)*.42
    target.z+=(Math.random()-.5)*.34
    velocity.copy(trajectory(origin,target,clamp(.48+distance*.065,.55,.84)))
   }
  }
  cast={type,progress:0,duration:type==='plane'?.34:.42,origin:actor.worldToLocal(room.localToWorld(origin.clone()))}
  release(type,origin,velocity,type==='bottle'?'bin':null)
 }
 function shotOffset(angle,distance){
  return V(sin(angle)*distance,0,cos(angle)*distance)
 }
 function startShot(type){
  if(!inClassroom()||shot||props.ball.moving||air||vy)return
  const style=techniques[type],start=actor.position.clone()
  const angle=atan2(start.x-hoop.x,start.z-hoop.z)
  const gap=Math.hypot(start.x-hoop.x,start.z-hoop.z)
  if(gap<.63){feedback('往后退一步再投篮');return}
  const launch=start.clone().add(shotOffset(angle,style.step))
  const landAt=launch.clone().add(shotOffset(angle,style.drift))
  for(let i=1;i<=8;i++){
   const point=start.clone().lerp(landAt,i/8)
   if(interiorHit(point.x,point.z)){feedback('身后有桌椅，换到空一点的位置');return}
  }
  if(held!=='ball')pick('ball')
  shot={style,start,launch,landAt,angle,gap,time:-style.prepare,facing:actor.rotation.y,view:yaw,released:false,
   gather:props.ball.object.position.clone().sub(start).applyAxisAngle(axis,-actor.rotation.y)}
  updateControls()
 }

 const smooth=t=>{const u=clamp(t,0,1);return u*u*(3-2*u)}
 function shotHeight(s){
  const u=clamp(s.time/s.style.time,0,1)
  return 4*u*(1-u)*s.style.rise
 }
 function animateShot(dt){
  const s=shot,style=s.style
  s.time+=dt
  const t=s.time,plant=smooth(1+t/style.prepare)
  const takeoff=clamp(t/style.time,0,1)
  actor.position.copy(t<0?s.start.clone().lerp(s.launch,plant):s.launch.clone().lerp(s.landAt,takeoff))
  actor.rotation.y=s.facing+atan2(sin(s.angle-s.facing),cos(s.angle-s.facing))*plant
  if(t<0)yaw=s.view+atan2(sin(s.angle-s.view),cos(s.angle-s.view))*plant
  moving=0
  if(t>=style.time){shot=null;updateControls()}
 }
 function pose(){
  if(!shot)return
  const s=shot,t=s.time,style=s.style,rise=shotHeight(s)
  const load=sin(pi*smooth(1+t/style.prepare))
  const recovery=clamp((t-.20)/(style.time-.20),0,1)
  const lift=smooth((t+.08)/.22)*(1-smooth((recovery-.42)/.58))
  const lean=style.drift>.4?.32:style.step?.12:.015
  body.position.y+=rise-.16*load
  studentChest.rotation.x+=lean*lift-.28*load
  studentHead.rotation.x-=lean*.44*lift
  for(const limb of legs){
   limb.thigh.rotation.x+=.47*load+(limb.t>0?.14:-.23)*lift
   limb.shin.rotation.x-=.81*load+.26*lift
  }
  const height=.901*humanScale+(.32+.41*lift)*body.scale.y-(studentVariants.profile==='girl'?.04*humanScale:0)
  const offset=V(.09*humanScale,height+rise-.16*load,-.45*humanScale)
  const gather=s.gather.clone().lerp(offset,smooth((1+t/style.prepare)*1.65))
  const origin=actor.position.clone().add(gather.applyAxisAngle(axis,actor.rotation.y))
  // Keep a moving hand target separate from the free ball after release.
  if(t>=.20)s.followThrough={origin,progress:recovery}
  if(s.released)return
  props.ball.object.position.copy(origin)
  if(t<.20)return
  const target=hoop.clone()
  const success=clamp(style.accuracy-.065*Math.max(0,s.gap-2.5),.20,.72)
  const phi=Math.random()*tau
  const spread=Math.random()<success?.036:.16+Math.random()*.32
  target.x+=spread*cos(phi)
  target.z+=spread*sin(phi)
  release('ball',origin,trajectory(origin,target,clamp(.65+s.gap*.051,.72,1.0)),'hoop')
  s.released=true
 }

 function deskCeiling(x,z,baseY,fromY){
  if(fromY<.785)return baseY
  for(const [cx,cz,,,,c,s] of classDesks){
   const dx=x-cx,dz=z-cz
   if(abs(dx*c-dz*s)<.309&&abs(dx*s+dz*c)<.234)return .785
  }
  return baseY
 }
 function physics(type,prop,dt){
  const p=prop.object.position,v=prop.velocity,r=prop.radius,oldY=p.y,oldZ=p.z
  const isPlane=type==='plane'
  v.y-=(isPlane?1.28:gravity)*dt
  if(isPlane){v.x*=Math.exp(-dt*.42);v.z*=Math.exp(-dt*.42)}
  p.addScaledVector(v,dt)
  const damp=type==='ball'?.72:.46
  for(const [axis,low,high] of [['x',-3.70+r,3.875-r],['z',-4.72+r,rear-r]]){
   if(p[axis]<low||p[axis]>high){p[axis]=clamp(p[axis],low,high);v[axis]*=-damp}
  }
  if(p.y>3.5-r){p.y=3.5-r;v.y=-abs(v.y)*damp}
  const backboard=hoop.z+.248-r
  if(type==='ball'&&oldZ<=backboard&&p.z>backboard&&abs(p.x-hoop.x)<.36+r&&
     p.y>=hoop.y-r&&p.y<=hoop.y+.48+r){
   p.z=backboard
   v.z=-abs(v.z)*damp
  }
  if(prop.attempt==='hoop'&&oldY>hoop.y&&p.y<=hoop.y&&v.y<0){
   const miss=Math.hypot(p.x-hoop.x,p.z-hoop.z)
   if(miss<rimRadius-r){feedback('命中');prop.attempt=null}
   else if(miss<rimRadius+r){
    v.y=abs(v.y)*.39
    v.x+=(p.x-hoop.x)*11;v.z+=(p.z-hoop.z)*11
    prop.attempt=null;feedback('弹框 · 未命中')
   }
  }
  const overBin=abs(p.x-bin.x)<.196&&abs(p.z-bin.z)<.145
  if(type==='bottle'&&prop.attempt==='bin'&&oldY>bin.y&&p.y<=bin.y&&v.y<0&&overBin){
   prop.attempt=null
   prop.caught=true
   v.x=v.z=0
   feedback('扔进垃圾桶了')
  }
  const base=classroomFloor(p.x,p.z)
  const floor=prop.caught?.105:deskCeiling(p.x,p.z,base,oldY-r)
  if(p.y<floor+r&&v.y<0){
   p.y=floor+r
   if(abs(v.y)>.57&&type==='ball')impactSound('ball')
   v.y=abs(v.y)>.5?-v.y*prop.bounce:0
   v.x*=isPlane?.38:.68;v.z*=isPlane?.38:.68
   if(prop.attempt){feedback(prop.attempt==='hoop'?'未命中':'没扔进垃圾桶');prop.attempt=null}
  }
  if(p.y<=floor+r+.006&&abs(v.y)<.1){
   v.x*=Math.exp(-dt*4.6);v.z*=Math.exp(-dt*4.6)
   if(v.lengthSq()<.011){
    prop.moving=false;v.set(0,0,0)
    if(type==='bottle'&&!prop.caught)prop.object.rotation.set(pi/2,0,0)
    updateControls()
    return
   }
  }
  if(isPlane&&v.lengthSq()>.1){
   prop.object.rotation.set(atan2(v.y,Math.hypot(v.x,v.z))+.04,atan2(-v.x,-v.z),.16*sin(uTime.value*14),'YXZ')
  }else{
   prop.object.rotation.x+=dt*(type==='bottle'?v.length()*4.8:v.z/r)
   prop.object.rotation.z-=dt*v.x/r
  }
 }
 function advance(dt){
  const active=!!inClassroom()
  if(active!==wasInClassroom){
   group.visible=active
   wasInClassroom=active
   if(!active)reset()
   updateControls(active)
  }
  if(!active)return
  if(cast){
   cast.progress+=dt/cast.duration
   if(cast.progress>=1)cast=null
  }
  if(shot)animateShot(dt)
  if(held&&!shot){
   const prop=props[held]
   prop.object.position.copy(hand())
   prop.object.rotation.set(-.06,yaw,0)
   prop.caught=false
  }
  const slices=max(1,Math.ceil(dt*120))
  for(const [type,prop] of Object.entries(props)){
   for(let i=0;i<slices&&prop.moving;i++)physics(type,prop,dt/slices)
  }
 }
 function reset(){
  held=shot=cast=null
  for(const prop of Object.values(props)){
   prop.moving=prop.caught=false
   prop.attempt=null
   prop.object.position.copy(prop.home)
   prop.object.rotation.set(0,0,0)
  }
  updateControls()
 }
 const commands={KeyL:toggleLights,KeyB:()=>pick('ball'),Digit4:()=>pick('plane'),Digit5:()=>pick('bottle'),
  KeyY:throwHeld,Digit6:()=>startShot('fade'),Digit7:()=>startShot('pull'),Digit8:()=>startShot('step')}
 window.__classroomActivities={
  get active(){return !!inClassroom()},
  get lightsOn(){return lightsOn},
  get busy(){return !!shot},
  get heldType(){return held},
  get heldObject(){return held?props[held].object:null},
  get followThrough(){return shot?.followThrough},
  get cast(){return cast},
  get eyeRise(){return shot?shotHeight(shot):0},
  advance,pose,reset,dropProp:drop,
  key(event){
   const command=commands[event.code]
   if(!command||!inClassroom()||event.target?.closest?.('input,textarea,select,[contenteditable]'))return false
   event.preventDefault()
   if(!event.repeat)command()
   return true
  },
  click(event){
   if(!inClassroom()||event.button!==0||document.pointerLockElement!==screen3||window.__rtBlockGameplay)return false
   const eye=cam.position.clone().divideScalar(siteScale),ray=switchPos.clone().sub(eye)
   if(ray.length()<1.75&&ray.normalize().dot(cam.getWorldDirection(V()))>.996){
    toggleLights()
    return true
   }
   if(held){throwHeld();return true}
   return false
  }
 }
})(); // end setupClassroomActivities
