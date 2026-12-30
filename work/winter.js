const winter={value:0}
let cleared=null,frostMap=null,snowGeo=null,flakes=null,winterShadersReady=false
// Lightweight fallen-leaf overlay on road materials at startup (no snow GLSL until snow mode is turned on)
const winterMats=new Set()
for(const m of [wornRoad,dippedRoad,brickWalk]){
 if(!m||typeof m.onBeforeCompile!=='function')continue
 const key=m.customProgramCacheKey(),prev=m.onBeforeCompile
 m.customProgramCacheKey=()=>key+'-rdleaf'
 m.onBeforeCompile=function(s,r){
  prev.call(this,s,r)
  Object.assign(s.uniforms,{winter,rdOn:foliageEnabled,rdAtlas:{value:leafAtlas},rdMask:{value:litterMask}})
  s.vertexShader='varying vec4 ginkgoPos;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
  vec4 gp=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  gp=instanceMatrix*gp;
  #endif
  ginkgoPos=vec4((modelMatrix*gp).xyz/1.953125,inverseTransformDirection(transformedNormal,viewMatrix).y);`)
  s.fragmentShader='varying vec4 ginkgoPos;uniform float winter;uniform bool rdOn;uniform sampler2D rdAtlas,rdMask;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(rdOn&&winter<.5&&ginkgoPos.w>.65){
     vec2 lane=ginkgoPos.xz;
     float shade=texture2D(rdMask,(lane+vec2(320.,452.))/512.).r;
     float pile=smoothstep(.38,.84,shade*1.45+(.5+.5*sin(lane.x*.41+lane.y*.29)*cos(lane.x*.17-lane.y*.33))*.72);
     vec4 stillLeaf=texture2D(rdAtlas,lane/4.5);
     vec3 lit=vec3(clamp(.42+outgoingLight.g*2.,.42,1.28));
     outgoingLight=mix(outgoingLight,stillLeaf.rgb*lit,stillLeaf.a*pile);
    }
    #include <opaque_fragment>`)
 }
}
function ensureWinterAssets(){
 if(winterShadersReady)return
 winterShadersReady=true
 cleared=texture(1024,1024,g=>{
  g.fillStyle='black';g.fillRect(0,0,1024,1024);g.scale(2,2);g.translate(320,452)
  g.beginPath()
  function trace(points){points.forEach(([x,z],i)=>i?g.lineTo(x,z):g.moveTo(x,z))}
  for(const path of roads9)trace(path.frames)
  for(const [x,z,w,h] of [[-65,19,820,24],[119,-123,8,118],[128,-313,7,220],[-143.5,-205,249,8],[-197,-427,139,8],[93,-427,87,8],[-37,-296,7,80],[-34,-290,192,6],[155,-218,22,470],[-291,-218,11,465],[-70,-448,505,11],[10,-80,1,160],[-10,-80,1,160]]){
   let dx=w>h?w/2:0,dz=w>h?0:h/2
   trace([[x-dx,z-dz],[x+dx,z+dz]])
  }
  for(let k=12;k>0;k--){g.lineWidth=.7+k*.24;g.strokeStyle='rgb('+[1,1,1].map(()=>255-k*19).join(',')+')';g.stroke()}
 })
 cleared.flipY=false;cleared.colorSpace=T.NoColorSpace
 frostMap=texture(512,512,g=>{
  for(let size of [8,24,81,256,512]){
   const c=document.createElement('canvas');c.width=c.height=size
   let ctx=c.getContext('2d'),d=ctx.createImageData(size,size)
   for(let i=0;i<d.data.length;i+=4){d.data[i]=Math.random()*255;d.data[i+3]=255}
   ctx.putImageData(d,0,0);g.globalAlpha=size===8?1:.32;g.drawImage(c,0,0,512,512)
  }
 })
 frostMap.colorSpace=T.NoColorSpace
 if(sky.material.uniforms)sky.material.uniforms.winter=winter
 for(const root of [land,world])root.traverse(o=>{
  const m=o.material
  if(!(m?.isMeshLambertMaterial||m?.isMeshStandardMaterial||m?.isMeshPhysicalMaterial)||m.transparent||m===pane||m===pondSurface||m===poolWater||winterMats.has(m))return
  winterMats.add(m)
  const road=[wornRoad,dippedRoad,asphalt,brickWalk,paving].includes(m),leaf=m===leafMat||m===shrubMat
  const key=m.customProgramCacheKey(),prev=m.onBeforeCompile
  m.customProgramCacheKey=()=>key+'snow'+road+leaf
  m.onBeforeCompile=function(s,r){
   prev.call(this,s,r)
   Object.assign(s.uniforms,{winter,frostMap:{value:frostMap},cleared:{value:cleared}})
   s.vertexShader='varying vec4 frost;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   vec4 fp=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   fp=instanceMatrix*fp;
   #endif
   frost=vec4((modelMatrix*fp).xyz/1.953125,inverseTransformDirection(transformedNormal,viewMatrix).y);`)
   const wDecl=/\buniform\s+float\s+winter\b/.test(s.fragmentShader)?'':'uniform float winter;'
   s.fragmentShader='varying vec4 frost; '+wDecl+'uniform sampler2D frostMap,cleared;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   if(winter>.5){
    vec2 q=frost.xz+frost.y*.22;
    float n=texture2D(frostMap,q*.061).r;
    float grit=texture2D(frostMap,q*.83).r;
    float cover=${leaf?'smoothstep(.42,.88,abs(frost.w)+n*.89-.46)':road?'smoothstep(.26,.6,frost.w)*(1.-.86*smoothstep(.12,.77,texture2D(cleared,(frost.xz+vec2(320.,452.))/512.).r+(.5-n)*1.59+(.5-grit)*.56))':'smoothstep(.29,.82,frost.w+.58*(n-.5))*(.958+.042*n)'};
    vec3 baseSnow=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15))),${leaf?'.76':'.31'})*${leaf?'vec3(.29,.52,.62)':road?'vec3(.55,.68,.79)':'vec3(.9,.96,1.)'};
    ${road?`float grazing=pow(1.-clamp(abs(normalize(cameraPosition-frost.xyz*1.953125).y),0.,1.),4.);
    float glint=smoothstep(.42,.75,texture2D(frostMap,q*vec2(.42,1.8)).r+.35*(n-.5));
    baseSnow+=grazing*(.08+glint*.31)*vec3(.83,.93,1.);`:''}
    diffuseColor.rgb=mix(baseSnow,vec3(.83,.865,.91)*(.87+.17*n+.096*grit+.085*(grit-texture2D(frostMap,q*.83+vec2(.013,.009)).r)),cover);
   }`)
  }
  m.needsUpdate=true
 })
 snowGeo=new T.BufferGeometry()
 snowGeo.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:3*(safeMode?17500:68000)},()=>Math.random()*64),3))
 flakes=new T.Points(snowGeo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime,storm:{value:1},flakeScale:{value:1}},vertexShader:`
  uniform float uTime,flakeScale,storm; varying float softness;
  varying float alpha;
  void main(){
  float seed=fract(position.x*3.1);
  float nearLayer=step(.79,seed);
  float span=mix(73.,27.,nearLayer);
  float size=fract(position.z*42.63);
  float t=uTime*(.7+.43*size);
  vec3 p=position+vec3(.65*uTime+(.72+storm)*sin(t+position.z)+storm*sin(.85*uTime)+.5*sin(.6*t),-t*(1.65+seed),.44*cos(position.y+t));
  p=mod(p-cameraPosition+span*.5,span)-span*.5;
  float d=length(p);
  softness=1.-smoothstep(1.,5.,d);
  alpha=(1.-smoothstep(.29,.5,d/span))*smoothstep(.52,2.,d)*(.47+.48*size);
  gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
  gl_PointSize=clamp(flakeScale*(30.+(99.+66.*storm)*size*size)/max(.1,gl_Position.w),1.,26.*flakeScale);
  }`,fragmentShader:`varying float alpha,softness;
  void main(){
  vec2 q=gl_PointCoord-.5;
  q.x=(q.x+.24*q.y)*1.25;
  float a=1.-smoothstep(.19-.18*softness,.5,length(q));
  gl_FragColor=vec4(.99,.99,1.,alpha*a*(1.-.68*softness));
  }`}))
 flakes.frustumCulled=false;scene.add(flakes)
 setSnowLevel(snowLevel)
}
// Uneven drifts follow each surveyed road edge. Leave the travel lane clear.
function makeDrifts(){
 const pos=[],idx=[],colors=[]
 for(const {frames,y} of roads9)for(const side of [-1,1]){
  frames.forEach(([x,z,u,v],i)=>{
   const width=.52+.13*sin(i*.53)+.08*cos(i*1.32)
   const rise=(.135+.041*sin(i*.71)+.029*cos(i*1.65))*min(1,i/5,(frames.length-1-i)/5)
   for(let j=0;j<=8;j++){
    const f=j/4-1,r=side*(roadRadius+.08+f*width)
    const k=pos.length/3
    const h=rise*Math.sqrt(max(0,1-f*f))*(1+.08*sin(i*34+j*19))
    pos.push(x+r*u,y-.02+h,z+r*v)
    const c=.76+.21*(1-f*f)
    colors.push(c*.88,c*.94,c)
    if(i&&j)idx.push(k-10,k-9,k,k-10,k,k-1)
   }
  })
 }
 // Rounded snow lips follow the exposed front edge of each tread.
 function ridge(x,y,z,dx,dz,len,width,h,seed){
  // Ground-level drifts need continuous support across the entire strip.
  // patchGround cuts out the sunken track and the two garage ramps.
  if(y===0){
   const rx=abs(dx)*len*.5+abs(dz)*width*1.27
   const rz=abs(dz)*len*.5+abs(dx)*width*1.27
   if(holes.some(([l,r,n,s])=>x+rx>=l&&x-rx<=r&&z+rz>=n&&z-rz<=s))return
  }
  const count=Math.ceil(len/.13)
  for(let i=0;i<=count;i++){
   const t=(i/count-.5)*len,phase=seed+t*2.3
   const bump=(.84+.22*sin(phase)+.16*cos(phase*4)+.1*sin(i*13))*min(1,i/2,(count-i)/2)
   for(let j=0;j<=6;j++){
    const k=pos.length/3,f=j/3-1
    const w=f*width*(.92+.16*cos(phase)+.11*sin(i*2))
    pos.push(x+dx*t-dz*w,y-.008+h*bump*Math.sqrt(max(0,1-f*f)),z+dz*t+dx*w)
    const l=.95-.14*f*f
    colors.push(l*.93,l*.97,l)
    if(i&&j)idx.push(k-8,k-7,k,k-8,k,k-1)
   }
  }
 }
 for(let n=0;n<4;n++)for(const sign of [-1,1]){
  const w=5.95-n*.32,d=6.5-n*.34,y=.215+n*.16
  ridge(0,y,-62+sign*(d-.051),1,0,2*w,.105,.061,n+sign)
  ridge(sign*(w-.051),y,-62,0,1,2*d,.107,.055,3*n+sign)
 }
 for(let k=0;k<2;k++)for(let i=0;i<14;i++){
  ridge(74.47,.057+1.8665*(k+(i+1)/14),-255.5+9.5*k+.047+i*.5,1,0,3.94,.11,.054,i+k)
 }
 // Low uneven mounds at the bases of trees on open grass.
 for(const [x,z] of trees){
  if(abs(x)>275||z>0||z< -439||surfaceAt(x,z)!=='grass')continue
  const angle=x*.75+z
  for(let i=0;i<(safeMode?1:3);i++){
   const a=angle+i*2.1
   ridge(x+.36*sin(a),0,z+.36*cos(a),cos(a),-sin(a),1.25+.38*sin(x+i),.46,.14+.052*cos(z+i),a)
  }
 }
 // Wind-blown patches between trees, kept off paths and hard surfaces.
 for(let x=-264;x<145;x+=6)for(let z=-430;z<0;z+=6){
  const u=x+2*sin(z*7+x),v=z+2*cos(x*17-z)
  if(surfaceAt(u,v)!=='grass'||onRoad(u,v,4))continue
  if(surfaceAt(u+1.3,v)!=='grass'||surfaceAt(u-1.3,v)!=='grass')continue
  ridge(u,0,v,cos(x+z),sin(x+z),2.1+.85*sin(z),.87+.28*cos(x),.064+.028*sin(x*17+z),x-z)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(idx);g.computeVertexNormals()
 const mesh=new T.Mesh(g,mat({vertexColors:true,side:T.DoubleSide}))
 mesh.receiveShadow=true;land.add(mesh);return mesh
}
let drifts,renderedWinterFrames=0
let rainy=false,snowy=false,aud,wind,buffer,muted=false,previousStep=0
let mixState='',footBus,canopy,master,lastClip=-1,landingTime=-1
function samplePCM(encoded){
 const raw=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 const pcm=new Int16Array(raw.buffer),b=aud.createBuffer(1,pcm.length,24000)
 const dst=b.getChannelData(0)
 for(let i=0;i<pcm.length;i++)dst[i]=pcm[i]/32768
 return b
}
function loadPCM(src,cb){
 if(!src)return
 if(/^(?:https?:\/\/|\/assets\/)/.test(src)){
  fetch(src).then(r=>r.arrayBuffer()).then(ab=>{
   if(!aud)return
   const pcm=new Int16Array(ab),b=aud.createBuffer(1,pcm.length,24000)
   const dst=b.getChannelData(0)
   for(let i=0;i<pcm.length;i++)dst[i]=pcm[i]/32768
   cb(b)
  }).catch(()=>{})
 }else{
  try{cb(samplePCM(src))}catch(e){}
 }
}
/* Footsteps - sneakers on concrete (running) by AlexMurphy53
https://freesound.org/people/AlexMurphy53/sounds/580432/
CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
concrete_11a_sneakers_walk.wav by sturmankin
https://freesound.org/people/sturmankin/sounds/272259/
CC0 https://creativecommons.org/publicdomain/zero/1.0/
Edited into individual steps, resampled, normalized and filtered.
 */
let sneakers,lastSole=-1,boots,contacts,grassIndex=0,ballIndex=0
// v55-MAX: 环境白噪/风噪的独立音量（只缩放 canopy/wind 两个环境总线，不影响脚步、球声、master）。
let ambientVolume=.30
try{const av=parseFloat(localStorage.getItem('campusAmbientVolume'));if(Number.isFinite(av))ambientVolume=Math.min(1,Math.max(0,av))}catch(e){}
// Switch the mix on scene changes, independently of render speed.
function syncCampusAudio(){
 if(!aud)return
 const state=[snowy,inside,muted,snowLevel,document.hidden,ambientVolume].join('/')
 if(state===mixState)return
 mixState=state
 const now=aud.currentTime
 function fade(node,value,seconds){
  const a=node.gain
  a.cancelScheduledValues(now)
  a.setValueAtTime(a.value,now)
  a.linearRampToValueAtTime(value,now+seconds)
 }
 if(footBus){
  const old=footBus
  fade(old,0,.028)
  setTimeout(()=>old.disconnect(),80)
 }
 footBus=aud.createGain()
 footBus.connect(master)
 fade(master,muted||document.hidden?0:1,.025)
 fade(canopy,!snowy&&!inside?1.68*ambientVolume:0,.12)
 fade(wind,snowy&&!inside?(.048+.021*snowLevel)*ambientVolume:0,.12)
}
document.addEventListener('visibilitychange',syncCampusAudio)
function audioLabel(){
 $('sound').textContent=muted?'音效关':aud?.state==='running'?'音效开':'开启音效'
}
function unlockCampusAudio(){
 if(muted||!window.AudioContext)return
 if(!aud){
  aud=new AudioContext();aud.onstatechange=audioLabel
  master=aud.createGain()
  const limiter=aud.createDynamicsCompressor()
  limiter.threshold.value=-9;limiter.knee.value=6;limiter.ratio.value=8
  limiter.attack.value=.002;limiter.release.value=.13
  master.connect(limiter).connect(aud.destination)
  loadPCM('PCM_sneakers',b=>{sneakers=b})
  loadPCM('PCM_snowsteps',b=>{boots=b})
  loadPCM('PCM_contacts',b=>{contacts=b})
  canopy=aud.createGain();canopy.gain.value=0;canopy.connect(master)
  loadPCM('PCM_leaves',b=>{
   if(!aud||!canopy)return
   const leavesLoop=aud.createBufferSource()
   leavesLoop.buffer=b;leavesLoop.loop=true
   leavesLoop.connect(canopy);leavesLoop.start()
  })
  buffer=aud.createBuffer(1,aud.sampleRate*6,aud.sampleRate)
  let data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  wind=aud.createGain();wind.gain.value=0;wind.connect(master)
  let src=aud.createBufferSource(),filter=aud.createBiquadFilter()
  src.buffer=buffer;src.loop=true;filter.frequency.value=460
  src.connect(filter).connect(wind);src.start()
 }
 syncCampusAudio()
 if(aud.state!=='running')aud.resume().then(audioLabel)
 audioLabel()
}
for(let event of ['pointerdown','keydown','click','touchend'])addEventListener(event,e=>{
 if(!window.__campusGateLocked&&e.target!==$('sound')&&!e.repeat)unlockCampusAudio()
},true)
audioLabel()
function impactSound(kind,side=0,heavy=false){
 if(!aud||muted)return
 const t=aud.currentTime,pan=aud.createStereoPanner()
 pan.pan.value=side*.14;pan.connect(['ball','rim','palm','swish','squeak'].includes(kind)?master:footBus)
 function hit(hz,amp,duration,delay=0,end=0,q=1.2){
  const start=t+delay,g=aud.createGain()
  const src=end?aud.createOscillator():aud.createBufferSource()
  if(end){
   src.frequency.setValueAtTime(hz,start);src.frequency.exponentialRampToValueAtTime(end,start+duration)
   src.connect(g);src.start(start);src.stop(start+duration)
  }else{
   const f=aud.createBiquadFilter()
   f.type='bandpass';f.frequency.value=hz*(.94+.12*Math.random());f.Q.value=q
   src.buffer=buffer;src.connect(f).connect(g);src.start(start,Math.random()*5,duration)
  }
  g.connect(pan);g.gain.setValueAtTime(0,start)
  g.gain.linearRampToValueAtTime(amp*(heavy?1.28:1),start+.008)
  g.gain.exponentialRampToValueAtTime(.0001,start+duration)
 }
 function recorded(index,amp){
  if(!contacts)return
  const source=aud.createBufferSource(),level=aud.createGain()
  source.buffer=contacts
  level.gain.value=amp
  source.connect(level).connect(pan)
  source.start(t,index*.4,.4)
 }
 const r=.88+.24*Math.random()
 if(kind==='snow'){
  if(!boots)return
  const src=aud.createBufferSource(),g=aud.createGain()
  src.buffer=boots;src.connect(g).connect(pan)
  lastClip=heavy?[1,4,5,7][Math.floor(Math.random()*4)]:(lastClip+1+Math.floor(Math.random()*8))%9
  g.gain.value=heavy?.46:.28
  src.playbackRate.value=(heavy?.91:1)*(.96+.08*Math.random())
  if(heavy){
   hit(380,.14,.16,.006,0,.9)
   hit(1450,.05,.22,.028,0,.8)
  }
  src.start(t,lastClip*.5,.5)
 }else if(kind==='swish'){
  recorded(8+Math.floor(Math.random()*3),.64)
 }else if(kind==='squeak'){
  recorded(11,.28)
 }else if(kind==='ball'){
  recorded([5,12,6,13][ballIndex++%4],.48);hit(173,.13,.23,0,89)
 }else if(kind==='rim'){
  recorded(7,.5);hit(220,.17,.33,0,111);hit(532,.088,.62,0,514);hit(1070,.047,.42,0,1058)
  hit(2700,.34,.13);hit(4400,.12,.36,.038)
 }else if(kind==='palm')hit(1250,.12,.085)
 else if(kind==='grass'){
  // 草地：柔和草叶摩擦 + 低沉松软泥土闷响
  grassIndex=(grassIndex+1+Math.floor(Math.random()*4))%5
  recorded(grassIndex,heavy?.76:.54)
  hit(155,.065,.17,0,78)
 }else{
  if(!sneakers)return
  const fast=heavy||keys.ShiftLeft||keys.ShiftRight||Math.hypot(joyX,joyY)>.86
  let pair=Math.floor(Math.random()*6)
  if(pair===lastSole)pair=(pair+1)%6
  lastSole=pair
  const index=(fast?12:0)+pair*2+(side>0?1:0)
  const sole=aud.createBufferSource(),tone=aud.createBiquadFilter(),gain=aud.createGain()
  sole.buffer=sneakers;sole.playbackRate.value=(heavy?.88:1)*(.97+.06*Math.random())
  tone.type='lowpass';tone.frequency.value=kind==='asphalt'?4100:kind==='brick'?7800:9600
  gain.gain.value=(heavy?.91:fast?.69:.56)*(.93+.12*Math.random())
  sole.connect(tone).connect(gain).connect(pan)
  if(inside||underTeachingRoof(actor.position.x,actor.position.z)){
   const delay=aud.createDelay(),echo=aud.createGain()
   delay.delayTime.value=.047;echo.gain.value=.13
   gain.connect(delay).connect(echo).connect(pan)
  }
  sole.start(t,index*.3,.3)
  return
 }
 if(heavy){
  hit(118,kind==='snow'?.085:.11,.22,0,54)
  if(kind!=='snow'){
   hit(320,.055,.16,.025,140)
  }
 }
}
const flatSurfaces=[]
for(const {base,g,m,inst} of batches.values()){
 if(base!==land||m.transparent||m===ao||g.type!=='PlaneGeometry')continue
 if(!g.boundingBox)g.computeBoundingBox()
 for(const [matrix,tint] of inst){
  if(Math.abs(matrix.elements[9])<.8)continue
  const box=g.boundingBox.clone().applyMatrix4(matrix)
  if(box.min.y<-.001||box.max.y>.14||box.max.y-box.min.y>.001)continue
  const e=matrix.elements
  const width=(g.boundingBox.max.x-g.boundingBox.min.x)*Math.hypot(e[0],e[2])
  const depth=(g.boundingBox.max.y-g.boundingBox.min.y)*Math.hypot(e[4],e[6])
  if(min(width,depth)<.65)continue // Ignore markings and narrow decorative joints.
  const kind=m===wornRoad||m===asphalt?'asphalt':m===paving||m===brickWalk?'brick':m===campusLawn||m===grass&&tint.g>tint.r&&tint.g>tint.b?'grass':'cement'
  const inv=abs(e[0]*e[2])>.00001?matrix.clone().invert():null
  flatSurfaces.push({box,kind,inv,bounds:g.boundingBox})
 }
}
flatSurfaces.sort((a,b)=>b.box.max.y-a.box.max.y)
function surfaceAt(x,z){
 if(libraryForecourt(x,z))return "cement"
 if(onCourtDeck(x,z))return "cement"
 if(isFieldGround(x,z))return Math.hypot(x-fx,max(0,abs(z-fz)-42.18))<36.5?'grass':'cement'
 if(onNewPath(x,z))return 'brick'
 if(x>=-118&&x<=55&&z>=-330&&z<=-270){
  if(onEastPlaza(x,z)||abs(x-px)<3&&abs(z-pz)<3)return 'cement'
  for(const [w,pts] of gardenPaths)for(let j=1;j<pts.length;j++){
   const [a,b]=pts[j-1],dx=pts[j][0]-a,dz=pts[j][1]-b
   const k=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1)
   if((x-a-dx*k)**2+(z-b-dz*k)**2<(w*.5+.08)**2)return 'brick'
  }
  if(hill(x,z)>.025)return 'grass'
 }
 if(abs(x)<22&&z>=-182&&z<=6)return 'brick'
 if(onRoad(x,z))return 'asphalt'
 if(onRoad(x,z,2.35))return 'brick'
 for(const {box,kind,inv,bounds} of flatSurfaces){
  if(x<box.min.x||x>box.max.x||z<box.min.z||z>box.max.z)continue
  if(inv){
   const p=V(x,box.max.y,z).applyMatrix4(inv)
   if(p.x<bounds.min.x||p.x>bounds.max.x||p.y<bounds.min.y||p.y>bounds.max.y)continue
  }
  return kind
 }
 return 'grass'
}
// Cull whole clumps, including the wind-swept blade tips, before first render.
// Project the actual paved triangles once. Includes curved shoulders, intersections
// and standalone patches that do not belong to the road centreline network.
window.__pavedReady=false
let pavedMask=null
function buildPavedFootprint(){
 if(pavedMask)return
 const size=1024,scale=2
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d')
 ctx.setTransform(scale,0,0,scale,320*scale,452*scale)
 const mask=new Uint8Array(size*size)
 const raw=new Uint8Array(size*size)
 for(const support of [true,false]){
  ctx.clearRect(-320,-452,512,512)
  ctx.fillStyle='#000'
  ctx.beginPath()
  let verts=0
  const flush=()=>{if(verts){ctx.fill();ctx.beginPath();verts=0}}
  for(const {base,g,m,inst} of batches.values()){
   if(base!==land||m.transparent||m===ao||m===leafMat||m===shrubMat)continue
   const lawn=m===campusLawn||m===slopeLawn
   if(support&&!lawn&&m!==grass||!support&&lawn)continue
   const road=[wornRoad,dippedRoad,brickWalk,asphalt,paving].includes(m)
   const a=g.attributes.position,idx=g.index
   if(!g.boundingBox)g.computeBoundingBox()
   const bb=g.boundingBox
   const isPlane=g.type==='PlaneGeometry'
   const posArr=a.array,idxArr=idx?idx.array:null
   const count=idxArr?idxArr.length:a.count
   const isSimple=isPlane||g===cube||g.type.includes('Cylinder')||(inst.length>1&&a.count>12)||(!road&&!lawn&&count>6000)
   for(const [matrix,tint] of inst){
    const green=m===grass&&tint.g>tint.r&&tint.g>tint.b
    if(support!==(lawn||green))continue
    const e=matrix.elements
    if(isSimple){
     if(!road&&!lawn){
      const mnX=bb.min.x,mxX=bb.max.x,mnY=bb.min.y,mxY=bb.max.y,mnZ=bb.min.z,mxZ=bb.max.z
      const cx0=(mnX+mxX)*.5,cy0=(mnY+mxY)*.5,cz0=(mnZ+mxZ)*.5
      const hx=(mxX-mnX)*.5,hy=(mxY-mnY)*.5,hz=(mxZ-mnZ)*.5
      const wcY=e[1]*cx0+e[5]*cy0+e[9]*cz0+e[13]
      const heY=Math.abs(e[1])*hx+Math.abs(e[5])*hy+Math.abs(e[9])*hz
      const minWY=wcY-heY,maxWY=wcY+heY
      if(maxWY<-.01||maxWY>8)continue
      if(minWY>.38){
       const wcX=e[0]*cx0+e[4]*cy0+e[8]*cz0+e[12],heX=Math.abs(e[0])*hx+Math.abs(e[4])*hy+Math.abs(e[8])*hz
       const wcZ=e[2]*cx0+e[6]*cy0+e[10]*cz0+e[14],heZ=Math.abs(e[2])*hx+Math.abs(e[6])*hy+Math.abs(e[10])*hz
       if(!(wcX-heX<55&&wcX+heX>-118&&wcZ-heZ<-270&&wcZ+heZ>-330))continue
      }
      if(g===cube&&maxWY-minWY>.46)continue
      const heX=Math.abs(e[0])*hx+Math.abs(e[4])*hy+Math.abs(e[8])*hz
      const heZ=Math.abs(e[2])*hx+Math.abs(e[6])*hy+Math.abs(e[10])*hz
      if(Math.min(heX,heZ)*2<.12)continue
     }
     let x0,x1,y0,y1,z0,z1
     if(isPlane){
      x0=bb.min.x;x1=bb.max.x;y0=bb.min.y;y1=bb.max.y
      ctx.moveTo(e[0]*x0+e[4]*y0+e[12],e[2]*x0+e[6]*y0+e[14])
      ctx.lineTo(e[0]*x1+e[4]*y0+e[12],e[2]*x1+e[6]*y0+e[14])
      ctx.lineTo(e[0]*x1+e[4]*y1+e[12],e[2]*x1+e[6]*y1+e[14])
      ctx.lineTo(e[0]*x0+e[4]*y1+e[12],e[2]*x0+e[6]*y1+e[14])
     }else{
      x0=bb.min.x;x1=bb.max.x;z0=bb.min.z;z1=bb.max.z
      ctx.moveTo(e[0]*x0+e[8]*z0+e[12],e[2]*x0+e[10]*z0+e[14])
      ctx.lineTo(e[0]*x1+e[8]*z0+e[12],e[2]*x1+e[10]*z0+e[14])
      ctx.lineTo(e[0]*x1+e[8]*z1+e[12],e[2]*x1+e[10]*z1+e[14])
      ctx.lineTo(e[0]*x0+e[8]*z1+e[12],e[2]*x0+e[10]*z1+e[14])
     }
     ctx.closePath()
     verts+=4
     if(verts>8192)flush()
    }else{
     if(!road&&!lawn){
      const b=bb.clone().applyMatrix4(matrix)
      if(b.max.y<-.01||b.max.y>8||b.min.y>.38&&!(b.min.x<55&&b.max.x>-118&&b.min.z<-270&&b.max.z>-330))continue
      if(min(b.max.x-b.min.x,b.max.z-b.min.z)<.12)continue
      if(!green&&a.count>1800&&g.type!=='BufferGeometry')continue
      if(g.type!=='ShapeGeometry'&&g.type!=='BufferGeometry')continue
     }
     const e0=e[0],e4=e[4],e8=e[8],e12=e[12],e2=e[2],e6=e[6],e10=e[10],e14=e[14]
     for(let k=0;k<count;k++){
      const o=(idxArr?idxArr[k]:k)*3
      const vx=posArr[o],vy=posArr[o+1],vz=posArr[o+2]
      const px=e0*vx+e4*vy+e8*vz+e12,pz=e2*vx+e6*vy+e10*vz+e14
      if(k%3===0)ctx.moveTo(px,pz)
      else ctx.lineTo(px,pz)
      if(k%3===2)ctx.closePath()
     }
     verts+=count
     if(verts>8192)flush()
    }
   }
  }
  flush()
  const pixels=ctx.getImageData(0,0,size,size).data
  if(support){
   for(let i=0;i<mask.length;i++)if(pixels[4*i+3])mask[i]=1
  }else{
   for(let i=0;i<raw.length;i++)raw[i]=pixels[4*i+3]?1:0
   for(let y=0;y<size;y++){
    const row=y*size
    for(let x=0;x<size;x++){
     if(raw[row+x]||(x>0&&raw[row+x-1])||(x<size-1&&raw[row+x+1]))mask[row+x]=2
    }
   }
   for(let y=0;y<size;y++){
    const row=y*size
    for(let x=0;x<size;x++){
     if((y>0&&raw[row-size+x])||(y<size-1&&raw[row+size+x]))mask[row+x]=2
    }
   }
  }
 }
 pavedMask=mask
 window.__pavedReady=true
}
function pavedFootprint(x,z){
 if(!pavedMask)return false
 let ix=Math.floor((x+320)*2),iz=Math.floor((z+452)*2)
 if(ix<0)ix=0;else if(ix>=1024)ix=1023
 if(iz<0)iz=0;else if(iz>=1024)iz=1023
 return pavedMask[iz*1024+ix]!==1
}
function supportsGrass(x,z,blkList=blocks,flatList=flatSurfaces){
 if(pavedFootprint(x,z)||pavedFootprint(x-.45,z)||pavedFootprint(x+.45,z)||pavedFootprint(x,z-.45)||pavedFootprint(x,z+.45))return false
 if(libraryForecourt(x,z))return false
 if(abs(x-underpassX)<underpassHalf+.8&&z<=underpassZ0+1&&z>=underpassZ1-1)return false
 if(teachingPavement(x,z))return false
 if(isFieldGround(x,z))return false
 if(onCourtDeck(x,z,1.15))return false
 if(abs(x-pondX)<7.4&&abs(z-pondZ)<7.4)return false
 if(onNewPath(x,z)||onRoad(x,z,2.7)||nearGardenWay(x,z,.55)||abs(x)<23&&z>-183&&z<6||Math.hypot(x,z-tz)<hallPlaza+.5)return false
 if(surfaceAt(x,z)!=='grass')return false
 for(const b of blkList){
  const u=x-b.x,v=z-b.z
  if(b.round){if(Math.hypot(u,v)<b.w+.55)return false;continue}
  if(abs(u*b.c-v*b.s)<b.w+.45&&abs(u*b.s+v*b.c)<b.d+.45)return false
 }
 for(const {box,kind,inv,bounds} of flatList){
  if(kind==='grass'||x<box.min.x-.45||x>box.max.x+.45||z<box.min.z-.45||z>box.max.z+.45)continue
  if(!inv)return false
  const q=V(x,box.max.y,z).applyMatrix4(inv)
  if(q.x>=bounds.min.x-.45*Math.hypot(inv.elements[0],inv.elements[8])&&q.x<=bounds.max.x+.45*Math.hypot(inv.elements[0],inv.elements[8])&&q.y>=bounds.min.y-.45*Math.hypot(inv.elements[1],inv.elements[9])&&q.y<=bounds.max.y+.45*Math.hypot(inv.elements[1],inv.elements[9]))return false
 }
 return true
}
const grassCache=new Map()
for(const {o} of meadowTiles)o.visible=false
window.__initDeferredGrass=()=>{
 if(window.__deferredGrassDone)return
 window.__deferredGrassDone=true
 buildPavedFootprint()
 if(typeof window.__buildMeadowTiles==='function')window.__buildMeadowTiles()
 const meadowBlocks=blocks.filter(b=>{
  const r=b.round?b.w+2:Math.hypot(b.w,b.d)+2
  return b.x+r>=-115&&b.x-r<=-17&&b.z+r>=-191&&b.z-r<=-155
 })
 const meadowFlats=flatSurfaces.filter(f=>f.kind!=='grass'&&f.box.max.x>=-115&&f.box.min.x<=-17&&f.box.max.z>=-191&&f.box.min.z<=-155)
 for(const {o} of meadowTiles){
  let count=0
  const matrix=new T.Matrix4()
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,matrix)
   const x=matrix.elements[12],z=matrix.elements[14]
   if(supportsGrass(x,z,meadowBlocks,meadowFlats))o.setMatrixAt(count++,matrix)
  }
  o.count=count;o.instanceMatrix.needsUpdate=true
 }
 grassCache.clear()
 if(typeof rtCreateGrass==='function'&&!rtGrass){
  rtCreateGrass()
  if(rtGrass&&typeof rtPresets!=='undefined'&&rtPresets[rtState.q])rtGrass.count=Math.floor(rtGrassMax*rtPresets[rtState.q].grass)
 }
 dirty=true
}
function stepSound(side,heavy=false){
 if(heavy)landingTime=uTime.value
 else if(uTime.value-landingTime<.24)return
 const {x,z,y}=actor.position
 impactSound(inside||underTeachingRoof(x,z)?'cement':snowy?'snow':teachingPavement(x,z)||y>.15&&hill(x,z)<=.025?'cement':surfaceAt(x,z),side,heavy)
}

