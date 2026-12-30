// Built into both student models, including the character editor's cloned joints.
// The palm and knuckles share the student's skin material and wrist pivots.
function buildStudentHand({wrist,fingers,t,skin,oval,shell}){
 shell(wrist,skin,[[-.094,.003,.018],[-.086,.015,.035],[-.065,.020,.041],
  [-.038,.022,.039],[-.013,.023,.032],[.01,.024,.029],[.027,.021,.026]],20)
 oval(wrist,skin,0,-.003,0,.024,.026,.029)
 oval(wrist,skin,-t*.014,-.042,-.032,.014,.032,.017,.41)
 oval(wrist,skin,-t*.022,-.071,-.045,.011,.022,.011,.18,0,-t*.23)
 for(let j=0;j<4;j++){
  const len=[.066,.074,.069,.055][j],z=(j-1.5)*.019
  // Distal taper, two knuckles and a gradual inward curl.
  const rows=[[-1,.0002],[-.96,.006],[-.87,.0076],[-.7,.0074],[-.63,.0082],
   [-.51,.0078],[-.40,.009],[-.28,.0086],[-.12,.009],[.07,.010]]
  shell(fingers,skin,rows.map(([u,r])=>[len*u,r,r*1.045,z*(1-.06*u),0,
   -t*(.016*u*u-.004*u)]),12)
  oval(wrist,skin,t*.013,-.071,z,.0068,.011,.0085)
 }
}

// Relative deltas leave the original uniform colours, zip and side stripes
// intact. The editor clones these buffers when it changes body proportions.
function studentCloth(g,joint){
 const upper=legs.find(l=>l.arm===joint)
 const thigh=legs.find(l=>l.thigh===joint)
 if(!upper&&!thigh&&joint!==studentChest)return
 const p=g.attributes.position
 const fade=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)}
 g.morphTargetsRelative=true
 g.morphAttributes.position=(upper||thigh?[upper||thigh]:legs).map(l=>{
  const delta=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   if(upper||thigh){
    const h=y+(upper?.303:.428)
    const bend=fade((.112-h)/.10)*fade((h+.052)/.042)
    const inner=fade((.064+(upper?-z:z))/.128)
    const fold=bend*(.026+.056*inner)*sin(143*h+x*24)
    delta[i*3]=x*fold
    delta[i*3+1]=.013*inner*bend
    delta[i*3+2]=z*fold
   }else{
    const w=fade((.15-y)/.17)*fade((.085-z)/.16)*fade(.5+l.t*x/.086)
    delta[i*3+1]=.097*w
    delta[i*3+2]=-.049*w
   }
  }
  return new T.BufferAttribute(delta,3)
 })
}
function linkStudentCloth(){
 const meshOf=node=>node.children.find(m=>m.isMesh&&m.morphTargetInfluences)
 const jacket=meshOf(studentChest)
 const identity=new T.Quaternion()
 const parts=legs.map(l=>({l,sleeve:meshOf(l.arm),trousers:meshOf(l.thigh)}))
 return ()=>{
  for(const [i,{l,sleeve,trousers}] of parts.entries()){
   if(sleeve)sleeve.morphTargetInfluences[0]=clamp(l.fore.quaternion.angleTo(identity)/1.8,0,1)
   if(trousers)trousers.morphTargetInfluences[0]=clamp(-l.shin.rotation.x/1.6,0,1)
   if(jacket)jacket.morphTargetInfluences[i]=clamp((l.thigh.rotation.x-studentChest.rotation.x-.16)/1.26,0,1)
  }
 }
}

