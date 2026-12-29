// Run node work/teacher647-export.cjs from the checkout containing the game.
// Reuse the same offline three.js, GLTFExporter and validator as the campus export.
const fs = require('node:fs')
const path = require('node:path')
const {chromium} = require('playwright-core')
const validator = require('./validator.cjs')
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8')
const dir = path.resolve(__dirname,'../outputs')

async function buildModel({image,casual}){
 const T=window.THREE
 const texture=(w,h,paint)=>{
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  paint(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
 }
 const atlas=await new T.TextureLoader().loadAsync(image)
 atlas.colorSpace=T.SRGBColorSpace
 const scene=new T.Scene(),person=new T.Group()
 person.scale.setScalar(makeTeacher647.scale)
 const {teacherRig:rig,head,chest,outfits}=makeTeacher647(T,person,atlas,texture)
 person.position.y=rig.restBodyY
 for(const o of outfits){
  o.formal.visible=!casual
  o.casual.visible=casual
 }
 const joints=[person,chest,head]
 person.name='Hips'
 chest.name='Spine'
 head.name='Head'
 for(const l of rig.legNodes){
  for(const [key,label] of Object.entries({
   thigh:'UpperLeg',shin:'LowerLeg',foot:'Foot',arm:'UpperArm',fore:'ForeArm',wrist:'Hand',fingers:'Fingers'
  })){
   l[key].name=(l.t>0?'Right':'Left')+label
   joints.push(l[key])
  }
 }
 person.updateMatrixWorld(true)
 // The game has small local skeletons, including head geometry in millimetres.
 // Move every rest mesh into a single metre-based space before posing it.
 const skeleton=new T.Skeleton(joints)
 const rest=new Map()
 person.traverse(node=>rest.set(node,node.matrixWorld.clone()))
 rig.referencePose(casual?3:1)
 rig.expression(0,casual?1:.2)
 person.updateMatrixWorld(true)
 const paper=person.getObjectByName('讲课 · 卷起的讲义')
 const hand=rig.legNodes.find(l=>l.t>0).wrist
 const materials=new Map()
 const a=new T.Vector3(),b=new T.Vector3()
 let maxError=0
 person.traverseVisible(src=>{
  if(!src.isMesh)return
  const g=src.geometry.clone()
  let joint=src.parent,bind=rest.get(src)
  while(!joints.includes(joint))joint=joint.parent
  if(src===paper||src.parent===paper){
   joint=hand
   bind=rest.get(hand).clone().multiply(hand.matrixWorld.clone().invert()).multiply(src.matrixWorld)
  }
  g.applyMatrix4(bind)
  const linear=new T.Matrix3().setFromMatrix4(bind)
  for(const delta of g.morphAttributes.position||[]){
   if(!g.morphTargetsRelative)throw Error('Expected relative morph deltas')
   for(let i=0;i<delta.count;i++){
    a.fromBufferAttribute(delta,i).applyMatrix3(linear)
    delta.setXYZ(i,a.x,a.y,a.z)
   }
  }
  const {position,color,normal,skinIndex,skinWeight}=g.attributes
  const index=new Uint16Array(position.count*4),weight=new Float32Array(index.length)
  const remap=src.isSkinnedMesh?src.skeleton.bones.map(node=>joints.indexOf(node)):[joints.indexOf(joint)]
  if(remap.includes(-1))throw Error('Missing joint for '+src.name)
  for(let i=0;i<position.count;i++){
   for(let j=i*4;j<i*4+4;j++){
    weight[j]=skinWeight?skinWeight.array[j]:Number(j%4===0)
    if(weight[j])index[j]=remap[skinIndex?skinIndex.array[j]:0]
   }
   a.fromBufferAttribute(normal,i).normalize()
   if(!a.lengthSq())a.set(0,1,0)
   normal.setXYZ(i,a.x,a.y,a.z)
  }
  g.setAttribute('skinIndex',new T.BufferAttribute(index,4))
  g.setAttribute('skinWeight',new T.BufferAttribute(weight,4))
  const material=src.material
  if(!materials.has(material)){
   const copy=material.clone()
   if(material.vertexColors)copy.color.setHex(0xffffff)
   materials.set(material,copy)
  }
  if(!material.map)g.deleteAttribute('uv')
  if(!material.vertexColors)g.deleteAttribute('color')
  else{
   const {r,g:green,b:blue}=material.color
   for(let i=0;i<color.count;i++){
    a.fromBufferAttribute(color,i)
    a.set(a.x*r,a.y*green,a.z*blue).clampScalar(0,1)
    color.setXYZ(i,a.x,a.y,a.z)
   }
  }
  const target=new T.SkinnedMesh(g,materials.get(material))
  target.name=src.name||joint.name+' detail '+scene.children.length
  target.bind(skeleton,new T.Matrix4())
  if(src.morphTargetInfluences){
   target.morphTargetInfluences=src.morphTargetInfluences.slice()
   target.morphTargetDictionary=src.name.startsWith('面部')?{Blink:0,MouthClosed:1}:
    src.morphTargetInfluences.length===1?{Blink:0}:{LeftHem:0,RightHem:1}
  }
  for(let i=0;i<position.count;i++){
   src.getVertexPosition(i,a).applyMatrix4(src.matrixWorld)
   target.getVertexPosition(i,b)
   maxError=Math.max(maxError,a.distanceTo(b))
  }
  scene.add(target)
 })
 if(!(maxError<.00001))throw Error('Changed posed geometry by '+maxError+' m')
 for(const j of joints)for(const c of [...j.children])if(!joints.includes(c))c.removeFromParent()
 scene.add(person)
 scene.updateMatrixWorld(true)
 const exporter=new window.Export()
 // Each mesh uses the same identity bind matrix and the same skeleton.
 // Write one skin so importers expose one editable armature.
 exporter.register(writer=>({
  writeNode(node,def){
   if(!node.isSkinnedMesh||writer.skins.length<2)return
   writer.skins.pop()
   def.skin=0
  }
 }))
 const buffer=await exporter.parseAsync(scene,{binary:true,trs:true})
 const bytes=new Uint8Array(buffer)
 let binary=''
 for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768))
 return {data:btoa(binary),maxError}
}

