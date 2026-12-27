const cleared=texture(2048,2048,g=>{
 g.fillStyle='black';g.fillRect(0,0,2048,2048);g.scale(4,4);g.translate(320,452)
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
const winter={value:0}, frostMap=texture(512,512,g=>{
 for(let size of [8,24,81,256,512]){
  const c=document.createElement('canvas');c.width=c.height=size
  let ctx=c.getContext('2d'),d=ctx.createImageData(size,size)
  for(let i=0;i<d.data.length;i+=4){d.data[i]=Math.random()*255;d.data[i+3]=255}
  ctx.putImageData(d,0,0);g.globalAlpha=size===8?1:.32;g.drawImage(c,0,0,512,512)
 }
})
frostMap.colorSpace=T.NoColorSpace
sky.material.uniforms.winter=winter
sky.material.fragmentShader='uniform float winter;\n'+sky.material.fragmentShader.replace('gl_FragColor=vec4(col',`
col=mix(col,mix(vec3(.74,.79,.83),vec3(.34,.46,.57),smoothstep(0.,.85,r.y)),winter*(1.-uNight)*(.82-.54*dusk));
gl_FragColor=vec4(col`)
const schoolShelterGLSL=`
bool schoolSheltered(vec3 p){
 if(p.x < -119. || p.x > -22. || p.z < -163. || p.z > -23. || p.y>=18.55)return false;
 float z=mod(p.z+43.+24.5,49.)-24.5;
 return (p.x>=-108.3 && p.x<=-39.64 && z>=-7. && z<=4.84)
 || (p.x>=-39.64 && p.x<=-23. && z>=-8.76 && z<=9.64)
 || (p.x>=-118. && p.x<=-98.29 && z>=-20.76 && z<=18.6 && p.y<3.72)
 || (p.x>=-39.64 && p.x<=-36.36 && p.z>=-141. && p.z<=-43. && p.y<7.32);
}`
const winterMats=new Set()
for(const root of [land,world])root.traverse(o=>{
 const m=o.material
  // v55 MAX: PBR materials are MeshStandardMaterial / MeshPhysicalMaterial. Keep the
  // original stylised (Lambert) path too, so winter works on both renderers.
  if(!(m?.isMeshLambertMaterial||m?.isMeshStandardMaterial||m?.isMeshPhysicalMaterial)||m.transparent||m===pane||m===pondSurface||m===poolWater||winterMats.has(m))return
 winterMats.add(m)
 const road=[wornRoad,dippedRoad,asphalt,brickWalk,paving].includes(m),leaf=m===leafMat||m===shrubMat
 const key=m.customProgramCacheKey(),prev=m.onBeforeCompile
 m.customProgramCacheKey=()=>key+'snow'+road+leaf
 m.onBeforeCompile=function(s,r){
  prev.call(this,s,r)
  if([wornRoad,dippedRoad,brickWalk].includes(m)){
   Object.assign(s.uniforms,{rdOn:foliageEnabled,rdAtlas:{value:leafAtlas},rdMask:{value:litterMask}})
   s.fragmentShader='uniform bool rdOn;uniform sampler2D rdAtlas,rdMask;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(rdOn&&winter<.5&&frost.w>.65){
     vec2 lane=frost.xz;
     float shade=texture2D(rdMask,(lane+vec2(320.,452.))/512.).r;
     float pile=smoothstep(.38,.84,shade*1.45+texture2D(frostMap,lane*.13).r*.72);
     vec4 stillLeaf=texture2D(rdAtlas,lane/4.5);
     vec3 lit=vec3(clamp(.42+outgoingLight.g*2.,.42,1.28));
     outgoingLight=mix(outgoingLight,stillLeaf.rgb*lit,stillLeaf.a*pile);
    }
    #include <opaque_fragment>`)
  }
  Object.assign(s.uniforms,{winter,frostMap:{value:frostMap},cleared:{value:cleared}})
  s.vertexShader='varying vec4 frost;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
  vec4 fp=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  fp=instanceMatrix*fp;
  #endif
  frost=vec4((modelMatrix*fp).xyz/1.953125,inverseTransformDirection(transformedNormal,viewMatrix).y);`)
  s.fragmentShader=schoolShelterGLSL+'\nvarying vec4 frost; uniform float winter;uniform sampler2D frostMap,cleared;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  if(winter>.5&&!schoolSheltered(frost.xyz)){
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
})
const snowGeo=new T.BufferGeometry()
snowGeo.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:3*(safeMode?17500:68000)},()=>Math.random()*64),3))
const flakes=new T.Points(snowGeo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime,storm:{value:1},flakeScale:{value:1}},vertexShader:`
 ${schoolShelterGLSL}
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
 if(schoolSheltered((p+cameraPosition)/1.953125))alpha=0.;
 gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
 gl_PointSize=clamp(flakeScale*(30.+(99.+66.*storm)*size*size)/max(.1,gl_Position.w),1.,26.*flakeScale);
 }`,fragmentShader:`varying float alpha,softness;
 void main(){
 vec2 q=gl_PointCoord-.5;
 q.x=(q.x+.24*q.y)*1.25;
 float a=1.-smoothstep(.19-.18*softness,.5,length(q));
 gl_FragColor=vec4(.99,.99,1.,alpha*a*(1.-.68*softness));
 }`}))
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
flakes.frustumCulled=false;scene.add(flakes)
let snowy=false,aud,wind,buffer,muted=false,previousStep=0
let mixState='',footBus,canopy,master,lastClip=-1,landingTime=-1
function samplePCM(encoded){
 const raw=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 const pcm=new Int16Array(raw.buffer),b=aud.createBuffer(1,pcm.length,24000)
 const dst=b.getChannelData(0)
 for(let i=0;i<pcm.length;i++)dst[i]=pcm[i]/32768
 return b
}
let sneakers,lastSole=-1,boots,contacts,grassIndex=0,ballIndex=0
// v55-MAX: 环境白噪/风噪的独立音量（只缩放 canopy/wind 两个环境总线，不影响脚步、球声、master）。
let ambientVolume=.60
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
  sneakers=samplePCM('PCM_sneakers');boots=samplePCM('PCM_snowsteps');contacts=samplePCM('PCM_contacts')
  canopy=aud.createGain();canopy.gain.value=0;canopy.connect(master)
  const leavesLoop=aud.createBufferSource()
  leavesLoop.buffer=samplePCM('PCM_leaves');leavesLoop.loop=true
  leavesLoop.connect(canopy);leavesLoop.start()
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
 function hit(hz,amp,duration,delay=0,end=0){
  const start=t+delay,g=aud.createGain()
  const src=end?aud.createOscillator():aud.createBufferSource()
  if(end){
   src.frequency.setValueAtTime(hz,start);src.frequency.exponentialRampToValueAtTime(end,start+duration)
   src.connect(g);src.start(start);src.stop(start+duration)
  }else{
   const f=aud.createBiquadFilter()
   f.type='bandpass';f.frequency.value=hz*(.94+.12*Math.random())
   src.buffer=buffer;src.connect(f).connect(g);src.start(start,Math.random()*5,duration)
  }
  g.connect(pan);g.gain.setValueAtTime(0,start)
  g.gain.linearRampToValueAtTime(amp*(heavy?1.4:1)*(['grass','asphalt','cement','brick'].includes(kind)?1.72:1),start+.005)
  g.gain.exponentialRampToValueAtTime(.0001,start+duration)
 }
 function recorded(index,amp){
  const source=aud.createBufferSource(),level=aud.createGain()
  source.buffer=contacts
  level.gain.value=amp
  source.connect(level).connect(pan)
  source.start(t,index*.4,.4)
 }
 if(kind==='snow'){
  const src=aud.createBufferSource(),g=aud.createGain()
  src.buffer=boots;src.connect(g).connect(pan)
  lastClip=heavy?[1,4,5,7][Math.floor(Math.random()*4)]:(lastClip+1+Math.floor(Math.random()*8))%9
  g.gain.value=heavy?.76:.49
  src.playbackRate.value=heavy?.91:1
  if(heavy){
   // One compressed snow impact and a short spray of loose grains.
   hit(490,.28,.19,.006)
   hit(2400,.12,.32,.032)
   hit(4800,.054,.31,.061)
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
  grassIndex=(grassIndex+1+Math.floor(Math.random()*4))%5
  recorded(grassIndex,heavy?.76:.54)
  hit(155,.065,.17,0,78)
 }else{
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
  hit(151,kind==='snow'?.135:.14,.31,0,65)
  if(kind!=='snow'){
   // Keep some weight in the midrange on small laptop speakers.
   hit(406,.092,.24,.041,183)
   hit(kind==='grass'?2100:880,.17,.27,.053)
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
const pavedFootprint=(()=>{
 const size=2048,scale=4
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d'),v=V()
 ctx.setTransform(scale,0,0,scale,320*scale,452*scale)
 ctx.lineJoin='round';ctx.lineWidth=1.24
 const mask=new Uint8Array(size*size)
 // Draw lawn support first and let every hard surface veto it, independent of batch order.
 for(const support of [true,false]){
  ctx.clearRect(-320,-452,512,512)
  for(const {base,g,m,inst} of batches.values()){
   if(base!==land||m.transparent||m===ao||m===leafMat||m===shrubMat)continue
   const lawn=m===campusLawn||m===slopeLawn
   if(support&&!lawn&&m!==grass||!support&&lawn)continue
   const road=[wornRoad,dippedRoad,brickWalk,asphalt,paving].includes(m)
   const a=g.attributes.position,idx=g.index
   if(!g.boundingBox)g.computeBoundingBox()
   for(const [matrix,tint] of inst){
    const green=m===grass&&tint.g>tint.r&&tint.g>tint.b
    if(support!==(lawn||green))continue
    if(!road&&!lawn){
     const b=g.boundingBox.clone().applyMatrix4(matrix)
     if(b.max.y<-.01||b.max.y>8||b.min.y>.38&&!(b.min.x<55&&b.max.x>-118&&b.min.z<-270&&b.max.z>-330))continue
     if(b.max.y-b.min.y>.46&&g===cube||min(b.max.x-b.min.x,b.max.z-b.min.z)<.12)continue
     if(!green&&a.count>1800&&g.type!=='BufferGeometry')continue
     if(g!==cube&&g.type!=='PlaneGeometry'&&g.type!=='ShapeGeometry'&&g.type!=='BufferGeometry'&&!g.type.includes('Cylinder'))continue
    }
    ctx.beginPath()
    for(let k=0;k<(idx?idx.count:a.count);k++){
     v.fromBufferAttribute(a,idx?idx.getX(k):k).applyMatrix4(matrix)
     if(k%3===0)ctx.moveTo(v.x,v.z)
     else ctx.lineTo(v.x,v.z)
     if(k%3===2)ctx.closePath()
    }
    ctx.fill();if(!support)ctx.stroke()
   }
  }
  const pixels=ctx.getImageData(0,0,size,size).data
  for(let i=0;i<mask.length;i++)if(pixels[4*i+3])mask[i]=support?1:2
 }
 return (x,z)=>mask[Math.floor((z+452)*scale)*size+Math.floor((x+320)*scale)]!==1
})()
function supportsGrass(x,z){
 if(teachingPavement(x,z))return false
 if(pavedFootprint(x,z))return false
 if(onCourtDeck(x,z,.95))return false
 if(onNewPath(x,z)||onRoad(x,z,2.7)||abs(x)<22.4&&z>-182.4||Math.hypot(x,z-tz)<hallPlaza+.4)return false
 for(const b of blocks){
  const u=x-b.x,v=z-b.z
  if(abs(u*b.c-v*b.s)<b.w+.36&&abs(u*b.s+v*b.c)<b.d+.36)return false
 }
 for(const {box,kind,inv,bounds} of flatSurfaces){
  if(kind==='grass'||x<box.min.x-.36||x>box.max.x+.36||z<box.min.z-.36||z>box.max.z+.36)continue
  if(!inv)return false
  const q=V(x,box.max.y,z).applyMatrix4(inv)
  if(q.x>=bounds.min.x-.4*Math.hypot(inv.elements[0],inv.elements[8])&&q.x<=bounds.max.x+.4*Math.hypot(inv.elements[0],inv.elements[8])&&q.y>=bounds.min.y-.4*Math.hypot(inv.elements[1],inv.elements[9])&&q.y<=bounds.max.y+.4*Math.hypot(inv.elements[1],inv.elements[9]))return false
 }
 return true
}
const grassCache=new Map()
for(const {o} of meadowTiles){
 let count=0
 const matrix=new T.Matrix4()
 for(let i=0;i<o.count;i++){
  o.getMatrixAt(i,matrix)
  const x=Math.round(matrix.elements[12]*4)/4,z=Math.round(matrix.elements[14]*4)/4,key=x*8192+z
  if(!grassCache.has(key))grassCache.set(key,supportsGrass(x,z))
  if(grassCache.get(key)&&!pavedFootprint(matrix.elements[12],matrix.elements[14])&&surfaceAt(matrix.elements[12],matrix.elements[14])==="grass")o.setMatrixAt(count++,matrix)
 }
 o.count=count;o.instanceMatrix.needsUpdate=true
}
grassCache.clear()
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
 snowGeo.setDrawRange(0,Math.floor(snowGeo.attributes.position.count*[.16,.48,1][level]))
 flakes.material.uniforms.storm.value=level*.5
 dirty=true
}
$('intensity').onclick=()=>setSnowLevel((snowLevel+1)%3)
setSnowLevel(2)
function setWinter(on){
 snowy=on
 syncCampusAudio()
 $('regular').setAttribute('aria-pressed',!on);$('snow').setAttribute('aria-pressed',on)
 $('intensity').hidden=!on
 if(!on){for(let p of prints)p.visible=false;light()}
 previousStep=Math.floor(steps/pi);dirty=true
}
let switchingSnow=false
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(resolve))
async function changeSeason(on){
 if(switchingSnow||on===snowy)return
 switchingSnow=true
 const canvas=render.domElement
 $('regular').disabled=$('snow').disabled=true
 try{
  unlockCampusAudio()
  canvas.style.transition='filter 280ms ease'
  canvas.style.filter='blur(14px)'
  await nextPaint()
  await new Promise(resolve=>setTimeout(resolve,300))
  setWinter(on)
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
$('snow').onclick=()=>changeSeason(true)
$('sound').onclick=()=>{muted=!muted&&aud?.state==='running';unlockCampusAudio();syncCampusAudio();audioLabel();$('sound').blur()}
setWinter(new URLSearchParams(location.search).get('snow')==='1')
function winterFrame(dt){
 const active=snowy&&!inside
 if(active&&!drifts)drifts=makeDrifts()
 if(drifts)drifts.visible=active
 flakes.material.uniforms.flakeScale.value=clamp(render.domElement.height/900,.7,1.9)
 winter.value=active?1:0;flakes.visible=active
 syncCampusAudio()
 const step=Math.floor(steps/pi),landed=step>previousStep
 previousStep=step
 if(mode&&landed&&!air&&!vy&&!riding&&!flying&&moving>.01)stepSound(step%2?1:-1)
 if(!active)return
 scene.fog.density*=mode?1.8+snowLevel*.54:1.35+snowLevel*.20
 if(timePhase===1)scene.fog.color.setHex(0xdbe2ea)
 for(const p of prints)if(p.visible)p.material.opacity=.86*clamp((52-uTime.value+p.userData.at)/14,0,1)
 if(!mode||air>.01||riding||flying||basketball.busy||moving<.01)return
 if(!landed||underTeachingRoof(actor.position.x,actor.position.z))return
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
