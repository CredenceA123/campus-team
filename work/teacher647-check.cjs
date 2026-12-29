// Run with node work/teacher647-check.cjs. No renderer, photo files or DOM needed.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const T=require('./three.js')
const source=fs.readFileSync(path.join(__dirname,'teacher647.js'),'utf8')
const make=Function(source+'\nreturn makeTeacher647')()
const person=new T.Group()
person.scale.setScalar(make.scale)
const {teacherRig:rig,head,outfits}=make(T,person,new T.Texture(),()=>new T.Texture())
person.position.y=rig.restBodyY
const p=new T.Vector3()
function show(reference,casual){
 person.rotation.y=T.MathUtils.degToRad(rig.referencePose(reference))
 for(const outfit of outfits){
  outfit.formal.visible=!casual
  outfit.casual.visible=casual
 }
 rig.expression(0,casual?1:.2)
 person.updateMatrixWorld(true)
}
function bounds(){
 const box=new T.Box3()
 person.traverseVisible(m=>{
  if(!m.isMesh)return
  const {position}=m.geometry.attributes
  for(let i=0;i<position.count;i++){
   m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld)
   box.expandByPoint(p)
  }
 })
 return box
}
person.traverse(m=>{
 if(!m.isMesh)return
 const g=m.geometry
 for(const attr of [...Object.values(g.attributes),...(g.morphAttributes.position||[])]){
  assert(attr.array.every(Number.isFinite),m.name+' has a non-finite value')
 }
 if(g.index)assert(g.index.array.every(i=>i<g.attributes.position.count))
 if(!m.isSkinnedMesh)return
 const {skinWeight,skinIndex}=g.attributes
 assert(skinIndex.array.every(i=>i<m.skeleton.bones.length))
 for(let i=0;i<skinWeight.count;i++){
  const w=new T.Vector4().fromBufferAttribute(skinWeight,i)
  assert(Math.abs(w.manhattanLength()-1)<1e-5&&w.toArray().every(x=>x>=0),m.name+' invalid weights')
 }
})
for(const casual of [false,true]){
 show(0,casual)
 const box=bounds()
 assert(Math.abs(box.min.y)<.001,'soles above or below the floor')
 assert(Math.abs(box.max.y-box.min.y-1.68)<.001,'standing height changed')
 assert(rig.eyeHeight>1.54&&rig.eyeHeight<1.59)
}
const face=head.getObjectByName('面部 · 眼眶、鼻翼、唇峰和下颌')
const rightEye=head.getObjectByName('右眼 · 角膜和虹膜')
const paper=person.getObjectByName('讲课 · 卷起的讲义')
rig.expression(1,0)
assert.equal(rightEye.visible,false)
assert.deepEqual(face.morphTargetInfluences,[1,0])
for(const photo of [1,2,3]){
 show(photo,photo!==1)
 assert.equal(paper.visible,photo===1)
 assert(rightEye.visible)
 for(const l of rig.legNodes){
  const wrist=l.wrist.getWorldPosition(new T.Vector3())
  const elbow=l.fore.getWorldPosition(new T.Vector3())
  assert(Math.abs(wrist.distanceTo(elbow)-.274*make.scale)<1e-6)
 }
}
const wrists=rig.legNodes.map(l=>rig.chestNode.worldToLocal(l.wrist.getWorldPosition(new T.Vector3())))
assert(wrists[0].x>0&&wrists[1].x<0,'arms should cross')
assert(wrists[0].z<wrists[1].z-.055,'the forearms should not overlap')
rig.clearReference()
assert(!paper.visible)

// Horizontal cuts of the third reference at 6x magnification. Project the
// posed triangles, including skinning and morphs. These samples measure
// consistency with the fit, not independently measured anatomy.
const left=[[94,388],[119,303],[165,211],[248,126],[336,82],[422,61],[480,56],[553,58],[646,90],[726,133],[799,162],[865,208],[925,266]]
const right=[[85,739],[113,797],[165,834],[194,830],[244,842],[285,877],[328,909],[389,947],[435,957],[475,979],[502,994],[533,974],[551,982],[585,1014],[623,1053],[645,1058],[669,1055],[706,1042],[750,1045],[790,1062],[809,1060],[837,1050],[865,1053],[899,1045],[925,1042],[956,1046],[988,1048],[1019,1035],[1043,1002],[1087,921],[1116,860]]
const cuts=[left,right].flatMap((points,side)=>points.map(([y,x])=>({
 y,x,side,edge:side?-Infinity:Infinity
}))).sort((a,b)=>a.y-b.y)
const center=head.localToWorld(new T.Vector3(0,.042,0))
head.traverseVisible(m=>{
 if(!m.isMesh)return
 const g=m.geometry,screen=[]
 for(let i=0;i<g.attributes.position.count;i++){
  m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld).sub(center).divideScalar(.001*person.scale.y)
  const k=4.45/(1+p.z/3300)
  screen.push({x:595.64-k*p.x,y:688.52-k*p.y})
 }
 const indices=g.index.array
 for(let i=0;i<indices.length;i+=3){
  for(let j=0;j<3;j++){
   const a=screen[indices[i+j]],b=screen[indices[i+(j+1)%3]]
   if(a.y===b.y)continue
   for(const cut of cuts){
    if(cut.y>Math.max(a.y,b.y))break
    if(cut.y<Math.min(a.y,b.y))continue
    const x=a.x+(b.x-a.x)*(cut.y-a.y)/(b.y-a.y)
    cut.edge=cut.side?Math.max(cut.edge,x):Math.min(cut.edge,x)
   }
  }
 }
})
for(const side of [0,1]){
 const errors=cuts.filter(c=>c.side===side).map(c=>Math.abs(c.edge-c.x)/6)
 const mean=errors.reduce((a,b)=>a+b,0)/errors.length
 console.log(side?'Face':'Hair',errors.length,'samples, mean horizontal deviation',mean.toFixed(2),'px')
 assert(mean<1.6&&Math.max(...errors)<7,'reference silhouette changed')
}
// Check the same local targets used for the classroom props. Hands should
// reach the sides of the ball, and relax after the follow-through.
show(0,true)
const centerBall=new T.Vector3(.07,.30,-.45)
const rightHand=rig.legNodes.find(l=>l.t>0)
for(const type of ['plane','bottle','ball']){
 rig.grip(type,centerBall)
 person.updateMatrixWorld(true)
 for(const l of rig.legNodes){
  if(type!=='ball'&&l.t<0)continue
  const palm=l.wrist.localToWorld(new T.Vector3(0,-.08,-.02))
  const distance=rig.chestNode.worldToLocal(palm).distanceTo(centerBall)
  if(type==='ball')assert(distance>.105&&distance<.16,'basketball grip changed')
  else assert(distance<.08,type+' out of reach')
 }
}
rig.grip('ball',centerBall,1)
assert(rightHand.wrist.quaternion.angleTo(new T.Quaternion())<1e-6)
assert(Math.abs(rightHand.fore.rotation.x-.175)<1e-6)
console.log('647 model checks passed')