// Use the live shoulder and limb lengths so a customised body reaches the
// same point. All targets are relative to the chest, including during jumps.
function createStudentMotion(){
 const smooth=(a,b,x)=>{const f=clamp((x-a)/(b-a),0,1);return f*f*(3-2*f)}
 function basis(direction,guide){
  const y=direction.clone().normalize().negate()
  const z=guide.clone().cross(y)
  if(z.lengthSq()<1e-8)z.set(0,abs(y.y)<.9?1:0,abs(y.y)<.9?0:1).cross(y)
  z.normalize()
  const x=y.clone().cross(z)
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
 }
 function reach(l,end,pole,direction,guide){
  const {arm,fore,wrist}=l
  const delta=end.clone().sub(arm.position)
  const a=fore.position.length(),b=wrist.position.length()
  const length=clamp(delta.length(),abs(a-b)+.0001,a+b-.0001)
  const unit=delta.lengthSq()>1e-9?delta.normalize():V(0,-1,0)
  const along=(length*length+a*a-b*b)/(2*length)
  const bend=pole.clone().sub(arm.position)
  bend.addScaledVector(unit,-bend.dot(unit))
  if(bend.lengthSq()<1e-8)bend.crossVectors(unit,abs(unit.x)<.9?V(1,0,0):V(0,1,0))
  const upper=unit.clone().multiplyScalar(along).addScaledVector(bend.normalize(),Math.sqrt(max(0,a*a-along*along)))
  const lower=unit.multiplyScalar(length).sub(upper)
  const q1=basis(upper,V(1,0,0)),q2=basis(lower,guide),q3=basis(direction,guide)
  arm.quaternion.copy(q1)
  fore.quaternion.copy(q1).invert().multiply(q2)
  wrist.quaternion.copy(q2).invert().multiply(q3)
 }
 function grip(type,center,follow=0){
  const both=type==='ball',plane=type==='plane'
  const above=smooth(.38,.72,center.y)
  const push=smooth(0,.40,follow),snap=smooth(.10,.50,follow)
  const settle=smooth(.40,1,follow)
  for(const l of legs){
   const {t,fingers}=l
   if(!both&&t<0)continue
   const target=center.clone()
   const rest=settle?[l.arm,l.fore,l.wrist,l.fingers].map(node=>node.quaternion.clone()):null
   if(both){
    // The classroom ball has a fixed world radius, even on smaller avatars.
    const scale=body.scale.x*studentChest.scale.x
    target.add(V(t*.129/scale,-.024-.071*above,.071-.033*above))
    target.lerp(t>0?V(.115,.897,-.308):V(-.195,.792,-.329),push)
    const direction=V(-t*.095,.24+above,-1+.58*above)
    direction.lerp(t>0?V(-.10,.88-1.48*snap,-.91):V(-.34,.76,-.74),push)
    reach(l,target,V(t*.35,.073,-.117),direction,V(1,0,t*.07))
    fingers.rotation.z=-t*(.24-.17*push)
   }else{
    target.add(plane?V(.016,-.038,.10):V(.056,-.008,.067))
    target.lerp(V(.16,plane?.48:.58,-.54),push)
    reach(l,target,V(.35,.075,-.103),V(-.1,.08-.63*snap,-1),V(1,plane?-.26:.04,.07))
    fingers.rotation.z=(plane?-.61:-1.26)*(1-push)
   }
   if(rest)[l.arm,l.fore,l.wrist,l.fingers].forEach((node,i)=>node.quaternion.slerp(rest[i],settle))
  }
 }
 function posture(id){
  const folded=id==='fold',pockets=id==='pockets'
  body.rotation.set(0,0,0)
  body.position.set(0,.901*humanScale,0)
  studentChest.rotation.set(folded?.087:pockets?.035:-.13,0,folded?-.052:pockets?-.025:.041)
  studentHead.rotation.set(folded?.024:pockets?-.11:.09,folded?.49:pockets?-.39:-.16,0)
  for(const l of legs){
   const {t,thigh,shin,foot,fingers}=l
   thigh.rotation.set(.094,0,t*.065)
   shin.rotation.set(-.19552,0,0)
   foot.rotation.set(.10152,-.08*t,-thigh.rotation.z)
   fingers.rotation.z=-t*.08
   if(folded){
    if(t>0)reach(l,V(-.103,.27,-.196),V(.19,.238,-.23),V(-.063,.081,-.063),V(.25,.55,-.89))
    else reach(l,V(.108,.315,-.296),V(-.17,.27,-.25),V(.068,-.005,.124),V(.18,-.13,1))
    fingers.rotation.z=t>0?-.37:.62
   }else if(pockets){
    reach(l,V(t*.18,-.012,-.046),V(t*.24,.18,.14),V(-t*.09,-.118,.061),V(1,0,t*.42))
   }else if(t>0){
    reach(l,V(.109,.155,-.456),V(.235,.24,-.23),V(-.004,-.095,-.045),V(.38,-.13,-1))
    fingers.rotation.z=-1.5
   }else reach(l,V(-.095,.17,-.482),V(-.214,.28,-.257),V(.019,-.106,-.049),V(.44,.02,.89))
  }
 }
 return {grip,posture}
}
