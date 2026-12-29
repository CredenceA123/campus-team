// The classic edition alone installs this avatar. Student poses and seating
// remain in the shared action controller.
function setupClassicTeacher({button,in647,apply,finishPose,getPose}){
 const teacherScale=makeTeacher647.scale
 let teacher=false,casual=false
 const teacherButton=button('classTeacher','切换老师',()=>setTeacher(!teacher))
 const referenceButton=button('classTeacherPose','照片动作 · 抱臂',()=>{
  if(!teacher||!in647())return
  const current=getPose()
  if(current?.reference===1){finishPose();dirty=true;return}
  const reference=(current?.reference??4)-1
  if(apply({reference}))setOutfit(reference!==1)
 })
 const outfitButton=button('classTeacherOutfit','换休闲装',()=>setOutfit(!casual))
 function setOutfit(next){
  casual=next
  teacherRig?.expression(0,casual?1:.20)
  dirty=true
  for(const outfit of outfits){
   outfit.formal.visible=!casual
   outfit.casual.visible=casual
  }
  refreshButtons()
 }
 const person=new T.Group()
 person.name='647男老师 · 1.68米'
 person.visible=false;person.scale.setScalar(teacherScale)
 actor.add(person)
 let teacherRig,chest,head,teacherNear=[],outfits=[]
 function ensureTeacher(){
  if(teacherRig)return
  const portraitTexture=new T.TextureLoader().load('TEACHER_FACE_TEXTURE',()=>{dirty=true})
  portraitTexture.colorSpace=T.SRGBColorSpace
  portraitTexture.anisotropy=4
  ;({teacherRig,chest,head,teacherNear,outfits}=makeTeacher647(T,person,portraitTexture,texture))
 }

 let nextBlink=0,blinking=false
 function expression(now){
  const t=now-nextBlink
  if(t<0)return
  const amount=t<85?t/85:1-clamp((t-85)/126,0,1)
  if(t>=211)nextBlink=now+3400+1140*sin(now*.00107)
  if(amount||blinking){
   teacherRig.expression(amount*amount*(3-2*amount),casual?1:.20)
   blinking=amount>0
   dirty=true
  }
 }
 const jointNames=['thigh','shin','foot','arm','fore','wrist','fingers']
 function syncTeacher(){
  person.position.copy(body.position).multiplyScalar(teacherScale/humanScale)
  if(studentVariants.profile==='girl')person.position.y+=.04*teacherScale
  // Classroom jump height is a world distance, independent of the avatar.
  person.position.y+=(window.__classroomActivities?.eyeRise||0)*(1-teacherScale/humanScale)
  person.quaternion.copy(body.quaternion)
  chest.quaternion.copy(studentChest.quaternion)
  head.quaternion.copy(studentHead.quaternion)
  for(const [i,leg] of teacherRig.legNodes.entries()){
   for(const part of jointNames)leg[part].quaternion.copy(legs[i][part].quaternion)
  }
 }
 function refreshButtons(){
  teacherButton.hidden=!in647()
  outfitButton.hidden=referenceButton.hidden=!in647()||!teacher
  referenceButton.textContent=['照片动作 · 抱臂','恢复站立','照片动作 · 讲课','照片动作 · 插袋'][getPose()?.reference??0]
  teacherButton.textContent=teacher?'切回我的人物':'切换老师'
  teacherButton.setAttribute('aria-pressed',String(teacher))
  outfitButton.textContent=casual?'换教学装':'换休闲装'
 }
 function setTeacher(next){
  if(next&&!in647())return
  if(next){
   ensureTeacher()
   nextBlink=performance.now()+2670
   teacherRig.expression(0,casual?1:.20)
  }
  if(!next&&getPose()?.reference)finishPose()
  teacher=next
  person.visible=teacher
  refreshButtons()
  dirty=true
 }
 return {
  get rig(){return teacher?teacherRig:null},
  get eyeOffset(){
   return teacher?teacherRig.eyeHeight-1.63*humanScale+(studentVariants.profile==='girl'?.07*humanScale:0):0
  },
  refreshButtons,
  prepare(available){
   if(!available&&teacher)setTeacher(false)
   if(teacher&&mode!==2)expression(performance.now())
  },
  pose(){
   if(!teacher)return
   syncTeacher()
   const activity=window.__classroomActivities
   if(activity?.heldObject){
    const center=activity.heldObject.getWorldPosition(V())
    teacherRig.grip(activity.heldType,chest.worldToLocal(center))
   }else if(activity?.followThrough){
    const {origin,progress}=activity.followThrough
    teacherRig.grip('ball',chest.worldToLocal(room.localToWorld(origin.clone())),progress)
   }
  },
  visibility(firstPerson){
   person.visible=teacher
   if(!teacher)return
   if(!firstPerson&&!getPose()?.reference)teacherRig.drape()
   head.visible=!firstPerson
   for(const mesh of teacherNear)mesh.visible=!firstPerson
  }
 }
}
