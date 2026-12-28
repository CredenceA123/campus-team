;(function setupCampusCharacterActions() {
 const gameRig={bodyNode:body,chestNode:studentChest,headNode:studentHead,legNodes:legs,restBodyY:.901*humanScale}
 const studio=()=>window.__jxyzCharacterStudio
 const teacherScale=1.68/(.901+.546+.265)
 const onFoot=()=>mode&&!riding&&!flying
 const in647=()=>inside&&roomName==='教室'&&onFoot()
 const button=(id,label,action)=>{
  const node=document.createElement('button')
  node.id=id;node.textContent=label;node.hidden=true
  node.onclick=()=>{node.blur();action()}
  $('actions').prepend(node)
  return node
 }
 const teacherButton=button('classTeacher','切换老师',()=>setTeacher(!teacher))
 const outfitButton=button('classTeacherOutfit','换休闲装',()=>{
  casual=!casual
  for(const outfit of outfits){
   outfit.formal.visible=!casual
   outfit.casual.visible=casual
  }
  refreshButtons()
 })
 const seatButton=button('classSeat','坐下 · Z',toggleSeat)
 const feedback=text=>rtToast(text,1800)

 const person=new T.Group()
 person.name='647男老师 · 1.68米'
 person.visible=false;person.scale.setScalar(teacherScale)
 actor.add(person)
 const joint=(parent,x,y,z)=>{
  const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node
 }
 const chest=joint(person,0,0,0),head=joint(chest,0,.546,-.013)
 const teacherRig={bodyNode:person,chestNode:chest,headNode:head,legNodes:[],restBodyY:.901*teacherScale}
 const teacherNear=[]
 const outfits=[]
 const mat=(color,roughness=.83)=>new T.MeshStandardMaterial({color,roughness})
 const skin=mat(0xc09577),earShade=mat(0xa97463)
 const hair=mat(0x191718,.86),hairGlint=mat(0x211e1e)
 const portraitReady={value:0}
 const portraitTexture=new T.TextureLoader().load('TEACHER_FACE_TEXTURE',()=>{
  portraitReady.value=1
  dirty=true
 })
 portraitTexture.colorSpace=T.SRGBColorSpace
 portraitTexture.anisotropy=4
 const face=skin.clone()
 face.customProgramCacheKey=()=> '647-teacher-portrait'
 face.onBeforeCompile=shader=>{
  shader.uniforms.teacherPortrait={value:portraitTexture}
  shader.uniforms.portraitReady=portraitReady
  shader.vertexShader='varying vec3 teacherHeadPoint;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n teacherHeadPoint=position;')
  shader.fragmentShader=`varying vec3 teacherHeadPoint;
   uniform sampler2D teacherPortrait;
   uniform float portraitReady;
  `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec3 p=teacherHeadPoint;
   float y=clamp((p.y+.030)/.300,.005,.995);
   float frontU=clamp((p.x+.118)/.236,.008,.992)*.5;
   float sideU=.5+.5*clamp((p.z+.135)/.248,.008,.992);
   float direction=(.012-p.z)/max(.035,length(vec2(p.x,p.z-.012)));
   vec3 portrait=mix(texture2D(teacherPortrait,vec2(sideU,y)).rgb,
    texture2D(teacherPortrait,vec2(frontU,y)).rgb,smoothstep(.44,.94,direction));
   diffuseColor.rgb=mix(diffuseColor.rgb,portrait,portraitReady*smoothstep(-.30,.33,direction));
  `)
 }
 const formal=mat(0x696867),shirt=mat(0x201e20),whiteShirt=mat(0xe3e9eb),trousers=mat(0x24262a),shoe=mat(0x232426,.62)
 const weave=texture(96,96,g=>{
  g.fillStyle='#bbb9b6';g.fillRect(0,0,96,96)
  for(let i=0;i<96;i+=4){
   g.fillStyle='#a5a4a1';g.fillRect(i,0,1,96)
   g.fillStyle='#cccac7';g.fillRect(0,i,96,1)
  }
 })
 weave.repeat.set(9,5)
 formal.map=weave
 const sp=new T.SphereGeometry(1,24,18)
 function ellipsoid(node,material,x,y,z,w,h,d,rotation=0){
  const mesh=new T.Mesh(sp,material)
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.z=rotation
  node.add(mesh);mesh.castShadow=true;mesh.receiveShadow=true
  return mesh
 }
 function surface(node,material,rows,n=40,profile=null){
  const xyz=[],uv=[],indices=[]
  for(let r=0;r<rows.length;r++){
   const [y,rx,rz,z=0,power=1]=rows[r]
   for(let i=0;i<=n;i++){
    const a=i*tau/n,x=sin(a),v=cos(a)
    const px=rx*Math.sign(x)*abs(x)**power,py=typeof y==='function'?y(a):y
    const depth=z-rz*Math.sign(v)*abs(v)**power
    xyz.push(px,py,profile?profile(px,py,depth,v):depth)
    uv.push(i/n,r/(rows.length-1))
    if(r&&i){
     const k=r*(n+1)+i
     indices.push(k-n-2,k,k-n-1,k-n-2,k-1,k)
    }
   }
  }
  return shape(node,material,xyz,indices,uv)
 }
 function shape(node,material,xyz,index,uv){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  if(index)g.setIndex(index)
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,material)
  mesh.castShadow=mesh.receiveShadow=true
  node.add(mesh)
  return mesh
 }
 function ribbon(node,material,points,radius=.0025){
  const g=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),12,radius,5,false)
  const mesh=new T.Mesh(g,material)
  node.add(mesh)
  return mesh
 }
 function outfitsAt(node){
  const formal=joint(node,0,0,0),casual=joint(node,0,0,0)
  casual.visible=false;outfits.push({formal,casual})
  return [formal,casual]
 }

 const contour=(x,y,z,front)=>{
  if(front<.65)return z
  const bump=(bx,by,wx,wy)=>Math.exp(-(((x-bx)/wx)**2+((y-by)/wy)**2))
  return z-.032*bump(0,.103,.020,.023)-.012*bump(0,.139,.014,.038)
   -.010*bump(0,.064,.037,.014)+.007*(bump(.038,.151,.021,.018)+bump(-.038,.151,.021,.018))
 }
 const faceRows=[
  [-.026,.045,.047,.014],[-.010,.048,.055,.012],[.006,.057,.070,.010,.84],
  [.024,.069,.076,.007,.79],[.042,.076,.080,.009,.80],[.059,.081,.084,.009,.82],
  [.074,.084,.085,.011,.85],[.087,.086,.087,.012,.86],[.100,.087,.090,.012,.88],
  [.112,.088,.090,.012,.90],[.126,.087,.091,.012,.91],[.141,.089,.091,.012,.94],
  [.154,.091,.093,.013],[.167,.093,.093,.012],[.184,.095,.090,.012],
  [.202,.094,.090,.010],[.221,.089,.086,.010],[.242,.069,.070,.011],[.254,.043,.046,.012],[.259,.002,.002,.012]
 ]
 surface(head,face,faceRows,72,contour)
 const hairPoints=[],hairTriangles=[],sections=64,scalpRows=16
 for(let row=0;row<=scalpRows;row++)for(let i=0;i<=sections;i++){
  const a=i*tau/sections,front=max(0,cos(a)),t=row/scalpRows
  const edge=.104+.101*front+.018*sin(a)*front
  const y=edge+(.265-edge)*t
  const sample=min(y-.003,.259)
  const upper=faceRows.findIndex(point=>point[0]>=sample)
  const p=faceRows[upper-1],q=faceRows[upper]
  const f=(sample-p[0])/(q[0]-p[0])
  const volume=(.0060+.0025*sin(pi*t))*(1-t*t)
  const rx=p[1]+(q[1]-p[1])*f+volume,rz=p[2]+(q[2]-p[2])*f+volume
  const center=p[3]+(q[3]-p[3])*f
  hairPoints.push(rx*sin(a),y,center-rz*cos(a))
  if(row&&i){
   const k=row*(sections+1)+i
   hairTriangles.push(k-sections-2,k,k-sections-1,k-sections-2,k-1,k)
  }
 }
 shape(head,hair,hairPoints,hairTriangles)
 for(let i=0;i<10;i++){
  const x=(i-4.5)*.014
  ribbon(head,hairGlint,[[x,.206+.56*x,-.082],[x+.010,.233+.30*x,-.059],
   [x+.026,.251+.12*x,-.025],[x+.034,.252-.17*x,.020]],.0013)
 }
 for(const side of [-1,1]){
  ellipsoid(head,skin,side*.087,.088,.002,.013,.030,.016,side*.12)
  ellipsoid(head,earShade,side*.093,.091,-.008,.006,.017,.004,side*.14)
 }
 ellipsoid(chest,skin,0,.522,.002,.053,.059,.044)
 ellipsoid(person,trousers,0,-.035,.002,.151,.104,.102)
 surface(person,trousers,[[-.099,.15,.084],[-.067,.174,.091],[.027,.177,.105],[.074,.139,.090]])
 const [jacket,tee]=outfitsAt(chest)
 const torso=[[-.049,.149,.096],[-.013,.164,.107],[.142,.173,.107],[.318,.196,.108],
  [.421,.219,.096],[.448,.177,.081],[.464,.115,.069],[.482,.053,.049]]
 const casualTorso=torso.map(([y,x,z])=>[max(y,-.010),x*.967,z*.947])
 teacherNear.push(surface(jacket,formal,torso),surface(tee,whiteShirt,casualTorso))
 shirt.side=T.DoubleSide
 teacherNear.push(shape(jacket,shirt,[-.070,.457,-.061,.070,.457,-.061,.101,.27,-.102,.027,.09,-.106,-.027,.09,-.106,-.101,.27,-.102],
  [0,5,4,0,4,1,1,4,3,1,3,2]))
 const lapel=mat(0x5b5a59);lapel.side=T.DoubleSide
 for(const side of [-1,1]){
  teacherNear.push(shape(jacket,lapel,[side*.069,.46,-.073,side*.130,.42,-.087,side*.096,.358,-.110,
   side*.134,.335,-.111,side*.018,.107,-.113], [0,1,2,0,2,4,2,3,4]))
  teacherNear.push(ribbon(jacket,lapel,[[side*.105,.146,-.090],[side*.145,.139,-.069]],.003))
 }
 teacherNear.push(ribbon(tee,whiteShirt,[[-.066,.469,-.041],[-.038,.449,-.060],[0,.440,-.067],[.038,.449,-.060],[.066,.469,-.041]],.005))
 teacherNear.push(ellipsoid(tee,trousers,-.109,.344,-.100,.017,.011,.003))
 for(const y of [.053,.125])teacherNear.push(ellipsoid(jacket,shirt,.014,y,-.108,.0064,.0064,.0032))

 for(const t of [-1,1]){
  const thigh=joint(person,t*.094,0,0),shin=joint(thigh,0,-.428,0),foot=joint(shin,0,-.397,0)
  const arm=joint(chest,t*.204,.434,0),fore=joint(arm,0,-.303,0),wrist=joint(fore,0,-.274,0),fingers=joint(wrist,0,-.07,-.006)
  teacherRig.legNodes.push({t,thigh,shin,foot,arm,fore,wrist,fingers})
  surface(thigh,trousers,[[-.457,.054,.053],[-.423,.067,.072],[-.24,.077,.084],[-.074,.093,.103],[.017,.089,.101]])
  surface(shin,trousers,[[-.374,.050,.059],[-.308,.056,.063],[-.141,.065,.074],[.022,.066,.071]])
  surface(foot,shoe,[[-.080,.056,.125,-.059],[-.061,.060,.133,-.059],[-.036,.057,.131,-.059],[.017,.053,.088,-.019],[.046,.040,.057,-.003]])
  const [coat,sleeve]=outfitsAt(arm)
  teacherNear.push(surface(coat,formal,[[-.328,.048,.052],[-.221,.051,.057],[-.071,.061,.069],[.005,.047,.060],[.030,.026,.033]]))
  teacherNear.push(surface(sleeve,whiteShirt,[[-.148,.055,.060],[-.127,.057,.063],[-.041,.063,.067],[.010,.049,.056],[.029,.016,.020]]))
  teacherNear.push(surface(sleeve,skin,[[-.328,.043,.045],[-.166,.047,.052],[-.134,.054,.058]]))
  const [cuff,bare]=outfitsAt(fore)
  surface(cuff,formal,[[-.267,.036,.038],[-.245,.040,.043],[-.123,.046,.045],[.006,.047,.048]])
  surface(bare,skin,[[-.276,.025,.030],[-.133,.035,.039],[.012,.045,.045]])
  ellipsoid(wrist,skin,0,-.041,-.001,.034,.057,.019)
  for(let f=0;f<4;f++)ellipsoid(fingers,skin,t*(f-1.5)*.011,-.028+abs(f-1)*.004,-.007,.0064,.031,.010)
  ellipsoid(wrist,skin,-t*.027,-.039,-.013,.010,.027,.011,-t*.35)
  if(t<0){
   ellipsoid(bare,shirt,0,-.250,0,.034,.015,.034)
   ellipsoid(bare,shoe,0,-.247,-.031,.022,.022,.008)
  }
 }

 let teacher=false,casual=false,current=null,seated=null,lastIn647=false,cameraOffset=0
 const mapBall=basketball.copyBall()
 mapBall.visible=false;mapBall.name='地图动作 · 持球'
 actor.add(mapBall)
 const jointNames=['thigh','shin','foot','arm','fore','wrist','fingers']
 function activeRig(){return teacher?teacherRig:gameRig}
 function syncTeacher(){
  person.position.copy(body.position).multiplyScalar(teacherScale/humanScale)
  if(studentVariants.profile==='girl')person.position.y+=.04*teacherScale
  person.quaternion.copy(body.quaternion)
  chest.quaternion.copy(studentChest.quaternion)
  head.quaternion.copy(studentHead.quaternion)
  for(const [i,leg] of teacherRig.legNodes.entries()){
   for(const part of jointNames)leg[part].quaternion.copy(legs[i][part].quaternion)
  }
 }
 function refreshButtons(){
  teacherButton.hidden=seatButton.hidden=!in647()
  outfitButton.hidden=!in647()||!teacher
  teacherButton.textContent=teacher?'切回我的人物':'切换老师'
  teacherButton.setAttribute('aria-pressed',String(teacher))
  outfitButton.textContent=casual?'换教学装':'换休闲装'
  seatButton.textContent=seated?'起身 · Z':'坐下 · Z'
 }
 function setTeacher(next){
  if(next&&!in647())return
  teacher=next
  person.visible=teacher
  refreshButtons()
  dirty=true
 }
 function finishPose(restore=true){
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
  get teacher(){return teacher},
  get eyeOffset(){return cameraOffset+(teacher?1.52-1.63*humanScale:0)},
  get posing(){return !!current},
  apply,
  releasePose(){if(current)finishPose()},
  reset(){finishPose(false);if(!in647()&&teacher)setTeacher(false)},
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
   if(!available&&teacher)setTeacher(false)
   if(current&&(!onFoot()||air||vy||basketball.busy||window.__classroomActivities?.busy||
      Math.hypot(dx,dz)>.07))finishPose(onFoot())
  },
  pose(){
   if(teacher)syncTeacher()
   cameraOffset=0
   if(!current)return
   const rig=activeRig()
   actor.rotation.y=current.angle
   studio()?.applyMapPose(rig,current.pose)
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
  visibility(firstPerson){
   person.visible=teacher
   head.visible=!firstPerson
   for(const mesh of teacherNear)mesh.visible=!firstPerson
  }
 }
})(); // end setupCampusCharacterActions
