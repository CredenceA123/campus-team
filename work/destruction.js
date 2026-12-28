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
 function part(geo,m,x,y,z){
  const o=new T.Mesh(geo,m);o.position.set(x,y,z);launcher.add(o);return o
 }
 for(const [z,r,len,m] of [[0,.085,1.21,casing],[-.62,.103,.09,steel],[.59,.115,.14,steel],[-.51,.088,.032,trim],[.26,.094,.12,steel],[-.19,.093,.08,steel]]){
  part(new T.CylinderGeometry(r,r,len,24),m,0,0,z).rotation.x=pi/2
 }
 for(const z of [-.26,.05])part(new T.BoxGeometry(.057,.17,.07),steel,0,-.136,z)
 part(new T.BoxGeometry(.042,.109,.055),steel,0,.11,-.26)
 part(new T.CylinderGeometry(.035,.035,.22,16),steel,0,.169,-.25).rotation.x=pi/2
 const view=launcher.clone()
 for(const [x,z] of [[-.095,-.26],[.04,.05]]){
  partHand(x,z)
 }
 function partHand(x,z){
  const palm=new T.Mesh(new T.SphereGeometry(.072,12,8),new T.MeshStandardMaterial({color:0xefbd9d}))
  palm.position.set(x,-.116,z);view.add(palm)
  const sleeve=new T.Mesh(new T.CylinderGeometry(.075,.09,.36,12),new T.MeshStandardMaterial({color:0xb2092c}))
  sleeve.position.set(x-.045,-.24,z+.11);sleeve.rotation.x=-.78;view.add(sleeve)
 }
 studentChest.add(launcher);scene.add(view);view.scale.setScalar(siteScale*.78)
 launcher.visible=view.visible=false
 let equip=0,indoor=false
 const saved=[[],[]],roomTargets=[]
 function pose(dt){
  const shown=enabled&&ready()&&mode&&!riding&&!flying&&!vault&&!basketball.busy
  equip=shown?min(1,equip+dt*3.5):0
  launcher.visible=!!shown&&mode===1&&actor.visible
  view.visible=!!shown&&!launcher.visible
  if(!shown)return
  const lower=(1-equip)**2,kick=Math.exp(-max(0,clock-last)*14)
  launcher.position.set(.235,.435-.25*lower,-.22+.09*kick)
  launcher.quaternion.copy(studentChest.getWorldQuaternion(new T.Quaternion()).invert()).multiply(cam.quaternion)
  launcher.rotateX(-.76*lower+.09*kick)
  for(const {arm,fore,t} of legs){
   arm.rotation.set(.89-.48*lower-t*.26,0,-.29*t)
   fore.rotation.set(1.04+t*.3,0,0)
  }
  view.quaternion.copy(cam.quaternion)
  view.position.set(.211,-.172-.38*lower,-.72+.095*kick).multiplyScalar(siteScale).applyQuaternion(cam.quaternion).add(cam.position)
  view.rotateX(.09-.84*lower+.14*kick);view.rotateY(.107)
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
   if(o.parent===explosionPool.group||!o.material.isMeshStandardMaterial&&!o.material.isMeshPhongMaterial&&!o.material.isMeshLambertMaterial&&!o.material.isMeshBasicMaterial)return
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
 const ray=new T.Raycaster()
 let nextTrace=0,aimRange=30
 function trace(shoot){
  const gun=view.visible?view:launcher.visible?launcher:null
  aim.hidden=!gun||rtState.hudless
  if(!gun)return
  cam.updateMatrixWorld()
  const muzzle=gun.localToWorld(V(0,0,-.665))
  const dir=gun.getWorldDirection(V()).negate()
  ray.set(muzzle,dir)
  if(shoot||clock>=nextTrace){
   nextTrace=clock+.09
   const hits=ray.intersectObjects((inside?roomTargets:targets).filter(o=>o.visible),false)
   ray.intersectObjects(fragments.filter(f=>f.large).map(f=>f.o),false,hits)
   aimRange=120
   for(const hit of hits){
    const p=hit.point.clone().divideScalar(siteScale)
    if(p.y<.08||(hit.object.parent!==group&&breach(p.x,p.y,p.z)))continue
    aimRange=hit.distance/siteScale
    if(shoot){
     const start=muzzle.clone().divideScalar(siteScale)
     shots.push({start,p,n:dir.clone().negate(),loose:hit.object.parent===group,glass:hit.object.material===pane,t:0,life:clamp(aimRange/66,.13,1.15),o:sprite(start,0xffb433)})
    }
    break
   }
  }
  const point=muzzle.clone().addScaledVector(dir,aimRange*siteScale).project(cam)
  aim.style.left=(50+50*point.x)+'%'
  aim.style.top=(50-50*point.y)+'%'
 }
 function fire(){
  if(!enabled||!mode||!ready()||vault||flying||riding||basketball.busy||clock-last<.49||used>=limit)return
  if(!view.visible&&!launcher.visible)return
  last=clock
  trace(true)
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
  label.hidden=aim.hidden=!ready()||rtState.hudless
  if(!ready()){hold=false;return}
  clock+=dt
  trace(false)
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
  $('fxStatus').textContent=enabled?'破坏':'漫游'
  $('fxToggle').textContent=enabled?'切回漫游 · F6':'开启破坏 · F6'
  group.visible=enabled;label.hidden=aim.hidden=!enabled;if(used)render.shadowMap.needsUpdate=true
 }
 label.hidden=aim.hidden=true;group.visible=false
 window.addEventListener('keydown',e=>{
  if(!ready()||e.repeat||!['F6','F7'].includes(e.code))return
  e.preventDefault();e.stopImmediatePropagation()
  if(e.code==='F6')toggle();else reset()
 },true)
 $('fxToggle').onclick=()=>{

  if(!rtState.started||window.__campusGateLocked)return
  toggle();rtOpenPanel(false)
 }
 $('fxClear').onclick=()=>{reset();rtToast('场景已恢复')}
 window.campusLockedPress=e=>{
  if(enabled&&ready()&&e.target===screen3&&e.button===0){hold=true;fire()}
 }
 document.addEventListener('pointerdown',window.campusLockedPress,true)
 window.addEventListener('pointercancel',()=>hold=false,true)
 document.addEventListener('pointerlockchange',()=>hold=false)
 window.addEventListener('pointerup',()=>hold=false,true)
 window.addEventListener('blur',()=>hold=false)
 window.hidePhotoWeapon=()=>{view.visible=false};window.campusDamageAt=breach;window.updateCampusFX=update
 return {update,breach,get active(){return enabled},get damage(){return used}}
})()
