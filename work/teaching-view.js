// A cutaway view uses the same meshes as the walkable campus.
const teachingView = document.getElementById('teachingView')
let teachingLevel = 0
function showTeachingLevel(level){
 teachingLevel=level
 land.traverse(mesh=>{
  if(mesh.name.startsWith(teachingExterior)){
   mesh.visible=level===0
   return
  }
  if(!mesh.name.startsWith(teachingPrefix))return
  const floor=mesh.name.split('/')[1]
  mesh.visible=level===0||Number(floor)===level||(level===2&&floor==='lowRoof')
 })
 dirty=true
}
function focusTeaching(level){
 cancelTour()
 showTeachingLevel(level)
 switchMode(0,false)
 target.set(-69,level?(level-1)*teachingFloorHeight+.7:5,-94)
 yaw=0; pitch=level?1.48:.76; dist=(level?200:202)*Math.max(1,1.28/cam.aspect)
 dirty=true
}
document.getElementById('teachingToggle').onclick=()=>{
 teachingView.hidden=!teachingView.hidden
 if(!teachingView.hidden)focusTeaching(teachingLevel)
}
teachingView.addEventListener('click',event=>{
 const button=event.target.closest('button')
 if(!button)return
 if(button.id==='teaching647'){
  go(outdoor.length)
 }else if(button.id==='teachingWalk'||button.id==='teachingEntry'){
  showTeachingLevel(0)
  resetMotion()
  inside=room.visible=false
  land.visible=world.visible=true
  const z=button.id==='teachingEntry'?-28.25:-67.5
  const x=button.id==='teachingEntry'?teachingEntranceX:teachingAisleX
  actor.position.set(x,walkY(x,z,0),z)
  yaw=0;pitch=.05
  switchMode(2,false)
  teachingView.hidden=true
 }
})