const tread=texture(64,128,g=>{
 const shoe=new Path2D('M29 9 C53 6 58 38 48 65 Q44 76 48 92 C54 124 11 125 14 96 Q18 76 11 57 C5 33 13 11 29 9Z')
 g.shadowBlur=10;g.shadowColor='#fff';g.shadowOffsetY=5
 g.lineWidth=5;g.strokeStyle='#899cab';g.stroke(shoe)
 g.fillStyle='#fff';g.fill(shoe);g.shadowBlur=0;g.clip(shoe)
 const shade=g.createLinearGradient(7,5,38,113)
 ;['#465865','#8499ac','#b7c9d6','#758999'].forEach((c,i)=>shade.addColorStop(i/3,c))
 g.fillStyle=shade;g.fillRect(0,0,64,128)
 for(let i=22;i<116;i+=7)for(const side of [-1,1]){
   g.save();g.translate(32,i);g.rotate(side*-.24)
   g.fillStyle='#516677';g.fillRect(3*side,0,side*17,3)
   g.fillStyle='#deebee';g.fillRect(3*side,3,side*17,1.5);g.restore()
 }
})
const prints=[],printGeo=new T.PlaneGeometry(.169,.32,18,32)
// Raised lip with a recessed tread; keep the sole above the walking mesh.
const solePos=printGeo.attributes.position
for(let i=0;i<solePos.count;i++){
 const x=solePos.getX(i),y=solePos.getY(i)
 const r=Math.hypot(x/.054,y/.132)
 solePos.setZ(i,.013*Math.exp(-((r-1)**2)/.045)-.006*max(0,1-r))
}
let lastPrint=0,snowLevel=2
function setSnowLevel(level){
 snowLevel=level
 $('intensity').textContent=['小雪','中雪','大雪'][level]
 if(snowGeo&&flakes){
  snowGeo.setDrawRange(0,Math.floor(snowGeo.attributes.position.count*[.16,.48,1][level]))
  flakes.material.uniforms.storm.value=level*.5
 }
 dirty=true
}
$('intensity').onclick=()=>setSnowLevel((snowLevel+1)%3)
setSnowLevel(2)
let rainField=null
function ensureRainField(){
 if(rainField)return rainField
 const count=4700,points=new Float32Array(count*6)
 const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(points,3)
 geo.setAttribute('position',pos)
 for(let i=0;i<points.length;i+=6){
  points[i]=Math.random()*44-22;points[i+1]=Math.random()*24-7;points[i+2]=Math.random()*44-22
 }
 const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xc4def5,transparent:true,opacity:.36,depthWrite:false}))
 lines.frustumCulled=false;lines.visible=false;project.add(lines)
 rainField=dt=>{
  lines.visible=rainy&&!inside
  if(!lines.visible)return
  const p=lines.position.copy(cam.position).divideScalar(siteScale)
  for(let i=0;i<points.length;i+=6){
   let x=points[i]+dt*2.1,y=points[i+1]-dt*(14+i%7),z=points[i+2]
   if(y< -7)y+=24
   if(x>22)x-=44
   points[i]=x;points[i+1]=y
   const sheltered=y+p.y<19&&underTeachingRoof(p.x+x,p.z+z)
   points[i+3]=sheltered?x:x-.042;points[i+4]=sheltered?y:y+.31+i%5*.028;points[i+5]=z
  }
  pos.needsUpdate=true
  scene.fog.density*=mode?2.4:1.5
 }
 return rainField
}
function setWinter(on,rain=false){
 if(on)ensureWinterAssets()
 rainy=rain&&!on
 $('rain').setAttribute('aria-pressed',rainy)
 asphalt.roughness=rainy?.27:.95
 asphalt.color.setScalar(rainy?.63:1)
 paving.roughness=rainy?.39:.9
 snowy=on
 syncCampusAudio()
 $('regular').setAttribute('aria-pressed',!on&&!rainy);$('snow').setAttribute('aria-pressed',on)
 $('intensity').hidden=!on
 if(!on){for(let p of prints)p.visible=false;light()}
 previousStep=Math.floor(steps/pi);dirty=true
}
let switchingSnow=false
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(resolve))
async function changeSeason(on,rain=false){
 if(switchingSnow||(on===snowy&&rain===rainy))return
 switchingSnow=true
 const canvas=render.domElement
 $('regular').disabled=$('snow').disabled=true
 try{
  unlockCampusAudio()
  canvas.style.transition='filter 280ms ease'
  canvas.style.filter='blur(14px)'
  await nextPaint()
  await new Promise(resolve=>setTimeout(resolve,300))
  setWinter(on,rain)
  const start=renderedWinterFrames
  while(renderedWinterFrames-start<2){dirty=true;await nextPaint()}
 }finally{
  canvas.style.transition='filter 480ms ease-out'
  canvas.style.filter='none'
  switchingSnow=false
  $('regular').disabled=$('snow').disabled=false
 }
}
$('regular').onclick=()=>changeSeason(false)
$('rain').onclick=()=>changeSeason(false,true)
$('snow').onclick=()=>changeSeason(true)
$('sound').onclick=()=>{muted=!muted&&aud?.state==='running';unlockCampusAudio();syncCampusAudio();audioLabel();$('sound').blur()}
setWinter(new URLSearchParams(location.search).get('snow')==='1')
function winterFrame(dt){
 if(rainy&&!inside)ensureRainField()(dt)
 else if(rainField)rainField(dt)
 const active=snowy&&!inside
 if(active&&!winterShadersReady)ensureWinterAssets()
 if(active&&!drifts)drifts=makeDrifts()
 if(drifts)drifts.visible=active
 if(flakes){
  flakes.material.uniforms.flakeScale.value=clamp(render.domElement.height/900,.7,1.9)
  flakes.visible=active
 }
 winter.value=active?1:0
 syncCampusAudio()
 const step=Math.floor(steps/pi),landed=step>previousStep
 previousStep=step
 if(mode&&landed&&!air&&!vy&&!riding&&!flying&&moving>.01)stepSound(step%2?1:-1)
 if(!active)return
 scene.fog.density*=mode?1.8+snowLevel*.54:1.35+snowLevel*.20
 if(timePhase===1)scene.fog.color.setHex(0xdbe2ea)
 for(const p of prints)if(p.visible)p.material.opacity=.86*clamp((52-uTime.value+p.userData.at)/14,0,1)
 if(!mode||air>.01||riding||flying||basketball.busy||moving<.01)return
 if(!landed)return
 const side=step%2?1:-1

 if(prints.length<64){
  const mark=new T.Mesh(printGeo,new T.MeshBasicMaterial({map:tread,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  prints.push(mark);land.add(mark)
 }
 const p=prints[lastPrint++%64]
 p.position.copy(actor.position);p.position.x+=side*.088*cos(yaw);p.position.z-=side*.088*sin(yaw)
 p.position.y+=.012;p.rotation.set(-pi/2,yaw-side*.08,0,'YXZ')
 p.userData.at=uTime.value;p.visible=true
}