async function run(){
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true})
 try{
  fs.mkdirSync(dir,{recursive:true})
  const page=await browser.newPage()
  await page.addScriptTag({content:read('three.js')})
  await page.addScriptTag({content:read('teacher647.js')})
  await page.addScriptTag({content:read('export.js')
   .replace('import {','const {').replace("} from 'three';","} = THREE;")
   .replace(/import .*decompress.*;/,'')
   .replace('export { GLTFExporter };','window.Export=GLTFExporter;')})
  const image='data:image/jpeg;base64,'+fs.readFileSync(path.join(__dirname,'teacher647.jpg')).toString('base64')
  for(const casual of [false,true]){
   const {data,maxError}=await page.evaluate(buildModel,{image,casual})
   const bytes=Buffer.from(data,'base64')
   const model=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
   if(model.skins?.length!==1||model.nodes.some(n=>n.mesh!==undefined&&n.skin!==0))
    throw Error('All meshes must share a single skin')
   const {issues}=await validator.validateBytes(new Uint8Array(bytes),{maxIssues:20})
   const file='647老师·'+(casual?'短袖':'西装')+'.glb'
   console.log(file,{joints:model.skins[0].joints.length,meshes:model.meshes.length,maxError,
    errors:issues.numErrors,warnings:issues.numWarnings})
   if(issues.numErrors||issues.numWarnings)console.warn(issues.messages.slice(0,4))
   if(issues.numErrors)throw Error('Invalid glTF')
   fs.writeFileSync(path.join(dir,file),bytes)
  }
 }finally{await browser.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1})
