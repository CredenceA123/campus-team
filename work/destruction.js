// Effects use campus-local coordinates, including when the camera is in aerial mode.
const campusFX=(()=>{
 const group=new T.Group(), count={value:0}, limit=48
 project.add(group)
 const cuts={value:Array.from({length:limit},()=>new T.Vector4())}
 const fragments=[],particles=[],shots=[],queue=[],targets=[],patched=new Set()
 const light=new T.PointLight(0xff8633,0,24*siteScale)
 group.add(light)
 let enabled=false,used=0,clock=0,last=-1,hold=false,armed=false
 const rand=(a,b)=>a+Math.random()*(b-a)
 const launcher=new T.Group()
 launcher.name='校园沙盒 · 火箭筒'
 const steel=new T.MeshStandardMaterial({color:0x303740,metalness:.68,roughness:.36})
 const casing=new T.MeshStandardMaterial({color:0x536144,roughness:.67})
 const trim=new T.MeshStandardMaterial({color:0xeaa136,roughness:.52})
 const gripMat=new T.MeshStandardMaterial({color:0x232930,roughness:.84,metalness:.14})
 function addMesh(parent,geo,m,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);parent.add(o);return o
 }
 function part(geo,m,x,y,z,rx=0,ry=0,rz=0){
  return addMesh(launcher,geo,m,x,y,z,rx,ry,rz)
 }
 for(const [z,r,len,m] of [[0,.085,1.21,casing],[-.62,.103,.09,steel],[.59,.115,.14,steel],[-.51,.088,.032,trim],[.26,.094,.12,steel],[-.19,.093,.08,steel]]){
  part(new T.CylinderGeometry(r,r,len,24),m,0,0,z,pi/2)
 }
 // Front foregrip with steel mounting collar
 part(new T.BoxGeometry(.054,.032,.072),steel,0,-.084,-.26)
 part(new T.BoxGeometry(.044,.126,.048),gripMat,0,-.148,-.26)
 // Contoured raked rear pistol grip
 part(new T.BoxGeometry(.054,.032,.082),steel,0,-.084,.044)
 part(new T.BoxGeometry(.044,.146,.050),gripMat,0,-.152,.056,-.18)
 // Trigger guard housing
 part(new T.BoxGeometry(.020,.056,.014),steel,0,-.112,-.038)
 part(new T.BoxGeometry(.020,.012,.068),steel,0,-.138,-.004)
 // Optical sight assembly
 part(new T.BoxGeometry(.042,.109,.055),steel,0,.11,-.26)
 part(new T.CylinderGeometry(.035,.035,.22,16),steel,0,.169,-.25,pi/2)
 const view=launcher.clone()
 // Add subtle rubber grip ribs on the first-person viewmodel
 for(const ry of [-.108,-.126,-.144,-.162,-.180]){
  addMesh(view,new T.BoxGeometry(.047,.007,.052),steel,0,ry,-.26)
 }
 for(const i of [0,1,2,3,4]){
  const y=-.108-i*.019,z=.046+i*.0035
  addMesh(view,new T.BoxGeometry(.047,.007,.053),steel,0,y,z,-.18)
 }
 // Articulated trigger on viewmodel
 const triggerPivot=new T.Group()
 triggerPivot.position.set(0,-.086,-.008)
 view.add(triggerPivot)
 addMesh(triggerPivot,new T.BoxGeometry(.011,.034,.010),steel,0,-.016,-.004,.22)
 addMesh(triggerPivot,new T.BoxGeometry(.011,.016,.009),steel,0,-.034,-.011,-.25)
 // Brief additive muzzle flash cone + core on fire
 const flashGroup=new T.Group()
 flashGroup.position.set(0,0,-.685)
 flashGroup.visible=false
 view.add(flashGroup)
 const flashMat=new T.MeshBasicMaterial({color:0xffb84a,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
 const flashCoreMat=new T.MeshBasicMaterial({color:0xfff1c4,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false})
 addMesh(flashGroup,new T.ConeGeometry(.095,.36,10,1,true),flashMat,0,0,-.18,-pi/2)
 addMesh(flashGroup,new T.ConeGeometry(.14,.22,8,1,true),flashMat,0,0,-.08,-pi/2)
 addMesh(flashGroup,new T.OctahedronGeometry(.075,0),flashCoreMat,0,0,-.02)
 for(const a of [0,pi/4,pi/2,3*pi/4]){
  const petal=addMesh(flashGroup,new T.PlaneGeometry(.055,.26),flashMat,0,0,-.01,0,0,a)
  petal.geometry.translate(0,.13,0)
 }

 // Sculpted first-person articulated 5-finger hands + black ribbed cuffs + striped uniform sleeves
 function buildFpRig(){
  const skinMat=new T.MeshStandardMaterial({color:0xefbd9d,roughness:.68,metalness:.02})
  const skinCreaseMat=new T.MeshStandardMaterial({color:0xdea888,roughness:.76,metalness:.01})
  const nailMat=new T.MeshStandardMaterial({color:0xf8dfd4,roughness:.40,metalness:.03})
  const sleeveMat=new T.MeshStandardMaterial({color:0xce2038,roughness:.78,metalness:.02})
  const cuffMat=new T.MeshStandardMaterial({color:0x131b2b,roughness:.86,metalness:.04})
  const cuffRibMat=new T.MeshStandardMaterial({color:0x0a101b,roughness:.92,metalness:.02})
  const cuffInnerMat=new T.MeshStandardMaterial({color:0x06090f,roughness:.95,metalness:0})
  const stripeNavyMat=new T.MeshStandardMaterial({color:0x101b2d,roughness:.82,metalness:.02,side:T.DoubleSide})
  const stripeWhiteMat=new T.MeshStandardMaterial({color:0xf7f6ed,roughness:.76,metalness:.02,side:T.DoubleSide})

  const unitCyl=new T.CylinderGeometry(1,1,1,12)
  const capGeo=new T.SphereGeometry(1,12,9)
  const knuckleGeo=new T.SphereGeometry(1,10,8)

  function tagFp(o){
   o.frustumCulled=false;o.castShadow=false;o.receiveShadow=true
   return o
  }
  function fpMesh(parent,geo,mat,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
   const o=new T.Mesh(geo,mat)
   o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,rz)
   parent.add(tagFp(o));return o
  }
  // Smooth organic palm loft from wrist (z=0) to knuckles (z=-0.084)
  function makePalmGeometry(side){
   const rows=[
    // [z, halfWidth, topY, botY, centerX]
    [ 0.004, .027, .015, -.014,  0],
    [-.014,  .031, .017, -.015, -side*.002],
    [-.034,  .035, .018, -.016, -side*.003],
    [-.056,  .037, .017, -.015, -side*.002],
    [-.074,  .036, .014, -.012, -side*.001],
    [-.084,  .032, .010, -.009,  0],
   ]
   const n=28,pts=[],idx=[]
   for(let j=0;j<rows.length;j++){
    const [z,hw,ty,by,cx]=rows[j]
    for(let i=0;i<n;i++){
     const a=i*tau/n,ca=Math.cos(a),sa=Math.sin(a)
     // Superellipse cross-section for sleek rounded palm edges (no blocky flat slab)
     const px=cx+hw*Math.sign(ca)*Math.abs(ca)**.78
     const py=(sa>=0?ty:-by)*Math.sign(sa)*Math.abs(sa)**.82
     // Gentle dorsal metacarpal tendon ripples on top back of hand
     const ridge=(sa>.25&&j>=1&&j<=4)?.0016*Math.cos(px*145)*sa:0
     // Slight natural palmar cupping
     const cup=(sa<-.25&&j>=2&&j<=4)?.0024*(1-(px/hw)**2)*(-sa):0
     pts.push(px,py+ridge+cup,z)
     if(j){
      const a0=(j-1)*n+i,b0=(j-1)*n+(i+1)%n
      idx.push(a0,b0+n,b0,a0,a0+n,b0+n)
     }
    }
   }
   // Soft caps at wrist and knuckle bridge
   const cStart=pts.length/3;pts.push(0,.001,.006)
   const cEnd=pts.length/3;pts.push(0,.001,-.086)
   for(let i=0;i<n;i++){
    const ni=(i+1)%n
    idx.push(cStart,i,ni)
    const e=(rows.length-1)*n
    idx.push(cEnd,e+ni,e+i)
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
   g.setIndex(idx);g.computeVertexNormals()
   return g
  }
  // Tapered anatomical phalanx extending from 0 to -len along local Z
  function addPhalanx(parent,len,rBase,rTip,withNail){
   const segGeo=new T.CylinderGeometry(rTip,rBase,len,12)
   const seg=new T.Mesh(segGeo,skinMat)
   seg.position.set(0,0,-len*.5);seg.rotation.x=pi/2;seg.scale.set(1,1,.86)
   parent.add(tagFp(seg))
   // Subtle fleshy pad on palmar side (-Y)
   const pad=new T.Mesh(unitCyl,skinCreaseMat)
   pad.position.set(0,-rBase*.20,-len*.48);pad.rotation.x=pi/2
   pad.scale.set(rBase*.74,len*.44,rBase*.54)
   parent.add(tagFp(pad))
   // Smooth rounded tip/joint cap matched to rTip (not bulbous)
   fpMesh(parent,capGeo,skinMat,0,0,-len,rTip*.96,rTip*.84,rTip*1.05)
   if(withNail){
    fpMesh(parent,new T.BoxGeometry(rTip*1.10,rTip*.28,len*.42),nailMat,0,rTip*.74,-len*.76)
   }
  }
  function buildFinger(parent,x,y,z,lengths,rBase,splayY){
   const mcp=new T.Group();mcp.position.set(x,y,z);mcp.rotation.y=splayY;parent.add(mcp)
   fpMesh(mcp,knuckleGeo,skinMat,0,.001,0,rBase*1.02,rBase*.90,rBase*1.02)
   addPhalanx(mcp,lengths[0],rBase,rBase*.90,false)
   const pip=new T.Group();pip.position.set(0,0,-lengths[0]);mcp.add(pip)
   fpMesh(pip,knuckleGeo,skinMat,0,0,0,rBase*.90,rBase*.80,rBase*.90)
   addPhalanx(pip,lengths[1],rBase*.89,rBase*.79,false)
   const dip=new T.Group();dip.position.set(0,0,-lengths[1]);pip.add(dip)
   fpMesh(dip,knuckleGeo,skinMat,0,0,0,rBase*.79,rBase*.71,rBase*.79)
   addPhalanx(dip,lengths[2],rBase*.78,rBase*.64,true)
   return {mcp,pip,dip}
  }
  // Exact shared sleeve contour radius so uniform stripes never z-fight
  const sleeveRadius=(sy,ang)=>{
   const fold=1+.028*Math.sin(sy*15+ang*2)+.016*Math.cos(sy*25-ang*3)
   const base=.0445+(.069-.0445)*sy+.0035*Math.sin(sy*pi)
   return base*fold
  }
  function makeSleeveMesh(thetaStart,thetaLen,rOff,mat){
   const rSeg=thetaLen>tau-.01?24:8,hSeg=10
   const pts=[],idx=[],closed=thetaLen>tau-.01,cols=closed?rSeg:rSeg+1
   for(let j=0;j<=hSeg;j++){
    const sy=j/hSeg
    for(let i=0;i<cols;i++){
     const ang=thetaStart+i*thetaLen/rSeg
     const r=sleeveRadius(sy,ang)+rOff
     pts.push(Math.sin(ang)*r*1.07,sy,Math.cos(ang)*r*.93)
     if(j&&i<rSeg){
      const a0=(j-1)*cols+i,b0=(j-1)*cols+(i+1)%cols
      idx.push(a0,b0+cols,a0+cols,a0,b0,b0+cols)
     }
    }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
   g.setIndex(idx);g.computeVertexNormals()
   return tagFp(new T.Mesh(g,mat))
  }
  function buildHand(side){
   const root=new T.Group()
   // Origin = wrist center; -Z = fingertips; +Y = back of hand; -Y = palm; -side*X = thumb
   // Smooth wrist bridge tucked cleanly inside the black ribbed cuff
   const wrist=new T.Mesh(new T.CylinderGeometry(.0275,.026,.032,14),skinMat)
   wrist.position.set(0,0,-.004);wrist.rotation.x=pi/2;wrist.scale.set(1.06,1,.66)
   root.add(tagFp(wrist))

   // Organic sculpted palm
   root.add(tagFp(new T.Mesh(makePalmGeometry(side),skinMat)))

   // Soft fleshy palmar cushions (thenar thumb pad & hypothenar edge)
   fpMesh(root,capGeo,skinCreaseMat,-side*.021,-.011,-.032,.019,.010,.024,0,side*.24,0)
   fpMesh(root,capGeo,skinCreaseMat,side*.022,-.009,-.046,.013,.0085,.028,0,-side*.08,0)

   // Articulated thumb (CMC -> MCP -> IP)
   const thumbCmc=new T.Group()
   thumbCmc.position.set(-side*.031,-.008,-.026)
   root.add(thumbCmc)
   fpMesh(thumbCmc,knuckleGeo,skinMat,0,0,0,.0135,.0115,.0135)
   addPhalanx(thumbCmc,.030,.0120,.0104,false)
   const thumbMcp=new T.Group();thumbMcp.position.set(0,0,-.030);thumbCmc.add(thumbMcp)
   fpMesh(thumbMcp,knuckleGeo,skinMat,0,0,0,.0104,.0094,.0104)
   addPhalanx(thumbMcp,.026,.0102,.0087,false)
   const thumbIp=new T.Group();thumbIp.position.set(0,0,-.026);thumbMcp.add(thumbIp)
   fpMesh(thumbIp,knuckleGeo,skinMat,0,0,0,.0087,.0080,.0087)
   addPhalanx(thumbIp,.022,.0086,.0072,true)

   // 4 articulated fingers (index, middle, ring, pinky)
   const index=buildFinger(root,-side*.026,.001,-.080,[.037,.025,.019],.0091,side*.05)
   const middle=buildFinger(root,-side*.009,.002,-.083,[.041,.027,.020],.0094,side*.01)
   const ring=buildFinger(root,side*.009,.001,-.081,[.038,.025,.019],.0087,-side*.03)
   const pinky=buildFinger(root,side*.026,-.001,-.074,[.030,.020,.016],.0077,-side*.08)

   // Prominent dark navy-black ribbed school uniform cuff mounted seamlessly behind wrist (+Z)
   const cuff=new T.Group();root.add(cuff)
   const inner=new T.Mesh(new T.CylinderGeometry(.032,.030,.030,18),cuffInnerMat)
   inner.position.set(0,0,.016);inner.rotation.x=pi/2;inner.scale.set(1.07,1,.88)
   cuff.add(tagFp(inner))
   const cuffBody=new T.Mesh(new T.CylinderGeometry(.0445,.0355,.074,22),cuffMat)
   cuffBody.position.set(0,0,.040);cuffBody.rotation.x=pi/2;cuffBody.scale.set(1.07,1,.93)
   cuff.add(tagFp(cuffBody))
   // Crisp ribbed knit bands along the black cuff
   for(const [cz,rr] of [[.009,.0360],[.021,.0378],[.033,.0396],[.045,.0413],[.057,.0430],[.069,.0444]]){
    const rib=new T.Mesh(new T.TorusGeometry(rr,.0026,6,24),cuffRibMat)
    rib.position.set(0,0,cz);rib.scale.set(1.07,.93,1)
    cuff.add(tagFp(rib))
   }

   // Smooth dark cuff socket cap so bending the wrist never exposes a diagonal seam cut
   const cuffCap=new T.Mesh(new T.SphereGeometry(.0445,18,12),cuffMat)
   cuffCap.position.set(0,0,.072);cuffCap.scale.set(1.07,.93,.72)
   cuff.add(tagFp(cuffCap))

   // Red uniform forearm sleeve starting cleanly at y=0 (back of black cuff) to y=1 (elbow anchor)
   const sleeve=new T.Group()
   sleeve.add(makeSleeveMesh(0,tau,0,sleeveMat))
   // Outer uniform stripes sharing exact contour radius (+0.0018 outward offset = zero z-fighting)
   const outerAng=side*pi/2
   sleeve.add(makeSleeveMesh(outerAng-.24,.48,.0016,stripeNavyMat))
   sleeve.add(makeSleeveMesh(outerAng-.18,.11,.0026,stripeWhiteMat))
   sleeve.add(makeSleeveMesh(outerAng+.07,.11,.0026,stripeWhiteMat))
   // Closed rounded shoulder-side elbow cap
   fpMesh(sleeve,capGeo,sleeveMat,0,1,0,.073,.068,.064)

   view.add(root,sleeve)
   return {root,sleeve,fingers:[index,middle,ring,pinky],thumb:{cmc:thumbCmc,mcp:thumbMcp,ip:thumbIp},side}
  }

  return {left:buildHand(-1),right:buildHand(1)}
 }
 const fpRig=buildFpRig()
 studentChest.add(launcher);scene.add(view);view.scale.setScalar(siteScale*.78)
 launcher.visible=view.visible=false
 let equip=0,indoor=false
 let swayX=0,swayY=0,lastYaw=null,lastPitch=null,bobAmp=0,landDip=0,prevAir=0
 const saved=[[],[]],roomTargets=[]
 const fpBasis=(yDir,zDir)=>{
  const z=zDir.clone().normalize()
  const x=yDir.clone().cross(z).normalize()
  const y=z.clone().cross(x).normalize()
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
 }
 const setFinger=(f,m,p,d,mz=0)=>{
  f.mcp.rotation.set(m,f.mcp.rotation.y,mz)
  f.pip.rotation.set(p,0,0)
  f.dip.rotation.set(d,0,0)
 }
 // Align sleeve cleanly from the back edge of the black cuff to the elbow anchor, preserving outer-stripe roll
 const connectSleeve=(h,elbowAnchor)=>{
  h.root.updateMatrix()
  const cuffEnd=V(0,0,.072).applyMatrix4(h.root.matrix)
  const dir=elbowAnchor.clone().sub(cuffEnd),len=max(.05,dir.length())
  const yAxis=dir.divideScalar(len)
  const backHint=V(0,1,0).applyQuaternion(h.root.quaternion)
  // For left/right hands, keep stripe pointing outward along side*X
  const zAxis=backHint.cross(yAxis).normalize().multiplyScalar(-h.side)
  const xAxis=yAxis.clone().cross(zAxis).normalize()
  h.sleeve.position.copy(cuffEnd)
  h.sleeve.scale.set(1,len,1)
  h.sleeve.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(xAxis,yAxis,zAxis))
 }
 // Calibrated so palms sit flush on each grip and knuckles align exactly with each grip's front face
 const leftGripPos=V(-.036,-.150,-.208)
 const leftGripQuat=fpBasis(V(-.92,.32,.22),V(.08,.05,.995))
 const leftOpenPos=V(-.14,-.31,-.05)
 const leftOpenQuat=fpBasis(V(-.58,.74,.34),V(.42,.18,.89))
 const leftElbowAnchor=V(-.36,-.34,.24)
 const rightGripPos=V(.036,-.148,.104)
 const rightGripQuat=fpBasis(V(.94,.24,.22),V(-.10,-.18,.978))
 const rightOpenPos=V(.08,-.22,.19)
 const rightOpenQuat=fpBasis(V(.80,.46,.38),V(-.24,-.32,.91))
 const rightElbowAnchor=V(.24,-.34,.44)
 const canShow=()=>enabled&&ready()&&mode&&!riding&&!flying&&!vault&&!basketball.busy
 function pose(dt){
  const shown=canShow()
  equip=shown?min(1,equip+dt*2.1):0
  launcher.visible=!!shown&&mode===1&&actor.visible
  view.visible=!!shown&&!launcher.visible
  if(!shown){lastYaw=lastPitch=null;flashGroup.visible=false;return}
  const sinceFire=last<0?99:max(0,clock-last)
  const easeOut=1-(1-equip)**3
  const lower=(1-equip)**2
  const settle=Math.sin(equip*pi)*(1-equip)*.032
  const kick=sinceFire<90?Math.exp(-sinceFire*12.5):0
  const rebound=sinceFire<90?Math.sin(sinceFire*20)*Math.exp(-sinceFire*9.5)*.018:0
  const recoil=max(0,kick-rebound)
  // Third-person launcher pose (unchanged behavior, isolated to third-person)
  if(launcher.visible){
   launcher.position.set(.235,.435-.25*lower,-.22+.09*kick)
   launcher.quaternion.copy(studentChest.getWorldQuaternion(new T.Quaternion()).invert()).multiply(cam.quaternion)
   launcher.rotateX(-.76*lower+.09*kick)
   for(const {arm,fore,t} of legs){
    arm.rotation.set(.89-.48*lower-t*.26,0,-.29*t)
    fore.rotation.set(1.04+t*.3,0,0)
   }
   flashGroup.visible=false
   return
  }
  // Camera turn lag inertia
  if(lastYaw===null){lastYaw=yaw;lastPitch=pitch}
  const dyaw=clamp(Math.atan2(sin(yaw-lastYaw),cos(yaw-lastYaw)),-.18,.18)
  const dpitch=clamp(pitch-lastPitch,-.15,.15)
  lastYaw=yaw;lastPitch=pitch
  const damp=1-Math.exp(-dt*10)
  swayX+=(clamp(dyaw*.32,-.048,.048)-swayX)*damp
  swayY+=(clamp(-dpitch*.28,-.038,.038)-swayY)*damp
  // Walk bob & landing inertia
  const walking=moving*(!air&&!vy?1:0)
  bobAmp+=(walking-bobAmp)*(1-Math.exp(-dt*11))
  if(prevAir>.06&&air<=0)landDip=min(.055,prevAir*.06)
  prevAir=air
  landDip*=Math.exp(-dt*9)
  const breathX=sin(clock*1.45)*.0028
  const breathY=sin(clock*2.25)*.0042
  const stride=steps*(inside?.97:1)
  const walkX=bobAmp*.013*sin(stride)
  const walkY=bobAmp*.011*(cos(stride*2)-.35)
  const walkRoll=bobAmp*.019*sin(stride)
  // First-person viewmodel framing — tucked into lower-right so center FOV & crosshair stay clear
  view.quaternion.copy(cam.quaternion)
  view.position.set(
   .305+swayX+breathX+walkX,
   -.245-.30*lower+settle+swayY+breathY+walkY-landDip+.012*recoil,
   -.685+.115*recoil+.014*sin(clock*1.1)
  ).multiplyScalar(siteScale).applyQuaternion(cam.quaternion).add(cam.position)
  view.rotateX(.040-.68*lower+.165*recoil-.012*sin(clock*2.25)-bobAmp*.010*cos(stride*2))
  view.rotateY(.095-swayX*.45-.008*kick)
  view.rotateZ(-.040+walkRoll+swayX*.65+.055*recoil)
  // Animate hands clamping onto foregrip & pistol grip with 5 articulated fingers
  const clasp=clamp((easeOut-.18)/.82,0,1)
  const claspEase=clasp*clasp*(3-2*clasp)
  const clench=kick*.16
  // Trigger squeeze envelope
  const trigPull=sinceFire<.24?sin(pi*clamp(sinceFire/.12,0,1)):0
  triggerPivot.rotation.x=-.44*trigPull
  // Muzzle flash burst
  const flashOn=sinceFire>=0&&sinceFire<.085
  flashGroup.visible=flashOn
  if(flashOn){
   const fu=1-sinceFire/.085
   flashGroup.rotation.z=sinceFire*41
   flashGroup.scale.setScalar(.82+1.25*(1-fu))
   flashMat.opacity=fu*.92
   flashCoreMat.opacity=fu
  }
  // Left hand (side = -1): wraps tightly across front of foregrip, thumb curled over upper-left side
  const L=fpRig.left
  L.root.position.lerpVectors(leftOpenPos,leftGripPos,claspEase)
  L.root.position.y-=.004*kick
  L.root.position.z+=.003*clench
  L.root.quaternion.copy(leftOpenQuat).slerp(leftGripQuat,claspEase)
  L.root.rotateX(.022*sin(clock*1.8)-.04*kick)
  const lc=claspEase
  setFinger(L.fingers[0],-(.38+.92*lc+clench*.7),-(.32+1.06*lc+clench*.8),-(.22+.68*lc+clench*.5),-.04*lc)
  setFinger(L.fingers[1],-(.34+.96*lc+clench*.7),-(.28+1.10*lc+clench*.8),-(.20+.72*lc+clench*.5),-.01*lc)
  setFinger(L.fingers[2],-(.36+.98*lc+clench*.7),-(.30+1.08*lc+clench*.8),-(.22+.72*lc+clench*.5),.02*lc)
  setFinger(L.fingers[3],-(.40+1.02*lc+clench*.7),-(.34+1.04*lc+clench*.8),-(.24+.68*lc+clench*.5),.04*lc)
  // Left thumb wraps snugly around upper-left edge of foregrip
  L.thumb.cmc.rotation.set(-(.32+.68*lc+clench*.35),.24*lc,.62*lc)
  L.thumb.mcp.rotation.set(-(.20+.78*lc+clench*.35),0,.22*lc)
  L.thumb.ip.rotation.set(-(.16+.64*lc+clench*.3),0,0)
  connectSleeve(L,leftElbowAnchor)
  // Right hand (side = +1): rear pistol grip, index on trigger, 3 fingers clenched, thumb opposing
  const R=fpRig.right
  R.root.position.lerpVectors(rightOpenPos,rightGripPos,claspEase)
  R.root.position.z+=.005*kick
  R.root.quaternion.copy(rightOpenQuat).slerp(rightGripQuat,claspEase)
  R.root.rotateX(.018*sin(clock*1.9)-.055*kick)
  const rc=claspEase
  // Index finger reaches into trigger guard and squeezes trigger on fire
  setFinger(R.fingers[0],-(.16+.30*rc+.22*trigPull),-(.22+.52*rc+.38*trigPull),-(.14+.42*rc+.26*trigPull),.05*rc)
  // Middle, ring, pinky wrap tightly around front of pistol grip
  setFinger(R.fingers[1],-(.40+1.04*rc+clench*.8),-(.34+1.16*rc+clench*.8),-(.24+.78*rc+clench*.5),-.01*rc)
  setFinger(R.fingers[2],-(.42+1.08*rc+clench*.8),-(.36+1.14*rc+clench*.8),-(.26+.78*rc+clench*.5),-.03*rc)
  setFinger(R.fingers[3],-(.44+1.10*rc+clench*.8),-(.38+1.10*rc+clench*.8),-(.28+.74*rc+clench*.5),-.05*rc)
  // Right thumb wraps firmly around upper-left rear of pistol grip
  R.thumb.cmc.rotation.set(-(.32+.68*rc+clench*.35),-.24*rc,-.58*rc)
  R.thumb.mcp.rotation.set(-(.20+.78*rc+clench*.35),0,-.22*rc)
  R.thumb.ip.rotation.set(-(.16+.64*rc+clench*.3),0,0)
  connectSleeve(R,rightElbowAnchor)
 }
 const ready=()=>window.ready&&!window.__campusGateLocked&&rtState.started&&!rtState.panel&&!rtState.intro&&!$('dlg').open
 // Clip the visible and shadow passes against the same rough boundary, across batch seams.
 function patch(mat,depth=false){
  if(patched.has(mat))return
  patched.add(mat)
  const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'-campus-cut-v1'
  mat.onBeforeCompile=function(s,r){
   prev.call(this,s,r)
   if(!s.vertexShader.includes('#include <project_vertex>'))return
   Object.assign(s.uniforms,{campusCuts:cuts,campusN:count})
   s.vertexShader='varying vec3 campusP;\n'+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 localCut = vec4(transformed,1.);
    #ifdef USE_INSTANCING
    localCut=instanceMatrix*localCut;
    #endif
    campusP=(modelMatrix*localCut).xyz/${siteScale};
   `)
   s.fragmentShader=`varying vec3 campusP;
    uniform vec4 campusCuts[${limit}];
    uniform int campusN;
    float cutNoise(vec3 p){
      return sin(p.x*2.3+p.y)*cos(p.y*3.2+p.z)+.42*sin(7.*p.z+p.x*6.4)*sin(8.1*p.y+p.x)+.18*cos(dot(p,vec3(19.4,24.7,17.)));
    }
   `+s.fragmentShader.replace(/void main\s*\(\s*\)\s*\{/,`void main(){
    float scar=0.;
    if(campusP.y>.08)for(int i=0;i<campusN;i++){
     vec4 cut=campusCuts[i];
     vec3 d=campusP-cut.xyz;
     float rr=dot(d,d);
     if(rr>4.*cut.w*cut.w)continue;
     float k=cutNoise(campusP);
     float rim=sqrt(rr)/cut.w-1.+.13*k;
     if(rim<0.)discard;
     float angle=atan(d.y+.001,d.x+d.z*.87+.002);
     float vein=abs(sin(angle*11.+k*1.1+rim*2.1));
     float split=abs(sin(angle*23.-rim*15.+k));
     float crack=(1.-smoothstep(.0,.14,vein))+.7*(1.-smoothstep(.0,.125,split))*step(vein,.55);
     scar=max(scar,max((1.-smoothstep(.0,.098,rim))*.83,crack*(1.-smoothstep(.02,.68,rim))));
    }
   `)
   if(!depth)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight *= 1.0 - .89*min(scar,1.);\n#include <opaque_fragment>')
  }
  mat.needsUpdate=true
 }
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 function arm(){
  if(armed)return
  armed=true
  patch(depth,true)
  for(const root of [land,room])root.traverse(o=>{
   if(o.isSprite||!o.isMesh||o.isSkinnedMesh||o.geometry===plane||o.material===ao||o.material===leafMat||o.name==='地面')return
   if(!o.material.isMaterial||o.material.isShaderMaterial)return
   if((typeof _explosionPool!=='undefined'&&_explosionPool&&o.parent===_explosionPool.group)||!o.material.isMeshStandardMaterial&&!o.material.isMeshPhongMaterial&&!o.material.isMeshLambertMaterial&&!o.material.isMeshBasicMaterial)return
   if(o.material.isMeshBasicMaterial&&o.material.transparent)return
   if(root===room)roomTargets.push(o);else targets.push(o)
   patch(o.material)
   if(!o.customDepthMaterial)o.customDepthMaterial=depth
  })
 }
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=96
 const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(48,48,0,48,48,48)
 grad.addColorStop(0,'white');grad.addColorStop(.32,'#ffffffbb');grad.addColorStop(1,'#ffffff00')
 ctx.fillStyle=grad;ctx.fillRect(0,0,96,96)
 const map=new T.CanvasTexture(canvas)
 const mats=[0x887869,0xb1a18b,0x645b51,0x89cce9].map((color,i)=>new T.MeshStandardMaterial({color,roughness:i===3?.13:.96,metalness:i===3?.4:0,flatShading:true}))
 function chip(p,n,large,glass){
  const radius=large?rand(.76,1.68):rand(.055,.42),h=glass?.018:large?.19:radius*rand(.45,1.5)
  const poly=new T.Shape(),sides=5+Math.floor(Math.random()*7)
  for(let j=0;j<sides;j++){
   const a=tau*(j+rand(-.24,.24))/sides,r=radius*rand(.48,1.12)
   poly[j?'lineTo':'moveTo'](cos(a)*r,sin(a)*r*(large?.84:.69))
  }
  poly.closePath()
  const geo=new T.ExtrudeGeometry(poly,{depth:h,bevelEnabled:false}).translate(0,0,-h/2)
  const o=new T.Mesh(geo,mats[glass?3:Math.floor(rand(0,3))])
  o.position.copy(p).addScaledVector(n,large?.4:rand(.1,1.1))
  o.rotation.set(large?pi/2:rand(0,pi),rand(-.2,.2),rand(0,pi))
  const v=V(rand(-1,1),rand(.1,1),rand(-1,1)).add(n).multiplyScalar(large?1.6:rand(2,8))
  fragments.push({o,v,r:radius,h,large,spin:V(rand(-1,1),rand(-1,1),rand(-1,1)).multiplyScalar(large?2:8),sleep:false})
  group.add(o)
  if(fragments.length>155)remove(fragments.shift())
 }
 function remove(f){group.remove(f.o);f.o.geometry.dispose()}
 function sprite(p,col,add=true){
  const o=new T.Sprite(new T.SpriteMaterial({color:col,map,transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending}))
  o.position.copy(p);group.add(o);return o
 }
 function destroy(o){group.remove(o);o.material.dispose()}
 function puff(p,v,col,size,life,fire){
  particles.push({o:sprite(p,col,fire),v,size,life,t:0,fire})
 }
 function impact(p,n,chain=false,glass=false){
  if(used>=limit)return
  if(!chain){
   if(!inside)spawnExplosion(p.x,p.y,p.z)
   else playExplosionSound()
  }
  const radius=inside?1.24:chain?2.15:3.15
  cuts.value[used++].set(p.x,p.y,p.z,radius)
  count.value=used;render.shadowMap.needsUpdate=true
  light.position.copy(p).addScaledVector(n,1.8);light.intensity=chain?45:520
  for(let i=fragments.length-1;i>=0;i--){
   const f=fragments[i]
   if(f.o.position.distanceTo(p)<radius){
    remove(f);fragments.splice(i,1)
   }
  }
  for(let i=0;i<(chain?12:37);i++){
   const a=rand(0,tau),v=V(cos(a),rand(-.3,1.2),sin(a)).addScaledVector(n,.72)
   const fire=!chain&&i<21,spark=fire&&i>10
   puff(p,v.multiplyScalar(spark?rand(6,16):rand(1,4)),spark?0xffae42:fire?0xff6413:0x574c44,
    spark?.14:rand(1.6,4.7),fire?rand(.25,.71):rand(.94,2.25),fire)
   if(i%2===0)chip(p.clone().addScaledVector(v,.12),n,false,glass&&i%4===0)
  }
  if(p.y>2.3){
   chip(p,n,true,false)
   if(!chain&&p.y>4.5)queue.push({at:clock+.42,p:p.clone().add(V(rand(-.7,.7),-3.2,rand(-.7,.7))),n})
  }
 }
 const ray=new T.Raycaster(),centerNdc=new T.Vector2(0,0)
 function shootCenter(){
  cam.updateMatrixWorld()
  ray.setFromCamera(centerNdc,cam)
  const dir=ray.ray.direction.clone()
  const hits=ray.intersectObjects((inside?roomTargets:targets).filter(o=>o.visible),false)
  ray.intersectObjects(fragments.filter(f=>f.large).map(f=>f.o),false,hits)
  for(const hit of hits){
   if(hit.distance<.2*siteScale)continue
   const p=hit.point.clone().divideScalar(siteScale)
   if(p.y<.08||(hit.object.parent!==group&&breach(p.x,p.y,p.z)))continue
   const distLocal=hit.distance/siteScale
   const lead=min(.55,distLocal*.25)
   const start=cam.position.clone().addScaledVector(dir,lead*siteScale).divideScalar(siteScale)
   const travel=max(.2,start.distanceTo(p))
   shots.push({start,p,n:dir.clone().negate(),loose:hit.object.parent===group,glass:hit.object.material===pane,t:0,life:clamp(travel/66,.13,1.15),o:sprite(start,0xffb433)})
   break
  }
 }
 function fire(){
  if(!enabled||!mode||!ready()||vault||flying||riding||basketball.busy||clock-last<.49||used>=limit)return
  if(!view.visible&&!launcher.visible)return
  last=clock
  shootCenter()
 }
 function breach(x,y,z){
  if(!enabled||inside!==indoor)return false
  for(let i=0;i<used;i++){
   const c=cuts.value[i]
   if((c.x-x)**2+(c.y-y)**2+(c.z-z)**2<(c.w*.84)**2)return true
  }
  return false
 }
 function update(dt){
  if(!enabled)return
  if(indoor!==inside){
   saved[+indoor]=cuts.value.slice(0,used).map(c=>c.clone())
   clearLive();indoor=inside
   for(const c of saved[+indoor])cuts.value[used++].copy(c)
   count.value=used
  }
  group.visible=true
  pose(dt)
  label.hidden=!ready()||rtState.hudless
  aim.hidden=!ready()||rtState.hudless||!(view.visible||launcher.visible)
  if(!ready()){hold=false;return}
  clock+=dt
  if(hold)fire()
  light.intensity*=Math.exp(-dt*7)
  for(let j=shots.length-1;j>=0;j--){
   const f=shots[j],u=min(1,(f.t+=dt)/f.life)
   f.o.position.lerpVectors(f.start,f.p,u)
   f.o.scale.setScalar(.46)
   puff(f.o.position,V(0,.5,0),0xff7615,.18,.16,true)
   if(u===1){
    destroy(f.o);shots.splice(j,1)
    if(f.loose){
     const idx=fragments.findIndex(b=>b.large&&b.o.position.distanceTo(f.p)<b.r*1.35)
     if(idx>=0){
      remove(fragments.splice(idx,1)[0])
      for(let i=0;i<13;i++)chip(f.p,f.n,false,false)
     }
    }else impact(f.p,f.n,false,f.glass)
   }
  }
  while(queue.length&&queue[0].at<=clock){const f=queue.shift();impact(f.p,f.n,true)}
  for(let j=particles.length-1;j>=0;j--){
   const f=particles[j],u=(f.t+=dt)/f.life
   if(u>=1){destroy(f.o);particles.splice(j,1);continue}
   f.o.position.addScaledVector(f.v,dt)
   f.o.scale.setScalar(f.size*(.52+1.3*u));f.o.material.opacity=(1-u)*(f.fire?1:.5)
   if(f.fire)f.o.material.color.g=.6*(1-u)**2
  }
  for(const f of fragments){
   if(f.sleep)continue
   const o=f.o,p=o.position
   f.v.y-=16*dt;p.addScaledVector(f.v,dt)
   o.rotateX(dt*f.spin.x);o.rotateY(dt*f.spin.y);o.rotateZ(dt*f.spin.z)
   let floor=walkY(p.x,p.z)+f.h/2
   for(const other of fragments){
    if(!other.sleep||!other.large)continue
    const base=other.o.position
    if((base.x-p.x)**2+(base.z-p.z)**2<(other.r*.68)**2&&p.y>=base.y-.25)
     floor=max(floor,base.y+(other.h+f.h)*.5)
   }
   if(p.y<=floor&&f.v.y<0){
    p.y=floor;f.v.multiplyScalar(.51);f.v.y*=-.55
    if(f.v.y<.65){o.rotation.set(pi/2,0,o.rotation.z);f.sleep=true}
   }
  }
  label.textContent=!mode?'请切换到步行视角':used===limit?'现场已满 · F7 重置':'破坏模式 · 长按左键发射 · F7 重置 · F6 返回'
 }
 function reset(){saved[0]=[];saved[1]=[];clearLive()}
 function clearLive(){
  for(const f of fragments)remove(f)
  for(const f of [...particles,...shots])destroy(f.o)
  fragments.length=particles.length=shots.length=queue.length=used=count.value=0
  light.intensity=0;render.shadowMap.needsUpdate=true;hold=false
 }
 const label=document.createElement('div')
 label.style.cssText='position:fixed;left:50%;top:16%;transform:translateX(-50%);padding:7px 14px;background:#23180bdb;color:#ffdf9a;border-radius:20px;pointer-events:none;z-index:45;font:14px sans-serif;white-space:nowrap'
 const aim=document.createElement('div')
 aim.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:10px;height:10px;border:2px solid #ffda77;border-radius:50%;box-shadow:0 0 3px #222;pointer-events:none;z-index:44'
 document.body.append(label,aim)
 // Install shader hooks before the first render to avoid recompiling on F6.
 arm()
 function toggle(){
  if(!enabled)arm()
  if(!enabled&&!mode)switchMode(1)
  if(!enabled)basketball.stop()
  launcher.visible=view.visible=false;equip=0;dirty=true
  enabled=!enabled;hold=false;count.value=enabled?used:0
  group.visible=enabled;label.hidden=aim.hidden=!enabled;if(used)render.shadowMap.needsUpdate=true
 }
 label.hidden=aim.hidden=true;group.visible=false
 window.addEventListener('keydown',e=>{
  if(!ready()||e.repeat||!['F6','F7'].includes(e.code))return
  e.preventDefault();e.stopImmediatePropagation()
  if(e.code==='F6')toggle();else reset()
 },true)
 window.campusLockedPress=e=>{
  if(enabled&&ready()&&e.target===screen3&&e.button===0){hold=true;fire()}
 }
 document.addEventListener('pointerdown',window.campusLockedPress,true)
 window.addEventListener('pointercancel',()=>hold=false,true)
 document.addEventListener('pointerlockchange',()=>hold=false)
 window.addEventListener('pointerup',()=>hold=false,true)
 window.addEventListener('blur',()=>hold=false)
 window.hidePhotoWeapon=()=>{view.visible=false};window.campusDamageAt=breach;window.updateCampusFX=update
 return {update,breach,get active(){return enabled},get damage(){return used},get showingView(){return !!(canShow()&&!(mode===1&&actor.visible))}}
})()
