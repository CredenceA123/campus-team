const priorScale=1.5625, enlargement=1.25, siteScale=priorScale*enlargement, humanScale=1/enlargement
const lectureRadius=7.6, lectureDepth=8.8, lectureX=40.2
const doorInset=.48
// The east stair landing and scooter run share the same levels as the porch.
const porchRamp={offset:10.08,width:1.24,top:-24.25,toe:-20.85,step:.39,high:.49,low:.084}
const sideStairs={east:-25.56+3.01/2,front:11.69-.15/2,split:porchRamp.offset+porchRamp.width/2}
sideStairs.start=sideStairs.east-3*porchRamp.step
function porchRampHeight(v){
 const r=porchRamp
 return r.high+(r.low-r.high)*clamp((v-r.top)/(r.toe-r.top),0,1)
}
const T=THREE, V=(...a)=>new T.Vector3(...a), C=c=>new T.Color(c), pi=Math.PI, tau=pi*2,{sin,cos,sqrt,abs,min,max,atan2}=Math, clamp=T.MathUtils.clamp
let seed=56293;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),R=(a,b)=>a+rand()*(b-a),pick=a=>a[Math.floor(rand()*a.length)]
const scene=new T.Scene(),land=new T.Group(),room=new T.Group(),world=new T.Group(),cam=new T.PerspectiveCamera(54,1,.09,2050)
scene.add(land,world,room);room.visible=false
const safeMode=location.hash==='#safe'
const render=new T.WebGLRenderer({antialias:!safeMode,powerPreference:'high-performance',preserveDrawingBuffer:false})
document.body.prepend(render.domElement);const screen3=render.domElement
render.shadowMap.enabled=!safeMode; render.shadowMap.type=T.PCFSoftShadowMap;render.shadowMap.autoUpdate=false
render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.08;render.outputColorSpace=T.SRGBColorSpace
const sun=new T.DirectionalLight(0xffedd4,2.25),hem=new T.HemisphereLight(0xe1efff,0xdec6b1,1.98)
scene.add(sun,hem,sun.target);sun.castShadow=!safeMode;sun.shadow.mapSize.setScalar(min(2048,render.capabilities.maxTextureSize));sun.shadow.bias=-.00012;sun.shadow.normalBias=.065
let dusk={value:0},uTime={value:0},uNight={value:0},uSunDir={value:V(-0.6,0.72,0.35).normalize()}
function texture(w,h,draw){let canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;draw(canvas.getContext('2d'),w,h);let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=safeMode?1:Math.min(8,render.capabilities.getMaxAnisotropy());map.wrapS=map.wrapT=T.RepeatWrapping;return map}
const shader=`
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
float fb(vec2 p){return .55*noise(p)+.27*noise(p*2.14)+.13*noise(p*4.53)+.05*noise(p*9.3);}
`
let sky=new T.Mesh(new T.SphereGeometry(1450,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{dusk,uTime,uNight,uSunDir},vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:shader+`
uniform float dusk;uniform float uTime;uniform float uNight;uniform vec3 uSunDir;varying vec3 ray;
void main(){vec3 r=normalize(ray);float h=max(.001,r.y);float v=pow(h,.52);
vec3 daySky=mix(vec3(.96,.93,.82),vec3(.11,.40,.80),min(1.,v*1.26));
vec3 duskSky=mix(vec3(1.,.48,.22),vec3(.09,.12,.36),min(1.,v*1.65));
vec3 nightSky=mix(vec3(.04,.06,.12),vec3(.01,.02,.06),min(1.,v*1.4));
vec3 col=mix(mix(daySky,duskSky,dusk),nightSky,uNight);
vec2 p=r.xz/(h+.038)*1.45+vec2(uTime*.006,uTime*.0025);
float cl=smoothstep(.44,.74,fb(p+.48*fb(p*2.3-uTime*.004)))*smoothstep(.03,.26,h);
vec3 clCol=mix(mix(vec3(1.,.995,.97),vec3(.96,.58,.46),dusk),vec3(.10,.13,.22),uNight);
col=mix(col,clCol,cl*(1.-uNight*.55)*.94);
float gl=max(0.,dot(r,normalize(uSunDir)));
vec3 sunCol=mix(vec3(1.,.92,.74),vec3(1.,.52,.24),dusk);
col+=sunCol*(1.-uNight)*(.38*pow(gl,10.)+.85*pow(gl,280.)+1.6*smoothstep(.9996,.99985,gl));
if(uNight>.05&&r.y>.04){float st=step(.9965,hash(floor(r.xz/(r.y+.15)*220.)));col+=vec3(.82,.88,1.)*st*uNight*smoothstep(.04,.35,r.y)*(.65+.35*sin(uTime*2.5+r.x*90.));}
gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`}))
scene.add(sky)
const mat=(opts={})=>new T.MeshStandardMaterial(Object.assign({roughness:.86,metalness:0,envMapIntensity:.42},opts))
// RT-UPGRADE · 光启 MAX: PBR surfaces, world-space procedural relief, physical glazing and energy-aware lighting.
const glassUniforms=[]
const detailFns={
 basic:`float rtwH(vec3 p,vec3 wn){
  if(abs(wn.y)>.62){
   vec2 q=p.xz;vec2 f=abs(fract(q*vec2(.91,1.82))-.5);
   float joint=smoothstep(.425,.497,max(f.x,f.y));
   return -joint*.006+fb(q*17.)*.004+noise(q*78.)*.001;
  }
  float u=abs(wn.z)>abs(wn.x)?p.x:p.z;
  float rows=smoothstep(.43,.497,abs(fract(p.y*7.)-.5));
  float seams=smoothstep(.476,.497,abs(fract(u*.31)-.5));
  return -rows*.009-seams*.0025+fb(vec2(u,p.y)*9.)*.0045+noise(vec2(u,p.y)*67.)*.001;
 }`,
 paving:`float rtwH(vec3 p,vec3 wn){
  vec2 q=p.xz*vec2(.91,1.82);q.x+=mod(floor(q.y),2.)*.5;
  vec2 f=abs(fract(q)-.5);
  return -smoothstep(.43,.496,max(f.x,f.y))*.008+fb(p.xz*21.)*.0018+noise(p.xz*98.)*.0008;
 }`,
 grass:`float rtwH(vec3 p,vec3 wn){return fb(p.xz*14.)*.006+noise(p.xz*70.)*.0025;}`,
 asphalt:`float rtwH(vec3 p,vec3 wn){return noise(p.xz*48.)*.0022+noise(p.xz*137.)*.0009;}`,
 detail:`float rtwH(vec3 p,vec3 wn){return 0.;}`
}
function surface(code,kind='basic'){
 let m=mat();m.roughness=kind==='paving'?.9:kind==='asphalt'?.95:kind==='grass'?.94:.79
 m.customProgramCacheKey=()=>'rt-max-v2-'+kind+'-'+code;m.onBeforeCompile=s=>{
 s.uniforms.dusk=dusk;s.uniforms.uTime=uTime;s.uniforms.uNight=uNight;s.uniforms.uSunDir=uSunDir;s.uniforms.contactMap={value:occlusion};
 s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
 vec4 px=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 px=instanceMatrix*px;
 #endif
 wp=(modelMatrix*px).xyz/${siteScale};`)
 s.fragmentShader='varying vec3 wp;uniform float dusk;uniform float uTime;uniform float uNight;uniform vec3 uSunDir;uniform sampler2D contactMap;\n'+shader+(detailFns[kind]||'')+'\n'+s.fragmentShader
  .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
 { vec3 rwn=normalize(inverseTransformDirection(normal,viewMatrix));
  vec3 rwt=abs(rwn.y)>.65?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),rwn));
  vec3 rwb=normalize(cross(rwn,rwt));
  float rwe=.025,rwh=rtwH(wp,rwn);
  float rwdx=(rtwH(wp+rwt*rwe,rwn)-rwh)/rwe,rwdy=(rtwH(wp+rwb*rwe,rwn)-rwh)/rwe;
  vec3 rn=normalize(rwn-1.15*(rwdx*rwt+rwdy*rwb));
  normal=normalize((viewMatrix*vec4(rn,0.)).xyz);
 }`)
  .replace('#include <opaque_fragment>',code+'\nif(wp.y<.35){vec2 uv=(wp.xz+vec2(320.,452.))/512.;float cm=texture2D(contactMap,uv).r;outgoingLight*=mix(cm,1.,smoothstep(.08,.35,wp.y));}\n#include <opaque_fragment>');};return m}
const basic=surface(`
vec3 wn=abs(inverseTransformDirection(normal,viewMatrix));
vec3 wnorm=normalize(inverseTransformDirection(normal,viewMatrix));
vec2 wall=vec2(wn.z>wn.x?wp.x:wp.z,wp.y);
float camDist=distance(cameraPosition/${siteScale},wp);
float fades=1.-smoothstep(18.,115.,camDist);
float blockLines=smoothstep(.42,.495,abs(fract(wall.y*7.)-.5));
float vJoint=smoothstep(.455,.498,abs(fract(wall.x*2.4+floor(wall.y*7.)*.5)-.5));
float panelSeam=max(smoothstep(.482,.498,abs(fract(wall.x*.31)-.5)),smoothstep(.485,.498,abs(fract(wall.y*.26)-.5)));
float streak=fb(vec2(wall.x*1.8,wall.y*.28));
float micro=fb(wall*12.)*.095+.048*hash(floor(wall*115.));
float toneVar=(hash(floor(vec2(wall.x*.31,wall.y*.26)))-.5)*.055;
outgoingLight*=1.+toneVar*fades*(1.-wn.y);
outgoingLight*=1.-fades*((.125*blockLines+.048*vJoint+.065*panelSeam)*(1.-wn.y)+micro);
// Architectural weathering: soft vertical rain streak + grounded splash AO
outgoingLight*=1.-.045*smoothstep(.52,.9,streak)*(1.-wn.y)*(1.-smoothstep(55.,140.,camDist));
outgoingLight*=.82+.18*smoothstep(.0,2.2,wp.y);
if(wn.y>.72){
 float roofGrain=fb(wp.xz*2.6)*.09+noise(wp.xz*28.)*.04;
 outgoingLight*=1.-roofGrain;
}
vec3 vdir=normalize(cameraPosition/${siteScale}-wp);
float fres=pow(1.-max(dot(wnorm,vdir),0.),4.);
float spec=pow(max(0.,dot(reflect(-normalize(uSunDir),wnorm),vdir)),26.)*(1.-uNight)*(.11+.08*fres)*(1.-.8*max(0.,wnorm.y));
outgoingLight+=vec3(1.,.96,.90)*spec*fades;
`)
const pane=(()=>{
 const m=new T.MeshPhysicalMaterial({color:0xdfe8f0,roughness:.065,metalness:.26,ior:1.52,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:1.65})
 m.color.setRGB(.92,.98,1.06)
 m.customProgramCacheKey=()=>'rt-glass-v4'
 m.onBeforeCompile=s=>{
  glassUniforms.push(s.uniforms);s.uniforms.uNight={value:0};s.uniforms.uTime={value:0}
  s.vertexShader='varying vec3 vRtW;\n'+s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
  vec4 rtgp=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  rtgp=instanceMatrix*rtgp;
  #endif
  vRtW=(modelMatrix*rtgp).xyz;`)
  s.fragmentShader='varying vec3 vRtW;uniform float uNight;uniform float uTime;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  {
   vec3 gq=vRtW/${siteScale};
   vec2 gid=floor(vec2((gq.x+gq.z)*.37,gq.y*.54));vec2 gid2=floor(vec2((gq.x-gq.z)*.23+4.1,gq.y*.38+8.7));
   float room=fract(sin(dot(gid,vec2(127.1,311.7)))*43758.5453);
   float tone=fract(sin(dot(gid2,vec2(269.5,183.3)))*43758.5453);
   // Subtle daylight architectural interior depth (blinds/slabs) so windows never look like flat blue stickers
   float slab=smoothstep(.42,.49,abs(fract(gq.y*.27)-.5));
   float blind=smoothstep(.35,.78,fract(gq.y*3.2+room*.7))*.06*(1.-uNight);
   float isLit=step(.54,room)*smoothstep(1.15,2.1,gq.y)*step(gq.y,34.);
   float flicker=.86+.14*sin(uTime*1.6+room*40.);
   diffuseColor.rgb*=1.-.18*slab*(1.-uNight)-blind;
   totalEmissiveRadiance+=mix(vec3(1.,.52,.26),vec3(1.,.78,.52),tone)*isLit*flicker*(uNight*.82+.02);
  }`)
 };return m
})()
const makePaving=()=>surface(`vec2 p=wp.xz*vec2(.91,1.82);p.x+=mod(floor(p.y),2.)*.5;
vec2 grid=abs(fract(p)-.5)/max(fwidth(p),vec2(.001));
float tileVar=(hash(floor(p))-.5)*.14;
float wear=fb(wp.xz*.28)*.055;
outgoingLight*=(.90+tileVar-wear+.055*noise(wp.xz*105.));
outgoingLight*=1.-.29*(1.-smoothstep(.05,.78,min(grid.x,grid.y)))*(1.-smoothstep(30.,90.,distance(cameraPosition/${siteScale},wp)));`,'paving')
const paving=makePaving()
// Independent seed keeps the campus layout stable when detail settings change.
const campusLawn=surface('outgoingLight*=.9+.24*noise(wp.xz*2.);','grass')
const leafClock={value:0}
const foliageEnabled={value:!safeMode},leafSources=[]
let meadowSeed=173
function scatter(){meadowSeed=(Math.imul(meadowSeed,1664525)+1013904223)>>>0;return meadowSeed/4294967296}
const lawnMap=texture(512,512,c=>{
 c.fillStyle='#556f24';c.fillRect(0,0,512,512)
 c.scale(.5,.5)
 const cols=['#455f1e','#668724','#91b437','#bedc51','#749a2f','#95af34']
 const buckets=cols.map(()=>[])
 for(let i=0;i<28000;i++){
  const x=scatter()*1024,y=scatter()*1024,d=(scatter()-.5)*17+5*sin(x*.025+y*.05),h=3+scatter()*17
  buckets[i%6].push(x,y,d,h)
 }
 for(let k=0;k<6;k++){
  c.fillStyle=cols[k];c.beginPath()
  const arr=buckets[k]
  for(let i=0;i<arr.length;i+=4){
   const x=arr[i],y=arr[i+1],d=arr[i+2],h=arr[i+3]
   c.moveTo(x-2.1,y);c.lineTo(x+d,y-h);c.lineTo(x+2.1,y)
  }
  c.fill()
 }
})
const leafAtlas=texture(512,512,c=>{
 c.scale(.5,.5)
 for(let i=0;i<1200;i++){
  let x=scatter()*1024,y=scatter()*1024,a=scatter()*tau,size=7+scatter()*10
  for(let u of [x,x<25?x+1024:x-1024])for(let v of [y,y<25?y+1024:y-1024]){
   if(u< -26||u>1050||v< -26||v>1050)continue
   c.save();c.translate(u,v);c.rotate(a);c.scale(size,size*.87)
   c.beginPath();c.moveTo(0,.66);c.lineTo(-.08,.06);c.lineTo(-.88,-.55)
   c.quadraticCurveTo(-.59,-1.16,-.08,-1);c.lineTo(0,-.66);c.lineTo(.08,-1)
   c.quadraticCurveTo(.65,-1.17,.91,-.52);c.lineTo(.04,.07);c.closePath()
   c.fillStyle=['#ffe451','#eabc21','#d58317','#fee989','#f9c629','#b78023'][i%6]
   c.fill();c.lineWidth=.042;c.strokeStyle='#84511a';c.stroke()
   for(let j=-2;j<=2;j++){c.beginPath();c.moveTo(0,0);c.lineTo(j*.29,-.79);c.strokeStyle='#fff09699';c.stroke()}
   c.restore()
  }
 }
})
const litterMask=texture(512,512,()=>{})
litterMask.flipY=false
const litterCode=`
if(showLeaves&&wp.y>=-.01&&wp.y<10.){
 vec2 q=wp.xz;
 float cover=texture2D(litterMask,(q+vec2(320.,452.))/512.).r;
 float clump=(wp.y<.01?1.23:.93)*cover*(.45+noise(q*.72)+.4*noise(q*3.1));
 vec4 fan=texture2D(leafAtlas,q/4.5);
 vec4 under=texture2D(leafAtlas,vec2(-q.y,q.x)/5.13);
 vec3 sunlit=vec3(.96+.6*min(outgoingLight.g,1.))*(1.-.8*uNight);
 outgoingLight=mix(outgoingLight,under.rgb*sunlit*.78,under.a*smoothstep(.36,.92,clump));
 outgoingLight=mix(outgoingLight,fan.rgb*sunlit*1.32,fan.a*smoothstep(.14,.81,clump));
}`
function botanical(m,lawn=false){
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey()
 m.customProgramCacheKey=()=>key+'-ginkgo'
 m.onBeforeCompile=s=>{
  compile(s)
  Object.assign(s.uniforms,{showLeaves:foliageEnabled,leafAtlas:{value:leafAtlas},litterMask:{value:litterMask},lawnMap:{value:lawnMap}})
  s.fragmentShader='uniform bool showLeaves; uniform sampler2D leafAtlas,litterMask,lawnMap;\n'+s.fragmentShader.replace('#include <opaque_fragment>',(lawn?`
 if(abs(wp.y)<.35){
  vec2 g=wp.xz;
  vec3 t=texture2D(lawnMap,g/3.45).rgb;
  float m=fb(g*.37)+.21*noise(g*5.);
  outgoingLight*=mix(vec3(.70,.78,.67),vec3(1.02,1.04,.93),smoothstep(.2,.96,m))*(.75+.74*t);
 }`:'')+litterCode+'\n#include <opaque_fragment>')
 }
}
const grass=surface(`outgoingLight*=.66+.42*fb(wp.xz*.16)+.15*noise(wp.xz*42.); outgoingLight*=vec3(.92,.95,.88);`,'grass')
const lit=new T.MeshBasicMaterial(),cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),cylinder=new T.CylinderGeometry(1,1,1,12),ball=new T.IcosahedronGeometry(1,1),cone=new T.ConeGeometry(1,1,10)
const white=0xf4f2e8,con=0xc5c6c2,roof=0x707984,ink=0x27323b,grey=0x949697,blue=0x35627d,gold=0xffbf45,red=0xd52225,green=0x52762f,pink=0xd6bda8
let area='地面',base=land,batches=new Map(),obj=new T.Object3D(),blocks=[],trees=[]
// 独立随机序列，做旧不改变树木与车辆的位置。
function patinaMap(metal){
 let state=metal?157:914
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 return texture(512,512,(g,w,h)=>{
  g.fillStyle=metal?'#f4f3ef':'#faf8f4';g.fillRect(0,0,w,h)
  g.save();g.scale(.5,.5)
  function patch(x,y,r,tone){
   const grad=g.createRadialGradient(x,y,0,x,y,r)
   grad.addColorStop(0,tone);grad.addColorStop(1,'rgba(90,77,55,0)')
   g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2)
  }
  for(let i=0;i<90;i++){
   const x=random()*1024,y=random()*1024
   patch(x,y,6+random()*64,metal?'#6753432a':'#827a691c')
   if(metal){
    for(let j=0;j<20;j++){
     const u=x+(random()-.5)*24,v=y+(random()-.5)*20
     g.fillStyle=j%3?'#a8562ab0':'#5a3a29bb'
     g.fillRect(u,v,1+random()*4,random()*4)
    }
    g.strokeStyle='#594f4938';g.lineWidth=.4+random()
    g.beginPath();g.moveTo(x,y);g.lineTo(x+random()*50,y+random()*12);g.stroke()
   }else{
    const len=15+random()*146
    const stain=g.createLinearGradient(x,y,x,y+len)
    stain.addColorStop(0,'#70563b22');stain.addColorStop(1,'#70563b00')
    g.fillStyle=stain
    for(let k=0;k<6;k++)g.fillRect(x+random()*13,y,random()*4,len*random())
   }
  }
  g.restore()
  const img=g.getImageData(0,0,w,h),d=img.data
  for(let i=0;i<d.length;i+=4){
   const v=(random()-.5)*(metal?31:18)-(random()<.009?48:0)
   for(let j=0;j<3;j++)d[i+j]+=v
  }
  g.putImageData(img,0,0)
 })
}
const oldWall=surface(`
 vec3 n=abs(inverseTransformDirection(normal,viewMatrix));
 vec2 p=vec2(n.x>n.z?wp.z:wp.x,wp.y);
 float damp=(1.-smoothstep(.05,1.25,wp.y))*(.45+.55*fb(p*3.));
 float streak=fb(p*vec2(8.,.56));
 float dirt=.12*smoothstep(.48,.88,streak)+.18*damp;
 vec2 brick=p*vec2(3.5,7.);
 vec2 aa=max(fwidth(brick)*.55,vec2(.001));
 brick.x+=.5*mod(floor(brick.y),2.);
 vec2 edge=fract(brick+.5)-.5;
 vec2 seam=1.-smoothstep(vec2(.013,.026)-aa,vec2(.013,.026)+aa,abs(edge));
 float joint=max(seam.x,seam.y)*(1.-smoothstep(.12,.42,aa.y));
 float bevel=clamp(edge.y*23.+edge.x*seam.x*26.,-1.,1.);
 outgoingLight*=1.+(1.-n.y)*joint*(.105*bevel-.11);
 outgoingLight*=1.+(1.-n.y)*(.052*(noise(floor(brick)*3.1)-.5))*(1.-smoothstep(.15,.5,aa.y));
 float closeUp=1.-smoothstep(14.,64.,distance(cameraPosition/${siteScale},wp));
 outgoingLight*=1.-(1.-n.y)*(dirt*vec3(.91,.98,1.)+.067*joint*closeUp);
`)
const oldSteel=surface(`
 vec3 n=inverseTransformDirection(normal,viewMatrix);
 vec3 eye=normalize(cameraPosition/${siteScale}-wp);
 float pit=fb(vec2(wp.x+wp.z,wp.y)*19.);
 float rust=smoothstep(.68,.86,pit)*(1.-smoothstep(9.,44.,distance(cameraPosition/${siteScale},wp)));
 outgoingLight=mix(outgoingLight,vec3(.23,.083,.028)*(.9-.73*uNight),rust*.28);
 outgoingLight+=vec3(.11,.102,.085)*pow(max(0.,dot(eye,reflect(-normalize(uSunDir),n))),19.)*(1.-uNight)*(1.-pit);
`)
// 按实体尺寸平铺；与 GLB 导出的 UV 保持一致。
for(const [m,period] of [[oldWall,6.4],[oldSteel,1.48]]){
 m.map=patinaMap(m===oldSteel);m.userData.period=period
 const compile=m.onBeforeCompile
 m.onBeforeCompile=s=>{
  compile(s)
  s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   vec2 extent=abs(normal.y)>.99?dim.xz:vec2(abs(normal.x)>.99?dim.z:dim.x,dim.y);
   vMapUv=(uv*max(extent,vec2(.12))+instanceMatrix[3].xy+instanceMatrix[3].z*vec2(.73,.31))/${period.toFixed(2)};
  `)
 }
}
const steelPaint=new Set([ink,roof,0x737d83,0x142332,0x0b6344,0x929999,0x455969,0xadbcc1,0x89949b,0x94b7be,0x7592a4,0x286799,0xf2bc41,0xb62231,0x8e9796])
function agedFinish(g,c,w,h,d){
 const thin=min(w,h,d),long=max(w,h,d)
 if(g===cube){
  if(area==="门厅金属构件"||steelPaint.has(c)&&thin<.36||thin<.15&&long>.43&&[con,white,grey,0x8a9694,0x626969].includes(c))return oldSteel
  if(h>.68&&max(w,d)>.65&&c!==blue&&c!==green&&c!==ink&&c!==red&&c!==gold&&c!==roof&&c!==0x0b6344)return oldWall
 }
 if(g.type==='CylinderGeometry'&&w<.21&&h>.08&&(steelPaint.has(c)||[grey,white,con,0xf7f6ec,0x398cc6,0xf2c53d,0xb6363c,0x8a9694,0x626969].includes(c)))return oldSteel
 if(g.type==='TorusGeometry'&&c===red)return oldSteel
 return basic
}
const teachingFloorMeshes=new WeakSet(),teachingFurniture=new WeakMap()
let furnitureKind=null
let markingTeachingFloor=false
// The export is opt-in. Preserve component identity before instancing.
const componentSink=typeof window.campusComponentSink==='function'?window.campusComponentSink:null
let partId='',partKind=''
function curtainBay(floor,z){
 const y=4.18+3.54*floor, sx=7.66/4, sy=3.54/4
 function piece(label,kind,x,height,offset,w,h,d,c,mat){
  partId='south/F'+(floor+2)+'/'+label;partKind=kind
  B(x,height,z+offset,w,h,d,c,0,mat)
  partId=partKind=''
 }
 for(let col=0;col<4;col++)for(let row=0;row<4;row++){
  const x=-30.91+(col-1.5)*sx,v=y+(row+.5)*sy
  const colors=[0x356583,0x416f8b,0x386a86,0x356282]
  piece('C'+col+'R'+row,'glass',x,v,11.46,sx-.064,sy-.059,.034,
    colors[(floor+row*3+col*3)%4],pane)
 }
 for(let i=0;i<=4;i++){
  piece('post'+i,'metal',-34.74+sx*i,y+1.77,11.51,.062,3.54,.144,0x94a4aa,basic)
  if(i>0&&i<4)piece('rail'+i,'metal',-30.91,y+sy*i,11.507,7.66,.057,.113,0x748690,basic)
 }
 piece('sill','stone',-30.91,y,11.57,7.8,.17,.4,0xc7cac8,basic)
 // Thin metal vent surrounds sit forward of the panes, without a second glass layer.
 for(let side of [-1,1]){
  piece('ventV'+side,'metal',-28.04+side*.47,y+1.33,11.60,.045,.84,.055,0xc2c8c6,basic)
  piece('ventH'+side,'metal',-28.04,y+1.33+side*.41,11.60,.98,.042,.055,0xc2c8c6,basic)
 }
}
let deskTransform=null
function put(g,m,c,x,y,z,w,h,d,a=0,b=0,k=0){
 if(componentSink && area==='介子楼' && g===cube && typeof a==='number' && !b && !k){
  componentSink(partId,partKind||(m===pane?'glass':Math.min(w,h,d)<.13?'metal':'stone'),x,y,z,w,h,d,C(c).getHex(),a)
 }
 if(m===basic)m=base===room&&area.startsWith("教室")?classPaint:agedFinish(g,c,w,h,d)
 obj.position.set(x,y,z);obj.scale.set(w,h,d)
 if(a?.isQuaternion)obj.quaternion.copy(a);else obj.rotation.set(b,a,k,'YXZ')
 obj.updateMatrix()
 if(deskTransform)obj.matrix.premultiply(deskTransform)
 let key=[area,g.id,m.id].join('/'),q=batches.get(key)
 if(!q)batches.set(key,q={area,base,g,m,inst:[]})
 const matrix=obj.matrix.clone()
 if(markingTeachingFloor)teachingFloorMeshes.add(matrix)
 if(furnitureKind)teachingFurniture.set(matrix,furnitureKind)
 q.inst.push([matrix,C(c)])
}
function B(x,y,z,w,h,d,c=white,a=0,m=basic){put(cube,m,c,x,y,z,w,h,d,a)}
function Y(x,y,z,r,h,c,n=cylinder,m=basic){put(n,m,c,x,y,z,r,h,r)}
function E(x,y,z,w,h,d,c,g=ball,m=basic){put(g,m,c,x,y,z,w,h,d)}
function line(a,b,r,c,m=basic,g=cylinder){let v=V(...b).sub(V(...a)),l=v.length();if(l<.0001)return;let p=v.clone().multiplyScalar(.5).add(V(...a));put(g,m,c,p.x,p.y,p.z,r,l,r,new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()))}
function ground(x,z,w,d,c,y=.012,m=basic,a=0){put(plane,m,c,x,y,z,w,d,1,a,-pi/2)}
function block(x,z,w,d,a=0){blocks.push({x,z,w:w/2,d:d/2,s:sin(a),c:cos(a)})}
function panel(x,y,z,w,h,c,a=0,m=basic){put(plane,m,c,x,y,z,w,h,1,a)}
function ring(x,z,r,t,c,y=.06,l=0,u=tau,n=72){for(let i=0;i<n;i++){let a=l+(i+.5)*(u-l)/n;ground(x+sin(a)*r,z+cos(a)*r,r*(u-l)/n*1.02,t,c,y,basic,a)}}
const labels={}
function sign(txt,x,y,z,w,h,col='#ffc355',a=0,vertical=false,bg='',font='STXingkai,KaiTi,serif',shaded=false){
 const inRoom=base===room
 let key=[txt,col,vertical,bg,font,inRoom?1:0,shaded?1:0].join('-')
 if(!labels[key]){
 let t=texture(vertical?104:Math.min(2048,96*txt.length),vertical?96*txt.length:112,(ctx,w,h)=>{
 if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)}
 ctx.fillStyle=col;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 84px '+font
 ctx.shadowColor='#261800';ctx.shadowOffsetX=2;ctx.shadowOffsetY=3;ctx.shadowBlur=3;if(col==='#ffbd42'){ctx.shadowColor='#ff7e12';ctx.shadowBlur=11;ctx.shadowOffsetX=ctx.shadowOffsetY=0}
 Array.from(txt).forEach((ch,i)=>ctx.fillText(ch,vertical?w/2:w*(i+.5)/txt.length,vertical?h*(i+.53)/txt.length:h*.54,96))})
 t.anisotropy=4
 labels[key]=(inRoom||shaded)?mat({map:t,alphaTest:.4,roughness:.86,metalness:0,envMapIntensity:.24}):new T.MeshBasicMaterial({map:t,alphaTest:col==="#ffbd42"?.09:.4})}
 panel(x,y,z,w,h,0xffffff,a,labels[key])}
const ao=new T.MeshBasicMaterial({map:texture(128,128,(g,w,h)=>{let f=g.createRadialGradient(64,64,0,64,64,64);f.addColorStop(0,'rgba(26,20,24,0.56)');f.addColorStop(.5,'rgba(25,21,28,0.22)');f.addColorStop(1,'rgba(24,18,20,0)');g.fillStyle=f;g.fillRect(0,0,w,h)}),transparent:true,depthWrite:false})
function shade(x,z,w,d,y=.09){ground(x,z,w,d,0xffffff,y,ao)}
function grid(x,y,z,w,h,n,f,a=0,c=blue){
 let point=(i,k)=>[x+i*cos(a)+k*sin(a),z-i*sin(a)+k*cos(a)]
 let [px,pz]=point(0,0);B(px,y,pz,w,h,.12,c,a,pane)
 for(let i=0;i<=n;i++){let [xx,zz]=point((i/n-.5)*w,.085);B(xx,y,zz,.083,h+.08,.12,0xadbcc1,a)}
 for(let j=0;j<=f;j++){let [xx,zz]=point(0,.09);B(xx,y+(j/f-.5)*h,zz,w,.086,.1,0x89949b,a)}
}
function path(points,w,c,y=.033,m=paving){let p;for(let b of points){if(p){let dx=b[0]-p[0],dz=b[1]-p[1];ground(b[0]-dx/2,b[1]-dz/2,w,Math.hypot(dx,dz)+.28,c,y,m,atan2(dx,dz))}p=b}}
// 南门为原点。局部尺寸独立于分区平移，保留地面开口的连续高程。
const garageX=119,garageHalf=4.6,eastFence=126.5
const underpassX=-128.4,underpassHalf=3.3,underpassZ0=-387,underpassZ1=-403
function underpassLevel(x,z){
 return abs(x-underpassX)<=underpassHalf&&z>=underpassZ1&&z<=underpassZ0?-min(2.35,(underpassZ0-z)*.165):0
}
const holes=[[-259,-137,-424,-236],[garageX-garageHalf,garageX+garageHalf,-54,-19],[garageX-garageHalf,garageX+garageHalf,-168,-133],[underpassX-underpassHalf,underpassX+underpassHalf,underpassZ1,underpassZ0]]
// 实景树荫下的灰红旧砖，双砖交错铺设。贴图按场景坐标连续平铺。
const brickPeriod=5.12
const brickWalk=mat({side:T.DoubleSide,map:texture(1024,1024,(g,w,h)=>{
 let seed=735
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 g.fillStyle='#604f43';g.fillRect(0,0,w,h)
 g.save();g.scale(.5,.5)
 for(let i=0;i<32;i++)for(let j=0;j<32;j++){
  g.save();g.translate(i*64+32,j*64+32)
  if((i+j)%2)g.rotate(pi/2)
  for(let k of [-16,16]){
   const v=Math.round(32*rand()-16),r=Math.round(rand()*12)
   g.save();g.translate(0,k);g.rotate((rand()-.5)*.036)
   g.fillStyle='rgb('+(185+v+r)+','+(156+v)+','+(132+v)+')'
   g.beginPath();g.roundRect(-31,-15,62,30,2+rand()*2);g.fill()
   g.fillStyle='#ffe2b560';g.fillRect(-28,-14,56,1.6)
   g.fillStyle='#37211e54';g.fillRect(-29,12,58,2)
   for(let n=0;n<8;n++){g.fillStyle=rand()<.5?'#3c261a48':'#ffeacc40';g.fillRect(rand()*60-30,rand()*28-14,rand()*3,rand()*3)}
   const damage=rand()
   if(damage<.095){
    g.scale(rand()<.5?-1:1,rand()<.5?-1:1)
    g.fillStyle='#59473c';g.beginPath();g.moveTo(-32,-16)
    for(let j=0;j<=7;j++)g.lineTo(-31+(1-j/7)*(10+rand()*12),-16+j*2.35)
    g.fill()
    if(damage<.039){
     let x=rand()*30-15
     g.beginPath();g.moveTo(x,-15)
     for(let y=-13;y<=16;y+=3){x+=rand()*7-3.5;g.lineTo(x,y)}
     g.strokeStyle='#e4bd92';g.lineWidth=3;g.stroke()
     g.translate(1,0);g.strokeStyle='#493831';g.lineWidth=1.8;g.stroke()
    }
    for(let n=0;n<25;n++){g.fillStyle=rand()<.5?'#745241':'#c3a182';g.fillRect(rand()*15-30,rand()*13-14,2,2)}
   }
   g.restore()
  }
  g.restore()
 }
 g.restore()
 const img=g.getImageData(0,0,w,h),d=img.data
 for(let i=0;i<d.length;i+=4){
  const v=(rand()+rand()-1)*58+(rand()<.018?-45:0)
  for(let j=0;j<3;j++)d[i+j]+=v
 }
 g.putImageData(img,0,0)
})})
brickWalk.emissiveMap=brickWalk.map
brickWalk.emissive.setRGB(.37,.35,.33)
function brickUV(g,flat=false){
 const p=g.attributes.position,uv=[]
 for(let i=0;i<p.count;i++)uv.push(p.getX(i)/brickPeriod,(flat?p.getY(i):-p.getZ(i))/brickPeriod)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 return g
}
function brickRect(x,z,w,d,y){
 const g=new T.PlaneGeometry(w,d).translate(x,-z,0)
 put(brickUV(g,true),brickWalk,0xffffff,0,y,0,1,1,1,0,-pi/2)
}
// 独立随机序列，避免改变树木和建筑的分布。
let wearSeed=891232
const wearRand=()=>((wearSeed=Math.imul(wearSeed,1664525)+1013904223>>>0)/4294967296)
const wornRoad=mat({map:texture(1024,1024,(g,w,h)=>{
 g.fillStyle='#eee';g.fillRect(0,0,w,h)
 g.save();g.scale(.5,.5)
 function fissure(x,y,a,n,width,branch){
  g.beginPath();g.moveTo(x,y)
  const forks=[]
  for(let j=0;j<n;j++){
   a+=(wearRand()-.5)*.77
   const d=3+wearRand()*8
   x+=cos(a)*d;y+=sin(a)*d
   g.lineTo(x+wearRand()*4-2,y+wearRand()*4-2)
   if(branch&&wearRand()<.085)forks.push([x,y,a+(wearRand()<.5?-1:1),4+wearRand()*14,width*.56,false])
  }
  g.strokeStyle='#97958f';g.lineWidth=width+1.2;g.stroke()
  g.strokeStyle='#484544';g.lineWidth=width;g.stroke()
  for(const f of forks)fissure(...f)
 }
 for(let i=0;i<50;i++)fissure(wearRand()*2048,wearRand()*2048,wearRand()*tau,6+wearRand()**2*65,.65+wearRand()*2.1,true)
 g.restore()
 const img=g.getImageData(0,0,w,h),data=img.data
 for(let i=0;i<data.length;i+=4){
  const shade=(wearRand()+wearRand()-1)*68
  for(let j=0;j<3;j++)data[i+j]+=shade
 }
 g.putImageData(img,0,0)
})})
const dippedRoad=mat({map:wornRoad.map,vertexColors:true})
function roadUV(g,flat=false){
 const p=g.attributes.position,uv=[]
 for(let i=0;i<p.count;i++)uv.push(p.getX(i)/19.7,(flat?p.getY(i):-p.getZ(i))/19.7)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 return g
}
function wornRect(x,z,w,d,c,y){
 const g=new T.PlaneGeometry(w,d).translate(x,-z,0)
 put(roadUV(g,true),wornRoad,c,0,y,0,1,1,1,0,-pi/2)
}
function patchGround(x,z,w,d,c,y=.012,m=basic){
 function place(l,r,n,s,i){
  if(r-l<.001||s-n<.001)return
  if(i===holes.length){if(m===wornRoad)return wornRect((l+r)/2,(n+s)/2,r-l,s-n,c,y);if(m===brickWalk)return brickRect((l+r)/2,(n+s)/2,r-l,s-n,y);ground((l+r)/2,(s+n)/2,r-l,s-n,c,y,m);return}
  let [a,b,u,v]=holes[i]
  if(r<=a||l>=b||s<=u||n>=v){place(l,r,n,s,i+1);return}
  let x0=max(l,a),x1=min(r,b)
  place(l,x0,n,s,i+1);place(x1,r,n,s,i+1);place(x0,x1,n,max(n,u),i+1);place(x0,x1,min(s,v),s,i+1)
 }
 place(x-w/2,x+w/2,z-d/2,z+d/2,0)
}
function zoneStart(){return {inst:new Map([...batches].map(([k,b])=>[k,b.inst.length])),bl:blocks.length,tr:trees.length}}
function shiftZone(s,x,z){
 for(let [key,b] of batches)for(let i=s.inst.get(key)||0;i<b.inst.length;i++){let e=b.inst[i][0].elements;e[12]+=x;e[14]+=z}
 for(let b of blocks.slice(s.bl)){b.x+=x;b.z+=z}
 for(let t of trees.slice(s.tr)){t[0]+=x;t[1]+=z}
}
patchGround(-65,-182,2100,1600,0x496832,-.22,campusLawn)
patchGround(-65,-219,440,438,0x496832,0,campusLawn)
function road(x,z,w,d){patchGround(x,z,w+3.2,d+3.2,0xffffff,.014,brickWalk);patchGround(x,z,w,d,0x676869,.022,wornRoad)}
road(-65,19,820,24);road(119,-123,8,118);road(128,-313,7,220)
// 转角两侧连续收边，避免斜路端点悬在草地上。
for(const [margin,y,color] of [[1.6,.015,0xffffff],[0,.023,0x858687]]){
 const edge=[]
 for(let k=0;k<=24;k++){
  const u=k/24
  edge.push([119+9*u*u*(3-2*u),182+21*u,4+margin-u*.5])
 }
 const shape=new T.Shape([...edge.map(([x,z,r])=>new T.Vector2(x-r,z)),...edge.reverse().map(([x,z,r])=>new T.Vector2(x+r,z))])
 const turn=new T.ShapeGeometry(shape)
 put(margin?brickUV(turn,true):roadUV(turn,true),margin?brickWalk:wornRoad,color,0,y,0,1,1,1,0,-pi/2)
}
road(-143.5,-205,249,8);road(-197,-427,139,8);road(93,-427,87,8)
// The western boundary has a narrow brick walk inside the balustrade.
brickRect(-268.65,-218,1.72,429,.047)

// Model coordinates below remain in the original survey grid. World lengths are metres.
const carriageWidth=9/1.25,roads9=[],roadRadius=carriageWidth*.5
botanical(campusLawn,true);botanical(paving);const slopeLawn=surface("outgoingLight*=.84+.24*fb(wp.xz*1.4);",'grass');botanical(slopeLawn)
const asphalt=surface(`float sand=noise(wp.xz*110.);float tire=smoothstep(.4,.8,fb(wp.xz*vec2(.35,1.2)))*.07;outgoingLight*=.78+.16*fb(wp.xz*.42)+.19*sand-tire;`,'asphalt')
botanical(asphalt)
const savedRoadArea=area
area='② · 11.25米沥青路'
function roadRibbon(nodes,link=false,wrapHall=false){
 const pts=nodes.map(([x,z])=>V(x,0,z)),curve=link?new T.CurvePath():new T.CatmullRomCurve3(pts)
 if(link)for(let i=0;i+3<pts.length;i+=3)curve.add(new T.CubicBezierCurve3(...pts.slice(i,i+4)))
 const steps=Math.ceil(curve.getLength()/(link?.36:.88))
 const frames=Array.from({length:steps+1},(_,i)=>link?curve.getPoint(i/steps):curve.getPointAt(i/steps)).map((p,i,arr)=>{
  const dir=link?curve.getTangent(i/(arr.length-1)):arr[min(i+1,arr.length-1)].clone().sub(arr[max(i-1,0)]).normalize()
  return [p.x,p.z,dir.z,-dir.x]
 })
 const y=.103+roads9.length*.002
 roads9.push({frames,y,link})
 // Each cross section has a 9m driving surface. The kerbs sit outside its measured edges.
 function strip(a,b,h0,h1,colour,material){
  const pt=[],idx=[]
  frames.forEach(([x,z,u,v],i)=>{
   // Widen only the stadium side, taper at both junctions
   const rawOff=w=>roads9.length===1&&w>0&&x< -125&&x> -140?w+3.6*clamp(min((-z-239)/12,(z+420)/12),0,1):w
   const off=w=>{
    let d=rawOff(w)
    // Keep east-road brick sidewalk flush with east stadium parapet (fx+backR = -146.385, east face -146.295)
    if(roads9.length===1&&material===brickWalk&&w>roadRadius&&u<-0.5&&z<-236&&z>-424){
     const maxD=(x+146.32)/(-u)
     if(d>maxD)d=maxD
    }
    return d
   }
   pt.push(x+u*off(a),y+h0,z+v*off(a),x+u*off(b),y+h1,z+v*off(b))
   if(i){let j=i*2;idx.push(j-2,j,j-1,j-1,j,j+1)}
  })
  // 只在有坑洼的断面局部加密路面，边界保持原标高。
  if(material===wornRoad){
   const pit=[],faces=[],shades=[]
   let previous=-2
   idx.length=0
   for(let i=1;i<frames.length;i++){
    const j=i*2
    if(i===previous+1||i<4||i>frames.length-4||wearRand()>.052){idx.push(j-2,j,j-1,j-1,j,j+1);continue}
    const center=.21+wearRand()*.58,radius=.13+wearRand()*.29,depth=.013+wearRand()*.044
    previous=i
    const start=pit.length/3,N=12
    const sample=(u,v,k)=>(1-v)*((1-u)*pt[(j-2)*3+k]+u*pt[(j-1)*3+k])+v*((1-u)*pt[j*3+k]+u*pt[(j+1)*3+k])
    const us=[0,...Array.from({length:N+1},(_,a)=>center+(2*a/N-1)*radius/7.2),1]
    for(let row=0;row<=N;row++)for(let col=0;col<us.length;col++){
     const u=us[col],v=row/N
     const r=Math.hypot((u-center)*7.2/radius,(v-.5)*2.1)
     const drop=depth*clamp((.91-r+sin(col*7+row*13)*.085)*4,0,1)*(.83+.17*wearRand())
     pit.push(sample(u,v,0),y-drop,sample(u,v,2))
     const shade=1-drop/depth*(.46+.37*wearRand())
     shades.push(shade,shade,shade)
     if(row&&col){const q=start+row*us.length+col,b=q-us.length;faces.push(b-1,q-1,b,b,q-1,q)}
    }
   }
   if(pit.length){
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute(pit,3))
    mesh.setAttribute('color',new T.Float32BufferAttribute(shades,3))
    mesh.setIndex(faces);mesh.computeVertexNormals()
    const saved=area
    area='沥青局部沉陷'
    put(roadUV(mesh),dippedRoad,colour,0,0,0,1,1,1)
    area=saved
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pt,3));g.setIndex(idx);g.computeVertexNormals()
  if(material===wornRoad)roadUV(g)
  if(material===brickWalk)brickUV(g)
  put(g,material,colour,0,0,0,1,1,1)
 }

 strip(-roadRadius,roadRadius,0,0,0x54585a,wornRoad)
 for(let t of [-1,1]){
  let a=t*roadRadius,b=t*(roadRadius+.17)
  // 道路两边保留原有曲线，用横缝分隔路缘石。
  for(let i=2;i<frames.length;i+=2){
   const [x,z,u,v]=frames[i],off=(a+b)/2
   if(roads9.length===1&&t>0&&x< -125&&x> -140)continue
   ground(x+off*u,z+off*v,.166,.016,0x5f574d,.101,basic,atan2(-v,u))
  }
  // On the concave side, carry the same brick UVs past the curved facade.
  const outer=b+t*(wrapHall&&t<0?4.6:2.18)
  strip(min(b,outer),max(b,outer),.094-y*.08-y,.094-y*.08-y,0xffffff,brickWalk)
  strip(min(a,b),max(a,b),.099-y,.099-y,0x948375,basic)
  strip(min(b,b+t*.17),max(b,b+t*.17),t<0?-.12:.099-y,t<0?.099-y:-.12,0xaaa397,basic)
 }
}
// Survey line at the clock, across the north wall, south along the dormitories and back around the library.
roadRibbon([[-55.3,-218.5],[-78,-218.2],[-102,-218.6],[-110,-221],[-120,-229.4],[-130,-234],[-136,-241],[-137.5,-251],[-137.5,-263],[-137.5,-320],[-137.5,-366],[-137.5,-393],[-137.5,-408],[-135,-417],[-124,-423],[-107,-424],[-66,-423.5],[-3,-423],[36,-423],[52,-423],[59,-421],[62,-415],[62,-402],[62,-369],[62,-335],[62,-306],[62,-282],[59,-273],[51,-264],[43,-256],[37,-256]])
// Concentric with the curved wing. Its centre is slightly east of the blue theatre.
let arcRoad=[]
for(let i=0;i<=48;i++){
 const a=-1.355+3.685*i/48
 arcRoad.push([1.95+62.2*sin(a),-205-62.2*cos(a)])
}

arcRoad.push([43,-159.1],[38,-157.1],[32,-156.6],[25,-156.6],[20,-156.6])
roadRibbon(arcRoad,false,true)
roadRibbon([[60,-277],[82,-277],[114,-277],[146,-277]])
roadRibbon([[-130,-170],[-130,-151],[-130,-94],[-130,-33],[-129.6,-19],[-125,-12.5],[-115,-10.5],[-93,-10.5],[-40,-10.5],[0,-10.5],[52,-10.5],[96,-10.5],[110,-10.5],[116,-12],[119,-16],[119,-19]])
// Continuous asphalt between the avenue and plaza, clear of the tower circle.
const forestLinks=[
 [[-130,-170],[-130,-180],[-119,-176],[-112,-183],[-105,-190],[-106,-192.1],[-96,-192.1],[-78,-192.1],[-60,-192.1],[-41,-192.1]],
 [[-41,-192.1],[-28,-192.1],[-32,-168],[-21.45,-168]]
]
for(const nodes of forestLinks)roadRibbon(nodes,true)
roadRibbon([[-137.5,-332],[62,-332]])
area=savedRoadArea
function onRoad(x,z,margin=0){
 
 for(const {frames} of roads9)for(const p of frames){
  const r2=(roadRadius+margin)**2+.21
  let dx=p[0]-x
  if(dx*dx<r2&&dx*dx+(p[1]-z)**2<r2)return true
 }
 return false
}

for(let i=-400;i<350;i+=9)ground(i,19,5,.15,white,.042)
for(let x of [-5,5])for(let i=0;i<20;i++)ground(x,8+i*1.13,2.8,.57,white,.04)
ground(0,-88,44,188,0xe2ccba,.038,paving)
for(let i=0;i<25;i++)ground(0,-i*7.2,44,.29,0x917569,.048)
for(let s of [-1,1]){ground(s*20,-89,2.9,168,0xb28970,.052,paving)
 for(let z of [-67.5,-116.5]){if(s<0)ground(-70,z,99,4.2,0xdbbca4,.034,paving);else if(z<-90)ground(66.95,z,92.9,4.2,0xdbbca4,.034,paving);else ground(56.95,z,72.9,4.2,0xdbbca4,.034,paving)}}
const flagMats=[]
function flagTexture(school){
 if(flagMats[+school])return flagMats[+school]
 let map=texture(900,600,(g,w,h)=>{
 g.fillStyle=school?'#fffcf1':'#e40513';g.fillRect(0,0,w,h)
 if(school){
  const red='#c70824',paper='#fff7e4',goldInk='#ffd86a'
  g.fillStyle=paper;g.fillRect(0,0,w,h)
  g.fillStyle=red;g.fillRect(0,0,w,88);g.fillRect(0,h-88,w,88)
  g.save();g.translate(173,300)
  function disc(r,c){g.fillStyle=c;g.beginPath();g.arc(0,0,r,0,tau);g.fill()}
  disc(116,red);disc(111,goldInk);disc(109,red);disc(84,goldInk);disc(81,paper)
  g.textAlign='center';g.fillStyle=goldInk
  function arcText(str,step,size,lower){
   g.font='bold '+size+'px KaiTi,serif'
   Array.from(str).forEach((ch,i)=>{
    g.save();g.rotate((i-(str.length-1)/2)*step*(lower?-1:1))
    g.fillText(ch,0,lower?102:-88);g.restore()
   })
  }
  arcText('介休市第一中学校',.322,21,false)
  arcText('JIEXIU FIRST SECONDARY SCHOOL',.094,12,true)
  g.fillStyle=red;g.strokeStyle=red
  g.fill(new Path2D('M-15 -67 Q-11 -37 -31 -19 Q-46 -8 -30 -2 L-8 -6 L-5 26 L5 26 L8 -6 L31 -2 Q46 -8 29 -24 Q12 -39 9 -57 L6 -29 Z M-7 -26 L-19 -13 L-7 -15 Z M7 -26 L7 -15 L19 -13 Z'),'evenodd')
  g.lineWidth=3
  for(let y of [37,44,51])for(let d of [-1,1]){
   g.beginPath();g.moveTo(0,y);g.quadraticCurveTo(18*d,y-14,46*d,y-7);g.stroke()
  }
  g.restore()
  g.fillStyle=red;g.textAlign='center';g.font='bold 132px KaiTi,STKaiti,serif'
  g.fillText('介休一中',586,328,538)
  g.font='bold 42px "Times New Roman",serif'
  g.fillText('Jiexiu First Secondary School',586,403,535)
  g.fillStyle='#f2eee2';g.fillRect(0,0,13,h)
 }else{
  g.scale(30,30);g.fillStyle='#ffde00'
  for(let [x,y,r] of [[5,5,3],[10,2,1],[12,4,1],[12,7,1],[10,9,1]]){
   let a=r>1?-pi/2:atan2(5-y,5-x);g.beginPath()
   for(let i=0;i<10;i++){let p=a+i*pi/5,d=r*(i%2?.381966:1);g.lineTo(x+cos(p)*d,y+sin(p)*d)}
   g.closePath();g.fill()
  }
 }
 })
 const fabric=mat({map,side:T.DoubleSide})
 fabric.onBeforeCompile=shader=>{
  shader.uniforms.uTime=uTime
  shader.vertexShader='uniform float uTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   // A common breeze with a local phase for each mast. Keep the hoist fixed.
   float fly=uv.x;
   float phase=0.;
   #ifdef USE_INSTANCING
    phase=dot(instanceMatrix[3].xz,vec2(.063,.081));
   #endif
   float gust=.86+.14*sin(1.34*uTime+phase);
   float wave=7.6*fly-3.85*uTime+phase+1.35*position.y;
   float ripple=15.4*fly-6.1*uTime+phase-2.6*position.y;
   transformed.z=fly*gust*(.148*sin(wave)+.034*sin(ripple));
   transformed.y+=fly*(.044*sin(wave*.78-.5)+.013*cos(ripple));
   transformed.x-=fly*fly*(.028+.022*cos(wave*2.));`)
 }
 return flagMats[+school]=fabric
}
const cloth=new T.PlaneGeometry(1,2/3,36,10)
for(let i=0;i<cloth.attributes.position.count;i++){
 let a=cloth.attributes.position,u=a.getX(i)+.5,v=a.getY(i)-1/3
 a.setXYZ(i,u*.97,v-u*.092+.014*u*cos(u*9-v*3),u*(.078*sin(10*u+2*v)+.03*sin(19*u-2*v)))
}
cloth.computeVertexNormals()
function clothFlag(x,yTop,z,width,angle,school=false){put(cloth,flagTexture(school),0xffffff,x,yTop,z,width,width,width,angle)}
// 近景石材按实际尺寸生成两段圆角，宽面与圆角共用切线法线。
const trimCache=new Map(),stoneTrim=new T.MeshPhongMaterial({specular:0x777469,shininess:36})
function trim(x,y,z,w,h,d,c,a=0){
 const key=[w,h,d].join('/')
 let g=trimCache.get(key)
 if(!g){
  const r=min(.035,w*.18,h*.18,d*.18)
  g=new T.BoxGeometry(w,h,d,5,5,5)
  const p=g.attributes.position,n=g.attributes.normal
  for(let i=0;i<p.count;i++){
   const q=V().fromBufferAttribute(p,i),core=q.clone()
   for(const [k,size] of [['x',w],['y',h],['z',d]]){
    const t=Math.round(abs(q[k])*10/size),s=Math.sign(q[k])
    core[k]=s*(size/2-r)
    q[k]=core[k]+s*(t-1)*r/4
   }
   q.sub(core).normalize()
   n.setXYZ(i,q.x,q.y,q.z);q.multiplyScalar(r).add(core)
   p.setXYZ(i,q.x,q.y,q.z)
  }
  trimCache.set(key,g)
 }
 put(g,stoneTrim,c,x,y,z,1,1,1,a)
}
function porch(x,z){
 for(const t of [-1,1]){
  const u=x+t*4.34
  B(u,1.93,z,.39,3.29,.39,0xd2d1c8)
  block(u,z,.4,.4)
  for(const [h,w] of [[.37,.64],[.55,.52],[3.29,.51],[3.45,.66]])trim(u,h,z,w,.16,w,0xb5b5ac)
  for(const dx of [.14,.63]){Y(x+t*dx,1.55,z-.97,.023,.78,0xbdab88);for(const h of [1.18,1.91])B(x+t*dx,h,z-1.05,.048,.048,.18,0xbdab88)}
  for(const h of [1.18,1.91])B(x+t*.39,h,z-.98,.54,.033,.043,0xcac6ba)
 }
 for(let j=0;j<3;j++){
  trim(x,.105+j*.115,z+.46-j*.22,9.42,.115,3.19-j*.44,0xbdb9ae)
  B(x,.165+j*.115,z+1.96-j*.44,9,.008,.058,0x605f56)
 }
 trim(x,3.84,z+.18,10.15,.14,2.78,0xeeeae0)
 for(let i=-4;i<=4;i++)B(x+i,3.5,z,.09,.055,1.86,0x7e8688)
}
function binPair(x,z){
 for(const t of [-1,1]){
  const u=x+t*.265
  B(u,.49,z,.493,.87,.49,0x374347)
  trim(u,.986,z,.53,.15,.55,t<0?0x306370:0x5b6752)
  B(u,.84,z+.25,.38,.14,.018,0x151e20)
  for(let k=-3;k<=3;k++)B(u+k*.062,.39,z+.253,.047,.61,.026,0x996744)
  sign(t<0?'可回收':'其他垃圾',u,.67,z+.274,.38,.09,'#ffffff')
 }
 block(x,z,1.04,.53)
}
const leafPrint=mat({alphaTest:.42,side:T.DoubleSide,map:texture(128,128,g=>{
 g.fillStyle='#ffebbc';g.beginPath();g.moveTo(64,91);g.arc(64,91,68,3.78,4.63)
 g.lineTo(64,46);g.arc(64,91,68,4.81,5.65);g.fill()
 g.strokeStyle='#ae783a';g.lineWidth=1.6
 for(let j=-6;j<=6;j++){g.beginPath();g.moveTo(64,91);g.lineTo(64+52*sin(j*.14),91-54*cos(j*.14));g.stroke()}
 g.fillStyle='#c99650';g.fillRect(62,88,4,38)
})})
const wetStone=new T.MeshPhysicalMaterial({clearcoat:.24,clearcoatRoughness:.4,roughness:.52,metalness:0,envMapIntensity:.48,transparent:true,opacity:.38,depthWrite:false,map:texture(256,256,g=>{
 g.fillStyle='#c5d9e2';g.beginPath()
 for(let i=0;i<100;i++){const a=tau*i/100,r=92+13*sin(3*a)+8*sin(7*a)+5*cos(19*a);g.lineTo(128+r*cos(a),128+r*sin(a))}
 g.fill();g.strokeStyle='#ffffff';g.lineWidth=2;g.stroke()
}),alphaTest:.2})
function flowerBed(x,z,y){
 for(let i=0;i<26;i++){
  const a=i*2.4,u=x+.57*cos(a),v=z+.42*sin(a)
  for(let j=0;j<3;j++)put(ball,basic,[0x647c35,0x95a754,0x4e692d][j],u,y+.18,v,.055,.25,.048,a+j,.56)
  if(i%2)E(u,y+.36,v,.075,.056,.075,i%3?0xefba49:0xd97254)
 }
}
const lampPositions=[]
function lamp(x,z,flag=false){
 lampPositions.push([x,z])
 B(x,1.74,z,.22,3.48,.22,con)
 B(x,.25,z,.36,.47,.36,grey);B(x,4.42,z,.13,2.78,.13,ink)
 for(let i=0;i<4;i++){let y=3.58+i*.5;B(x,y,z,.51,.398,.5,0xffe4ae,0,lit)
 for(let h of [-.178,0,.178])B(x,y+h,z,.54,.038,.53,0xa4957b)
 for(let s of [-1,1]){B(x+.16*s,y,z,.047,.43,.55,white);B(x,y,z+.16*s,.55,.43,.047,white)}}
 B(x,5.58,z,.38,.19,.38,con);B(x,5.77,z,1.16,.06,1.16,0x755139)
 if(flag){
  Y(x,5.64,z,.42,.13,0xb49b70)
  for(let t of [-1,1])B(x,5.73,z+t*.55,1.15,.11,.06,0x574838)
  E(x,5.88,z,.11,.16,.11,0xb7a26c)
 }
 if(flag){for(let s of [-1,1]){B(x+s*.69,5.17,z,1.38,.04,.043,white);clothFlag(x+s*.14,5.14,z,1.22,s>0?0:pi)}}
}
// Separate random stream keeps campus trees and furniture stable.
let hollySeed=147
function hollyRand(){hollySeed=(Math.imul(1664525,hollySeed)+1013904223)>>>0;return hollySeed/4294967296}
const hollyMat=mat({roughness:.51,map:texture(1024,1024,g=>{
 g.scale(2,2)
 g.fillStyle='#183721';g.fillRect(0,0,512,512)
 for(let i=0;i<4400;i++){
  const x=hollyRand()*512,y=hollyRand()*512,a=hollyRand()*tau,l=7+hollyRand()*11
  const tint=hollyRand()
  for(const u of [x,x+(x<256?512:-512)])for(const v of [y,y+(y<256?512:-512)]){
   if(u< -20||v< -20||u>532||v>532)continue
   g.save();g.translate(u,v);g.rotate(a)
   g.fillStyle='hsl('+(125-tint*42)+',42%,'+(13+tint*28)+'%)'
   g.beginPath();g.moveTo(-l,0);g.quadraticCurveTo(0,-l*.96,l,0);g.quadraticCurveTo(0,l*.96,-l,0);g.fill()
   g.clip();g.fillStyle='#bede7528';g.fillRect(-l,-l,l*2,l)
   g.strokeStyle='#d2f6a74c';g.lineWidth=.56;g.beginPath();g.moveTo(-l,0);g.lineTo(l,0)
   for(const sign of [-1,1])for(let k=-.7;k<.65;k+=.33){g.moveTo(l*k,0);g.lineTo(l*(k+.37),sign*l*.45)}
   g.stroke();g.restore()
  }
 }
})})
const hollyForms=new Map(),leafTuft=new T.IcosahedronGeometry(1,0),hollyLeaf=mat({roughness:.39})
function hedge(x,z,w,d,h=.75){
 const key=[w,d,h].join('/')
 if(!hollyForms.has(key)){
  const geo=new T.BoxGeometry(1,1,1,Math.ceil(w*6),5,Math.ceil(d*6))
  const {position:p,normal:n,uv}=geo.attributes
  for(let i=0;i<p.count;i++){
   const a=p.getX(i)*w,b=p.getY(i)*h,c=p.getZ(i)*d
   const q=V(clamp(a,-w/2+.12,w/2-.12),clamp(b,-h/2+.12,h/2-.12),clamp(c,-d/2+.12,d/2-.12))
   const delta=V(a,b,c).sub(q).normalize()
   q.addScaledVector(delta,.12+.025*sin(63*a+51*b+27*c)*cos(43*c-22*b))
   uv.setXY(i,uv.getX(i)*(abs(n.getX(i))>.5?d:w)*.69,uv.getY(i)*(abs(n.getY(i))>.5?d:h)*.69)
   p.setXYZ(i,q.x/w,q.y/h,q.z/d)
  }
  geo.computeVertexNormals();geo.userData.holly=true;hollyForms.set(key,geo)
 }
 put(hollyForms.get(key),hollyMat,0xffffff,x,h/2,z,w,h,d)
 const surface=w*d+2*h*(w+d)
 for(let i=0;i<surface*(safeMode?4:14);i++){
  const side=hollyRand()*surface,s=hollyRand()<.5?-1:1
  let a=(hollyRand()-.5)*w,b=h,c=(hollyRand()-.5)*d
  if(side>w*d){b=.08+hollyRand()*(h-.12);if(side<w*d+2*h*w)c=s*d/2;else a=s*w/2}
  const size=.65+hollyRand()*.85;put(leafTuft,hollyLeaf,b>h*.8?(size>1?0x638440:0x87a64e):size>1?0x30532a:0x45642b,x+a,b+.024*sin(9*a+7*c),z+c,.042*size,.015*size,.084*size,hollyRand()*tau,hollyRand()*1.6-.8)
 }
 shade(x,z,w*1.42,d*1.66)
}
// Branched shrub sprays, tinted per plant. A local seed preserves campus placement.
const shrubMat=mat({side:T.DoubleSide,alphaTest:.38,map:texture(512,512,g=>{
 let seed=71
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function twig(x,y,a,len,depth){
  const ex=x+len*sin(a),ey=y-len*cos(a)
  g.beginPath();g.moveTo(x,y);g.lineTo(ex,ey);g.lineWidth=1.7+depth*1.6;g.strokeStyle='#86715a';g.stroke()
  if(depth>0)for(let i=-1;i<=1;i++)twig(ex,ey,a+i*.52+rand()*.41-.2,len*(.57+rand()*.23),depth-1)
  if(depth<2)for(let i=0;i<12;i++){
   const f=rand(),tone=125+rand()*125
   g.save();g.translate(ex*f+x*(1-f),ey*f+y*(1-f));g.rotate(a+(i%2?1:-1)*(.5+rand()*.9))
   g.fillStyle='rgb('+tone+','+tone+','+(tone*.91)+')'
   g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-17,-15,0,-37);g.quadraticCurveTo(16,-16,0,0);g.fill()
   g.strokeStyle='#ffffff55';g.lineWidth=1;g.beginPath();g.moveTo(0,0);g.lineTo(0,-31);g.stroke();g.restore()
  }
 }
 for(let j=-2;j<=2;j++)twig(256,509,j*.315,125,3)
})})
function shrub(x,z,r,c,y){
 const phase=sin(x*43+z*91)*pi
 for(let j=0;j<(safeMode?6:12);j++){
  const a=phase+j*2.4,k=j%3===0?.18:.58,h=r*(1.82-k*.85+.17*sin(j*7+x))
  put(plane,shrubMat,C(c).multiplyScalar(1.9),x+k*r*sin(a),y+h*.46,z+k*r*cos(a),r*(1.26+.24*cos(j)),h,1,a+.77,-.12-k*.46)
 }
}


function plant(x,z,r=1,c=green,y=0){if(x>16&&x<75&&abs(z+155)<4+r)return;shrub(x,z,r,c,y);shade(x,z,r*3.2,r*3)}
function flag(x,y,z,w){Y(x,y+.13,z,.12,.26,grey);E(x,y+2.43,z,.075,.075,.075,0xd6aa55);Y(x,y+1.2,z,.032,2.4,grey);clothFlag(x,y+2.36,z,w,0)}


area='介休一中 · 校门'
for(let s of [-1,1]){
 for(let j=0;j<3;j++)Y(s*6.6,.45+j*.095,0,.61-j*.045,.084,0xb2a287)
 for(let h of [5.57,5.79,5.95])Y(s*6.6,h,0,.54+(h-5.57)*.5,.125,0xd0b37d)
 trim(s*11.04,1.115,3.36,3.68,.145,.53,0xcac7ba)
 for(let k of [-1,1])B(s*11.04+k*1.75,1.95,3.34,.115,1.72,.36,0xdadad4)
 for(let i=0;i<9;i++)B(s*11,3.4+i*.113,3.2,3.27,.055,.18,0x41525d)
 trim(s*13.2,9.16,0,8.42,.21,6.44,0xb6b5af)
 let x=s*13.2;B(x,4.55,0,8.2,9.1,6.2,con);block(x,0,8.2,6.2)
 for(let i=0;i<14;i++)B(x,i*.63+.41,3.12,8.2,.028,.055,grey)
 grid(s*14.35,5,3.2,1.52,9.8,1,4)
 for(let t of [-1,1]){B(s*14.35+t*1.32,5.1,0,1.19,10.2,7.25,0xd8d8d4);for(let j=1;j<6;j++)B(s*14.35+t*1.32,j*1.78,3.63,1.19,.04,.04,grey)}
 for(let i=0;i<4;i++)B(s*(9.9+i*.86),8,3.18,.5,.52,.13,ink)
 grid(s*11.04,1.94,3.2,3.4,1.5,4,1,0,ink);B(s*11,2.98,3.36,3.77,.25,.72,roof)
 B(s*21.5,2.5,0,9,5,3,con);block(s*21.5,0,9,3)
 for(let i=0;i<6;i++)B(s*(17.7+i*1.4),2.4,1.51,.55,4.16,.14,ink)
 Y(s*6.6,3,0,.47,6,red);Y(s*6.6,.2,0,.62,.4,con)
 sign(s<0?'立德树人知行合一':'培根铸魂惟精惟一',s*6.6,2.89,.49,.72,4.73,'#ffe275',0,true)
 for(let i=0;i<8;i++)E(s*(2+i*2),.36,-16,.34,.34,.34,con)
 grid(s*14.35,5,-3.23,1.58,9.86,1,5,pi,0x243343)
 grid(s*21.5,2.24,-1.57,7.8,2.81,6,2,pi)
 B(s*21.5,4,-1.9,9,.23,1.35,white)
 for(let j=0;j<8;j++)B(s*14.35,10.14,j*.88-3,1.74,.14,.24,white)
 B(s*11.25,1.7,-3.22,3.18,3.4,.19,ink)
 B(s*6.6,3,-1.61,.34,6,.34,red)

}
B(0,6.43,0,20,1.43,3.6,con);B(0,7.91,0,14.3,3.12,4,white);B(0,7.12,2.12,14.6,2.19,.27,0x153438)
sign('介休一中',0,7.18,2.29,11.04,2.05,'#ffd075');sign('知行合一　惟精惟一',0,7,-2.03,13.8,1.5,'#ffca61',pi,false,'#213336')
for(let i=-3;i<=3;i++)flag(2.08*i-.54,9.41,0,1.38)
{
 const a=-3*pi/4,x=26.24,z=-4.45
 for(let t of [-2,2])B(x+t*cos(a),1.45,z-t*sin(a),.16,2.9,.16,ink,a)
 B(x,2.61,z,5.64,2.42,.22,ink,a)
 sign('介休一中',x+.128*sin(a),2.63,z+.128*cos(a),4.53,.97,'#f79951',a)
}

const pondSurface=surface(`
vec2 waterP=wp.xz;
float w1=sin(waterP.x*3.4+uTime*1.8+fb(waterP*1.4)*4.);
float w2=cos(waterP.y*4.1-uTime*1.5+fb(waterP*2.1+3.2)*3.5);
vec3 wnorm=normalize(vec3((w1+w2)*.055,1.,(w1-w2)*.055));
vec3 vdir=normalize(cameraPosition/${siteScale}-wp);
vec3 rr=reflect(-vdir,wnorm);
float fres=mix(.22,.92,pow(1.-max(0.,dot(wnorm,vdir)),3.5));
vec3 skyRef=mix(mix(vec3(.12,.38,.62),vec3(.45,.72,.96),clamp(rr.y,0.,1.)),vec3(.95,.52,.32),dusk);
skyRef=mix(skyRef,vec3(.03,.06,.12),uNight);
float glint=pow(max(0.,dot(rr,normalize(uSunDir))),140.)*(1.-uNight)*1.8;
vec3 deepWater=outgoingLight*(.58+.08*(w1+w2))+vec3(.03,.12,.14);
outgoingLight=mix(deepWater,skyRef,fres)+vec3(1.,.94,.8)*glint;`)
const pondColor=0x287982
// Shallow plaza basins. Shade refraction, caustics and reflected light in one pass.
const plazaPools=[-34,-90,-123]
const poolWater=pondSurface
area='银杏广场 · 心声'
{
 const saved=area
 area='门厅金属构件'
 for(const t of [-1,1]){
  const x=48+t*4.75
  B(x,2.17,-34.31,.13,2.38,.22,0x55616a)
  B(x,3.38,-34.31,.31,.12,.4,0x7c8784)
 }
 area=saved
}
binPair(-6.6,-29);binPair(6.6,-39)
for(const t of [-1,1]){
 flowerBed(t*3.9,-24,.46)
 for(let i=0;i<3;i++)ground(t*(9+i*.54),-21-i*.51,1.88-i*.37,.81,0x63717c,.083,wetStone,t*.65)
}
for(let i=-5;i<=5;i++)for(let t of [-1,1])ground(10*t,-35+i*2.4,7.45,.019,0x736858,.076)

for(const z of plazaPools){
 B(0,.17,z,11.3,.34,25,con);B(0,.36,z,10.8,.1,24.6,0x879344)
 B(0,.46,z,6,.1,17.6,0x275962)
 ground(0,z,5.56,17.12,pondColor,.62,poolWater)
 // Segmented stone coping stands above the waterline. Leave the centre recessed.
 for(const side of [-1,1]){
  B(side*2.88,.565,z,.22,.22,17.1,0x83989b)
  B(0,.565,z+side*8.675,6,.22,.25,0x83989b)
  for(let j=-9;j<=9;j++)B(side*2.89,.688,z+j*.9,.275,.076,.892,0xd2cbbd)
  for(let j=0;j<6;j++)B(j-2.5,.688,z+side*8.694,.993,.076,.288,0xd2cbbd)
 }
 for(let s of [-1,1]){
 hedge(s*4.65,z,1.2,23,1.01)
 hedge(0,z+s*11,9.6,1,1)
 for(let i=-4;i<=4;i++)plant(s*3.75,z+i*2,.75,pick([0xabb546,0x6e8825,0xa64034]),.39)}
}
for(let s of [-1,1]){for(let i=0;i<15;i++)lamp(s*6.23,-22-i*8.35,true);for(let i=0;i<19;i++)trees.push([s*18.8,-20-i*6.85,R(8.5,11.6),1])}
// Landmark finishes use their own noise so adding a joint cannot move trees elsewhere.
function stoneFinish(seed,roughness,contrast){
 const map=texture(256,256,(g,w,h)=>{
  const data=g.createImageData(w,h)
  for(let i=0;i<w*h;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   const u=seed/4294967296,x=(i%w)*tau/w,y=Math.floor(i/w)*tau/h
   const veins=sin(2*x+y+.7*cos(3*y))+cos(x*5-2*y+.7*sin(x*4))
   const v=255-contrast*(.36+.045*veins+.57*u+(u<.065?.69:0))
   data.data[i*4]=data.data[i*4+1]=data.data[i*4+2]=v;data.data[i*4+3]=255
  }
  g.putImageData(data,0,0)
 })
 return mat({map,roughness,metalness:.04,envMapIntensity:.7})
}
function turned(profile,segments=32){
 return new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),segments)
}
const heartZ=-62
// Inset flights between four solid corner blocks, viewed from the school gate.
function heartTerraceY(x,z){
 const edge=abs(x)<=2.5?(6.5-abs(z))/.34:abs(z)<=2.65?(5.95-abs(x))/.32:3
 return .219+.16*clamp(Math.floor(edge),0,3)
}
{
 const sz=heartZ,paving=stoneFinish(67,.64,24),black=stoneFinish(98,.22,30)
 for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++){
  if((abs(j)===3&&abs(k)<2)||(abs(k)===3&&abs(j)<2))continue
  const x=j*5/3,z=k*5.3/3,w=abs(j)===3?1.79:5/3,d=abs(k)===3?2.084:5.3/3
  const xx=abs(j)===3?Math.sign(j)*(5.95-w/2):x,zz=abs(k)===3?Math.sign(k)*(6.5-d/2):z
  B(xx,.332,sz+zz,w,.592,d,0x898988,0,paving)
  B(xx,.663,sz+zz,w-.008,.072,d-.008,(j+k)%2?0xccbdaf:0xd4c7b9,0,paving)
 }
 for(let s of [-1,1])for(let i=0;i<4;i++)for(let k=-1;k<=1;k++){
  let h=.219+i*.16
  for(let side of [0,1]){
   let step=side?.32:.34,len=side?5.3:5,outer=(side?5.95:6.5)-i*step
   let depth=i===3?outer-(side?5*5/6:5.3*5/6):step
   let x=s*(outer-depth/2),z=k*len/3
   if(!side)[x,z]=[z,x]
   B(x,h/2,sz+z,len/3-.006,h,depth,0xb2a99e,side*pi/2,paving)
   B(x,h-.015,sz+z,len/3-.008,.035,depth+.018,0xd4c7b8,side*pi/2,paving)
  }
 }
 for(let k=-1;k<=1;k++)B(k*1.24,.814,sz,1.234,.23,3.45,0x28262c,0,black)
 B(0,.991,sz,2.24,.132,1.98,0x1e1b21,0,black)
 B(0,1.645,sz,2.17,1.195,1.92,0x12121b,0,black)
 B(0,2.259,sz,2.185,.04,1.945,0x23232a,0,black)
 const border=mat({map:texture(1024,80,g=>{
  g.fillStyle='#17151b';g.fillRect(0,0,1024,80)
  for(let j=0;j<10;j++)for(let [d,c] of [[2,'#050509'],[0,'#514d4b']]){
   g.save();g.translate(102.4*j,d);g.strokeStyle=c;g.lineWidth=5
   g.stroke(new Path2D('M0 5H103 M0 73H103 M0 58H42V23H16V43H26 M102 23H60V58H86V38H76'));g.restore()
  }
 }),roughness:.35})
 // The name is a tracing of the brushed gold lettering, in plaque coordinates.
 // Keep the three smaller rows as measured silhouettes at the photo resolution.
 const inscription=texture(1088,536,g=>{
  g.scale(4,4)
  const heart=new Path2D('M3 17Q0 6 4 4Q6 3 6 6L6 9Q9 5 12 9C16 19 32 15 29 10Q26 8 22 10Q17 9 19 4Q29 7 32 1Q36 -2 36 3Q36 6 31 5L26 6C43 11 27 23 15 17Q11 15 10 11Q8 9 6 15Q5 20 3 17Z')
  const voice=new Path2D('M17 1Q20 -2 20 4Q29 2 26 6L20 7L19 11Q27 9 26 13L10 16Q3 17 8 13L16 11L16 8L9 9Q5 8 10 6L16 4Z M6 20Q12 18 14 17L16 18L26 16Q32 15 27 24L24 27Q21 31 19 29L10 32Q6 39 2 42L7 32L9 23Q2 25 6 20Z M12 22L11 28L16 27L16 21Z M19 21L18 26L24 24L26 20Z')
  const gold=g.createLinearGradient(0,15,0,59)
  gold.addColorStop(0,'#f2b656');gold.addColorStop(.5,'#ffe6a5');gold.addColorStop(1,'#cc8d39')
  for(const [letter,x,y] of [[heart,68,28],[voice,165,16]]){
   g.save();g.translate(x,y);g.fillStyle=gold;g.fill(letter,'evenodd');g.restore()
  }
  const stamps=document.createElement('canvas')
  stamps.width=184;stamps.height=39
  const letters=stamps.getContext('2d')
  letters.fillStyle='#ffda8e'
  const rows=[
   [80,56,'AAQAAAAAAAAAAAAQQAAAHAAIBAAAAChoAGHAAAAAABwJAAAAObgA48AAAG4AKQEAAABgNAPTwAAA/QBkUQIAAPA4A9PAAAAsAHxRAwAAACQD2/QAAL0APQIAAAAwfALQZAAC/0A8CQMAAHL9AMKAAAKVAAAIAwAAAAAAAAAA'],
   [94,152,'AAAAAAAAAAAAQAAAAAAMAAAIAAAAAAgAAAAAKBAAAAAAGwAwAAAAIQAFAgAAAADRwAB9AD4AA4wAAAAAHQAHeAAS9AHLwAqfALDwAACzgA8DAAAAB//ABv4AY4AGDwAAAAC/0AGQACLwB89Afi0B9vAAAeOAHxIAAAAHZAAPvACC/Ag/AC/8A1vAAPAAtCAAD4AUeAH1sAAC0gAfdkDAAAfr8Ah8AhsILD4A/7QHL0AAsAPw9ACLwAX9AvlkAAFHgH7hQIAAB+/QCLwAMoAUX8AAAAB9AABwA/D0AI+QmL8D/bAAAP+APoIAAAAP1JAdYAAygARKkAAAABgAAf4B0fgPD1D4LgHhwAAA1sAJBgDQAAtA0C//ABJABQwAAAAAGAAP/QDS+AYLQBAsAAJAAAH/wAAAAEAAAACABBUAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAA'],
   [107,184,'AAAAAAAAAAAAAAABAAAAAAAAAAIAACAABR0ADgABBAAYsAAtAAAAAAAAAK+AAABQEAEUAAAAABgAA9AABgAAAAAv9AB+QA48AA9AAR8AJCAB/+AfvwAAdAL60AAA8CAOBgAAAAMMAC/QAf8AAAAA9GALJcAOYAAv0AArADBwAfZAHXIAOHAAYKAAAPAgAP8CAAAPHwApkABQAAWtAJCABhiABbAAfQAOAgDi9ADfgA49AHBAAfhQAAH7UDBeAgAACxwAHtAAfwA//gA1wAv8gB/wAD8APA8AgXACqYAdvQDCAAL8YAAD/hBwB0AAAAMogAuAAPwAEAAAL8AJ/IAmgADf9BAWAPAwBHRAFLuADSAC/MAAA/ggKAdAAAAPD8AClAAWgAAAAAdACDTAAwoDjbwMfgAwMAC4gCS3gC3wAHeAAAFQYAgLAwAAHAoAt0AH/8AAAAA/8AoCgAe8AgwADD/QACAAIYAQIAAOQAAHAAAAAEAACAEAAAAAAAYAAUAAAAAANEAAAQABoAAAAAAAQAAAAAAAAAAAAAAAAAAA']
  ]
  for(const [y,width,data] of rows){
   const bits=atob(data)
   for(let i=0;i<bits.length*4;i++){
    const value=(bits.charCodeAt(i>>2)>>(6-2*(i&3)))&3
    if(!value)continue
    letters.globalAlpha=value/3
    letters.fillRect(i%width,y-79+Math.floor(i/width),1,1)
   }
  }
  g.imageSmoothingQuality='high'
  g.drawImage(stamps,66,79)
 })
 const gilding=mat({map:inscription,transparent:true,depthWrite:false,roughness:.44,metalness:.2})
 for(let t of [-1,1]){
  panel(0,1.701,sz+t*.965,2.17,1.07,0xffffff,t>0?0:pi,gilding)
  panel(0,1.19,sz+t*.962,2.16,.18,0xffffff,t>0?0:pi,border)
  panel(t*1.087,1.19,sz,1.915,.18,0xffffff,t*pi/2,border)
 }
 block(0,sz,3.72,3.45)
}
function tube(p,r,c){put(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(v=>V(...v))),36,r,12,false),basic,c,0,0,0,1,1,1)}
// Cross-sections running from base to tip, with closed ends and shared normals.
function jxCasting(rings,color,sides=20,metal=basic,flute=0){
 const pos=[],idx=[],n=sides
 for(let j=0;j<rings.length;j++){
  let [x,y,z,rx,rz,angle=0]=rings[j]
  for(let k=0;k<n;k++){
   let a=tau*k/n,fold=1+flute*cos(6*a+j*.28),u=cos(a)*rx*fold,v=sin(a)*rz*fold
   pos.push(x+u*cos(angle)+v*sin(angle),y,z+v*cos(angle)-u*sin(angle))
   if(j){let p=(j-1)*n+k,q=(j-1)*n+(k+1)%n;idx.push(p,p+n,q,q,p+n,q+n)}
  }
 }
 for(let j of [0,rings.length-1]){
  let p=pos.length/3;pos.push(...rings[j].slice(0,3))
  for(let k=0;k<n;k++){let u=j*n+k,v=j*n+(k+1)%n;if(j)idx.push(p,v,u);else idx.push(p,u,v)}
 }
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals()
 put(g,metal,color,0,0,0,1,1,1)
}
{
 // Cross sections digitised in the front view (baseline 1064, centre 996).
 // A single closed quad cage. The folds, webs and stems share their boundary
 // vertices, so the highlights flow through the joins even from above.
 const sz=heartZ
 function heartCasting(){
  let pts=[],quads=[]
  const grid=(nx,nz,fn)=>Array.from({length:nx+1},(_,i)=>
   Array.from({length:nz+1},(_,j)=>pts.push(fn(i,j))-1))
  const patch=(a,l,r,b=0,f=a[0].length-1)=>a.slice(l,r+1).map(col=>col.slice(b,f+1))
  function cap(a,up=true,skip=()=>false){
   for(let i=0;i<a.length-1;i++)for(let j=0;j<a[i].length-1;j++)if(!skip(i,j)){
    const q=[a[i][j],a[i][j+1],a[i+1][j+1],a[i+1][j]]
    quads.push(up?q:q.reverse())
   }
  }
  function rim(a){
   const b=a.slice(1,-1)
   return [...a[0],...b.map(c=>c[c.length-1]),...a[a.length-1].slice().reverse(),...b.reverse().map(c=>c[0])]
  }
  function join(low,high){
   const a=rim(low),b=rim(high)
   for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length
    quads.push([a[i],a[j],b[j],b[i]])
   }
   return high
  }
  // The sheet metal has rolled edges and long, shallow pressed folds.
  // Track their control lines so subdivision preserves the bends.
  let folds=[]
  function crease(ids,weight,closed=false){folds.push({ids,weight,closed})}
  // Ribbon running across the hands. Each station defines x, upper fold,
  // thin rolled edge, underside and the fore/aft reach of the fold.
  const band=[
   [775,695,718,724,20],[778,670,729,742,39],[790,642,735,752,65],
   [797,615,733,757,86],[821,608,718,761,113],[844,612,704,751,124],
   [861,614,695,738,128],[890,620,682,726,140],[916,631,681,727,135],
   [937,650,687,732,129],[943,656,690,740,123],[952,661,693,748,113],
   [976,661,698,746,107],[988,661,698,746,105],[1006,661,698,746,105],
   [1018,661,696,746,111],[1042,659,690,748,103],[1051,651,686,741,106],
   [1056,643,684,733,109],[1074,627,679,728,114],[1098,614,678,721,132],
   [1121,604,688,731,137],[1146,600,704,745,123],[1162,597,714,751,105],
   [1185,614,725,749,78],[1196,641,721,741,46],[1198,668,705,720,25]
  ]
  const across=[-1,-.967,-.62,-.49,-.34,-.2,-.07,.07,.2,.34,.49,.62,.938,1]
  const skin=top=>grid(band.length-1,13,(i,j)=>{
   const [x,crest,edge,base,d]=band[i],t=across[j],w=abs(t)
   const wing=clamp((abs(x-996)-58)/95,0,1),outer=wing*wing*(3-2*wing)
   // The back of each folded wing turns up. Its front edge projects
   // forward past a hollow cheek and returns in a narrow rolled lip.
   const up=crest+(edge-crest-2)*w**1.34
   const down=base+(edge-base+3)*w**2.8
   const depth=d*(.72+.082*outer)
   const sweep=x<996?clamp((x-822)/54,0,1)*clamp((996-x)/80,0,1):0
   const z=depth*t-outer*53*(1-d/138)-outer*(19+8*t)-sweep*(top?18:6)
    -clamp((x-1048)/66,0,1)*max(0,-t)*6
   const hollow=(1-w*w)*outer*min(1,d/80)
   const inset=top?17+12*t:2
   const h=top?edge+(up-edge)*.89:edge+(down-edge)*.94-outer*(x>996?4:1)
   // Round the rear return in profile, leaving a fine slit below the palm.
   const rise=outer*clamp((-z+15)/91,0,1)
   const shoulder=crest-(x>996?14:6)
   const crown=top?rise*(h-shoulder):rise*5
   const roll=outer*clamp((d-30)/65,0,1)*(j===0?1:j===1?.21:0)
   const hollowY=top?24*hollow*(1+t):outer*3
   return [x-Math.sign(x-996)*inset*hollow,h+hollowY-crown+roll*(top?34:-20),
    z+roll*(top?0:14)+outer*(j===1?.10*d:0)]
  })
  const upper=skin(true),lower=skin(false)
  join(lower,upper)
  crease(upper.map(col=>col[13]),.73)
  crease(lower.map(col=>col[13]),.65)
  cap(upper,true,(i,j)=>j>=2&&j<11&&((i>=5&&i<9)||(i>=18&&i<22)))
  cap(lower,false,(i,j)=>j>=3&&j<10&&((i>=9&&i<13)||(i>=14&&i<18)))
  // A shallow, tapered opening separates the two uprights.
  const foot=(n,y,l,r,d)=>grid(n,7,(i,j)=>[l+(r-l)*i/n,y,6+d*.80*(j/3.5-1)])
  let root=foot(9,1003,950,1041,43)
  cap(root,true,i=>i!==4)
  for(const left of [true,false]){
   let part=patch(root,left?0:5,left?4:9)
   for(const [y,x1,x2,x3,x4,d] of [[987,951,995,997,1040,43],[948,950,993,998,1041,44],
    [807,943,990,1006,1047,47],[766,942,988,1008,1050,48],[753,941,988,1008,1051,50]])
    part=join(part,left?foot(4,y,x1,x2,d):foot(4,y,x3,x4,d))
   join(part,patch(lower,left?9:14,left?13:18,3,10))
  }
  for(const [y,l,r,d] of [[1034,949,1042,44],[1059,945,1046,48],[1065,945,1046,48]]){
   const next=foot(9,y,l,r,d)
   join(next,root);root=next
  }
  cap(root,false)
  // Four transverse stations per palm, back to front. The palm turns
  // edge-on as it reaches the outside of the curl.
  const palm=([turn,...row],hand)=>grid(4,9,(i,j)=>{
   const k=min(2,Math.floor(j/3)),v=j/3-k,u=[0,.104,.5,.896,1][i]
   const [y,l,r,z]=row[k].map((p,m)=>p+(row[k+1][m]-p)*v)
   // Thin the palm diagonally, retaining both projected edges.
   const w=hand<0?j/9:1-j/9
   const shoulder=turn*(1.45-.16*abs(w-.5))
   const x=l+(r-l)*(u+(w-u)*shoulder)
   // Follow the two valleys a short way down the outside of the palm.
   const flute=hand===1&&i===4&&(j===3||j===6)?clamp((550-y)/54,0,1):0
   const curl=hand===1?clamp((y-466)/42,0,1)*max(0,(z-40)/80):0
   return [x-7*flute,y,z*.82-14*curl]
  })
  const blade=(nz,y,l,r,b,f,tilt=0,sweep=0)=>grid(4,nz,(i,j)=>{
   const u=[0,.165,.5,.835,1][i],v=nz===3?[0,.18,.82,1][j]:j/nz
   return [l+(r-l)*u,y+tilt*u+sweep*v,(b+(f-b)*v)*.82]
  })
  const leftPalm=[
   [.08,[625,868,930,-45],[620,863,932,-14],[623,877,936,2],[645,896,941,29]],
   [.21,[610,848,906,-76],[606,844,932,-35],[613,864,946,13],[625,917,959,48]],
   [.29,[602,823,872,-91],[600,822,915,-45],[614,870,949,15],[616,926,969,58]],
   [.34,[593,814,866,-93],[586,814,919,-42],[595,859,951,17],[592,939,986,67]],
   [.36,[576,819,865,-90],[565,830,927,-34],[559,874,965,24],[565,952,990,71]],
   [.34,[547,835,879,-67],[536,866,937,-9],[532,914,972,42],[539,955,987,79]],
   [.25,[528,886,917,-18],[516,921,951,26],[508,941,977,56],[511,953,980,83]],
   [.09,[501,935,958,25],[491,944,963,51],[484,950,973,68],[489,952,976,80]]
  ]
  let left=patch(upper,5,9,2,11)
  const wrists=rim(left)
  for(const [i,row] of leftPalm.entries()){
   left=join(left,palm(row,-1))
   if(i===3)crease(rim(left),.76,true)
  }
  for(const row of [[460,948,976,51,81],[419,949,975,53,80],[363,950,974,53,79],
   [342,949,970,54,78,6,7],[334,948,965,54,75,2,6],[331,948,963,54,67,1,4]])
   left=join(left,blade(9,...row))
  cap(left)
  const rightPalm=[
   [.1,[616,1067,1116,-46],[612,1052,1103,-12],[623,1038,1087,23],[639,1040,1076,52]],
   [.23,[597,1100,1132,-80],[589,1060,1116,-22],[602,1036,1080,39],[618,1025,1058,83]],
   [.3,[588,1124,1149,-111],[583,1072,1144,-45],[573,1034,1113,45],[573,1014,1066,106]],
   [.33,[579,1119,1153,-116],[567,1074,1142,-45],[551,1033,1110,47],[554,999,1057,114]],
   [.36,[564,1105,1150,-110],[548,1065,1130,-32],[532,1023,1077,54],[536,990,1037,119]],
   [.32,[532,1088,1138,-56],[516,1056,1107,2],[525,1012,1061,64],[522,987,1032,122]],
   [.20,[507,1064,1102,-12],[506,1046,1078,42],[506,1011,1050,80],[509,988,1030,122]],
   [.04,[488,1056,1077,32],[472,1045,1069,61],[467,1015,1049,96],[478,989,1030,122]]
  ]
  let right=patch(upper,18,22,2,11)
  wrists.push(...rim(right))
  const grooves=[[],[]]
  for(const [i,row] of rightPalm.entries()){
   right=join(right,palm(row,1))
   if(i===3)crease(rim(right),.76,true)
   if(i===6)crease(right[4],.54)
   if(i>=3){grooves[0].push(right[4][3]);grooves[1].push(right[4][6])}
  }
  for(const ids of grooves)crease(ids,.85)
  // Each finger grows out of a third of the same grid. Shared rows
  // form the two valleys without any interior end caps.
  const tips=[
   [[455,1057,1076,35,56],[440,1058,1076,37,59,1,5],[424,1060,1073,38,56,2,12],[418,1062,1069,39,46,1,5]],
   [[435,1030,1063,68,88],[410,1034,1063,70,93],[385,1043,1062,71,93,2,5],
    [363,1038,1059,71,92,4,15],[352,1037,1049,71,87,3,14],[349,1038,1042,71,77,1,6]],
   [[429,992,1033,95,125],[406,994,1033,95,125],[327,997,1032,92,117],
    [282,1000,1031,91,111,4,6],[265,1001,1029,92,110,10,17],[254,1002,1020,93,107,8,11],[252,1003,1009,93,96,2,3]]
  ]
  tips.forEach((rows,k)=>{
   let tip=patch(right,0,4,k*3,k*3+3)
   for(const row of rows)tip=join(tip,blade(3,...row))
   cap(tip)
  })
  // Two Catmull–Clark passes keep the silhouette smooth while holding
  // the narrow edges. Only the referenced points of each section survive.
  const avg=(...ps)=>[0,1,2].map(k=>ps.reduce((s,p)=>s+p[k],0)/ps.length)
  // Relax only the fillets where the palms meet the band. This rounds
  // the four corners of each opening without dulling the outer lip.
  const links=new Map(wrists.map(id=>[id,[]]))
  for(const q of quads)q.forEach((id,i)=>links.get(id)?.push(q[(i+1)%4]))
  for(let pass=0;pass<3;pass++){
   const smooth=wrists.map(id=>avg(pts[id],avg(...links.get(id).map(j=>pts[j]))))
   wrists.forEach((id,i)=>{pts[id]=smooth[i]})
  }
  for(let pass=0;pass<2;pass++){
   const out=[],faces=[],edges=new Map(),corners=new Map()
   const pair=(a,b)=>min(a,b)*pts.length+max(a,b)
   for(const q of quads){
    const center=avg(...q.map(i=>pts[i])),fc=out.push(center)-1
    const mids=q.map((a,k)=>{
     const b=q[(k+1)%4],key=pair(a,b)
     let c=corners.get(a)
     if(!c){c={id:out.push(null)-1,sum:[0,0,0],n:0};corners.set(a,c)}
     c.n++
     for(let j=0;j<3;j++)c.sum[j]+=center[j]+pts[b][j]
     if(edges.has(key)){
      const e=edges.get(key)
      out[e]=avg(pts[a],pts[b],out[e],center)
      return e
     }
     const e=out.push(center)-1
     edges.set(key,e)
     return e
    })
    q.forEach((a,k)=>faces.push([corners.get(a).id,mids[k],fc,mids[(k+3)%4]]))
   }
   for(const [a,{id,sum,n}] of corners)
    out[id]=pts[a].map((p,k)=>p*(1-2/n)+sum[k]/(n*n))
   for(const fold of folds){
    const {ids,weight,closed}=fold,n=ids.length,next=[]
    const press=(id,p)=>{out[id]=out[id].map((x,k)=>x+weight*(p[k]-x))}
    ids.forEach((a,i)=>{
     const b=ids[(i+1)%n],id=corners.get(a).id
     next.push(id)
     if(closed||i>0&&i<n-1)press(id,avg(pts[a],pts[a],pts[ids[(i+n-1)%n]],pts[b]))
     if(closed||i<n-1){
      const mid=edges.get(pair(a,b))
      press(mid,avg(pts[a],pts[b]));next.push(mid)
     }
    })
    fold.ids=next
   }
   pts=out;quads=faces
  }
  const pos=[],idx=[],tint=[]
  for(const [x,y,z] of pts){
   pos.push((x-996)/74,2.279+(1064-y)/74,z/74)
   // Soft contact shading inside the folded palms and along the slit.
   const waist=Math.exp(-(((y-614)/35)**2+((abs(x-996)-114)/49)**2+(z/79)**2))
   const slit=clamp((y-719)/36,0,1)*Math.exp(-(((x-996)/14)**2+(z/30)**2))
   const shade=1-.54*waist-.42*slit
   tint.push(shade,shade,shade)
  }
  for(const [a,b,c,d] of quads)idx.push(a,b,c,a,c,d)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.setIndex(idx);g.computeVertexNormals()
  return g
 }
 const lacquer=mat({roughness:.216,metalness:.33,envMapIntensity:.62,vertexColors:true})
 lacquer.name='心声 · 朱红烤漆'
 // A broad reflection of the sky above the treeline. Use the incident
 // lighting as the source so the paint also goes dark at night.
 lacquer.customProgramCacheKey=()=>'xinsheng-enamel-v1'
 lacquer.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eyeDir=normalize(vViewPosition);
   vec3 refl=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
   float skyMix=smoothstep(.12,.35,refl.y);
   float groundMix=1.-smoothstep(-.48,-.06,refl.y);
   float rim=pow(clamp(1.-dot(eyeDir,normal),0.,1.),3.);
   float lightLevel=clamp(outgoingLight.r,0.,1.);
   outgoingLight*=.61+.37*skyMix+.12*groundMix;
   outgoingLight+=lightLevel*vec3(.88,.94,1.)*(.011+.29*rim)*skyMix;
   outgoingLight/=1.+vec3(.33,2.35,2.35)*outgoingLight;
   #include <opaque_fragment>`)
 }
 put(heartCasting(),lacquer,0xe10d08,0,0,sz,1,1,1)
 const bowl=turned([[0,0],[.34,0],[.34,.04],[.25,.085],[.215,.18],[.29,.235],[.46,.286],[.65,.38],[.78,.51],[.815,.53],[.814,.56],[.83,.59],[.86,.665],[.86,.705],[.79,.705],[.748,.645],[.66,.42],[0,.39]],40)
 const sandstone=stoneFinish(122,.68,41),flowers=mat({roughness:.8})
 for(let s of [-1,1])for(let t of [-1,1]){
  let x=s*4.17,z=sz+t*4.76
  shade(x,z,1.65,1.65,.704)
  Y(x,.699,z,1,1,0xb8aa94,bowl,sandstone);Y(x,1.295,z,.754,.101,0x463927)
  block(x,z,1.41,1.41)
  for(let i=0;i<19;i++){
   let a=i*2.399,r=.153*sqrt(i),u=x+r*cos(a),v=z+r*sin(a),h=1.54+.22*(.72-r)+.05*cos(i*13)
   let c=pick([0xab2122,0xd52e2e,0xe95430,0xc3311b])
   E(u,h-.126,v,.153,.182,.158,i%2?0x425517:0x354d29,ball,flowers)
   for(let j=0;j<3;j++)E(u+.079*cos(j*2+a),h+.052*sin(i+j),v+.085*sin(j*2+a),.052,.047,.052,c,ball,flowers)
  }
 }
 for(let s of [-1,1])for(let i=0;i<8;i++){let x=s*(2+i*2);Y(x,.09,-16,.29,.12,0xb2a899);Y(x,.145,-16,.245,.05,con);block(x,-16,.63,.63)}
 // The angled stone inscription and the red and gold leaves rise out of a trimmed bed.
 const bookZ=-23.4
 for(let i=0;i<2;i++){
  let sh=new T.Shape()
  sh.moveTo(-2.3,0);sh.lineTo(-3.7,2.93);sh.bezierCurveTo(-2.2,2.44,-1.63,3.21,-.56,3.06)
  sh.bezierCurveTo(.84,2.9,1.27,3.02,2.25,3.66);sh.bezierCurveTo(2.63,2.72,3.42,2.52,3.57,1.21)
  sh.bezierCurveTo(1.93,1.21,1.31,.35,.27,.42);sh.bezierCurveTo(-1.13,.52,-1.53,.23,-2.3,0)
  const geom=new T.ExtrudeGeometry(sh,{depth:.095,bevelEnabled:false,curveSegments:9})
  put(geom,basic,i?0xc1192b:0xe6a834,i?.08:-.19,i?.73:.67,bookZ+i*.14,1,1,1,0,0,i?0:.077)
 }
 const quote=['广大青年要坚定不移听党话、跟党走，怀','抱梦想又脚踏实地，敢想敢为又善作善成，立','志做有理想、敢担当、能吃苦、肯奋斗的新时','代好青年，让青春在全面建设社会主义现代化','国家的火热实践中绽放绚丽之花。']
 quote.forEach((q,i)=>sign(q,-1.87+.114*q.length+(i?0:.31),3.38-.333*i,bookZ+.248,q.length*.228,.252,'#ffdf82',0,false,'','Microsoft YaHei,sans-serif'))
 sign('——习近平',1.12,1.72,bookZ+.249,1.01,.204,'#ffdf82')
 B(0,.18,-21.49,11.06,.29,1.14,0x292a30)
 B(0,.72,-21.77,10.86,.93,.63,0x41444b)
 for(let i=0;i<16;i++)put(cube,basic,i%2?0x555c66:0x575f67,(i-7.5)*.68,.77,-21.23,.677,1.13,.19,0,-.38)
 const wallSign='在追求卓越中体味学习与生活的快乐'
 // Vector outlines in the plane of the granite slab, traced from the supplied photograph.
 const lettering=texture(2000,200,(ctx)=>{
  const contours=GATE_CONTOURS
  ctx.beginPath()
  for(const loop of contours){let [x,y]=loop[0];ctx.moveTo(x,y)
   for(let i=1;i<loop.length;i++){let [u,v]=loop[i];ctx.quadraticCurveTo(x,y,(x+u)/2,(y+v)/2);x=u;y=v}
   ctx.closePath()}
  ctx.shadowColor='#311c07';ctx.shadowBlur=3;ctx.shadowOffsetY=5;ctx.shadowOffsetX=2
  ctx.fillStyle='#fff0ab';ctx.fill('evenodd')
 })
 lettering.name=wallSign
 put(plane,new T.MeshBasicMaterial({map:lettering,alphaTest:.28}),0xffffff,0,.817,-21.116,8.98,.948,1,0,-.38)
 block(0,-21.38,10.86,1.2)
}

// 远处宿舍以窗格贴图代替每一根窗梃。
const distantPane=mat({map:texture(256,256,g=>{
 g.fillStyle='#bed5e2';g.fillRect(0,0,256,256)
 g.fillStyle='#eef2ec'
 for(let x of [0,83,168,251])g.fillRect(x,0,5,256)
 g.fillRect(0,69,256,7)
})})
function building(x,z,w,d,f,c,n,small=false,hollow=false){
 const close=area==='行政楼'
 let h=f*3.75+.68
 if(close){
  // 前墙按窗间墙、窗下墙和过梁拼装，玻璃退入洞口。
  B(x,h/2,z-.26,w,h,d-.52,c)
  for(let row=0;row<f;row++){
   const bottom=row*3.75
   B(x,bottom+.53,z+d/2-.26,w,1.06,.52,c)
   B(x,bottom+3.445,z+d/2-.26,w,.61,.52,c)
   for(let i=0;i<=n;i++){
    const width=w/n*.11*(i===0||i===n?.5:1)
    B(x-w/2+i*w/n+(i===0?width/2:i===n?-width/2:0),bottom+2.1,z+d/2-.26,width,2.08,.52,c)
   }
  }
  B(x,h-.34,z+d/2-.26,w,.68,.52,c)
  porch(48,-33.47)
  for(let t of [-1,1]){
   const u=x+t*(w/2-.36)
   Y(u,h/2,-34.73,.077,h,0x8a9694)
   for(let j=0;j<8;j++)Y(u,1+j*1.87,-34.73,.096,.064,0x626969)
   trim(x,h+.67,z+t*7.9,w+.26,.12,.4,0xdddcd6)
   for(let j=1;j<4;j++){
    const q=x+t*16,b=j*3.75+.62
    B(q,b,-34.61,1.24,.71,.63,0xd8d6c9)
    for(let k=-4;k<=4;k++)B(q,b+.066*k,-34.28,1.08,.032,.051,0x536063)
    for(let k of [-1,1])B(q+.48*k,b-.4,-34.66,.067,.078,.83,0x485152)
   }
  }
 }else if(hollow){
  for(const side of [-1,1])for(let level=0;level<f;level++){
   const y=level*3.75
   B(x,y+.53,z+side*(d/2-.08),w,1.06,.16,c)
   B(x,y+3.45,z+side*(d/2-.08),w,.64,.16,c)
   for(let bay=0;bay<=n;bay++)B(x+(bay/n-.5)*w,y+2.09,z+side*(d/2-.08),w/n*(small?.34:.115),2.1,.16,c)
  }
 }else B(x,h/2,z,w,h,d,c)
 if(!hollow)block(x,z,w,d)
 shade(x,z,w*1.46,d*1.9)
 B(x,h+.03,z,w-.25,.16,d-.25,roof)
 for(let s of [-1,1]){
 B(x,h+.32,z+s*(d/2-.1),w,.66,.21,white);B(x+s*(w/2-.1),h+.32,z,.21,.66,d,white)
 B(x,.36,z+s*d/2,w,.7,.24,grey)
 for(let j=0;j<f;j++){
 let y=j*3.75+2.1
 for(let i=0;i<n;i++){
 let xx=x+w*((i+.5)/n-.5),u=w/n*(small?.65:.89),zz=z+s*(d/2+.03)
 if(close&&s===1){zz-=.35;for(let t of [-1,1])B(xx+t*(u/2-.05),y,zz+.1,.1,2.08,.19,0xd5d7d6)}
 const distant=small&&n>=16
 B(xx,y,zz,u,2.08,.15,pick([0x3b5669,0x648290,0x496379,0x355569]),0,distant?distantPane:pane)
 if(distant)continue
 for(let k=1;k<(small?3:5);k++)B(xx+u*(k/(small?3:5)-.5),y,zz+s*.1,.065,2.1,.083,con)
 B(xx,y+.44,zz+s*.1,u,.072,.09,con)
 if(close&&s===1)trim(xx,y-1.07,zz+.23,u+.18,.104,.62,white)
 else B(xx,y-1.07,zz+s*.09,u+.18,.085,.25,white)
 }
 if(!small)B(x,y+1.2,z+s*(d/2+.27),w,.16,.66,grey)
 for(let k of [-1,1])B(x+s*w/2,y,z+k*d*.3,.1,1.91,1.47,blue,0,pane)
 }}
}
function tower(x,z,w,d,h,color,hollow=false){
 if(hollow){
  for(const side of [-1,1]){
   B(x, h-.25,z+side*(d/2-.09),w,.5,.18,color)
   for(let level=0;level<5;level++)B(x,level*3.75+.34,z+side*(d/2-.09),w,.68,.18,color)
  }
 }else{
  B(x,h/2,z,w,h,d,color)
  block(x,z,w,d)
 }
 for(let s of [-1,1]){
 grid(x,h*.49,z+s*(d/2+.035),w*.63,h*.85,5,16,s<0?pi:0)
 grid(x+s*(w/2+.06),h*.49,z,d*.55,h*.94,4,14,s*pi/2)
 }}
// Teaching blocks share the traced plan grid. World anchors come from the original campus.
const lobbyDoors=[]
const teachingBlocks = [
 {name:'介子楼',z:-43},{name:'林宗楼',z:-92},{name:'彦博楼',z:-141}
]
const teachingPrefix = '教学楼复原/'
const teachingExterior = '教学楼外立面/'
const teachingWalkingSurfaces=[]


const teachingGlass=new T.MeshPhysicalMaterial({transparent:true,opacity:.32,roughness:.12,metalness:.12,depthWrite:false,side:T.FrontSide})
const teachingAisleX=-38
const teachingEntranceX=-33.46
function teachingSurface(x1,x2,z1,z2,y){
 teachingWalkingSurfaces.push({x1,x2,z1,z2,y})
}
function teachingWalkHeight(x,z,reference){
 if(x< -119||x> -19||z< -169||z> -15)return null
 let best=null
 for(const surface of teachingWalkingSurfaces){
  if(x<surface.x1||x>surface.x2||z<surface.z1||z>surface.z2)continue
  if(surface.y<=reference+.329&&(best===null||surface.y>best))best=surface.y
 }
 return best
}
function schoolSurface(draw,roughness=.78){
 const map=texture(512,512,draw)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=8
 return mat({map,roughness,side:T.DoubleSide})
}
const teachingFinish=schoolSurface((g,w,h)=>{
 let seed=741
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 g.fillStyle='#d2ccc2';g.fillRect(0,0,w,h)
 const chips=['#403e39','#fffdf5','#f0e8e1','#978e85','#aaa59e','#4a4641']
 for(let k=0;k<23000;k++){
  const x=w*rand(),y=h*rand(),r=.45+rand()**3*2.6
  g.fillStyle=chips[Math.floor(rand()*chips.length)]
  g.beginPath()
  for(let n=0;n<5;n++){
   const a=n*1.257+k,d=r*(.55+rand()*.65)
   g.lineTo(x+d*cos(a),y+d*sin(a))
  }
  g.fill()
 }
 for(let i=0;i<130;i++){
  g.fillStyle='#665b4914';g.fillRect(rand()*w,rand()*h,rand()*28,.65)
 }
},.68)
function schoolBrick(vertical,exterior){
 return schoolSurface((g,w,h)=>{
  g.fillStyle=exterior?'#7298b8':'#958573';g.fillRect(0,0,w,h)
  const dx=vertical?64:128,dy=vertical?512:64
  for(let j=0;j<h/dy;j++)for(let i=-1;i<w/dx;i++){
   const x=dx*(i+j%2*.5),y=j*dy
   g.fillStyle=(exterior?['#93badc','#8db5d8','#99bfe0']:['#f0daca','#efdaca','#f2dfd1'])[(i+7+j*2)%3]
   g.fillRect(x+1,y+1,dx-2,dy-2)
   g.fillStyle='#ffffff55';g.fillRect(x+2,y+1,dx-4,1)
  }
 },exterior?.79:.47)
}
const corridorBrick=schoolBrick(false,false),corridorCap=schoolBrick(true,false)
const facadeBrick=schoolBrick(false,true),facadeCap=schoolBrick(true,true)
const fanGrille=new T.MeshBasicMaterial({alphaTest:.35,map:texture(256,256,g=>{
 g.translate(128,128)
 g.fillStyle='#555953'
 for(let i=0;i<3;i++){
  g.rotate(pi*2/3);g.beginPath();g.ellipse(50,4,58,26,.32,0,pi*2);g.fill()
 }
 g.strokeStyle='#333739'
 for(let r=24;r<127;r+=8){
  g.lineWidth=r>118?6:2;g.beginPath();g.arc(0,0,r,0,pi*2);g.stroke()
 }
 g.lineWidth=2
 for(let i=0;i<24;i++){
  g.rotate(pi/12);g.beginPath();g.moveTo(0,0);g.lineTo(121,0);g.stroke()
 }
 g.fillStyle='#d4cdae';g.beginPath();g.arc(0,0,24,0,pi*2);g.fill()
})})
const sheetEnamel=mat({metalness:.32,roughness:.48})
const teachingPaint=mat({roughness:.81})
const teachingFloorHeight = 3.75
function teachingPavement(x,z){
 if(x< -119||x> -19||z< -163||z> -19)return false
 if(underTeachingRoof(x,z,.48))return true
 if(x>=-94&&x<=-42&&(abs(z+67.5)<12.85||abs(z+116.5)<12.85))return true
 if(x>=-40.2&&x<=-35.85&&z>=-150&&z<=-25)return true
 if(x<=-97.7&&(abs(z+68.58)<5.2||abs(z+117.58)<5.2))return true
 return teachingBlocks.some(b=>{
  const v=z-b.z
  return (x>=-94.45&&x<=-39.5&&v>=-12.94&&v<=12.86)||
   (x>=-36.96&&x<=-23.3&&v>=8.4&&v<=16.96)||
   (x>=-24.6&&v>=4.39&&v<=9.38)
 })
}
function underTeachingRoof(x,z,pad=0){
 return teachingBlocks.some(b=>{
  const v=z-b.z
  return (x>=-24.05-pad&&x<=-20.91+pad&&v>=4.84-pad&&v<=9.42+pad)||
   (x>=-108.3-pad&&x<=-39.64+pad&&v>=-7-pad&&v<=4.84+pad)||
   (x>=-118-pad&&x<=-98.29+pad&&v>=-20.76-pad&&v<=18.6+pad)||
   (x>=-39.64-pad&&x<=-23+pad&&v>=-8.76-pad&&v<=9.64+pad)
 })||(x>=-39.64-pad&&x<=-36.36+pad&&z>=-141&&z<=-43)
}
const schoolPrint=draw=>new T.MeshBasicMaterial({map:texture(768,512,draw)})
const classFlag=schoolPrint(g=>{
 g.scale(25.6,25.6);g.fillStyle='#de2910';g.fillRect(0,0,30,20)
 g.fillStyle='#ffde00'
 for(const [x,y,r] of [[5,5,3],[10,2,1],[12,4,1],[12,7,1],[10,9,1]]){
  g.beginPath()
  for(let n=0;n<10;n++){
   const a=(r===3?-pi/2:atan2(5-y,5-x))+n*pi/5,d=n%2?r*.382:r
   g.lineTo(x+d*cos(a),y+d*sin(a))
  }
  g.fill()
 }
})
const schoolPosters=['班级风采','学习园地','奖 状','课程表'].map((title,k)=>schoolPrint(g=>{
 g.fillStyle=k===2?'#ffeab5':'#f7f1df';g.fillRect(0,0,768,512)
 const color=['#195e6a','#89423b','#af221d','#32538b'][k]
 g.lineWidth=10;g.strokeStyle=g.fillStyle=color;g.strokeRect(11,11,746,490)
 g.textAlign='center';g.font='bold 64px KaiTi,serif';g.fillText(title,384,89)
 if(k===2){
  g.font='42px KaiTi,serif';g.fillText('优秀班集体',384,248);g.font='28px serif';g.fillText('介休一中',577,419)
  g.beginPath();g.arc(591,391,53,0,tau);g.stroke();return
 }
 if(k===3){
  g.font='28px sans-serif';g.lineWidth=2
  for(let j=0;j<7;j++)for(let i=0;i<5;i++){
   g.strokeRect(34+i*140,112+j*52,140,52)
   g.fillText(j?'语数英物化生体'[(i*2+j)%7]:'周'+'一二三四五'[i],104+i*140,148+j*52)
  }
  return
 }
 for(let i=0;i<6;i++){
  const x=42+i%3*232,y=119+Math.floor(i/3)*180
  g.fillStyle=['#efd6b9','#c8dedc','#d2dbeb'][i%3];g.fillRect(x,y,214,164)
  g.fillStyle=color;g.font='bold 26px sans-serif';g.fillText(['阅读分享','每周之星','运动会','学习计划','好题精选','成长记录'][i],x+107,y+43)
  for(let j=0;j<5;j++)g.fillRect(x+22,y+64+17*j,142+27*cos(i+j),4)
 }
}))
const deskGrain=schoolSurface(g=>{
 g.fillStyle='#edca85';g.fillRect(0,0,512,512)
 for(let i=0;i<190;i++){g.fillStyle=i%2?'#80512225':'#fff3bd44';g.fillRect(0,i*73%512,230+280*sin(i),2)}
 g.fillStyle='#735d47';g.font='italic 16px serif';g.fillText('persevere',32,445)
 for(let j=0;j<40;j++)g.fillRect(j*59%512,j*157%512,9,1)
})
const classPane=teachingGlass.clone()
classPane.side=T.DoubleSide
classPane.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
 float sky=smoothstep(-.1,.7,ray.y);
 float tube=smoothstep(.965,.999,cos(ray.y*24.))*smoothstep(.2,.7,ray.y)*smoothstep(.45,.8,cos(ray.x*14.));
 outgoingLight+=vec3(.13,.23,.34)*sky+vec3(.54,.57,.56)*tube;
 #include <opaque_fragment>`)
}
const doorVeneer=schoolSurface(g=>{
 g.fillStyle='#b26643';g.fillRect(0,0,512,512)
 for(let i=0;i<512;i++){g.fillStyle=i%3?'#f6ad761a':'#612b1d33';g.fillRect(i,0,1,240+272*sin(i*7))}
},.42)
const stairTrim=mat({roughness:.24,metalness:.36})
const plateCache=new Map()
function schoolPlate(label,round=false){
 if(!plateCache.has(label)){
  const map=texture(512,round?512:224,(g,w,h)=>{
   g.beginPath();g.ellipse(w/2,h/2,w/2-6,h/2-6,0,0,tau)
   g.fillStyle=round?'#1f1c19':'#b4251e';g.fill()
   g.lineWidth=7;g.strokeStyle='#ecc57b';g.stroke()
   g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffdd84'
   g.font='bold '+(round?236:137)+'px SimSun,serif';g.fillText(label,w/2,h*.51,w*.79)
  })
  plateCache.set(label,new T.MeshBasicMaterial({map,alphaTest:.4}))
 }
 return plateCache.get(label)
}
function rebuildTeachingBlock(index){
 const {name,z}=teachingBlocks[index]
 const X=u=>u<=647?-118+(u-140)*78.36/507:-39.64+(u-647)*.16
 const Z=v=>z-7+v*.16
 const plaster=0xdad7cd, slab=0xbebeb7, trimColor=0xb0b9b9, wood=0xaa7044, glassColor=0x477184
 const seatTable=0xbaa779, hallTable=0x183965, tile=0xc7bc9f
 let floor=0, thickness=.18
 // Convert both edges through the same plan transform as the walkable footprint.
 const box=(x,y,v,w,h,d,color,m=basic)=>{
  const left=X(x-w/2),right=X(x+w/2)
  B((left+right)/2,floor+y,Z(v),right-left,h,d*.16,color,0,m)
 }
 function deck(a,b,c,d,color=slab,y=0){
  const walkable=area.startsWith(teachingPrefix)&&/^\d$/.test(area.split('/')[1])
  markingTeachingFloor=walkable
  const finish=walkable&&y===0
  box((a+c)/2,y-.09,(b+d)/2,c-a,.18,d-b,finish?0xe7e5de:color)
  if(finish){
   const width=X(c)-X(a),depth=Z(d)-Z(b)
   const geo=new T.PlaneGeometry(width,depth),uv=geo.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setXY(i,(X(a)+uv.getX(i)*width)/1.36,(uv.getY(i)*depth-Z(d))/1.36)
   put(geo,teachingFinish,white,(X(a)+X(c))/2,floor+.011,Z((b+d)/2),1,1,1,0,-pi/2)
  }
  markingTeachingFloor=false
  if(walkable)teachingSurface(X(a),X(c),Z(b),Z(d),floor+y+.012)
 }
 function stairTread(a,b,c,d,y){
  markingTeachingFloor=true
  box((a+c)/2,y-.084,(b+d)/2,c-a,.168,d-b,b>=0&&d<74?0x666a6b:tile,teachingPaint)
  markingTeachingFloor=false
  teachingSurface(X(a),X(c),Z(b),Z(d),floor+y+.012)
 }
 // One mesh per finish and floor, keeping cutaways independent.
 const finishes=new Map()
 function facing(l,r,face,horizontal,low,high,m,period,height){
  if(r<=l||high<=low)return
  const key=area+'/'+m.id
  if(!finishes.has(key))finishes.set(key,{section:area,m,xyz:[],uv:[],idx:[]})
  const {xyz,uv,idx}=finishes.get(key),n=xyz.length/3
  for(const y of [low,high])for(const u of [l,r]){
   xyz.push(horizontal?u:face,floor+y,horizontal?face:u)
   uv.push(u/period,(y-low)/height)
  }
  idx.push(n,n+1,n+2,n+2,n+1,n+3)
 }
 function finishWalls(){
  const saved=area
  for(const {section,m,xyz,uv,idx} of finishes.values()){
   area=section
   const mesh=new T.BufferGeometry()
   mesh.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   mesh.setIndex(idx)
   mesh.computeVertexNormals()
   put(mesh,m,white,0,0,0,1,1,1)
  }
  area=saved
  finishes.clear()
 }
 function skirt(l,r,face,horizontal,h){
  facing(l,r,face,horizontal,.014,Math.min(h,1.134),corridorBrick,.96,.64)
  facing(l,r,face,horizontal,1.134,Math.min(h,1.374),corridorCap,.64,.24)
 }
 const wall=(a,b,c,d,opts={})=>{
  const alongX=b===d, start=alongX?a:b, end=alongX?c:d
  const pieces=(from,to,lo,hi,color,m=basic)=>{
   if(to<=from||hi<=lo)return
   const center=(from+to)/2
   if(color===plaster&&m===basic)m=teachingPaint
   if(opts.outer&&color===plaster)color=0x8fb6d8
   const width=alongX?X(to)-X(from):Z(to)-Z(from)
   const depth=(m===teachingGlass||m===classPane)?.022:(color===trimColor||color===0x647784||color===0xdadbd4)?.086:thickness
   B(alongX?(X(from)+X(to))/2:X(a),floor+(lo+hi)/2,alongX?Z(b):Z(center),alongX?width:depth,hi-lo,alongX?depth:width,color,0,m)
  }
  function tiledPieces(from,to,lo,hi,color,m){
   pieces(from,to,lo,hi,color,m)
   // Tile only inward faces, leaving teaching rooms, roofs and the classroom gallery intact.
   if(to>from&&area.startsWith(teachingPrefix)&&!opts.classroom&&!opts.outer&&!opts.raised&&!area.includes('roof')&&!area.includes('Roof')){
    const sides=opts.faces??(opts.sheet?[1]:alongX?
     (b===-11||b===0?[1]:b===104||b===74||b>74?[-1]:[-1,1]):
     (a===203||a===647?[1]:a===745||a===751||a===267.5&&opts.height?[-1]:[-1,1]))
    if(!(a>=294&&a<=647&&!alongX&&b===0&&d===54)){
     for(const side of sides)facing(alongX?X(from):Z(from),alongX?X(to):Z(to),(alongX?Z(b):X(a))+side*.095,alongX,lo,hi,corridorBrick,.96,.64)
    }else if(a===294||a===647)facing(Z(b),Z(d),X(a)+(a===294?-.095:.095),false,lo,hi,corridorBrick,.96,.64)
   }
   if((opts.classroom||opts.outer)&&opts.tiles&&lo===0)skirt(alongX?X(from):Z(from),alongX?X(to):Z(to),(alongX?Z(b):X(a))+opts.tiles*.095,alongX,hi)
   if(opts.outer&&to>from){
    const face=Z(b)+opts.outer*.096
    facing(X(from),X(to),face,true,lo,hi,facadeBrick,.86,.432)
    if(hi===.9||lo===2.84){
     const y=lo===0?.74:lo
     facing(X(from),X(to),face+opts.outer*.005,true,y,y+.16,facadeCap,.44,.16)
    }
   }
  }
  const top=opts.height??(teachingFloorHeight-.18)
  let before=start
  for(const [from,to,kind] of opts.openings??[]){
   tiledPieces(before,from,0,top,opts.color??plaster)
   const glazing=kind==='window'
   const sill=opts.raised?2.16:opts.highWindows?1.89:.9
   if(glazing)tiledPieces(from,to,0,sill,opts.color??plaster)
   const head=opts.classroom&&kind==='door'?3.09:glazing?(opts.raised?3.62:opts.highWindows?3.08:2.84):kind==='portal'?2.64:2.27
   tiledPieces(from,to,head,top,opts.color??plaster)
   if(kind==='portal'&&(a===696||a===241)){
    for(const edge of [from+.19,to-.19])box(a,1.32,edge,1.44,2.64,.38,0x893b29,stairTrim)
    box(a,2.68,(from+to)/2,1.44,.08,to-from,0x893b29,stairTrim)
    if(a===241)sign('水房',X(a)+.125,floor+1.93,Z(to+2.3),.43,.36,'#ffd987',pi/2,false,'#242222')
    else{
     for(const side of [-1,1])panel(X(a)+side*.128,floor+1.97,Z(to+2.55),.61,.61,white,side*pi/2,schoolPlate((1+Math.round(floor/3.75))+'F',true))
     sign('知行合一　惟精惟一',X(a)-.125,floor+3.04,Z((from+to)/2),2.36,.33,'#ffdc6c',-pi/2,false,'#ad1d15')
     Y(X(750),floor+1.875,Z(48.6),.052,3.75,0xe2ddd1)
    }
   }
   if(glazing){
    const frameColor=opts.outer?0x647784:0xdadbd4
    const bar=opts.raised?3.08:2.26
    const count=Math.max(2,Math.ceil((to-from)/9))
    for(let k=0;k<=count;k++){
     const u=from+.2+(to-from-.4)*k/count
     pieces(u-.2,u+.2,sill,head,frameColor)
     if(k===count)break
     const next=u+(to-from-.4)/count
     const slide=opts.outer&&k===1&&((Math.round(from)+index*3+Math.round(floor/3.75))%5)<2
     const offset=slide?(next-u-.4)*(.42+.13*index):0
     pieces(u+.2+offset,next-.2,sill+.06,bar,opts.outer?0x2a485e:glassColor,opts.outer?classPane:teachingGlass)
     if(slide){
      pieces(u+.02+offset,u+.35+offset,sill+.06,bar,frameColor)
      const end=X(next)+offset*.15456
      B(end,floor+(sill+bar)/2,Z(b)-opts.outer*.052,.041,bar-sill,.04,frameColor,0,sheetEnamel)
      B((X(next)+end)/2,floor+(sill+bar)/2,Z(b)-opts.outer*.052,end-X(next),bar-sill-.07,.014,glassColor,0,classPane)
     }
     pieces(u+.2,next-.2,bar,bar+.06,frameColor)
     pieces(u+.2,next-.2,bar+.06,head-.06,glassColor,opts.school?classPane:teachingGlass)
    }
    pieces(from+.4,to-.4,sill,sill+.06,frameColor)
    pieces(from+.4,to-.4,head-.06,head,frameColor)
    box(alongX?(from+to)/2:a,sill-.024,alongX?b:(from+to)/2,alongX?to-from:1.62,.048,alongX?1.62:to-from,0xb9bcb6)
   }
   if(kind==='door'&&opts.wood){
    const l=alongX?X(from):Z(from),r=alongX?X(to):Z(to),mid=(l+r)/2
    const planeAt=alongX?Z(b):X(a),oak=0x924b30
    const part=(u,y,v,w,h,t,col,m=teachingPaint)=>B(alongX?u:v,floor+y,alongX?v:u,alongX?w:t,h,alongX?t:w,col,0,m)
    for(const u of [l+.032,r-.032])part(u,1.135,planeAt,.064,2.27,.216,oak)
    part(mid,2.236,planeAt,r-l-.128,.068,.216,oak)
    const length=(r-l-.14)/(opts.double?2:1)
    for(const side of opts.double?[-1,1]:[-1]){
     const hinge=mid+side*((r-l)/2-.099)
     const leaf=(f,y,width,h,t,color,m)=>part(hinge,y,planeAt+opts.wood*length*f,t,h,length*width,color,m)
     leaf(.5,.68,1,1.32,.06,oak)
     leaf(.5,2.024,1,.32,.06,oak)
     for(const f of [.135,.865])leaf(f,1.602,.27,.524,.06,oak)
     leaf(.5,1.602,.46,.524,.018,0x92bac0,teachingGlass)
     for(const dy of [-.25,.25])leaf(.5,1.602+dy,.46,.024,.068,0x643725)
     leaf(.86,1.01,.05,.19,.127,0xb6babb,sheetEnamel)
    }
   }
   if(kind==='door'&&opts.sheet){
    // Folded painted sheet over a flush core, swung into the lecture room.
    const x=X(a), left=Z(from), right=Z(to)
    const span=(right-left-.14)/2
    const steel=(u,y,v,w,h,d,c)=>B(u,floor+y,v,w,h,d,c,0,sheetEnamel)
    for(const edge of [left+.03,right-.03])steel(x,1.135,edge,.205,2.27,.06,0x57676a)
    steel(x,2.235,(left+right)/2,.205,.07,right-left-.12,0x57676a)
    for(const side of [-1,1]){
    const hinge=side>0?right-.095:left+.095
    steel(x-span/2,1.11,hinge,span,2.16,.046,0x99aaa9)
    for(const edge of [-1,1]){
     steel(x-span/2,1.11+edge*1.062,hinge,span,.036,.054,0x748586)
     steel(x-span+.093,1.01,hinge+edge*.029,.049,.18,.014,0x495455)
     steel(x-span+.093,1.055,hinge+edge*.057,.026,.025,.053,0xbac3c3)
     steel(x-span+.15,1.055,hinge+edge*.086,.14,.027,.025,0xd3d6d4)
    }
    for(const y of [.25,1.1,1.96])Y(x-.1,floor+y,hinge+side*.026,.018,.13,0x596564)
    }
   }else if(kind==='door'&&opts.classroom){
    const left=alongX?X(from):Z(from), right=alongX?X(to):Z(to), center=(left+right)/2, span=right-left
    const front=from>(start+end)/2, side=front?1:-1, oak=0x702f21
    const hinge=center+side*(span/2-.112), length=span-.15, planeZ=alongX?Z(b):X(a)
    const part=(u,y,v,w,h,depth,color,angle,m)=>B(alongX?u:v,y,alongX?v:u,alongX?w:depth,h,alongX?depth:w,color,angle,m)
    const frame=(x,y,w,h,d,color,m)=>part(x,floor+y,planeZ,w,h,d,color,0,m)
    for(const edge of [-1,1])frame(center+edge*(span/2-.035),1.545,.07,3.09,.204,oak)
    frame(center,2.338,span-.14,.107,.204,oak)
    frame(center,3.055,span-.14,.07,.204,oak)
    frame(center,2.706,span-.14,.628,.018,0x91aeb8,teachingGlass)
    frame(center,2.338,.22,.09,.211,oak)
    panel(center,floor+2.338,planeZ+.108,.22,.09,white,0,schoolPlate(String(opts.roomNo)))
    const leaf=(u,y,w,h,d,color,m)=>part(hinge,floor+y,planeZ-u*length,d,h,w*length,color,0,m)
    leaf(.5,.777,1,1.522,.082,white,doorVeneer)
    leaf(.5,2.096,1,.332,.082,white,doorVeneer)
    for(const k of [-1,1]){
     leaf(.5+k*.34,1.734,.32,.392,.082,white,doorVeneer)
     leaf(.5+k*.18,1.734,.025,.392,.094,oak)
     leaf(.5,1.734+k*.183,.335,.026,.094,oak)
     part(hinge+k*.058,floor+.978,planeZ-.91*length,.035,.21,.046,0xabb1b3,stairTrim)
     part(hinge+k*.091,floor+.978,planeZ-.91*length,.024,.24,.023,0xe3e5e4,stairTrim)
    }
    for(const u of [.1,.9])leaf(u,.78,.006,1.49,.085,oak)
    const level=Math.floor(opts.roomNo/100)
    const classNo=index===0&&opts.roomNo===503?664:600+index*30+(5-level)*6+(opts.roomNo%100)
    for(const edge of [-1,1])panel(hinge+edge*.046,floor+2.09,planeZ-.5*length,.39,.155,white,edge*pi/2,schoolPlate(classNo+'班'))
    leaf(.5,1.734,.335,.34,.013,0x99b3bb,teachingGlass)

   }
   before=to
  }
  tiledPieces(before,end,0,top,opts.color??plaster)
 }
 const window=(a,b)=>[a,b,'window']
 const door=(a,b)=>[a,b,'door']
 function room(a,b,c,d,entry,windows=false){
  const doorSouth=entry==='south',double=c-a>40,opening=double?door(a+4,a+17):door(a+2,a+9)
  wall(a,b,c,b,{faces:doorSouth?[]:[-1],wood:1,double,openings:doorSouth?(windows?[window(a+3,c-3)]:[]):[opening]})
  wall(a,d,c,d,{faces:doorSouth||d===47.5?[1]:[],wood:-1,double,openings:doorSouth?[opening]:(windows?[window(a+3,c-3)]:[])})
  wall(c,b,c,d,{faces:c===716||c===732.5?[1]:[]})
 }
 function centerRails(point){
  for(const t of [-1,1]){
   let prev
   for(let i=0;i<12;i++){
    const [x,z]=point(t,(i+.5)/12),base=floor+(t>0?i+1:24-i)*teachingFloorHeight/24
    const top=[x,base+.94,z]
    Y(x,base+.47,z,.029,.94,0x38434b)
    if(prev)line(prev,top,.035,0x303b44)
    prev=top
   }
   const [x,z]=point(t,1)
   line(prev,[x,prev[1],z],.035,0x303b44)
  }
 }
 function stairs(x1,x2,z1,z2){
  const mid=(z1+z2)/2, run=(x2-x1)-7
  deck(x2-7,z1,750.85,z2,slab,teachingFloorHeight/2)
  for(let j=0;j<12;j++){
   const height=(j+1)*teachingFloorHeight/24, dx=run/12
   stairTread(x1+j*dx,mid,x1+(j+1)*dx,z2,height)
   stairTread(x1+(11-j)*dx,z1,x1+(12-j)*dx,mid,teachingFloorHeight/2+height)
  }
  centerRails((t,f)=>[X(x1+run*f),Z(mid+t*.4)])
 }
 function westStairs(){
  const west=268.1, east=293.4, middle=281
  const north=5, south=38, landingDepth=7
  const tread=(south-north-landingDepth)/12
  // Enter from the south. The second flight returns toward the south landing.
  deck(west,0,east,north+landingDepth,slab,teachingFloorHeight/2)
  box((west+east)/2,1.60,north+landingDepth-.5,east-west,.19,1,0xa7aca8)
  for(const t of [-1,1]){
   const x=t<0?west+.55:east-.55
   const a=floor+(t<0?4.66:.91)
   const b=floor+2.78
   line([X(x),a,Z(south)],[X(x),b,Z(north+landingDepth)],.034,0x77563f)
   for(let i=1;i<12;i+=4){
    const v=south-i*tread,h=a+(b-a)*i/12
    line([X(x),h,Z(v)],[X(x+t*.55),h-.11,Z(v)],.018,0x788486)
   }
  }
  for(let step=0;step<12;step++){
   const rise=(step+1)*teachingFloorHeight/24
   const northbound=south-(step+.5)*tread
   const southbound=north+landingDepth+(step+.5)*tread
   stairTread(middle,northbound-tread/2,east,northbound+tread/2,rise)
   stairTread(west,southbound-tread/2,middle,southbound+tread/2,teachingFloorHeight/2+rise)
  }
  centerRails((t,f)=>[X(middle+t*.4),Z(south-12*f*tread)])
 }
 // Both leaves are parked outside the clear opening. Dimensions are in local metres.
 function glassPair(mid,v,width,baseY,direction,top,sideLights=0){
  const z0=Z(v),metal=0x777f80,head=baseY+2.38,span=width/2-.08
  const bar=(x,y,z,w,h,t,col=metal,m=sheetEnamel)=>B(x,y,z,w,h,t,col,0,m)
  const full=width+2*sideLights
  bar(mid,(top+head)/2,z0,full-.12,top-head-.08,.026,0x6691a2,teachingGlass)
  for(const y of [head,top-.035])bar(mid,y,z0,full,.07,.13)
  for(const side of [-1,1]){
   const edge=mid+side*width/2,x=edge-side*.104
   bar(edge-side*.032,(top+baseY)/2,z0,.064,top-baseY,.126)
   if(sideLights){
    const sx=edge+side*sideLights/2
    bar(sx,(head+baseY)/2,z0,sideLights,head-baseY,.026,0x658995,teachingGlass)
    bar(sx,baseY+1.2,z0,.99*sideLights,.093,.034,0xa8342b)
    sign('小心玻璃',sx,baseY+1.2,z0+direction*.02,sideLights*.91,.071,'#ffffff',direction>0?0:pi)
    bar(edge+side*(sideLights-.03),(top+baseY)/2,z0,.06,top-baseY,.12)
   }
   const at=d=>z0+direction*d
   bar(x,baseY+1.19,at(span/2),.03,2.18,span-.108,0x799eae,teachingGlass)
   bar(x,baseY+1.2,at(span/2),.034,.084,span-.108,0xc6cfd0)
   for(const d of [.027,span-.027])bar(x,baseY+1.19,at(d),.059,2.32,.054)
   for(const y of [.065,2.315])bar(x,baseY+y,at(span/2),.059,.07,span-.108)
   for(const f of [-1,1]){
    Y(x+f*.083,baseY+1.2,at(span-.115),.016,1.12,0xd6dbdc,cylinder,sheetEnamel)
    for(const y of [.66,1.74])bar(x+f*.05,baseY+y,at(span-.115),.072,.032,.032)
   }
  }
 }
 function lecture(b,d){
  deck(140,b,241,d,tile)
  for(const v of [b,d]){
   const shared=v===0||v===74
   wall(140,v,shared?203:241,v,{height:3.94,raised:true,openings:(shared?[[147,164],[171,188]]:[[147,164],[171,188],[195,212],[218,235]]).map(([a,c])=>window(a,c))})
  }
  wall(140,b,140,d,{height:3.94,raised:true,openings:[window(b+6,d-6)]})
  wall(241,b,241,d,{height:3.94,tiles:1,sheet:true,openings:[b<0?door(d-14,d-2):door(b+2,b+14)]})
  for(let row=0;row<8;row++){
   const x=149+row*9.5, height=(8-row)*.15
   deck(row===0?140:x-4.75,b,x+4.75,d,0xc7bcab,height)

   for(const [start,count] of [[8,4],[26,8],[62,4]]){
    box(x+2,height+.73,b+start+count*1.88,2.4,.07,count*3.76,hallTable)
    for(let i=0;i<count;i++){
     const v=b+start+i*3.76+1.88
     box(x-2,height+.58,v,.55,.55,2.65,0x334956)
     box(x-1.5,height+.42,v,1.45,.09,2.65,0x536777)
     box(x-1.6,height+.19,v,.34,.38,.36,0x677074)
    }
   }
  }
  deck(222,b+15,240,d-15,wood,.18)
  box(232,.63,(b+d)/2,4,1.06,11,hallTable)
  box(239,1.96,(b+d)/2,.6,1.53,38,0x274642)
 }
 const front=(15.9-doorInset)/.16
 // Use the clear span between the two walkway posts for both double doors.
 const postWidth=1.8, halfBay=(667.5-647-postWidth)/2
 const leftEntry=657.25,rightEntry=647+(teachingEntranceX-X(647))/.16
 const startEntry=leftEntry-halfBay,endEntry=rightEntry+halfBay
 const bays=[294,352.5,411,468.5,530,588.5,647]
 const southJoin=index>0, northJoin=index<2
 for(let level=1;level<=5;level++){
  area=teachingPrefix+level+'/'+name
  floor=(level-1)*teachingFloorHeight
  deck(294,0,647,74,tile)
  deck(203,0,267.5,74,tile)
  deck(267.5,38,294,74,tile)
  if(level===1)deck(267.5,0,294,38,tile)
  else {
   // Half landing continues to the curtain wall.
   deck(267.5,5,268.1,38,tile)
   deck(293.4,5,294,38,tile)
  }
  deck(647,-11,732.5,47.5,tile)
  deck(647,47.5,712.25,74,tile)
  if(level===1){
   deck(647,74,667.5,front,tile)
   // Meet the existing -36.25 porch edge without leaving a gap in the walk surface.
   deck(647,front,668.1875,104,0x706c66,.49)
   box(657.59375,.155,(front+104)/2,21.1875,.31,104-front,0x706c66)
   teachingSurface(-36.25,-34.76,Z(front),Z(104),.499)
   deck(667.5,74,696,front,tile)
  }else deck(647,74,732.5,104,tile)
  if(level===1){
   for(let i=0;i<3;i++)deck(647,104+3*i,668.1875,107+3*i,0x777e85,.37-.13*i)
   if(!southJoin)deck(647,113,667.5,134,tile)
  }
  if(level===1)deck(712.25,47.5,751,74,tile)
  else deck(750,47.5,751,74,tile)
  deck(732.5,-11,745,35,tile)
  deck(732.5,35,733,47.5,tile)

  for(let k=0;k<6;k++){
   const a=bays[k],c=bays[k+1]
   wall(a,0,c,0,{outer:-1,school:true,openings:[window(a+3,a+26),window(c-26,c-3)]})
   wall(a,54,c,54,{openings:[door(a+2,a+10),window(a+18,c-18),door(c-10,c-2)],tiles:1,roomNo:level*100+k+1,classroom:true,highWindows:true})
   wall(a,0,a,54)
   // Exterior trim follows actual classroom bays and slab heights.
   for(const [v,dir] of [[0,-1],[74,1]]){
    box((a+c)/2,3.42,v+dir*1.35,c-a,.14,1.6,0x8c999e)
    box(a,1.675,v+dir*.94,1.55,3.35,.76,0xb2b6b5)
    box((a+c)/2,.135,v+dir*.72,c-a,.27,.32,0x687781)
   }
   const mid=(a+c)/2
   Y(X(mid),floor+3.508,Z(64),.175,.086,0xfff1d6,cylinder,lit)
   line([X(a),floor+3.32,Z(55.15)],[X(c),floor+3.32,Z(55.15)],.037,0x777975,sheetEnamel)
   const variant=(k+level+index*2)%6
   if(k%2===1){
    box(mid+9,3.557,64,3.8,.02,3.65,0x85847d,teachingPaint)
    box(mid+9,3.542,64,3.55,.015,3.41,0xe6e2d9,teachingPaint)
   }
   // Keep furniture against the window and away from the door swings.
   box(mid,.895,73.21,c-a-5.2,.071,.51,0xd3bbaa,teachingPaint)
   if(variant===1){
    box(mid,.735,71.6,4.2,.062,2.9,white,deskGrain)
    box(mid,.6,71.6,3.94,.19,2.6,0x88928f)
    box(mid+3.5,.43,71.8,2.2,.07,2.2,white,deskGrain)
    for(const d of [-1,1])for(const j of [-1,1]){
     box(mid+d*1.78,.26,71.6+j*1.15,.18,.51,.18,0x80898b)
     box(mid+3.5+d*.89,.21,71.8+j*.9,.16,.42,.16,0x80898b)
    }
   }
   if(variant%2===0){
    for(let j=0;j<5;j++)box(a+13+.12*sin(j),.038+j*.043,55.9,2.04,.041,1.53,[0x527478,0xf6f1ec,0xc98561][j%3])
    box(a+15.6,.236,56,2,.45,1.33,0x293951)
    box(a+15.6,.188,56.71,1.66,.23,.26,0x40526e)
    box(a+15.6,.483,56,.77,.05,.19,0x1c2933)
   }
   if(variant===0||variant===3){
    box(mid,1.635,54.76,8.54,.77,.25,0x925f41)
    panel(X(mid),floor+1.635,Z(54.92),1.24,.7,white,0,schoolPosters[variant===0?0:1])
   }
   if(variant===2){
    box(a+14,1.72,54.87,3.35,.69,.46,0xa1a6a7, sheetEnamel)
    box(a+14,1.72,55.14,3.05,.63,.06,0xd5d8d9,sheetEnamel)
    sign('⚡',X(a+14),floor+1.74,Z(55.19),.16,.16,'#242424',0,false,'#ffce47')
   }
   if(variant===4){
    box(c-14,1.85,54.8,3.16,.82,.1,0xb31b1b,teachingPaint)
    sign('流动红旗',X(c-14),floor+1.87,Z(54.88),.156,.6,'#ffdc75',0,true)
    for(const h of [1.43,2.27])box(c-14,h,54.8,3.49,.043,.22,0xc7954d)
   }
   if(k===0||k===5){
    box(mid,2.99,64,4.2,.24,.59,0x166548)
    for(const side of [-1,1])sign(k?'安全出口 →':'← 安全出口',X(mid),floor+2.99,Z(64+side*.31),.59,.157,'#f0fff3',side<0?pi:0,false,'#106044')
    for(const side of [-1,1])box(mid+side*1.7,3.34,64,.08,.47,.08,0x888885)
   }
   for(const u of [a+4,c-4])box(u,3.43,55.15,.18,.28,.55,0x777570)
   box(mid,.017,64,.54,.009,15.56,0x8b483c,teachingPaint)
   if(k){
    box(a,1.79,72.38,4.4,3.56,2.1,plaster,teachingPaint)
    skirt(X(a-2.2),X(a+2.2),Z(71.3),true,1.454)
    for(const side of [-1,1])skirt(Z(71.31),Z(73.42),X(a+side*2.23),false,1.454)
   }
   for(const dir of [-1,1]){
    const v=dir<0?0:74
    box(mid,3.66,v+dir*.52,c-a,.18,.22,0xb0c1cb,teachingPaint)
    if(dir>0)box(a,1.875,74.78,4.9,3.75,.51,0xf3e6d3,teachingPaint)
    const pipe=dir<0?mid:a
    Y(X(pipe),floor+1.875,Z(v+dir*1.52),.055,3.75,0xf5f1e6,cylinder,teachingPaint)
    for(const h of [.43,2.98])Y(X(pipe),floor+h,Z(v+dir*1.52),.068,.047,0xb7b9b3,cylinder,sheetEnamel)
   }
   for(const y of [.42,2.98])box(mid,y,-1.05,.86,.05,1.55,0xb8b9ad)
   box(mid,1.875,-.82,c-a-52,3.75,.48,0xece2cc,teachingPaint)
   box(mid,2.64,1.32,.61,.16,1.5,0x666960)
   panel(X(mid),floor+2.64,Z(2.14),.49,.49,white,0,fanGrille)

   if(k===2&&level===5&&index===0){
    for(const dir of [-1,1])sign(dir===1?'龙腾盛世千年瑞':'蛇舞神州万代荣',X(a+6+dir*4.83),floor+1.22,Z(54)+.102,.19,1.62,'#251612',0,true,'#d5271d')
    sign('春满神州',X(a+6),floor+2.71,Z(54)+.02,.74,.196,'#251612',0,false,'#d5271d')
   }
   box(mid,.45,.62,c-a-1.2,.87,.07,0x878989)
   box(mid,.65,53.38,c-a-20,1.26,.07,0x878989)
   for(const u of [a+.66,c-.66])box(u,.57,27,.12,1.14,52.6,0x959b9d,teachingPaint)
   for(const u of [a+14.5,c-14.5]){
    box(u,.91,.92,23,.07,1.1,0xb49666,teachingFinish)
    box(u,3.42,27,1.3,.26,53,0xf5f3ed)
    for(const j of [-1,1])box(u+j*3.8,1.58,.71,.22,1.27,.22,0xeceeed)
   }
   line([X(mid),floor+2.57,Z(1)],[X(mid+2),floor+2.24,Z(.74)],.009,ink)
   line([X(mid+2),floor+2.24,Z(.74)],[X(mid+2),floor+3.45,Z(.74)],.009,ink)
   for(const u of [a+1,c-1]){
    box(u,1.94,27,.29,1.35,u===a+1?27:34,0xc4c6bf)
   }
   panel(X(c-1),floor+3.04,Z(27),.91,.607,white,-pi/2,classFlag)
   for(const t of [-1,1]){
    sign(t<0?'知行合一':'惟精惟一',X(c-1),floor+3.04,Z(27+t*10),1.73,.49,'#ffdb82',-pi/2,false,'#991b18')
    panel(X(a+1),floor+1.96,Z(27+t*19.6),1.51,1.04,white,pi/2,schoolPosters[t<0?0:1])
    panel(X(mid+t*14),floor+2.38,Z(53.28),.87,.58,white,pi,schoolPosters[2])
   }
   sign('任尔此行从何始　岂妨吾志抵群星',X(a+1),floor+3.07,Z(27),5.4,.47,'#ffdb79',pi/2,false,'#b32221')
   for(let i=0;i<4;i++)sign('勤学笃行'[i],X(a+1),floor+1.03,Z(32.4-i*3.6),.42,.42,'#ffe6ab',pi/2,false,'#a12825')
   box(c-4,3.35,27,.94,.075,27,0xfff7df,lit)
   for(const v of [15,39])box(c-4,3.46,v,.12,.22,.12,0x969695)
   box(mid,1.42,53,24,.075,.4,0xa4a49f)
   for(let j=-3;j<=3;j++){
    const u=mid+j*3.55
    box(u,1.4,52.5,.18,.14,1,0x4e5354)
    if(j%2===0){
     box(u,1,52,2.3,.75,.73,j?0x24304a:0x485166)
     box(u,1.25,51.96,2.65,.25,.83,j?0xb32c2e:0x627392)
    }
   }
   box(a+1,1.94,27,.48,1.15,26,0x234237,teachingPaint)
   for(const dx of [-16,0,16]){
    box(mid+dx,3.14,27,1.7,.055,42,0xe1dfd6)
    for(const v of [12,27,42]){
     box(mid+dx,3.086,v,1.54,.048,7,0xfff9eb,lit)
     for(const j of [-2.7,2.7])box(mid+dx,3.37,v+j,.08,.4,.08,0x8e9395)
    }
   }
   for(const u of [a+2,c-2])for(let j=0;j<5;j++)
    box(u+(j-2)*.47,1.995,1.22+.22*(j%2),.48,2.18,.51,j%2?0x929dab:0xb5bcca)
   if((level+k+index)%3===0){
    for(let j=0;j<7;j++)box(mid+.16*sin(j),.95+j*.037,73.37,2.1,.035,.88,[0xe3d7bb,0x598196,0xefebdb][j%3])
   }
   box((a+c)/2,.016,56,c-a,.009,.44,0x363436,teachingPaint)
   box((a+c)/2,.016,72,c-a,.009,.44,0x363436,teachingPaint)
   for(let r=0;r<8;r++)for(const [start,count] of [[4.5,2],[18.85,4],[39.6,2]]){
    const x=c-14-r*(c-a-20)/7
    for(let i=0;i<count;i++){
     const v=start+i*4.2
     furnitureKind='desk'
     box(x,.72,v,2.85,.057,3.81,white,deskGrain)
     box(x,.54,v,2.62,.028,3.48,0x9aa29e)
     box(x+1.21,.615,v,.17,.158,3.48,0x9aa29e)
     for(const side of [-1,1])box(x,.614,v+side*1.66,2.62,.156,.16,0x9aa29e)
     if((i+r)%2)box(x,.592,v,2.28,.072,2.5,0xb09771)
     for(const side of [-1,1])box(x,.272,v+side*1.47,1.93,.518,.27,0x898f90)
     const n=(i*13+r*7+k+level+index+Math.round(start))%11
     if(n===0||n===4)Y(X(x+.76),floor+.873,Z(v-1.22),.045,.245,n?0x53869c:0x929698)
     if(n===1||n===6)box(x+.44,.79,v-1.2,1.37,.074,.44,0x3c5a78)
     if(n===3)put(plane,schoolPosters[3],white,X(x-.71),floor+.778,Z(v),.195,.135,1,pi/2,-pi/2)
     if(n===5||n===7){
      box(x-1.65,.25,v+1.49,1.05,.48,1.4,n===5?0x334357:0x743b47)
      box(x-2.22,.22,v+1.49,.16,.22,1.19,0x586477)
     }
     if(n===6){
      box(x+.9,.814,v+.65,.08,.13,1.35,0xfcf6dd)
      sign('距高考 '+(100-r)+' 天',X(x+.84),floor+.814,Z(v+.65),.203,.064,'#ae221d',-pi/2,false,'#fff5df')
     }
     if(n===2)box(x-.2,.78,v+.18,.96,.014,.09,0x334677)
     if(n<7)box(x,.755,v+.29,1.89,.011,2.15,n===2?0xb5c8c7:0xf2eddf)
     if(n<4)box(x+.21,.766,v+.51,1.55,.01,1.86,0xfffaf0)
     if(n%3===0)box(x+.97,.754,v-1.15,.49,.01,.88,0xd9b2aa)
     furnitureKind='seat'
     box(x-2.59,.43,v,1.8,.08,2.52,seatTable)
     furnitureKind='leg'
     box(x-2.59,.21,v,.64,.42,1.65,0x87918c)
     furnitureKind=null
    }
   }
   deck(c-7,11,c-.65,43,wood,.15)
   box(c-4.8,.59,27,3.7,.9,9.4,wood)
   box(c-4.8,1.055,27,3.94,.07,9.75,0x477aaa)
   box(c-1,2.02,27,.55,1.25,33,0x213f37,teachingPaint)
  }
  wall(647,0,647,54)
  wall(294,74,647,74,{openings:bays.slice(0,6).map((a,k)=>window(a+3,bays[k+1]-3)),tiles:-1,outer:1})
  wall(647,-11,647,0);wall(647,74,647,level===1?front:104)
  for(const [top,bottom,join] of [[-11,23,northJoin],[74,104,southJoin]]){
   const north=top<0,outer=north?top:bottom,inner=north?bottom:top
   const gap=level===1&&(!north||northJoin)
   if(!gap)wall(647,outer,667.5,outer,{openings:level===2&&join?[door(653,662)]:[window(650,664)]})
   if(level>1||north)wall(667.5,top,667.5,bottom,{faces:[-1]})
   // Only connected ground floors open north. The south wall terminates at the glazed entrance.
   if(level>1)wall(647,inner,667.5,inner,{openings:[door(653,662)]})
  }
  room(667.5,-11,691.75,23,'south',true)
  room(691.75,-11,716,23,'south',true)
  if(level===1){
   wall(647,front,startEntry,front)
   wall(leftEntry+halfBay,front,rightEntry-halfBay,front)
   for(const u of [leftEntry,rightEntry]){
   const mid=X(u),z0=Z(front),width=X(u+halfBay)-X(u-halfBay)
   const hinge=(width-.07)/2,span=hinge/2
   const door={x:mid,z:z0+.21,hinge,open:0,leaves:[]}
   lobbyDoors.push(door)
   B(mid,3.22,z0,width,.62,.035,0x839dad,0,teachingGlass)
   for(const y of [2.89,3.55])B(mid,y,z0,width,.08,.17,0x52616d,0,sheetEnamel)
   const frame=mat({color:0x485865,metalness:.62,roughness:.34})
   const glass=teachingGlass.clone();glass.color.setHex(0x8ab7cb);glass.side=T.DoubleSide
   const rail=new T.Group();rail.position.set(mid,.5,door.z);land.add(rail)
   for(const side of [-1,1]){
    B(mid+side*hinge,2.025,z0,.07,3.05,.16,0x52616d,0,sheetEnamel)
    const leaf=new T.Group();leaf.userData.side=side;leaf.position.x=side*hinge
    rail.add(leaf);door.leaves.push(leaf)
    const piece=(x,y,z,w,h,d,m=frame)=>{
     const o=new T.Mesh(cube,m);o.position.set(x-side*span,y,z);o.scale.set(w,h,d);leaf.add(o)
    }
    piece(0,1.18,0,hinge-.01,2.28,.025,glass)
    for(const t of [-1,1]){
     piece(t*(span-.025),1.18,0,.05,2.36,.065)
     piece(0,1.18+t*1.155,0,hinge-.05,.05,.065)
     piece(-side*(span-.095),1.13,t*.078,.032,.73,.032)
     for(const y of [.81,1.45])piece(-side*(span-.095),y,t*.045,.032,.032,.08)
    }
   }
    box(u,3.42,front-2,2.3,.09,2.3,0xf7ebc9,lit)
   }
   wall(696,74,696,front+.5625,{faces:[-1]})
   wall(endEntry,front,695.4375,front)
   wall(696.5625,front,725.3,front)
   for(let t=0;t<3;t++){
    const from=front-9+t*3
    deck(startEntry,from,endEntry,from+3,tile,.16*(t+1))
   }
   // Match the original porch slabs so the door threshold can be crossed on foot.
   for(const [from,to,height] of [[front,121.875,.499],[121.875,124.78,.344],[124.78,127.625,.189]]){
    teachingSurface(X(startEntry),X(endEntry),Z(from),Z(to),height)
   }
  }else room(667.5,74,732.5,104,'north',true)
  wall(716,-11,724,-11)
  wall(724,-11,745,-11,{openings:[window(727,742)]})
  wall(745,-11,745,35)
  wall(724,12,745,12);wall(733,35,745,35)
  wall(724,-11,724,35,{wood:1,openings:[door(-3,4),door(23,30)]})
  for(const b of [-11,12]){
   deck(725,b+.5,744,b+22.5,0xa6b9bd,.024)
   box(741,.64,b+11.5,4,.18,18,0xe9efeb)
   for(const d of [3,9,15])box(734,1,b+d,.45,2,4.8,0x9eadac)
  }
  wall(696,35,696,47.5,{faces:[-1]});room(696,35,713,47.5,'north');room(713,35,733,47.5,'north')
  // Open landing, centered across the stair width.
  wall(696,47.5,696,74,{openings:[[53.13,68.37,'portal']],tiles:-1})
  wall(733,47.5,751,47.5)

  wall(level===1?696.5625:732.5,74,751,74,{tiles:level===1?-1:0})

  // Continuous stair glazing, with the same vertical mullions across all storeys.
  const edge=X(751),left=Z(47.5),right=Z(74),height=teachingFloorHeight
  B(edge,floor+height/2,(left+right)/2,.035,height,right-left,0x326596,0,teachingGlass)
  for(let col=0;col<=3;col++)B(edge,floor+height/2,left+(right-left)*col/3,.126,height,.067,0x899ca8,0,sheetEnamel)
  for(const y of [0,height/2])B(edge,floor+y,(left+right)/2,.14,.075,right-left,0x718895,0,sheetEnamel)
  if(level<5){
   const railX=X(748.65),railY=floor+height/2
   for(const y of [.16,.56,1.055])B(railX,railY+y,(left+right)/2,.052,y>1?.065:.036,right-left-.2,0x465c69,0,sheetEnamel)
   for(let i=0;i<=24;i++)Y(railX,railY+.53,left+.13+(right-left-.26)*i/24,i%6?.012:.025,1.06,0x526872,cylinder,sheetEnamel)
  }
  if(level===5){
   box(712.25,.52,67.05,.54,1.04,12.9,0x879493)
   box(287,.52,38,12,1.04,.54,0x879493)
  }
  if(level<5)stairs(712.25,750,48,73.5)
  if(level===1)wall(203,0,241,0,{faces:[-1,1]})
  else wall(203,0,267.5,0,{openings:[window(207,235),window(244,260)]})
  if(level===1)wall(203,74,241,74,{faces:[-1,1]})
  else wall(203,74,267.5,74,{openings:[window(207,235),window(244,260)]})
  wall(203,0,203,74,{openings:[window(4,23),window(29,47),window(53,70)]})
  wall(203,25.4,241,25.4);wall(203,49.7,241,49.7)
  wall(241,0,241,74,{wood:-1,openings:[...(level>1?[[5,20.4,'portal']]:[]),door(34,41),door(58,65)],tiles:1})
  if(level>1){
   // Facing west through the opening, the right-hand wall is the north wall.
   box(222,3.49,12.7,8,.075,1.8,0xfff8df,lit)
   const machineScale=1.45
   for(const u of [222-6.25,222+6.25]){
    const cabinet=(dx,y,v,w,h,d,c,m=teachingPaint)=>box(u+dx*machineScale,y,v,w*machineScale,h,d,c,m)
    cabinet(0,.394,3.35,7.9,.76,4.1,0x14191d)
    cabinet(0,1.04,2.19,7.9,.534,1.78,0x30383e,sheetEnamel)
    cabinet(0,1.527,3.35,7.9,.44,4.1,0x10161b)
    for(const side of [-1,1])cabinet(side*3.76,1.04,4.24,.38,.534,2.32,0x20252a)
    cabinet(0,.788,4.48,7.25,.028,2.75,0xaeb9bc,sheetEnamel)
    for(let j=0;j<5;j++)cabinet(0,.805,3.55+.45*j,6.93,.008,.14,0x323a3f)
    cabinet(0,1.57,5.46,2.12,.107,.13,0x23586a)
    sign('饮用水',X(u),floor+1.57,Z(5.55),.26,.071,'#d9fbff')
    for(const j of [-1,0,1]){
     cabinet(j*2.25,1.399,5.47,.68,.063,.13,j===-1?0xf56548:0x52b8dd,lit)
     Y(X(u+j*2.25*machineScale),floor+1.247,Z(4.7),.025,.12,0xb9c2c4,cylinder,sheetEnamel)
    }
    for(let j=0;j<5;j++)cabinet(0,.145+.03*j,5.425,5.75,.011,.06,0x44494d)
   }
  }
  for(const v of [37.5,61.8]){
   wall(228.4,v-12.1,228.4,v+12.1,{wood:-1,openings:[door(v-3.4,v+3.4)]})
   box(234.7,.77,v-4.5,11.7,.43,2.75,0xdbebee)
   box(230,.31,v+4.5,2.8,.59,2.35,0xc1d0d2)
  }
  {
   const a=X(267.5),w=X(294)-a,x=a+w/2,z=Z(0),y=floor+height/2
   B(x,y,z,w,height,.035,0x326596,0,teachingGlass)
   for(let j=0;j<=3;j++)B(a+j*w/3,y,z,.067,height,.126,0x899ca8,0,sheetEnamel)
   for(const h of [floor,y])B(x,h,z,w,.075,.14,0x718895,0,sheetEnamel)
   if(level<5){
    for(const h of [.16,.56,1.055])B(x,y+h,Z(3),w-.2,h>1?.065:.036,.052,0x465c69,0,sheetEnamel)
    for(let i=0;i<=24;i++)Y(a+.13+(w-.26)*i/24,y+.53,Z(3),i%6?.012:.025,1.06,0x526872,cylinder,sheetEnamel)
   }
  }
  wall(267.5,0,267.5,42,{faces:[-1,1]})
  panel(X(267.5)+.125,floor+1.94,Z(40.7),.26,.26,white,pi/2,schoolPlate(level+'F',true))
  wall(267.5,74,294,74,{openings:[window(270,291)]})
  if(level<5){
   westStairs()
   // Close the exposed slab edges around the two stair voids.

   box(731.125,3.66,47.5,37.75,.18,1.125,plaster)
   box(731.125,3.66,74,37.75,.18,1.125,plaster)
  }
  if(level===1){
   for(const [b,d] of [[-86,0],[74,160]])lecture(b,d)
   // Mirrored flights on the two sides of each court approach.
   for(const dir of [-1,1]){
    if(dir<0?!northJoin:!southJoin)continue
    const v=dir<0?-86:160,near=v+dir*.75,far=v+dir*11
    const a=Math.min(near,far),b=Math.max(near,far),rail=0x7693ad
    deck(140,a,151,b,slab,1.5)
    box(145.5,3.86,v+dir*6,12,.24,13,plaster)
    box(145.5,.69,(a+b)/2,11,1.36,b-a,0x4676ad)
    for(let i=0;i<10;i++){
     const h=(10-i)*.15,u=151+i*2
     stairTread(u,a,u+2,b,h)
     box(u+1,h-.24,far,2,.18,.5,plaster)
     if(i<8)box(u+1,(h-.33)/2,far-dir*.26,2,h-.33,.4,0x4676ad)
    }
    for(const h of [.24,.56,.94]){
     line([X(140),1.5+h,Z(far)],[X(152),1.5+h,Z(far)],.029,rail)
     line([X(152),1.5+h,Z(far)],[X(170),.15+h,Z(far)],.029,rail)
     line([X(140),1.5+h,Z(far)],[X(140),1.5+h,Z(near)],.029,rail)
    }
    for(let i=0;i<10;i++)Y(X(152+i*2),1.97-i*.15,Z(far),.028,.94,rail)
    for(const u of [140,146])Y(X(u),1.97-Math.max(0,u-152)*.075,Z(far),.034,.94,rail)
    Y(X(140),1.97,Z(near),.034,.94,rail)
   }
   for(const [b,d] of [[-86,0],[74,160]]){
    deck(241,b,267.5,d,tile)
    const dir=b<0?-1:1,v=dir<0?b:d
    const center=(X(241)+X(267.5))/2
    for(const side of [-1,1]){
     const x=center+side*1.785
     B(x,1.97,Z(v),.53,3.94,.25,plaster,0,teachingPaint)
     B(x,.19,Z(v)+dir*.94,.36,.38,1.65,0x999994)
     B(x,.41,Z(v)+dir*.94,.4,.06,1.69,0x797e7e)
    }
    glassPair(center,v,2.08,.16,dir,3.42,.48)
    B(center,3.68,Z(v)+dir*.79,4.13,.52,1.84,plaster,0,teachingPaint)
    deck(241,Math.min(v,v+dir*11),267.5,Math.max(v,v+dir*11),0x828988,.16)
    ground(center,Z(v)+dir*3.37,4.1,3.24,0xb1aaa1,.054,paving)
    Y(center,3.38,Z(v)+dir*.87,.16,.075,0xffedce,cylinder,lit)
    wall(267.5,b,267.5,d,{faces:[-1],height:3.94,openings:[window(b+7,d-7)]})
   }
  }
 }
 area=teachingPrefix+'roof/'+name
 floor=5*teachingFloorHeight
 deck(203,0,647,74);deck(647,-11,745,74);deck(647,74,732.5,104);deck(745,47.5,751,74)
 for(const [a,b,c,d] of [[203,0,647,0],[203,74,647,74],[203,0,203,74],[647,-11,745,-11],[745,-11,745,47.5],[751,47.5,751,74],[647,104,732.5,104]])wall(a,b,c,d,{height:.68})
 for(const v of [37,73]){
  box(470.5,2.59,v,355,.44,2,white)
  for(const u of bays)box(u,1.23,v,2.1,2.46,2.1,white)
 }
 for(let i=0;i<49;i++)box(297+i*7.2,2.58,55,1.16,.2,34,white)
 // Lightweight parapet frames over the two stair towers, traced from the elevation.
 for(const [a,c,b,d] of [[267.5,294,0,38],[696,751,47.5,74]]){
  for(const u of [a,c])for(const v of [b,d])box(u,1.24,v,2.1,2.48,2.1,plaster)
  for(const v of [b,d])box((a+c)/2,2.5,v,c-a+2,.28,2.1,plaster)
  for(const u of [a,c])box(u,2.5,(b+d)/2,2.1,.28,d-b,plaster)
  for(let u=a+4;u<c;u+=4)box(u,2.55,(b+d)/2,.95,.2,d-b,trimColor)
 }
 area=teachingPrefix+'lowRoof/'+name
 floor=4.12
 deck(140,-86,267.5,0);deck(140,74,267.5,160)
 for(const [b,d] of [[-86,0],[74,160]])for(const [a,v,c,u] of [[140,b,267.5,b],[140,d,267.5,d],[140,b,140,d],[267.5,b,267.5,d]])wall(a,v,c,u,{height:.37})

 finishWalls()
 if(index===0)return
 const northEdge=104, southEdge=49/.16-11
 for(const level of [1,2]){
  area=teachingPrefix+level+'/连廊'
  floor=(level-1)*teachingFloorHeight
  deck(647,level===1?northEdge+9:northEdge,667.5,southEdge,tile)
  for(const side of [647,667.5]){
   if(level===1){
    box(side,3.41,(northEdge+southEdge)/2,2.3,.32,southEdge-northEdge,0xe2c38b)
    box(side,1.92,106,postWidth,2.66,postWidth,0xeccc92)
    box(side,.48,106,2.1,.40,2.1,0x928b7b)
    for(let v=northEdge+19;v<southEdge;v+=36){
     box(side,1.625,v,1.8,3.25,1.8,0xeccc92)
     box(side,.31,v,2.1,.62,2.1,0x928b7b)
     if(side===647)box(657.25,3.51,v,2,.10,7,0xffedc1,lit)
    }
   }else{
    const openings=[]
    for(let v=northEdge+2;v+12<southEdge;v+=14)openings.push(window(v,v+12))
    wall(side,northEdge,side,southEdge,{openings,faces:[side===647?1:-1]})
   }
  }
  if(level===2){
   // Continuous second-floor passage between teaching buildings.
   area=teachingPrefix+'roof/连廊'
   floor=2*teachingFloorHeight
   deck(646.5,northEdge,668,southEdge)
  }
 }
 finishWalls()
}

for(let s of [-1,1]){
 for(let j=0;j<(3);j++){
 let z=-43-j*49,x=s*61, name=s<0?['介子楼','林宗楼','彦博楼'][j]:['行政楼','综合楼②','实验楼'][j],f=s>0&&j===0?4:5,h=f*3.75+.68
 area=s<0?teachingExterior+'skin/'+name:name
 if(s>0&&!j){
 building(49,z,48,16,4,0xadbabe,9)
 tower(27,z,6,17,16.8,con)
 B(33,8,z+8.36,6,16,1,con);sign(name,33,10,z+8.91,2.4,9,'#ffca62',0,true)
 grid(48,1.7,z+8.3,8,3.33,7,2);B(48,3.68,z+9,10,.32,3.2)
 patchGround(63,-43,82,37,0xd5c1aa,.029,paving)
 patchGround(91,-43,24,34,0x858990,.034)
 for(let t of [-1,1])for(let j=0;j<11;j++){
 if(t>0&&j>8)continue
 let x=t<0?83:93,z=(t<0?-58:-49)+j*2.81
 ground(x,z,6.3,.088,white,.043)
 if(j===10||j%3===2||(t>0&&z< -39))continue
 // Keep the paint draw so clearing the shed approach leaves other seeded scenery unchanged.
 const paint=pick([white,ink,grey,white,0x536371])
 if(t>0)continue
 B(x,.63,z+1.37,4.45,1.08,1.94,paint)
 B(x,1.24,z+1.37,2.9,.49,1.84,0x33424a,0,pane);B(x,1.53,z+1.37,2.52,.13,1.73,white)
 for(let u of [-1,1]){
  B(x+u*2.234,.55,z+1.37,.08,.13,1.86,0x37434b)
  B(x+u*2.24,.72,z+1.37,.05,.22,.58,0xdde6ec)
  for(let v of [-1,1]){
   B(x+u*2.24,.88,z+1.37+v*.68,.056,.17,.4,u>0?0xe0ebde:0xb7372a)
   E(x+u*1.38,.36,z+1.37+v*1.06,.198,.198,.047,0xa9b0ae)
   B(x+u*.53,1.25,z+1.37+v*.924,.09,.53,.045,ink)
  }
 }
 for(let u of [-1,1])for(let v of [-1,1])E(x+u*1.38,.36,z+1.37+v*.94,.35,.35,.13,ink)
 }
 continue}
 if(s>0&&j===1){
  let mid=z-24.5
  // 报告厅正门向西推进，前方保留约一半深度的红黄拼色砖空地与井盖
  const rx=lectureX,cyl32=new T.CylinderGeometry(1,1,1,32)
  for(let k=-5;k<=5;k++)ground(30,mid+k*2.95,18,2.92,Math.abs(k)%2?0xc66956:0xd8b55d,.048,paving)
  // 砖地上的水泥方框与圆形井盖
  for(let [mx,mz] of [[25.5,mid-6.8],[25.5,mid-2.2],[29.8,mid-4.5],[25.5,mid+5.8],[30.2,mid+4.6],[34.2,mid-5.2],[34.2,mid+5.2]]){
   B(mx,.055,mz,1.65,.02,1.65,0xc8c2b4)
   Y(mx,.068,mz,.56,.02,0x9e988c,cyl32)
   Y(mx,.079,mz,.46,.012,0x858077,cyl32)
  }
  // 报告厅主体与弧形灰石正门（正门朝西 -X）

  patchGround(64.5,mid,51,34.8,0x908f89,.051,asphalt)
  for(let side of [-1,1]){
   B(39.5,2.6,mid+side*11.65,7,5.2,11.7,0xbac6cb)
   block(39.5,mid+side*11.65,7,11.7)
   B(39.5,5.27,mid+side*11.65,7.12,.15,11.7,0xd5d6ce)
   for(let k=0;k<4;k++)grid(43.08,2.63,mid+side*(7.5+k*2.56),.57,2.43,1,2,pi/2)
   const door=mid+side*17.4
   grid(57,2.04,door-side*.22,2.34,3.12,2,1,side>0?pi:0)
   for(let i=0;i<3;i++)B(57,.12+i*.075,door-side*(1.22-i*.39),3.9,.14+i*.15,.41,con)
   B(57,3.79,door-side*.6,3.5,.16,1.28,white)
  }
  // 独立的低矮灰色板房，双坡压型屋顶。
  const hut=76
  B(hut,2.04,mid,24,4,15,0x87939b);block(hut,mid,24,15)
  B(hut,.23,mid,24.12,.36,15.12,white)
  for(let t of [-1,1]){
   grid(63.91,2.1,mid+4*t,2.7,1.47,3,1,-pi/2)
   grid(hut,1.46,mid+7.58*t,2.5,2.73,2,1,t>0?0:pi)
   B(hut,2.96,mid+8.2*t,3.44,.11,1.6,0xc7cfd1)
   put(cube,basic,0xbfc9cd,hut,4.46,mid+t*3.89,24.54,.16,7.83,0,t*.107)
   for(let i=-40;i<=40;i++)line([hut+i*.3,4.97,mid],[hut+i*.3,4.13,mid+t*7.8],.036,0x96a4ac,basic,cube)
   for(let i=0;i<15;i++)B(hut+t*12.01,4.03+i*.027,mid,.08,.054+i*.054,15-i,0x87939b)
  }
  B(hut,4.98,mid,24.6,.13,.21,white)
  // Fixed west entrance and width, extra 2.4 m at the rounded rear.
  const drum=(y,h,pad,color)=>put(cyl32,basic,color,rx,y,mid,lectureDepth+pad,h,lectureRadius+pad)
  drum(2.35,4.7,0,0xb3b0a8)
  blocks.push({x:rx,z:mid,w:lectureDepth,d:lectureRadius,c:1,s:0,round:true})
  drum(4.9,.55,.15,0xc2bfb7)
  drum(.14,.28,.95,con);drum(.28,.24,.5,0xcbc8c0)
  for(let k=-3;k<=3;k++){
   const a=k*.31
   B(rx+(lectureDepth+.02)*cos(a),2.4,mid+(lectureRadius+.02)*sin(a),.1,2.52,.49,0x233b46,-a,pane)
  }
  for(let k=-2;k<=2;k++){
   let a=pi+k*.26
   B(rx+(lectureDepth+.05)*cos(a),2.35,mid+(lectureRadius+.05)*sin(a),.18,2.75,.55,0x223642,-a,pane)
  }
  for(let side of [-1,1]){
   B(rx-1.2,2.1,mid+side*10.4,4.2,4.2,8.4,0x8b9299);block(rx-1.2,mid+side*10.4,4.2,8.4)
   grid(rx-3.35,1.85,mid+side*10.4,7.2,3.3,6,1,-pi/2,0x243b47)
   B(rx-4.4,3.95,mid+side*10.4,2.8,.14,9.2,0x7da2ad,0,pane)
  }
  put(cyl32,pane,0x7da2ad,rx-1.2,4.15,mid,lectureDepth+2,.14,lectureRadius+2)
  for(let k=-4;k<=4;k++){let a=pi+k*.24;line([rx+(lectureDepth-.2)*cos(a),4.82,mid+(lectureRadius-.2)*sin(a)],[rx-1.2+(lectureDepth+1.8)*cos(a),4.2,mid+(lectureRadius+1.8)*sin(a)],.045,0x6e7880)}
  // 正门弧形檐口上方「报告厅」三个金色大字
  sign('报 告 厅',rx-lectureDepth-.18,5.55,mid,5.2,1.25,'#ffd24c',-pi/2)
  // Approximate roof association from the V3 overhead view. Keep it editable on its own.
  area='东侧银色穹顶 · 暂定位'
  const xD=70.5
  Y(xD,h+.7,z-1,3.14,1.25,white)
  Y(xD,h+1.39,z-1,3.21,.19,roof)
  let dome=new T.SphereGeometry(1,32,12,0,tau,0,pi/2)
  put(dome,new T.MeshPhysicalMaterial({metalness:.72,roughness:.2,clearcoat:.8,clearcoatRoughness:.12,envMapIntensity:1.25}),0xb9c6cf,xD,h+1.47,z-1,3.12,3.12,3.12)
  for(let s of [-1,1])put(new T.TorusGeometry(3.12,.075,6,24,pi),basic,0x8c9ca8,xD+s*.46,h+1.48,z-1,1,1,1,pi/2)
  area=name
 }
 if(s>0){
 ground(s*68,z,91,25,0xccb8a1,.032,paving)
 building(x,z,65,14,f,0x9eabb3,8)
 for(let k=-1;k<=1;k++)B(x+k*16.25,h/2,z+7.23,.43,h,.38,white)
 for(let k=0;k<54;k++)B(x-31+k*1.13,h+2.07,z+4,.2,.22,5.84,white)
 for(let k of [1.02,6.98]){B(x,h+2.1,z+k,61,.5,.36,white)
 for(let u=-3;u<=3;u++)B(x+u*9.9,h+1,z+k,.35,2.24,.38,white)}
 tower(93,z,4.05,14.5,h+1,white)
 building(101,z,11.7,12,f-1,0xe9eae3,2,true)
 }else{
  // Paving and hedges stop at the new building perimeter.
  ground(-67,z-9.75,54,5.48,0xccb8a1,.032,paving)
  ground(-67,z+8.68,54,7.46,0xccb8a1,.032,paving)
  for(const side of [-1,1])hedge(-97.55,z+side*13.6,.86,10,.8)
 }
 let u=s*30
 if(s>0){B(u,h*.5,z,13,h,17.8,0xa6aaab);block(u,z,13,18)}
 else{
  const back=8.9-doorInset
  // The covered walkway ends outside the glazed lobby.
  ground(-41.74,z+8.81,4.12,3.11,0x978f82,.096,paving)
  B(-30.25,.245,z+back+doorInset/2,12,.49,doorInset,0x706c66)
  B(-30.94,3.762,z+back+doorInset/2,7.65,.074,doorInset,0x71838b)
  for(let dx of [-33.8,-31,-28.2])Y(dx,3.7,z+back+doorInset/2,.14,.055,0xffedb9,cylinder,lit)
 }
 if(s<0){
  const tile=0xa6aaab,frame=0x71838b
  B(-25.56,(h+3.8)/2,z+10.34,3.01,h-3.8,2.85,tile)
  B(-25.56,1.88,z+11.69,3.01,3.76,.15,tile)
  B(-25.56,1.99,z+11.79,2.27,1.67,.04,0x802521)
  const honors=texture(512,384,g=>{
   g.fillStyle='#faf3e1';g.fillRect(0,0,512,384)
   g.fillStyle='#a32126';g.fillRect(0,0,512,61)
   g.fillStyle='#fff4ce';g.font='bold 32px serif';g.textAlign='center';g.fillText('优 秀 学 生 光 荣 榜',256,43)
   for(let i=0;i<40;i++){
    const x=31+i%10*50,y=76+Math.floor(i/10)*76
    g.fillStyle='#d8e2e4';g.fillRect(x-20,y,40,52)
    g.fillStyle=i%3?'#94353a':'#30394e';g.beginPath();g.ellipse(x,y+43,17,9,0,0,tau);g.fill()
    for(const [dy,r,col] of [[20,12,'#252330'],[24,10,'#ecbd98']]){
     g.fillStyle=col;g.beginPath();g.arc(x,y+dy,r,0,tau);g.fill()
    }
    g.fillStyle='#74645f';g.fillRect(x-11,y+58,22,3)
   }
  })
  panel(-25.56,1.99,z+11.817,2.2,1.6,0xffffff,0,mat({map:honors}))
  grid(-30.89,(h+4)/2,z+11.47,7.66,h-4.12,5,12,0,0x315670)
  for(let k=1;k<5;k++)B(-30.92,k*3.8+.17,z+11.62,7.74,.2,.48,0x919796)
  for(let x of [-35.17,-26.93])B(x,(h+4)/2,z+10.1,.36,h-4,2.67,tile)
  B(-30.91,h-.1,z+10.1,8,.3,2.93,con)
  B(-35.4,(h+5.38)/2,z+10.04,1.07,h-2.22,3.15,0xe4ded1)

  // End the exterior ledge at the east face of the bridge (-36.36).
  if(j>0)B(-35.68,3.86,z+10.94,1.36,.18,1.35,0xe4ded1)
  grid(-35.41,(h+4)/2,z+11.67,.68,h-4.12,1,7,0,0x314f61)

  // The glazed corner returns to the existing stairwell, behind the thin sign wall.
  const glassFront=9.42,glassEast=-20.91,glassWest=-24.05,glassBack=4.84
  const bayW=glassEast-glassWest,bayD=glassFront-glassBack
  const bayX=(glassEast+glassWest)/2,bayZ=z+(glassFront+glassBack)/2
  const crown=h+.56, glassBase=.54
  const curtain=(x,offset,w,n,a)=>{
   const y=(crown+glassBase)/2,H=crown-glassBase,glassZ=z+offset
   B(x,y,glassZ,w,H,.075,0x214d70,a,pane)
   const rib=(u,v,tall,wide)=>{
    B(x+u*cos(a)+.065*sin(a),v,glassZ-u*sin(a)+.065*cos(a),wide,tall,.09,0x7d909e,a,sheetEnamel)
   }
   for(let k=0;k<=n;k++)rib(w*(k/n-.5),y,H,.048)
   for(let k=0;k<=18;k++)rib(0,glassBase+H*k/18,k%3?.04:.067,w)
  }
  curtain(bayX,glassFront,bayW,4,0)
  curtain(glassEast,bayZ-z,bayD,5,pi/2)
  curtain(glassWest,bayZ-z,bayD,5,-pi/2)
  curtain((-23+glassEast)/2,glassBack,glassEast+23,3,pi)
  B(bayX,crown+.09,bayZ,bayW+.19,.18,bayD+.19,frame)
  B(bayX,.27,bayZ,bayW+.12,.54,bayD+.12,0x797a76)
  B(-25.585,1.875,z+(4.84+8.9-doorInset)/2,3.07,3.75,4.06-doorInset,tile)
  B(-25.55,3.765,z+9.04,2.98,.12,1.2,frame)
  Y(-25.5,3.68,z+9.22,.14,.055,0xffedb9,cylinder,lit)
  B(-24.1,h*.5+1.95,z+11.79,.065,h-4,.05,0x9b9d9e)
  sign(name,-25.61,h-5.05,z+11.863,1.35,8.87,'#ffda78',0,true)
  B(-30.07,3.95,z+10.68,12.4,.34,3.95,0xd8d4ca)
  B(-30.07,3.76,z+10.68,12.33,.065,3.87,frame)
  for(let dx of [-33.8,-31,-28.2])Y(dx,3.7,z+11.48,.14,.055,0xffedb9,cylinder,lit)
  B(-24.15,.245,z+8.9-doorInset/2,.2,.49,doorInset,0x706c66)
  const wall=z+8.9-doorInset
  B(-27.525,2.105,wall+.09,6.95,3.23,.036,0xdad7cd,0,teachingPaint)
  const board=texture(2048,576,(g,w,h)=>{
   g.fillStyle='#931c12';g.fillRect(0,0,w,h)
   g.fillStyle='#ffda52';g.beginPath();g.roundRect(20,82,w-40,h-103,22);g.fill()
   g.fillStyle='#ffe9a1';g.textAlign='center';g.font='bold 50px Microsoft YaHei,sans-serif'
   g.fillText('高一 2025—2026 学年第一学期期中考试光荣榜',1110,62)
   g.font='bold 25px serif';g.fillText('介 休 一 中',150,51)
   g.fillStyle='#a56b1a'
   for(let i=0;i<54;i++)for(let j=0;j<40;j++){
    const x=35+i*36.6,y=108+j*10.6
    g.fillRect(x,y,34,.65);g.fillRect(x,y,.7,10.6)
    for(let k=0;k<4;k++)g.fillRect(x+4+7*k,y+3,3+(i+j+k)%3,4)
   }
  })
  const notice=(x,y,w,h,map)=>{
   B(x,y,wall+.129,w+.044,h+.044,.054,0x76271b)
   panel(x,y,wall+.162,w,h,0xffffff,0,mat({map}))
  }
  notice(-26.74,2.02,4.34,1.48,board)
  notice(-30.27,2.02,.63,1.48,texture(256,576,(g,w,h)=>{
   g.fillStyle='#bb311c';g.fillRect(0,0,w,h);g.fillStyle='#ffdd93';g.font='bold 30px sans-serif';g.fillText('楼层索引',23,54)
   for(let i=0;i<5;i++){
    g.fillStyle='#421f1c';g.font='bold 38px Arial';g.fillText((5-i)+'F',15,154+i*94)
    for(let k=0;k<3;k++){g.fillStyle='#e9b45e';g.fillRect(85+51*k,121+i*94,43,46)}
   }
  }))
  sign('禁止吸烟',-30.95,1.88,wall+.133,.44,.231,'#922013',0,false,'#fff1ca')
  // Stop the landing behind the notice wall and cut back the east stair bay.
  const {front:backOfWall,split,start:stairStart}=sideStairs
  const landing=(left,right,back,front)=>B((left+right)/2,.245,z+(back+front)/2,right-left,.49,front-back,0x827f79)
  landing(-36.25,-27.065,8.9,12)
  landing(-27.065,stairStart,8.9,backOfWall)
  landing(stairStart,porchRamp.top,8.9,split)

  B(-24.15,.245,z+9.18,.2,.49,.56,0x827f79)
  for(let i=0;i<8;i++)B(-35.49+i*1.55,3.926,z+12.67,1.537,.292,.065,0x95a1a8)
  for(let i=0;i<5;i++)ground(-30.94,wall+.34+.71*i,7.61,.009,0x4e4945,.496)
  for(let i=0;i<7;i++)ground(-34.75+i*1.09,wall+1.79,.008,3.56,0x534e48,.497)
  ground(-28.75,z+14.33,15.8,4.66,0xb79077,.078,paving)
  ground(-21.65,z+17.81,3.3,2.3,0xb79077,.078,paving)

  const r=porchRamp,run=r.toe-r.top,angle=atan2(r.high-r.low,run)
  // Solid wedge with a level underside, capped curbs and inset transverse grooves.
  const wedge=new T.BoxGeometry(1,1,1)
  const verts=wedge.attributes.position
  for(let i=0;i<verts.count;i++){
   const v=verts.getZ(i)+.5
   verts.setY(i,verts.getY(i)<0?0:porchRampHeight(r.top+run*v))
  }
  wedge.computeVertexNormals()
  // Local +Z points east. The lane hugs the curtain wall, stairs face east beside it.
  const mid=(r.top+r.toe)/2,lane=z+r.offset
  const slope=(v,w,y,color)=>put(wedge,sheetEnamel,color,mid,y,v,w,1,run,pi/2)
  slope(lane,r.width,0,0x858681)
  for(const side of [-1,1]){
   const v=lane+side*(r.width/2-.055)
   slope(v,.11,.065,0x646664)
   put(cube,sheetEnamel,0xbab9af,mid,(r.high+r.low)/2+.079,v,.122,.032,run/cos(angle),pi/2,angle)
  }
  for(let k=1;k<28;k++){
   const x=r.top+k*run/28
   put(cube,sheetEnamel,0x626260,x,porchRampHeight(x)+.002,lane,r.width-.26,.006,.018,pi/2,angle)
  }
  const depth=backOfWall-split
  for(let i=0;i<3;i++){
   const y=.185+i*.155,len=(3-i)*r.step
   B(stairStart+(len-.008)/2,y/2,z+split+depth/2,len-.008,y,depth,0x747778)
   B(stairStart+len-.026,y-.022,z+split+depth/2,.052,.048,depth,0xafafaa)
  }
  ground((stairStart+r.toe)/2,z+(split+12)/2,r.toe-stairStart,12-split,0xb79077,.078,paving)
  ground((-27.065+stairStart)/2,z+(backOfWall+12)/2,stairStart+27.065,12-backOfWall,0xb79077,.078,paving)

  for(let i=0;i<3;i++){
   const y=.185+i*.155,front=13.42-i*.455
   for(const [x,w,start,end] of [[-31.655,9.19,12,front]]){
    B(x,y/2,z+(start+end)/2,w,y,end-start,0x747778)
    B(x,y-.024,z+end,w,.048,.052,0xafafaa)
    for(let seam=-w/2+1.2;seam<w/2;seam+=1.2)ground(x+seam,z+end-.21,.009,.39,0x514f4c,y+.004)
   }
  }
 }else{
 grid(u+s*1.88,h*.51,z+9,7.38,h-.94,5,f*3)
 for(let k=1;k<f;k++)B(u+s*1.88,k*3.75,z+9.22,7.57,.19,.53,con)
 B(s*24,h*.5+.45,z-2,4,h+.9,11,blue,0,pane)
 grid(s*24,h*.5+.45,z+3.6,4,h+.73,3,13)
 grid(s*21.92,h*.5+.45,z-2,11,h+.73,7,13,-s*pi/2)
 for(let t of [-1,1])B(s*36,h/2+1.68,z+6*t,1.15,h+3.36,1.3,white)
 B(s*36,h+3.2,z,1.15,.66,13.3,white);B(s*31,h+3.2,z+6,11,.66,1.25,white);B(s*26,h+1.34,z+6,1,3.58,1.25,white)
 sign(name,s*25.86,h-5.38,z+8.99,2.02,8.93,'#ffca62',0,true)
 B(s*24.25,h/2,z+8.91,.24,h,.23,white);grid(u,2,z+9.22,6.7,3.8,6,2,0,ink);B(u,4,z+10,9,.24,2.8,con)
 }
 if(s>0&&j===1){
  for(let level=1;level<f;level++)for(let k=0;k<7;k++){
   let u=x+(k-3)*65/8,y=level*3.75+.69
   B(u,y,z+7.36,.87,.64,.55,0xe5e0d6)
   E(u-.11,y,z+7.66,.23,.23,.039,0x647078)
   for(let r=-1;r<=1;r++)B(u,y+r*.135,z+7.702,.61,.025,.034,0xd8d1ca)
  }
 }
 if(s<0&&j<2){
  area=name
  let c=z-24.5
  ground(-109,c,27,7.36,0xc9bcaa,.046,paving)
  ground(-113,c,33,4.57,0xbc8769,.079,paving)
  for(let r of [-1,1])ground(-112,c+r*1.98,30,.14,0xe5caaa,.081)
  const wallZ=c+(j?-2.8:2.8)
  // The painted panels enclose the west side of a deep parking bay.
  // Leave the north and south ends open, with a separate through aisle under the bridge.
  B(-40.3,1.69,wallZ,.2,3.38,22,0x858582)
  block(-40.3,wallZ,.2,22)
  B(-43.36,1.46,wallZ,.16,2.92,18,0xbcb3a0)
  block(-43.36,wallZ,.16,18)
  ground(-41.84,wallZ,2.93,22.6,0x797771,.083,paving)
  for(const t of [-1,1]){
   const start=wallZ+t*11.3,end=c+t*17.5
   ground(-41.28,(start+end)/2,2.29,abs(end-start),0xb5a38b,.082,paving)
  }
  ground(-43.82,c,2.79,32.4,0xb19c86,.078,paving)
  for(let t of [-1,1]){
   B(-43.31,1.44,wallZ+t*9,.19,2.88,.19,0x596263)
   B(-41.86,2.84,wallZ+t*9,2.89,.16,.22,0x555956)
   B(-41.84,2.73,wallZ+t*9,1.25,.041,.15,0xffebcb,0,lit)
  }
  put(cube,basic,0x5484a8,-41.99,3.15,wallZ,3.84,.13,22.6,0,0,.145)
  for(let k=-54;k<=54;k++)put(cube,basic,0x96b5c4,-42,3.226,wallZ+k*.208,3.8,.034,.033,0,0,.145)
  B(-43.91,2.89,wallZ,.088,.14,22.6,0x577c91)
  B(-40.57,3.55,wallZ,.15,.13,22.6,0x3c627c)
  for(let side of [-1,1]){
   const v=wallZ+side*10.92
   B(-41.84,2.74,v,3.1,.22,.16,0x656466)
   B(-43.28,1.38,v,.19,2.76,.19,0x64696b)
   for(let k=0;k<2;k++)B(-41.85,.095,v-side*(1.41+k*2.4),2.68,.016,.042,white)
  }
  {
   const wallM=mat({map:texture(2048,288,(ctx,w,h)=>{
    // Segmented Shanxi skyline on painted vertical boards.
    for(let p=0;p<7;p++){
     ctx.save();ctx.translate(p*294,0);ctx.beginPath();ctx.rect(0,0,294,h);ctx.clip()
     let hue=['#50a6b9','#efb95b','#87b6ac','#4878aa','#e8b977','#58a6c3','#487f72'][p]
     ctx.fillStyle=hue;ctx.fillRect(0,0,294,h)
     ctx.fillStyle='#fee5a9';ctx.beginPath();ctx.arc(75+p%3*66,65,33,0,tau);ctx.fill()
     for(let i=0;i<3;i++){
      ctx.fillStyle=['#8fc7bd','#548f89','#275367'][i];ctx.beginPath();ctx.moveTo(0,h)
      for(let k=0;k<=294;k+=3)ctx.lineTo(k,127+i*42+sin(k*.04+2*i+p)*22+sin(k*.074+i*2)*11)
      ctx.lineTo(294,h);ctx.fill()
     }
     let count=[2,3,1,5,2,4,1][p]
     for(let i=0;i<count;i++){
      let ww=(p%2?190:250)-i*25,base=h-i*(count>3?41:62),top=base-(count>3?37:59),X=148
      ctx.fillStyle=p%3===0?'#92413b':'#bd5d38';ctx.fillRect(X-ww*.4,top,ww*.8,base-top)
      for(let k=-2;k<=2;k++){ctx.fillStyle='#492f2d';ctx.fillRect(X+k*ww*.144-ww*.05,top+11,ww*.1,base-top-13);ctx.fillStyle='#e7aa43';ctx.fillRect(X+k*ww*.144-ww*.053,top+5,3,base-top-5)}
      ctx.fillStyle=p%2?'#2b424b':'#314e40';ctx.beginPath();ctx.moveTo(X-ww/2,top-11);ctx.quadraticCurveTo(X-ww*.28,top,X,top-42);ctx.quadraticCurveTo(X+ww*.28,top,X+ww/2,top-11);ctx.lineTo(X+ww*.39,top+7);ctx.lineTo(X-ww*.39,top+7);ctx.fill()
      ctx.strokeStyle='#ddb04c';ctx.lineWidth=3;ctx.stroke()
     }
     ctx.fillStyle='#28363c';ctx.font='bold 28px KaiTi,serif';ctx.fillText(['晋祠','应县木塔','平遥','五台山','雁门关','双塔寺','绵山'][p],12,35)
     ctx.restore()
    }
    ctx.fillStyle='#1a2a324d';for(let x=0;x<w;x+=21)ctx.fillRect(x,0,2,h)
   })})
   panel(-43.455,1.48,wallZ,17.98,2.83,0xffffff,-pi/2,wallM)
  }
  for(let i of [-6.39,0,6.39])grid(-43.53,1.73,wallZ+i,1.38,.76,2,1,-pi/2,0x17202a)
 }

 for(let k=0;k<11;k++)for(let t of [-1,1]){let v=s*(44+k*7);if(s>0&&v<80&&((j===1&&t<0)||(j===2&&t>0)))continue;let ht=R(5.6,9.2);if(s<0&&k>=9||s>0&&j===2&&t<0)continue;trees.push([s<0&&k===8?-95:v,z+t*10.8,ht,k%4===0?1:0]);if(k%3===0){
   if(s<0&&k===0)hedge(-46,z+t*9.65,6,1.13,.68)
   else hedge(v,z+t*9.35,10,1.26)
  }}
 }
}
area='庭院'
for(let z of [-67.5,-116.5]){
 let x=-68
 ground(x,z,51,24.6,0xd4b69d,.042,paving)
 for(let i=0;i<8;i++)ground(-45-i*6.4,z,.34,24.6,0x9d6f5c,.049)
 if(z===-67.5){
  ring(x,z,8,.56,grey,.071)
  Y(x,.21,z,6.4,.45,con,new T.CylinderGeometry(1,1,1,48));Y(x,.44,z,6.17,.1,green)
  for(let i=0;i<9;i++)plant(x+4*cos(i*.7),z+4*sin(i*.7),1.35,0x638537,.45)
  for(let i=-5;i<=5;i++)block(x,z+i*1.13,2*sqrt(6.4**2-(i*1.13)**2),1.13)
  trees.push([x,z,10,1])
  for(let t of [-1,1]){hedge(x+t*17,z,14,6,.45);block(x+t*17,z,14,6);trees.push([x+t*17,z,9,0])}
 }else{
  for(let s of [-1,1]){
   let u=z+s*5.56
   B(x,.26,u,32.8,.49,4.58,0xb2a496)
   B(x,.51,u,33,.08,4.75,0x817b75)
   B(x,.58,u,32.36,.09,4.1,0x738342,0,grass)
   block(x,u,33,4.76)
   for(let j=-2;j<=2;j++){
    trees.push([x+j*6.55,u,7.6+cos(j),j%2?0:1])
    plant(x+j*6.55+1.63,u+s*.83,.87,0x56803f,.59)
    plant(x+j*6.55-1.56,u-s*.59,.63,0x83a037,.59)
   }
  }
 }
}
for(let blockIndex=0;blockIndex<teachingBlocks.length;blockIndex++)rebuildTeachingBlock(blockIndex)
function campusCorridor(x,z,length,westWallZ=null){
 const glazedAbove=westWallZ!==null
 ground(x,z,4.45,length,0xb5a38b,.086,paving)
 B(x,3.52,z,glazedAbove?5.74:4.68,.28,length,0xf2dfb7)
 if(!glazedAbove)B(x,3.7,z,4.78,.085,length+.1,0xa8a098)
 // The west entrances sit beyond the mural and blue wall. Keep the east bay aligned with the path.
 const bays=glazedAbove?7:6,span=(length-3.12)/bays
 for(let side of [-1,1]){
  let u=x+side*1.94
  B(u,3.28,z,.31,.29,length,0xe2c38b)
  for(let k=0;k<=bays;k++){
   const v=z+(k-bays/2)*span
   if(glazedAbove&&k===0)continue
   B(u,1.65,v,.27,3.3,.29,0xeccc92)
   B(u,.31,v,.31,.62,.32,0x928b7b)
   const westEntry=glazedAbove&&side<0&&abs(v+span/2-westWallZ)>11
   if(k<bays&&!westEntry&&(glazedAbove?k!==3:k!==2&&k!==5)){
    B(u,.52,v+span/2,.45,.097,span-.43,0xada894)
    for(let d of [.8,span-.88])B(u,.28,v+d,.35,.47,.14,0x817e73)
   }
  }
 }
 for(let k=0;k<bays;k++)B(x,3.36,z+(k+.5-bays/2)*span,.36,.045,1.3,0xffedc1,0,lit)
}
area='综合楼②至行政楼 · 连廊'
campusCorridor(34.2,-67.1,32.4)
area='综合楼'
const cyl64=new T.CylinderGeometry(1,1,1,80),tz=-205
const arcCenter=1.95,arcMin=-.728,arcMax=2.214,arcN=44,da=(arcMax-arcMin)/arcN
const wingDoors=[arcMin,arcMax].map((b,i)=>{
 const s=i?1:-1,yaw=s*pi/2-b
 const pos=(r,d)=>[arcCenter+r*sin(b)+s*d*cos(b),tz-r*cos(b)+s*d*sin(b)]
 const local=(x,z)=>[(x-arcCenter)*sin(b)-(z-tz)*cos(b),s*((x-arcCenter)*cos(b)+(z-tz)*sin(b))]
 const bay=47.45
 const box=(r,y,d,w,h,l,color,material=basic)=>{
  const [x,z]=pos(r,d)
  B(x,y,z,w,h,l,color,yaw,material)
 }
 const frames=0x495763,stone=0xaaa9a7
 const [x,z]=pos(44.85,0)
 box(44.85,10.6,0,21.4,21.2,3,0xb8b7b4)
 block(x,z,21.4,3,yaw)
 box(44.85,.16,1.52,21.4,.32,.11,stone)
 // One stack of casements at the outside edge. The inner pier carries the name.
 for(let j=0;j<5;j++){
  const y=2.37+3.94*j
  box(53,y,1.55,2.09,2.58,.13,frames)
  box(53,y,1.63,1.94,2.41,.08,0x3f7292,pane)
  box(53,y+.39,1.69,2,.05,.06,con)
  box(53,y-.42,1.69,.05,1.59,.06,con)
  box(53,y-1.29,1.65,2.18,.09,.33,con)
 }
 const [sx,sz]=pos(i?37:39.25,1.61)
 sign(i?'综合楼①':'图书馆',sx,i?13.2:5.1,sz,i?2.22:5.4,i?11.8:1.66,'#ffcf62',yaw,!!i)
 // Wrap the glazed stairwell around both returns, above a recessed double door.
 box(bay,11.38,2.94,4.26,16.16,.13,0x39779d,pane)
 for(let j=-2;j<=2;j++)box(bay+j*1.06,11.38,3.02,.046,16.2,.06,frames)
 for(const t of [-1,1]){
  box(bay+t*2.08,9.8,2.2,.11,19.32,1.44,0x2e536d,pane)
  box(bay+t*2.15,9.8,2.22,.04,19.32,.054,frames)
  box(bay+t*1.8,1.78,2.67,.5,2.94,.59,stone)
 }
 for(let j=0;j<=16;j++){
  const y=3.3+1.01*j
  box(bay,y,3.03,4.3,.045,.055,frames)
  for(const t of [-1,1])box(bay+t*2.15,y,2.24,.04,.045,1.54,frames)
  if(j%4===2)box(bay,y+.225,3.048,2.08,.4,.06,0x214461,pane)
 }
 box(bay,19.53,2.26,4.36,.11,1.6,stone)
 box(bay,3.25,2.76,4.7,.14,2.76,frames)
 box(bay,3.17,3.62,2.5,.045,.13,0xffedca,lit)
 box(bay,1.76,2.38,3.14,2.87,.16,0x183c50,pane)
 const [dx,dz]=pos(bay,2.38)
 block(dx,dz,4.26,.18,yaw)
 for(let j=-2;j<=2;j++)box(bay+j*.775,1.76,2.49,.056,2.87,.065,0x9babb1)
 for(const y of [.36,2.6,3.1])box(bay,y,2.5,3.14,.068,.09,con)
 for(const t of [-1,1])box(bay+t*.13,1.49,2.58,.045,.78,.072,0xd7c9a1)
 box(bay,.16,2.5,4.85,.32,1.98,con)
 box(bay,.082,3.72,4.85,.164,.46,stone)
 // The landing leads into the paved sidewalk around the curved wing.
 const [px,pz]=pos(bay,6.42),[tx,tz0]=pos(53.23,7.45)
 ground(px,pz,4.85,4.94,0xb5aba1,.092,paving,yaw)
 ground(tx,tz0,6.72,2.88,0xb5aba1,.091,paving,yaw)

 // Tall inner return and open rooftop beams.
 const [gx,gz]=pos(34.05,-.06)
 grid(gx,10.42,gz,2.61,20.26,3,16,pi-b,0x2e536a)
 for(const d of [-1.3,-6.1]){
  box(37,21.61,d,5.65,.29,.32,con)
  for(const q of [34.38,39.62])box(q,20.96,d,.3,1.2,.31,con)
 }
 for(let j=0;j<8;j++)box(34.4+j*.74,21.74,-3.7,.22,.2,5,con)
 return {local,bay}
})
// Extend the library paving under both road edges and the round plaza lip.
const libraryApron=[]
for(let k=0;k<=24;k++){
 const a=arcMin+.04-.67*k/24
 libraryApron.push([arcCenter+60.2*sin(a),tz-60.2*cos(a)])
}
libraryApron.push([-56.5,-216.7],[-54,-213.9],[-41,-213.5],[-40,-209],[-35,-209],[-29,-214],[-18,-229])
const libraryShape=new T.Shape(libraryApron.map(([x,z])=>new T.Vector2(x,-z)))
put(new T.ShapeGeometry(libraryShape),paving,0xb5aba1,0,.086,0,1,1,1,0,-pi/2)
// SE 综合楼① forecourt paving (eliminates abrupt triangular grass wedge and inner curve grass gap).
const eastApron=[]
for(let k=0;k<=24;k++){
 const a=arcMax-.04+.67*k/24
 eastApron.push([arcCenter+60.2*sin(a),tz-60.2*cos(a)])
}
eastApron.push([58,-170],[48,-156],[20,-156],[12,-176],[24,-186])
const eastShape=new T.Shape(eastApron.map(([x,z])=>new T.Vector2(x,-z)))
put(new T.ShapeGeometry(eastShape),paving,0xb5aba1,0,.086,0,1,1,1,0,-pi/2)
// Wedge filler between west curved brick road and auditorium circular plaza (Image 4).
const westWedge=new T.Shape([[-24,-169],[-37,-170],[-46,-177],[-40,-188],[-26,-184]].map(([x,z])=>new T.Vector2(x,-z)))
put(new T.ShapeGeometry(westWedge),paving,0xc9bfb4,0,.084,0,1,1,1,0,-pi/2)
function libraryForecourt(x,z){
 return (x>=-59&&x<=-18&&z>=-252&&z<=-209&&enclosed(x,z,libraryApron))||
  (x>=12&&x<=62&&z>=-252&&z<=-156&&enclosed(x,z,eastApron))||
  (x>=-47&&x<=-23&&z>=-189&&z<=-168&&enclosed(x,z,[[-24,-169],[-37,-170],[-46,-177],[-40,-188],[-26,-184]]))
}
function wingApproach(x,z){
 if(libraryForecourt(x,z))return true
 return wingDoors.some(({local,bay})=>{
  const [r,d]=local(x,z)
  return (abs(r-bay)<2.65&&d>=1.4&&d<9.12)||(r>=bay&&r<56.8&&d>5.8&&d<9.12)
 })
}
for(let i=0;i<arcN;i++){
 let a=arcMin+(i+.5)*da,r=44.85,x=arcCenter+r*sin(a),z=tz-r*cos(a),w=r*da
 B(x,10,z,w+.72,20,20.8,0xa29f98,-a);block(x,z,w+.63,20.8,-a)
 B(x,20.1,z,w+.72,.26,20.8,roof,-a)
 for(let side of [-1,1]){
  let v=r+side*10.52
  B(arcCenter+v*sin(a),20.29,tz-v*cos(a),v*da+.04,.6,.36,con,-a)
  for(let j=0;j<5;j++){
   let y=j*3.85+2.25
   B(arcCenter+v*sin(a),y,tz-v*cos(a),v*da,1.86,.32,blue,-a,pane)
   for(let k of [-1,0,1])B(arcCenter+(v+side*.2)*sin(a)+k*v*da/3*cos(a),y,tz-(v+side*.2)*cos(a)+k*v*da/3*sin(a),.075,1.86,.06,con,-a)
   for(let k of [-1,1])B(arcCenter+(v+side*.2)*sin(a),y+k*.32,tz-(v+side*.2)*cos(a),v*da,.07,.11,con,-a)
  }
 }
 if([4,5,6,13,14,15,27,28,29,39,40,41].includes(i)){
  for(let k=-1;k<=1;k++){
   let b=a+k*da/3
   B(arcCenter+r*sin(b),20.48,tz-r*cos(b),.68,.42,17.9,0xbec2c0,-b)
   B(arcCenter+r*sin(b),20.7,tz-r*cos(b),.47,.052,16.5,0x506371,-b,pane)
  }
 }
}
area='综合楼北门'
{
 const a=.59
 const pos=(u,r)=>[arcCenter+r*sin(a)+u*cos(a),tz-r*cos(a)+u*sin(a)]
 const box=(u,h,r,w,H,d,col)=>{let [x,z]=pos(u,r);B(x,h,z,w,H,d,col,-a)}
 let [x,z]=pos(0,56.07)
 grid(...[pos(0,56.65)[0],1.89,pos(0,56.65)[1]],5.8,3.75,4,2,pi-a,0x142736)
 grid(x,7.2,z,12.6,14,9,7,pi-a,0x477286)
 box(0,4.06,57.2,13,.26,3,0x454950)
 for(let t of [-1,1]){
  box(t*3,1.88,56.52,.32,3.76,.67,white)
  box(t*6.3,7,56.1,.45,14,.71,grey)
 }
 for(let i=0;i<4;i++){
  const [u,v]=pos(0,56.66-.1*i)
  trim(u,.06+.12*i,v,13,.12,1.68-.2*i,con,-a)
 }
 for(let t of [-1,1]){
  for(let h of [.59,3.72]){
   const [u,v]=pos(t*3,56.54)
   trim(u,h,v,.58,.19,.91,0xbab8b0,-a)
  }
  box(t*.15,1.66,56.89,.052,.98,.065,0xc6ad7a)
  for(let k=0;k<5;k++)box(t*4.76,3.22+k*.113,56.56,2.68,.05,.3,0x667378)
 }
 let [u,v]=pos(0,58.76)
 sign('综合楼',u,4.08,v,3,.44,'#eddaaf',pi-a,false,'#43464a')
}

area='礼堂 · 剧场'
const hallRadius=25.2, hallPlaza=hallRadius+12.6, drum=hallRadius-2, hallRoof=drum+.24
Y(0,.046,tz,hallPlaza,.046,0xd8c9b7,cyl64)
const statueFront=tz+hallRadius-15.85+22.15+.157
// Outer circular road paving rings (Image 6: paved rings outside, lawn hugging auditorium inside).
for(let r of [hallRadius+4.9,hallRadius+6.3,hallRadius+7.8])ring(0,tz,r,.34,0x6d7276,.098,0,tau,160)
// Two symmetric curved inner lawn crescents hugging left & right flanks of the auditorium.
for(const [a0,a1] of [[-2.35,-1.24],[.58,2.35]]){
 const lawnArc=new T.RingGeometry(hallRadius+.12,hallRadius+3.35,40,1,pi/2-a1,a1-a0)
 put(lawnArc,campusLawn,0x496832,0,.118,tz,1,1,1,0,-pi/2)
 ring(0,tz,hallRadius+3.42,.18,0xc7bfb2,.125,a0,a1,40)
 for(let k=0;k<7;k++){
  const a=a0+(a1-a0)*(k+.5)/7
  const sr=hallRadius+1.75
  E(sr*sin(a),.58,tz+sr*cos(a),.78,.55,.78,k%2?0x3a6429:0x4b7433)
 }
}
const auditoriumTile=texture(512,256,g=>{
 for(let j=0;j<8;j++)for(let i=-1;i<8;i++){
  const x=i*64+(j%2)*32,y=j*32
  g.fillStyle='#72767a';g.fillRect(x,y,64,32)
  g.fillStyle=['#8e9294','#8a8e91','#929698'][(i+1+j*j)%3];g.fillRect(x+1,y+1,62,30)
 }
})
auditoriumTile.repeat.set(65,10)
const hallMasonry=mat({map:auditoriumTile,roughness:.84,envMapIntensity:.28})
Y(0,6.3,tz,hallRadius,12.6,0xffffff,cyl64,hallMasonry);Y(0,12.64,tz,hallRadius+.39,.48,0x4e545c,cyl64);Y(0,14,tz,drum,2.52,0xebe6da,cyl64,hallMasonry);Y(0,15.33,tz,hallRoof,.24,0x2b7fe0,cyl64)

const jxMaps=[]
const jxDeferred=[]
let jxDeferredStarted=false
function runJxDeferred(){
 if(jxDeferredStarted)return;jxDeferredStarted=true
 for(const fn of jxDeferred)try{fn()}catch(e){}
}
function jxPhoto(data,defer=false){
 const src=/^(?:data:|https?:\/\/|\/assets\/)/.test(data)?data:'data:image/jpeg;base64,'+data
 const c=document.createElement('canvas');c.width=2;c.height=2
 let tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 const m=mat({map:tex})
 const load=()=>{
  const loader=new T.TextureLoader().load(src,()=>{dirty=true},undefined,()=>{})
  loader.colorSpace=T.SRGBColorSpace;loader.anisotropy=8
  m.map=loader;m.needsUpdate=true;tex.dispose()
 }
 if(defer){
  jxDeferred.push(load)
 }else{
  jxMaps.push(new Promise(resolve=>{
   tex=new T.TextureLoader().load(src,()=>{dirty=true;resolve()},undefined,()=>resolve())
   tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
   m.map=tex
  }))
 }
 return m
}
// 拟录取名单隐私模糊贴图：加载后在离屏 Canvas 上对指定区域（默认全图）做下采样马赛克 + 高斯模糊，避免显示真实姓名与成绩信息
function blurredPhoto(data,boxes=null,blurPx=18,defer=false){
 const src=/^(?:data:|https?:\/\/|\/assets\/)/.test(data)?data:'data:image/jpeg;base64,'+data
 const c=document.createElement('canvas');c.width=1024;c.height=576
 const g=c.getContext('2d');g.fillStyle='#243b35';g.fillRect(0,0,c.width,c.height)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 const start=resolve=>{
  const img=new Image()
  img.onload=()=>{
   const w=Math.min(1280,img.naturalWidth||1024),h=Math.round(w*(img.naturalHeight||576)/(img.naturalWidth||1024))
   c.width=w;c.height=h
   const ctx=c.getContext('2d')
   ctx.drawImage(img,0,0,w,h)
   const regions=boxes||[[0,0,1,1]]
   const tmp=document.createElement('canvas')
   for(const [rx,ry,rw,rh] of regions){
    const x=Math.floor(rx*w),y=Math.floor(ry*h),bw=Math.ceil(rw*w),bh=Math.ceil(rh*h)
    const sw=Math.max(8,Math.round(bw/20)),sh=Math.max(6,Math.round(bh/20))
    tmp.width=sw;tmp.height=sh
    const tg=tmp.getContext('2d')
    tg.imageSmoothingEnabled=true
    tg.drawImage(img,x*(img.naturalWidth/w),y*(img.naturalHeight/h),bw*(img.naturalWidth/w),bh*(img.naturalHeight/h),0,0,sw,sh)
    ctx.save()
    ctx.beginPath();ctx.rect(x,y,bw,bh);ctx.clip()
    ctx.filter=`blur(${blurPx}px)`
    ctx.drawImage(tmp,x-blurPx,y-blurPx,bw+blurPx*2,bh+blurPx*2)
    ctx.restore()
   }
   tex.needsUpdate=true;dirty=true;if(resolve)resolve()
  }
  img.onerror=()=>{if(resolve)resolve()}
  img.src=src
 }
 if(defer)jxDeferred.push(()=>start(null))
 else jxMaps.push(new Promise(resolve=>start(resolve)))
 return mat({map:tex,roughness:.9})
}
// 647班实物的局部纹理坐标，按照片左上角归一化
function artifact(m,x,y,z,w,h,a,uv,flat=false,ribs=0,mask=0){
 const g=new T.PlaneGeometry(w,h,80,16),{position:p,uv:t}=g.attributes
 for(let i=0;i<t.count;i++){
  const u=t.getX(i),v=1-t.getY(i)
  t.setXY(i,(1-v)*(uv[0]+u*(uv[2]-uv[0]))+v*(uv[4]+u*(uv[6]-uv[4])),1-uv[1]-v*(uv[3]-uv[1]))
  if(ribs)p.setZ(i,.018*cos(u*tau*ribs))
 }
 if(mask){
  m=m.clone()
  m.customProgramCacheKey=()=> '647mask'+mask
  m.onBeforeCompile=shader=>{
   const test=mask===1?'abs(local647.x)+abs(local647.y)>1.0':'dot(local647,local647)>1.0'
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec2 local647=(vMapUv-vec2(${(uv[0]+uv[2])/2},${1-(uv[1]+uv[3])/2}))/vec2(${(uv[2]-uv[0])/2},${(uv[3]-uv[1])/2});
   if(${test})discard;`)
  }
 }
 g.computeVertexNormals()
 put(g,m,0xffffff,x,y,z,1,1,1,a,flat?-pi/2:0)
}
function crop647(l,t,r,b){return [l,t,r,b,l,t,r,b]}
// 校园围栏内侧的彩钢画板
{
 const x=-269.73,z=-15
 B(x,1.48,z,.11,2.48,1.88,0x178fc2)
 artifact(jxPhoto('ATLAS_ref4e61'),x+.077,1.48,z,1.87,2.47,pi/2,crop647(.005,.15,.994,.743),false,10)
 B(x,.15,z,.36,.3,2.04,0x99958b)
 B(x,2.77,z,.54,.084,2.02,0xbfbfb4)
 for(let k=-1;k<=1;k++)B(x+.12,2.721,z+k*.81,.33,.045,.031,0x776f68)
 block(x,z,.35,1.91,0)
}


blocks.push({x:0,z:tz,w:hallRadius+.03,d:hallRadius+.03,c:1,s:0,round:true})
for(let y of [2.6,5.9,9.4,11.86])Y(0,y,tz,hallRadius+.024,.185,0x72767a,cyl64)

for(let i=-Math.floor(hallRoof/.42);i<=Math.floor(hallRoof/.42);i++){let x=i*.42;B(x,15.47,tz,.044,.081,2*sqrt(hallRoof**2-x*x),0x539ef5)}
// Curved glass curtain wall shifted west/southwest of Confucius matching aerial reference (Image 2).
{
 const cwSegs=12,aMin=-1.18,aMax=-.30,daCw=(aMax-aMin)/cwSegs,aMid=(aMin+aMax)/2
 const rBox=(a,r,y,offT,w,h,d,col,m=basic)=>B(r*sin(a)+offT*cos(a),y,tz+r*cos(a)-offT*sin(a),w,h,d,col,a,m)
 for(let i=0;i<cwSegs;i++){
  const a=aMin+(i+.5)*daCw
  rBox(a,hallRadius+.05,5.625,0,(hallRadius+.05)*daCw+.08,10.8,.08,0x24383a)
  rBox(a,hallRadius+.11,5.625,0,(hallRadius+.11)*daCw*.96,10.65,.06,0x6f9ea0,pane)
  if(i>0 && i!==4 && i!==8){
   const ma=aMin+i*daCw
   rBox(ma,hallRadius+.17,5.625,0,.10,11.0,.15,0xd7dedc)
  }
 }
 // End piers at aMin/aMax and 2 prominent white vertical structural columns at 1/3 and 2/3 bays.
 for(const ea of [aMin,aMax])rBox(ea,hallRadius+.20,5.58,0,.42,11.05,.42,0xe1e3df)
 for(const idx of [4,8])rBox(aMin+idx*daCw,hallRadius+.26,5.58,0,.56,11.05,.52,0xe6e8e4)
 // Horizontal floor-slab spandrel bands.
 for(const [ty,th,td] of [[.25,.22,.20],[3.75,.24,.20],[7.45,.24,.20],[11.0,.24,.22]]){
  for(let i=0;i<cwSegs;i++){
   const a=aMin+(i+.5)*daCw
   rBox(a,hallRadius+.16,ty,0,(hallRadius+.16)*daCw+.08,th,td,0xd7dedc)
  }
 }
 // Ground-floor recessed entrance & glazed double doors centered at aMid.
 rBox(aMid,hallRadius+.24,1.71,0,3.12,3.18,.10,0x121b1e)
 rBox(aMid,hallRadius+.25,3.26,0,3.38,.14,.22,0xd7dedc)
 rBox(aMid,hallRadius+.27,2.48,0,3.14,.09,.18,0xd7dedc)
 for(const s of [-1,1])rBox(aMid,hallRadius+.25,1.72,s*1.62,.14,3.20,.22,0xd7dedc)
 // Transom glass above doors and side-lite glazing.
 rBox(aMid,hallRadius+.29,2.86,0,3.06,.66,.05,0x5b8a8e,pane)
 for(const s of [-1,1])rBox(aMid,hallRadius+.29,1.41,s*1.35,.38,2.06,.05,0x5b8a8e,pane)
 // Glazed double door leaves, thin silver frames, and vertical door handles.
 rBox(aMid,hallRadius+.285,1.42,0,.04,2.08,.06,0x10181a)
 for(const s of [-1,1]){
  rBox(aMid,hallRadius+.29,1.41,s*.58,1.06,2.04,.05,0x5b8a8e,pane)
  for(const st of [.04,1.12])rBox(aMid,hallRadius+.30,1.42,s*st,.06,2.08,.08,0xd7dedc)
  for(const ry of [.42,2.42])rBox(aMid,hallRadius+.30,ry,s*.58,1.14,.06,.08,0xd7dedc)
  rBox(aMid,hallRadius+.36,1.32,s*.14,.035,.62,.04,0xe2e6e4)
  for(const hy of [1.06,1.58])rBox(aMid,hallRadius+.33,hy,s*.14,.03,.03,.06,0xe2e6e4)
 }
 // Glass entrance canopy protruding radially outward from the center bay at aMid.
 rBox(aMid,hallRadius+1.55,3.45,0,6.26,.09,2.58,0x86b2b6,pane)
 rBox(aMid,hallRadius+2.88,3.45,0,6.44,.16,.14,0xd7dedc)
 rBox(aMid,hallRadius+0.24,3.45,0,6.44,.16,.14,0xd7dedc)
 for(const s of [-1,1]){
  rBox(aMid,hallRadius+1.55,3.45,s*3.15,.14,.16,2.74,0xd7dedc)
  rBox(aMid,hallRadius+1.55,3.40,s*1.12,.08,.10,2.58,0xcfd6d4)
  // Outer corner slim vertical steel support posts down to plaza level.
  const pr=hallRadius+2.76,po=s*3.02
  Y(pr*sin(aMid)+po*cos(aMid),1.74,tz+pr*cos(aMid)-po*sin(aMid),.065,3.36,0xcfd6d4)
  rBox(aMid,pr,.09,po,.22,.08,.22,0x8f9694)
 }
 // Three wide tangent stone entrance steps leading up from plaza level beneath the canopy.
 for(const [cr,d,w,h,col,nr] of [
  [hallRadius+.575,1.65,6.6,.33,0xd2c7b7,hallRadius+1.40],
  [hallRadius+1.10,1.40,7.0,.22,0xcbc0b0,hallRadius+1.80],
  [hallRadius+1.30,1.80,7.4,.11,0xc4b9a9,hallRadius+2.20]
 ]){
  rBox(aMid,cr,.05+h/2,0,w,h,d,col)
  rBox(aMid,nr,.05+h-.01,0,w+.02,.028,.06,0xe0d6c6)
 }
}
for(let i=0;i<5;i++){
 let a=.58+i*.14;B(hallRadius*sin(a),6,tz+hallRadius*cos(a),.95,8.5,.22,0x283947,a,pane)
}
for(let i=0;i<4;i++){
 let a=-1.30-i*.14;B(hallRadius*sin(a),6,tz+hallRadius*cos(a),.95,8.5,.22,0x283947,a,pane)
}
block(0,tz+hallRadius,13,3)

// A separate octagonal garden figure uses the same casting method but no inscribed name.
function jxStoneFigure(x,y,z,a,scale,bronze,scholar){
 const c=cos(a),s=sin(a),origin=(u,v,w)=>[x+scale*(u*c+w*s),y+scale*v,z+scale*(w*c-u*s)]
 const trim=scholar?0x4a514b:0x9c9d97
 const orb=(u,v,w,r,h,d,col)=>put(ball,basic,col,...origin(u,v,w),scale*r,scale*h,scale*d,a)
 const rod=(A,B,r,col)=>line(origin(...A),origin(...B),r*scale,col)
 const form=(arr,finish=bronze)=>jxCasting(arr.map(([u,v,w,r,d])=>[...origin(u,v,w),r*scale,d*scale,a]),finish,24,basic,.036)

 if(scholar){
  const relief=(points,r,col=bronze)=>tube(points.map(q=>origin(...q)),r*scale,col)
  const shade=0x45585c,edge=0x788989
  form([[0,0,0,.86,.51],[0,.095,0,.74,.5],[0,.29,0,.642,.47],[0,1.1,0,.527,.414],[0,1.96,0,.43,.34],[0,2.57,-.036,.59,.35],[0,2.78,-.06,.48,.31],[0,2.88,-.023,.22,.21]])
  form([[0,1.9,0,.453,.369],[0,2.04,0,.461,.363]],shade)
  form([[0,.54,.467,.014,.018],[0,.69,.443,.085,.035],[0,1.94,.36,.083,.027]])
  orb(0,3.135,.02,.218,.303,.229,bronze)
  orb(0,3.274,-.047,.225,.196,.224,shade)
  orb(0,3.467,-.064,.13,.066,.129,bronze)
  orb(0,3.43,-.054,.15,.022,.152,shade)
  orb(0,3.14,.244,.041,.077,.043,bronze)
  orb(0,3.09,.258,.058,.03,.052,edge)
  form([[0,2.462,.499,.036,.03],[0,2.67,.401,.163,.086],[0,2.92,.256,.169,.097],[0,3.025,.182,.155,.085]],shade)
  relief([[-.076,2.983,.309],[0,2.995,.32],[.076,2.983,.309]],.009,0x233638)
  for(let t of [-1,1]){
   const fold=(arr,r,col)=>relief(arr.map(([u,v,w])=>[u*t,v,w]),r,col)
   orb(.337*t,.112,.386,.141,.136,.218,shade)
   orb(t*.217,3.123,0,.036,.086,.039,bronze)
   fold([[.022,3.191,.248],[.085,3.22,.232],[.161,3.186,.181]],.019,shade)
   fold([[.048,3.148,.247],[.093,3.16,.234],[.143,3.149,.198]],.011,0x2c3c3f)
   fold([[.013,3.05,.281],[.091,3.038,.274],[.154,2.943,.232]],.024,shade)
   for(let i=0;i<4;i++)fold([[.024+i*.032,2.934,.351-i*.009],[.024+i*.034,2.7,.469-i*.008],[.014+i*.017,2.542,.508]],.009,bronze)
   for(let i=0;i<3;i++)fold([[.19+i*.09,1.85,.32-i*.043],[.26+i*.095,.45,.431-i*.06],[.47+i*.108,.043,.418-i*.101]],.02,edge)
   form([[t*.408,.85,.327,.063,.089],[t*.411,.921,.33,.18,.223],[t*.414,1.089,.33,.293,.295],[t*.406,1.51,.279,.271,.323],[t*.38,2.116,.261,.287,.394],[t*.361,2.379,.284,.312,.374],[t*.399,2.546,.164,.22,.295],[t*.43,2.734,.007,.132,.144]])
   for(let i=0;i<3;i++){
    let u=.144+i*.065
    fold([[u,2.48-i*.055,.624],[u+.034,1.84,.648-i*.017],[u+.089,1.31+i*.093,.61],[.421,1+i*.114,.552+i*.028],[.574,1.121+i*.116,.553],[.637,1.528+i*.08,.447]],.023,i?bronze:edge)
   }
   rod([t*.348,2.354,.487],[t*.131,2.507,.622],.103,bronze)
   orb(t*.097,2.544,.65,.122,.119,.083,bronze)
   for(let i=0;i<4;i++)fold([[.144,2.496+i*.036,.686+t*.042],[.058,2.544+i*.036,.716+t*.042],[-.069,2.614+i*.033,.704+t*.042]],.022,edge)
  }
  return
 }
 form([[0,.04,0,.68,.57],[0,.29,0,.63,.5],[0,1.79,0,.47,.38],[0,2.18,0,.57,.41],[0,2.68,-.06,.67,.35],[0,2.86,-.07,.41,.27],[0,2.94,-.05,.22,.22]])
 for(let t of [-1,1]){
  orb(.27*t,.079,.34,.18,.111,.34,trim)
  form([[t*.47,1.26,.32,.084,.11],[t*.5,1.42,.33,.27,.29],[t*.52,1.68,.33,.31,.44],[t*.53,2.19,.28,.31,.46],[t*.42,2.55,.25,.34,.47],[t*.47,2.72,.04,.22,.24]])
  rod([t*.32,2.84,.135],[-t*.09,2.39,.46],.066,trim)
  rod([t*.55,2.26,.57],[t*.14,2.51,.67],.196,bronze)
  orb(t*.162,2.54,.675,.124,.137,.172,trim)
  orb(t*.064,2.61,.7,.14,.094,.128,bronze)
  orb(t*.267,3.153,.032,.061,.098,.05,bronze)
  rod([t*.038,3.21,.313],[t*.17,3.23,.253],.024,trim)
  orb(t*.108,3.178,.282,.042,.017,.024,trim)
 }
 orb(0,3.166,.018,.283,.356,.31,bronze)
 orb(0,3.125,.304,.051,.099,.065,bronze)
 orb(0,3.338,-.046,.314,.23,.327,trim)


}
{
 area='礼堂 · 孔子像与刻墙'
 // Front centre of the auditorium, clear of the original entrance steps.
 let a=0,rv=(u,r)=>[u,tz+hallRadius-15.85+r]
 let pl=(u,v,r,w,h,d,color)=>{let [x,z]=rv(u,r);B(x,v,z,w,h,d,color,a)}
 let letter=(text,u,v,r,w,h,color)=>{let [x,z]=rv(u,r);sign(text,x,v,z,w,h,color,a)}

 for(let i=0;i<11;i++){
  let r=22.15-i*.295,h=.095*(i+1)
  pl(0,h/2,r,11.8,h,.301,0xcbbfb1);pl(0,h,r+.01,11.82,.023,.313,0xdbcfc0)
 }
 pl(0,.52,18.02,11.75,1.05,2.96,0xc6b8a4)
 for(let t of [-1,1]){
  const px=t*5.88
  for(let i=0;i<11;i++)pl(px,.235+i*.0475,22.15-i*.295,.29,.47+i*.095,.301,0xc9b8a4)
  put(cube,basic,0xe0d0bc,...[px,.973,rv(px,20.68)[1]],.36,.14,3.45,0,.311)
  pl(px,1.216,17.94,.32,.43,2.99,0xd7c6b3)
  for(let [u,r,h,rad] of [[px,22.19,.96,.202],[4.69*t,17.05,3.87,.17]]){
   let [x,z]=rv(u,r)
   Y(x,h/2,z,rad,h,0xcfbda9)
   for(let v of [h-.05,h-.23,h-.35,.21])Y(x,v,z,rad+.03,.075,0xd9c6ac)
  }
 }
 pl(0,2.4,17.05,9.36,2.52,.33,0xcebdab)
 for(let h of [1.27,3.52])pl(0,h,17.05,9.38,.24,.41,0xd2bfad)
 for(let i=-4;i<=4;i++)pl(i*1.01,1.178,17.18,.27,.28,.46,0xb49f87)
 panel(-2.668,2.38,rv(0,17.23)[1],3.54,1.82,0xffffff,0,jxPhoto('ATLAS_wall0'))
 panel(2.34,2.38,rv(0,17.23)[1],4.25,1.82,0xffffff,0,jxPhoto('ATLAS_wall1'))
 sign('弟子规',-.701,2.55,rv(0,17.234)[1],.21,.69,'#3d332f',0,true)
 pl(0,1.09,19.59,3.02,.56,2.31,0x222225);pl(0,1.43,19.45,2.05,.2,1.71,0x1c2023)
 pl(0,1.985,19.45,2.34,1,1.8,0x26252a);pl(0,2.57,19.45,1.88,.18,1.58,0x586566)
 letter('孔   子',0,2.15,20.364,1.17,.35,'#eac06a')
 letter('公元前551年 ～ 公元前479年',0,1.73,20.364,1.55,.128,'#eac06a')
 letter('介休市佛教协会 赠',0,1.138,20.756,1.81,.206,'#eac06a')
 letter('2010年9月',.9,.945,20.756,.45,.09,'#eac06a')
 let [x,z]=rv(0,19.45)
 jxStoneFigure(x,2.66,z,a,.94,0x627579,true)

 block(0,rv(0,19.59)[1],3.02,2.31)
 for(let i=0;i<36;i++){
  let u=tau*i/36
  if(cos(u)>.88)continue
  B((hallRadius+.02)*sin(u),11.46,tz+(hallRadius+.02)*cos(u),.55,.36,.086,0x414549,u)
 }
}

// Campus guide: top is north, local +Z points south
const northStart=zoneStart()
area='北区 · 路网'
road(-37,-296,7,80)
road(-34,-290,192,6)
ground(50.25,-290.5,16.5,68,0xcac5bb,.068,paving)


for(let z of [-290])for(let x=-119;x<45;x+=7.2){
 if(abs(x+37)<6||abs(x+80)<5||abs(x-6)<5||x>40)continue
 trees.push([x,z+5.4,R(6,10),x<-60&&z===-244?1:0])
 if(z<-250)trees.push([x,z-5.7,R(5.5,9),0])
}
for(let z=-327;z<-248;z+=6.25){
 if([-244,-290,-299,-223].some(k=>abs(k-z)<6))continue
 for(let x of [-42.4,-31.8,56.3])if(x!==56.3?z<-229:abs(z+260)>9&&abs(z+194)>12)trees.push([x,z,R(7.4,11.5),0])
}
for(let z of [-244,-290])for(let j=0;j<9;j++)if(j!==2&&j!==6){if(!onRoad(-117+19*j,z-4.3-88,.67))lamp(-117+19*j,z-4.3)}
for(let z=-332;z<-159;z+=18)if(abs(z+260)>7&&abs(z+189)>8&&abs(z+290.5)>5&&abs(z+169)>3)lamp(67.55,z===-224?-218:z)
for(let j=0;j<2;j++)for(let i=0;i<2;i++){
 let x=i?6:-80,z=-267-47*j
 area=(i?'男生':'女生')+'公寓'+(j+1)+'号楼'
 ground(x,z,77,33,0xcab9a4,.031,paving)
 building(x,z,72,16,6,0xe1e3df,18,true)
 for(let s of [-1,1]){
 B(x,6.22,z+s*8,72,12.44,.04,0x8eb1ce)
 B(x+s*36,6.2,z,.04,12.4,16,0x97b9d4)
 for(let u of [-24,0,24]){
 let xx=x+u
 B(xx,11.7,z+s*8.45,3.8,23.4,1.15,white)
 grid(xx,11.7,z+s*9.09,2.91,23.2,3,18,s<0?pi:0,0x244358)
 for(let k of [-1,1]){
 B(xx+k*4,9.79,z+s*8.12,.54,19.58,.47,0x6988a5)
 for(let f=1;f<5;f++)B(xx+k*4,3.75*f+.22,z+s*8.33,3.29,1.31,.3,white)
 }
 if(s>0){B(xx,24.54,z,3.84,2.93,17.89,white);B(xx,26.08,z,4.06,.18,18.1,con);B(xx,24.62,z+9.01,3,2.69,.1,0x29485a,0,pane)}
 }
 for(let t of [-1,1]){hedge(x+17*t,z+s*10.2,26,1.45,.61);for(let k=0;k<5;k++)plant(x+t*(5+5.8*k),z+s*11.5,.69)}
 }
 const side=i?1:-1,face=side*pi/2,wall=x+side*36













 for(let j=1;j<6;j++)grid(wall+.24*side,2.1+j*3.75,z,3.16,2.9,3,2,face,0x345569)
 block(x,z,72,18.6)
}
// Paired dormitories share a single entrance facing the outer avenue.
for(const side of [-1,1]){
 const wall=side<0?-116:42,z=-290.5,a=side*pi/2
 area=side<0?'女生公寓门厅':'男生公寓门厅'
 const box=(u,y,v,w,h,d,c)=>B(wall+side*v,y,z-side*u,w,h,d,c,a)
 box(0,2,-3.5,12,4,7,0xd2d5d3)
 box(0,4,-3.2,12.5,.23,7.55,white)
 box(0,4.14,-3.2,12,.06,7,0x737f8c)
 for(let u of [-5.9,5.9])box(u,4.27,-3.2,.16,.22,7.2,white)
 for(let v of [-6.72,.32])box(0,4.27,v,12,.22,.14,white)
 box(0,3.21,.69,5.45,.095,1.35,0x3e5159)
 if(side<0)ground(wall+side*4,z,8,24,0xb77963,.079,paving)
 grid(wall+side*.14,1.6,z,4.4,3.2,4,2,a,0x193244)
 sign(side<0?'女生公寓':'男生公寓',wall+side*.09,3.59,z,4.95,.69,'#a07836',a)
 for(let t of [-1,1]){
  grid(wall+side*.12,1.93,z+t*4,2.19,2.18,2,2,a)
  box(t*1.27,1.5,.3,.055,.79,.074,gold)
  box(t*11.8,.65,-.25,11.6,1.3,.32,grey);block(wall-side*.25,z+t*11.8,.32,11.6)
  for(let k=0;k<5;k++){
   box(t*(6.2+k*1.94),.94,-.25,.38,1.88,.38,white)
   E(wall-side*.25,2,z+t*(6.2+k*1.94),.17,.17,.17,0xffefc0)
  }
 }
 for(let k=0;k<3;k++)box(0,.06+k*.12,1.12-k*.38,5.4,.12,2.24-k*.76,con)
}

function sideFront(x,z,fn,side=-1){
 let before=new Map([...batches].map(([k,b])=>[k,b.inst.length])),start=blocks.length
 fn()
 let M=new T.Matrix4().makeRotationY(side*pi/2);M.setPosition(x,0,z)
 for(let [k,b] of batches)for(let i=before.get(k)||0;i<b.inst.length;i++)b.inst[i][0].premultiply(M)
 for(let b of blocks.slice(start)){let xx=b.x;b.x=x+side*b.z;b.z=z-side*xx;[b.w,b.d]=[b.d,b.w]}
}
area='知辛阁 · 旧食堂'
// Local +Z faces the forecourt. Keep the steps and walk surface on the same profile.
const dining={foot:70.8,half:3.8,count:26,height:3.77,tread:.33}
const diningFlight={start:3.96,end:8.97,steps:16,x:84.52,width:2.48,rise:2.59}
sideFront(101.6,-230,()=>{
 const {foot,half,count,height,tread}=dining
 const toe=101.6-foot,landing=toe-count*tread
 const stone=0xb39a80,ivory=0xddd2bb,wall=0xc7bfae,metal=0x887e6d
 ground(0,5,60,57,0xb6a18f,.041,paving)
 ground(0,32.19,56,2.75,0xab8070,.057,paving)
 building(0,-6,56,30,3,0xbcbdb7,10)
 B(0,14.08,-18.1,56.2,.41,5.8,con)
 for(let i=-6;i<=6;i++){B(i*4.22,13.12,-17,.37,2.21,.41,white);B(i*4.22,14.36,-18.2,3,.23,2.47,roof)}
 for(let i=0;i<count;i++){
  const top=(i+1)*height/count,z=toe-(i+.5)*tread
  B(0,top/2,z,2*half,top,tread,stone)
  B(0,top-.014,z+.005,2*half,.028,tread+.013,0xd1bda3)
  B(0,top-.044,z+tread/2+.002,2*half,.018,.012,0x766050)
  for(let j=-1;j<=1;j++)B(j*2.1+(i%2?.53:-.53),top+.002,z,.009,.004,tread,metal)
 }
 B(0,height/2,(9+landing)/2,2*half,height,landing-9,0xb19c89)
 shade(0,15.35,11.8,18,height+.007)
 for(let i=0;i<12;i++)B(0,height+.002,10+i*1.12,7.6,.004,.014,metal)
 // Recessed entrance, shaded transom and glazed doors.
 B(0,6.3,10.1,12,5.2,1.7,0x493a33)
 B(0,5.46,11.02,9.2,3.42,.09,0x1e2526)
 B(0,6.65,11.1,1.56,.671,.06,0xaeb3b1)
 sign('入口',0,6.65,11.14,1.49,.61,'#d21518',0,false,'#ffffff','Microsoft YaHei,sans-serif')
 for(const side of [-1,1]){
  grid(side*3.32,4.99,11.09,2.23,2.44,2,2,0,0x132d35)
  B(side*3.81,5.16,11.29,.59,1.45,.045,0x88231b)
  for(let j=0;j<5;j++)B(side*3.81,5.56-j*.14,11.32,.37,.025,.01,0xe8c590)
 }
 for(let i=-1;i<=1;i++){
  B(i*1.44,4.99,11.18,1.43,2.44,.12,0x172023)
  for(const k of [-1,0,1])B(i*1.44+k*.72,4.99,11.26,.038,2.44,.06,0x989281)
  B(i*1.44,6.21,11.26,1.44,.073,.07,ivory)
  for(let t of [-1,1])B(i*1.44+t*.09,4.86,11.32,.036,.69,.065,ivory)
 }
 block(0,11.2,9.3,.26)
 B(0,6.94,14.52,9.68,.68,.41,0x501b14)
 B(0,7.36,12.63,9.68,.25,4.18,0x634936)
 B(0,7.91,17.1,9.78,.55,.31,0x82241b)
 for(let i=0;i<3;i++){
  const z=13.42+i*4.21
  B(0,8.51,z,1.94,.115,2.36,0x765940)
  B(0,8.43,z,1.73,.06,2.15,0xf6d99c,0,lit)
  B(0,8.39,z,.04,.024,2.1,metal)
 }
 for(const t of [-1,1]){
  // Recess the lower storey beneath the projecting tiled wings.
  const x=t*18.6
  B(x,6.43,14.8,18.9,12.1,11.6,wall)
  block(x,14.8,18.9,11.6)
  B(x,.48,14.33,19,.95,14.38,con)
  for(let k=0;k<7;k++)B(x,.069+k*.137,24.1-k*.42,19,.146,.47,con)
  grid(x,2.41,20.69,18.65,2.86,14,2,0,0x1d3640)
  for(let j=-1;j<=1;j++)B(x+8.84*j,2.53,21.35,.54,3.14,.68,wall)
  B(x,6.38,21.79,18.94,4.95,2.44,wall)
  B(x,4.28,23.16,18.98,1.33,.26,0xb11e17)
  B(x,3.57,22.04,18.97,.12,2.59,0x756958)
  const slogan=t<0?'全心全意':'服务师生'
  for(let k=0;k<4;k++)sign(slogan[k],x+(k-1.5)*5.02,4.29,23.32,1.24,1.2,'#ffcf51')
  // Cladding, narrow service windows and notice panels below the red fascia.
  B(t*9.76,2.26,21.71,.49,1.67,.044,0x13869e)
  for(let k=0;k<7;k++)B(t*9.76,2.83-k*.135,21.74,.35,.042,.014,0xefe5c8)
  B(t*10.48,1.37,22.18,.85,.91,.1,0xa82012,0,basic,-.2)
  for(let k=0;k<3;k++)B(t*10.48,1.58-k*.19,22.2+.038*k,.63,.044,.028,0xffbe5b,0,basic,-.2)
  B(t*9.57,12.76,19.66,.53,.51,.29,0x3a3b37)
  B(t*9.57,12.76,19.83,.43,.32,.061,0x778793)
  grid(x,6.35,23.09,18.66,2.69,17,1,0,0x2799cf)
  B(x,5.77,23.23,18.8,.062,.07,ivory)
  grid(x,10.1,20.7,17.6,1.57,14,1,0,0x358cc1)
  grid(t*9.08,10.04,15.16,10.51,2.34,8,2,-t*pi/2,0x32627d)
  B(t*9.1,6.24,20.05,.19,5.3,6.27,wall)
  for(let v of [19.22,21.48])grid(t*8.94,6.05,v,.72,1.56,1,1,-t*pi/2,0x334e59)
  for(let y of [8.8,12.19,12.51])B(x,y,20.67,18.96,.111,.22,ivory)
  // Local X is the campus north/south axis. Both flights rise outwards from the landing.
  const {start,end,steps,x:worldX,width,rise}=diningFlight,depth=101.6-worldX
  const point=(f,side,h)=>[t*(start+(end-start)*f),height+rise*f+h,depth+side*width/2]
  B(t*(half+start)/2,height-.09,depth,start-half,.18,width,stone)
  for(let i=0;i<steps;i++){
   const [u,v]=point((i+.5)/steps,0,rise/(steps*2))
   B(u,v-.11,depth,(end-start)/steps,.22,width,0x97261d)
   B(u,v-.019,depth,(end-start)/steps,.038,width,0xc26047)
  }
  for(const side of [-1,1]){
   for(let i=0;i<=8;i++){
    const [x,y,z]=point(i/8,side,.48)
    B(x,y,z,.044,1.05,.044,ivory)
   }
   for(const h of [.31,.63,.97])line(point(0,side,h),point(1,side,h),.031,ivory)
   for(const h of [-.22,-.02])line(point(0,side,h),point(1,side,h),.22,0xcd2719,basic,cube)
  }
  grid(t*8.93,7.47,depth,2.49,2.21,2,2,-t*pi/2,0x264153)
  // Square piers with projecting capitals stand behind the planter walls.
  for(let v of [12.3,18.46,23.28]){
   const a=t*4.41
   B(a,4.32,v,.94,8.64,.96,v>20?0xcbb495:0x84715f)
   block(a,v,.94,.96)
   B(a,8.41,v,1.16,.43,1.19,ivory)
   for(let y of [4.1,6.68,8.12])B(a,y,v,.957,.036,.977,metal)
  }
  // Leave the junction with the side stair open in the landing collision wall.
  for(const [a,b] of [[9,depth-width/2],[depth+width/2,landing]]){
   B(t*(half+.08),height/2,(a+b)/2,.16,height,b-a,stone)
   block(t*(half+.08),(a+b)/2,.16,b-a)
  }
  for(let i=0;i<4;i++){
   const d=(toe-landing)/4,z=toe-(i+.5)*d,a=t*(half+.98),y=1.03+i*.92
   B(a,y/2,z,1.96,y,d,0x90877b)
   B(a,y,z,2.01,.108,d+.025,0xc1b5a3)
   if(i===0){
    B(a,.61,toe+.025,.91,.375,.053,ivory)
    sign('请勿停放车辆',a,.61,toe+.06,.84,.27,'#ffedc4',0,false,'#ac2417','Microsoft YaHei')
   }
   for(let j=0;j<2;j++){
    const b=z-.49+j*.93
    B(t*4.46,y+.29,b,1.01,.49,.92,0x385825,0,grass)
    E(t*4.46,y+.53,b,.61,.33,.58,0x537839,ball,grass)
    for(let k=0;k<8;k++){
     const theta=k*2.4+i*3,light=k%3?0x496c2d:0x668537
     E(t*4.46+.44*cos(theta),y+.59+.074*sin(k*11),b+.37*sin(theta),.22,.18,.23,light,ball,grass)
    }
   }
  }
  block(t*(half+.98),(toe+landing)/2,1.96,toe-landing)
  // Narrow side trellises with a sloping top and diagonal braces.
  for(let j=0;j<=4;j++){
   const z=22.92+j*1.7,a=t*5.37
   B(a,3.28,z,.205,6.56,.205,0xd7bd88)
   line([a,6.55,z],[t*3.17,7.22,z],.133,metal,basic,cube)
   line([a,5.87,z],[t*4.53,6.81,z],.087,ivory,basic,cube)
  }
  for(let j=0;j<4;j++)B(t*(5.37-j*.72),6.58+j*.22,26.32,.133,.157,6.99,ivory)
  line([5.37*t,6.55,29.64],[6.09*t,8.65,26.48],.076,metal,basic,cube)
  Y(5.37*t,6.62,29.64,.14,.13,metal)
  // Racks of flasks along the edges of the apron.
  for(let j=0;j<2;j++){
   const a=t*(7.17+j*.53)
   B(a,.18,27.97,.46,.092,5.08,0x72716b)
   for(let z of [26,28,30])B(a,.09,z,.37,.18,.056,metal)
   for(let k=0;k<13;k++){
    if((k+j+2*t)%5===0)continue
    const z=25.83+k*.36,h=.4+.09*cos(3*k+j)
    Y(a,.22+h/2,z,.113,h,[0x477577,0x9b3340,0x414650,0xc5b394,0x437f9a][(k+2*j+2*t+5)%5])
    Y(a,.25+h,z,.09,.064,0x474441)
    B(a+t*.14,.25+h*.5,z,.042,.22,.035,metal)
   }
  }
 }
 // A deep soffit with a central strip of inset skylights.
 for(let t of [-1,1]){
  B(t*3.38,8.82,17.78,5.17,.42,17.72,0xcab089)
  for(let x of [1.09,3.17,5.68])B(t*x,8.58,17.78,.22,.43,17.72,0xb6a387)
 }
 for(let i=0;i<6;i++){
  const z=10.52+i*2.91
  B(0,8.51,z,11.79,.29,.23,0xb69f82)
  B(0,8.83,z,1.65,.13,2.87,i%2?0xb2cada:ivory)
  for(let t of [-1,1])Y(t*2.1,8.32,z,.14,.1,0xffefc5,cylinder,lit)
 }
 B(0,8.94,26.53,12.16,.82,.55,ivory)
 B(0,8.49,26.52,12.1,.085,.45,0x907962)
 for(let i=-4;i<=4;i++)B(i*1.28,8.94,26.815,.019,.81,.024,metal)
 for(let t of [-1,1]){
  for(let u of [-.32,.32])B(t*1.62+u,9.94,26.43,.034,1.31,.045,metal)
  sign(t<0?'餐':'厅',t*1.62,10.17,26.83,1.56,1.79,'#ffd04a')
 }
})
area='允升堂餐厅'
sideFront(102-10/siteScale,-138.5,()=>{
 ground(0,0,53,46,0xd8c3aa,.031,paving)
 for(let j=-9;j<=9;j++){
  const a=j*.037,x=71*sin(a),z=71*(1-cos(a))
  B(x,6.1,z,3.18,12.2,27.1,0x737f87,-a)
  block(x,z,3.18,27.1,-a)
  function face(u,y,v,w,h,d,c,m=basic){
   B(x+u*cos(a)-v*sin(a),y,z+u*sin(a)+v*cos(a),w,h,d,c,-a,m)
  }
  face(0,12.16,13.7,2.19,.13,1.36,0xbac3cb)
  face(0,12.215,0,3.18,.03,27.05,0xb2b4b6)
  face(0,1.82,13.64,2.16,3.64,.14,0x263e48,pane)
  for(let u of [-1.04,0,1.04])face(u,1.8,13.76,.055,3.6,.1,0x24323d)
  face(0,2.72,13.76,2.15,.072,.12,0x252f34)
  if(j%3===0)face(1.04,1.82,13.92,.32,3.64,.78,0x85949c)
  const lobby=j>=-4&&j<=-2
  face(0,7.91,13.85,2.15,8.52,.59,0x737f87)
  face(0,3.68,13.94,2.15,.16,.84,0x4c5962)
  for(let h of [5.97,9.81]){
   let w=lobby?2.14:1.03
   face(0,h,14.17,w,2.86,.08,0x263642)
   face(0,h,14.22,w-.12,2.67,.043,0x23384e,pane)
   face(0,h+.98,14.25,w-.1,.67,.04,0x345675,pane)
   face(0,h-.33,14.26,.045,1.99,.07,0x16242c)
   face(0,h+.62,14.26,w,.06,.06,0x202e3a)
   if(!lobby)for(let t of [-1,1])face(t*.797,h,14.29,.558,4,.34,0x737f87)
  }
  face(0,7.87,14.31,lobby?2.11:1.04,1.06,.18,lobby?0x476578:0xdeddd4)
  face(0,8.48,14.29,1.03,.19,.08,0x78919e)
  face(0,11.74,14.28,2.15,.88,.36,0x737f87)
 }
 for(let t of [-1,1]){
  const angle=t*.333, edge=t*(pi/2-.333)
  const u=71*sin(angle)+t*1.72*cos(angle),v=71*(1-cos(angle))+1.72*sin(.333)
  B(u,6.1,v,27.4,12.2,.32,0x737f87,edge)
  block(u,v,27.4,.32,edge)
  for(let f=0;f<3;f++)grid(u+.23*sin(edge),2.1+3.94*f,v+.23*cos(edge),23.5,2.88,12,2,edge,0x37546b)
  for(let k of [-13.4,13.4])B(u+k*cos(edge),6.13,v-k*sin(edge),.55,12.26,.54,white,edge)
 }
 B(-6.3,7.89,14.92,12,8.1,.54,0x737f87)
 grid(-6.3,8.02,15.24,10.97,7.6,8,4)

 // Open both ends of the ground-floor vestibule under the stair landing.
 const entranceV=17.82,wallStone=0xd3c4b3
 B(-6.3,1.81,22.13,11,3.62,4.52,wallStone)
 B(-6.3,1.81,15.35,11,3.62,.84,wallStone)
 ground(-6.3,entranceV,11.24,4.1,0xe2ddd3,.061,paving)
 for(const end of [-1,1]){
  const u=-6.3+end*5.4
  B(u,3.24,entranceV,.2,.76,4.1,wallStone)
  grid(u,2.58,entranceV,4.1,.56,4,1,end*pi/2)
  // Fixed glass sidelights flank a clear 2.5 m opening.
  for(const side of [-1,1]){
   const v=entranceV+side*1.65
   grid(u,1.18,v,.8,2.24,1,1,end*pi/2)
   B(u,1.18,entranceV+side*1.25,.21,2.28,.085,0x566776)
  }
  for(const side of [-1,1])B(u-end*1.6,3.49,entranceV+side*.92,.65,.05,.24,0xfff2ca,0,lit)
 }


 B(-6.3,3.65,19.66,11.4,.28,9.71,0xeee6d8)
 // The tiled screen hides the stair profile on the road side.
 const screenX=-14.93
 B(screenX,2.42,24.53,28.62,4.84,.32,0x968f87)
 B(screenX,4.88,24.53,28.82,.15,.47,0xd9dcdf)
 B(screenX,.19,24.56,28.68,.37,.4,0x636f7e)
 for(let i=1;i<=7;i++)B(screenX,.6*i,24.698,28.58,.022,.01,0x697789)
 for(let j=0;j<24;j++)B(-29.22+1.19*j,2.52,24.698,.018,4.28,.01,0x707e8d)
 // Interlocking angular relief in warm stone.
 for(let i=0;i<7;i++){
  const u=-27.14+i*4.06
  for(let s of [-1,1]){
   B(u+s*1.03,2.48+s*.49,24.74,.65,2.44,.09,0x88614f)
   B(u+s*.55,2.48+s*1.44,24.74,1.62,.54,.09,0x88614f)
  }
 }
 block(screenX,24.53,28.62,.32)
 // Rooftop extractors and folded metal ducts.
 for(let u of [-13,7]){
  B(u,12.36,-6,5.3,.32,2.3,0x7f8992)
  for(let du of [-1.46,1.46]){
   B(u+du,12.93,-6,1.87,.92,1.74,0xcfd4d3)
   Y(u+du,13.43,-6,.65,.1,0x48535e)
   for(let h=-2;h<=2;h++) B(u+du,12.99+h*.124,-5.116,1.52,.056,.06,0x757e85)
   B(u+du,12.61,-8.14,.79,.73,2.66,0xbac2c8)
  }
  B(u,12.63,-9.47,3.71,.78,.84,0xb2b8bd)
 }


 // North forecourt and two stair runs to the west entrance.
 ground(-26.45,.65,41,47.5,0xcac5b9,.057,paving)
 for(let i=0;i<6;i++)ground(-46.6+i*4,.65,.036,47.45,0xa29e95,.059)
 B(-.8,4.2,19.58,.18,1.06,9.48,0xd8d1c3)
 B(-11.8,4.2,17.58,.18,1.06,5.48,0xd8d1c3)
 grid(-6.3,5.2,15.38,4.92,2.81,4,2)

 for(let k=0;k<2;k++){
  const start=-29+k*9.5,base=.057+k*1.8665
  for(let i=0;i<14;i++){
   let u=start+(i+.5)*.5,h=base+1.8665*(i+1)/14
   B(u,h/2,22.32,.5,h,3.95,0xc9c3b7)
   B(u-.21,h+.004,22.32,.08,.012,3.94,0xece6d9)
   B(u,(h+.87)/2,24.35,.5,h+.87,.24,0xd5cfc4)
   if(i%2===0)Y(u,h+.45,20.38,.034,.9,grey)
  }
  for(let v of [20.38,24.35]){
   line([start,base+.99,v],[start+7,base+2.8565,v],.054,grey)
   line([start+7,base+2.8565,v],[start+(k?7.7:9.5),base+2.8565,v],.054,grey)
  }
  const span=k?.5:2.5,h=base+1.8665
  B(start+7+span/2,h/2,22.32,span,h,3.95,0xd1cbc0)
  B(start+7+span/2,(h+.87)/2,24.35,span,h+.87,.24,0xd5cfc4)
  Y(start+7.15,h+.48,20.38,.035,.96,grey)
 }
 block(-20.5,24.35,17,.24)
 block(-20.5,20.38,17,.1)

 B(-6.3,7.28,16.86,7.42,.132,4.89,0x68939f,0,pane)
 for(let i=-4;i<=4;i++)B(-6.3+i*.91,7.12,17.12,.095,.22,4.93,0xadb8ba)
 B(-6.3,8.88,15.41,10.66,1.48,.21,0x41373b)
 sign('允 升 堂',-6.3,8.87,15.54,7.12,1.04,'#ffc577',0,false,'#992d25')
 for(let s of [-1,1]){
  B(-6.3+s*3.65,6.69,15.6,.18,.52,.24,0xffe7b6,0,lit)
  line([-6.3+s*3.53,7.35,19.15],[-6.3+s*3.53,8.12,15.4],.035,white)
 }

})
area='澡堂与开水房'
{
 // Same north-zone centreline as the boys' dormitory vestibule.
 const z=-290.5
 ground(94,z,58,36,0xc7bfaf,.064,paving)
 area='澡堂'
 sideFront(80,z,()=>{
  building(0,0,32,18,3,0xd8d6cb,6)
  B(0,1.67,9.25,6.55,3.34,.45,white)
  grid(0,1.62,9.51,5.7,3.1,4,2,0,0x294555)
  B(0,3.48,10.1,8,.28,2.2,white)
  B(0,7.73,9.36,4.7,1.48,.24,0x52483d)
  sign('澡堂',0,7.73,9.51,3.24,1.42,'#ffdf87',0,false,'#52483d')
 })
 area='开水房'
 sideFront(116,z,()=>{
  building(0,0,32,10,1,0xd8d6cb,6)
  B(0,1.67,5.25,6.55,3.34,.45,white)
  grid(0,1.55,5.51,5.7,2.95,4,2,0,0x294555)
  B(0,3.48,6.1,8,.28,2.2,white)
  sign('开水房',0,3.08,5.64,2.28,.64,'#fff5cf',0,false,'#38576b')
 })
 area='澡堂与开水房 · 内院'
 B(100,2.15,z-13,22,4.3,6,0xd8d6cb)
 B(100,4.38,z-13,22,.16,6.3,white)
 grid(100,2.03,z-9.9,20.6,2.26,16,2)
 block(100,z-13,22,6)
 // Solid arch surround, leaving a clear opening all the way into the courtyard.
 const arch=new T.Shape()
 arch.moveTo(-11,0);arch.lineTo(-3.6,0);arch.lineTo(-3.6,2)
 arch.absellipse(0,2,3.6,2.4,pi,0,true)
 arch.lineTo(3.6,0);arch.lineTo(11,0);arch.lineTo(11,5.1);arch.lineTo(-11,5.1);arch.closePath()
 put(new T.ExtrudeGeometry(arch,{depth:1.2,bevelEnabled:false}),basic,0xd8d6cb,100,0,z+14.8,1,1,1)
 B(100,5.18,z+15.4,22,.16,1.64,white)
 for(let t of [-1,1]){
  block(100+t*7.3,z+15.4,7.4,1.2)
  B(100+t*3.75,1,z+16,.3,2,.28,white)
  B(100+t*7.4,.32,z+16,7.15,.64,.2,grey)
 }
 const edge=a=>[100+3.75*cos(a),2+2.55*sin(a),z+16]
 for(let i=0;i<24;i++)line(edge(i*pi/24),edge((i+1)*pi/24),.15,white)
}













shiftZone(northStart,0,-88)
area='东校门'
const gateStart=zoneStart()
// East gate on axis with the cross street
{
 const rail=new T.LatheGeometry([[.06,0],[.06,.08],[.087,.12],[.049,.34],[.072,.38],[.05,.43],[.05,.81],[.072,.85],[.053,.95],[.071,1.04],[.055,1.18],[.055,1.34],[.094,1.35],[.071,1.44],[0,1.44]].map(([r,h])=>new T.Vector2(r,h)),8)
 area='校园围栏'
 function fence(x,z,length,a){
  const n=Math.ceil(length/4.6),span=length/n
  const slab=(u,y,w,h,d,c)=>B(x+u*cos(a),y,z-u*sin(a),w,h,d,c,a)
  slab(length/2,.234,length,.468,.35,0x879ba8)
  for(let k=1;k<=4;k++)slab(length/2,k*.09,length,.008,.36,0x617785)
  slab(length/2,.48,length,.065,.37,0x77736c)
  slab(length/2,1.73,length,.124,.159,0x99958c)
  for(let i=0;i<=n;i++){
   let u=i*span
   slab(u,1.27,.26,1.56,.31,0xaba79d)
   slab(u,2.04,.29,.066,.34,0x918e88)
   if(i<n)for(let j=1;j<14;j++){
    const t=u+span*j/14
    Y(x+t*cos(a),.51,z-t*sin(a),1,1,0xaaa79f,rail)
   }
  }
  block(x+length*cos(a)/2,z-length*sin(a)/2,length,.35,a)
 }
 fence(-270,0,435,pi/2);fence(-270,-435,407,0)
 fence(-270,0,244,0);fence(26,0,eastFence-26,0)
 fence(eastFence,0,182,pi/2)
 // Follow the bend outside the northern ramp, then meet the east gate.
 fence(eastFence,-182,Math.hypot(137-eastFence,21),atan2(21,137-eastFence))
 fence(137,-203,68,pi/2);fence(137,-283,152,pi/2)
 // 男女生宿舍区域之间的校园外围同款围墙（位于 x=-37 中线，避开 z=-332 沥青干道与 z=-423 北环路）
 area='男女生宿舍分隔围墙'
 fence(-37,-355,47,pi/2)
 for(const z of [-355,-402])fence(-44,z,14,0)
 area='东校门'
}
ground(140,-263,8,16,0x73934c,.062,grass)
B(141.53,.21,-263,1.7,.42,15.1,con)
for(let i=0;i<28;i++)E(141.46,.86,-270+i*.52,.52,.34,.38,i%2?0x476129:0x556931)
for(let i=0;i<7;i++)B(139.9,.66,-288.8+i*.82,.08,1.32,.075,0xede2ab)
for(let y of [.32,1.26])B(139.9,y,-286.34,.076,.075,5.03,0xf2cb4f)

B(140,2,-263,1,15/3.75,15,0x734c40)
B(140.55,1.99,-263,.19,3.51,14.4,0xad9580)
sign('介休一中',140.69,2.64,-263,10.65,1.79,'#ffbd42',pi/2)
sign('东校门',140.7,1.54,-268,2.96,.78,'#ffbd42',pi/2)
hedge(141.46,-263,1.21,14.84,.82)
for(let t of [-1,1]){
 let z=-277+6*t
 B(140,2.24,z,2.22,4.48,1.6,0x525960)
 for(let i=0;i<6;i++)B(140, .48+.71*i,z,2.24,.045,1.62,white)
 B(140,4.51,z,2.42,.15,1.78,white)
 B(138.4,1,z,3,2,.37,grey)
}
for(let i=0;i<9;i++){
 let z=-271.9-i*.135
 for(let t of [-1,1])line([140,.18,z],[140,1.65,z+t*.135],.042,grey)
 Y(140,.87,z,.043,1.74,grey)
 Y(142.1,.41,z,.089,.82,grey)
}
block(140,-272.46,.22,1.42)
block(142.1,-272.46,.22,1.42)
B(140,.87,-273.15,.42,1.74,.39,red)
























area='东南 · 地下车库入口'
function garageLevel(x,z){
 const u=z< -93.5?-187-z:z
 return abs(x-garageX)<=garageHalf&&u>=-54&&u<=-19?-min(3.8,(-19-u)*.135):0
}
patchGround(119,-37,2*garageHalf+1.4,54,0x9c9e9a,.019,paving)
const garageStart=zoneStart()
B(garageX+garageHalf+.35,3.32,-34,.1,.18,29.12,0x455969)
function gradeLine(x0,z0,x1,z1,r,c,dy=.05){
 line([x0,garageLevel(x0,z0)+dy,z0],[x1,garageLevel(x1,z1)+dy,z1],r,c,basic,cube)
}
const slopeSurface=new T.PlaneGeometry(2*garageHalf,35,2,70)
slopeSurface.rotateX(-pi/2)
for(let i=0;i<slopeSurface.attributes.position.count;i++){
 const p=slopeSurface.attributes.position;p.setY(i,garageLevel(garageX,p.getZ(i)-36.5)+.032)
}
slopeSurface.computeVertexNormals()
put(slopeSurface,basic,0x6b777a,garageX,0,-36.5,1,1,1)
for(let s of [-1,1]){
 let x=garageX+s*(garageHalf-.06)
 B(x,-1.39,-36.5,.28,4.94,35,0xb5b8b8)
 B(x,1.12,-36.5,.36,.11,35,0x616a71);block(x,-36.5,.36,35)
 for(let i=0;i<35;i++)B(x-s*.15,garageLevel(x,-19.5-i)+.35,-19.5-i,.053,.45,.98,i%2?ink:0xf2b535)
 if(s===1)for(let i=0;i<4;i++){let z=-25-i*6;gradeLine(garageX,z,garageX,z-3,.09,0xffc636)}
 for(let i=0;i<5;i++){let z=-23-5.5*i;gradeLine(garageX+s*(garageHalf-.44)/2,z,garageX+s*(garageHalf-.44)/2,z-2*s,.105,white)
 for(let t of [-1,1])gradeLine(garageX+s*(garageHalf-.44)/2,z-2*s,garageX+s*(garageHalf-.44)/2+.44*t,z-1.28*s,.09,white)}
}
for(let j=0;j<85;j++){let z=-19.6-j*.32;gradeLine(garageX-garageHalf+.38,z,garageX+garageHalf-.38,z,.016,0x465459)}
B(garageX,-1.94,-54.05,2*garageHalf+.3,4,.22,0x171f27);B(garageX,.08,-50.7,2*garageHalf+.21,.26,6.7,0x879391)
// Flush steel shutter at the downhill stop, mirrored by halfTurn.
const shutterZ=-47.18,shutterW=2*garageHalf-.44
const shutterSteel=mat({metalness:.55,roughness:.48})
B(garageX,-1.95,shutterZ-.095,shutterW,3.76,.14,0x445461,0,shutterSteel)
for(let i=0;i<26;i++){
 const y=-3.70+i*.139
 B(garageX,y,shutterZ-.02,shutterW,.125,.035,0x9ba7af,0,shutterSteel)
 B(garageX,y+.049,shutterZ+.004,shutterW,.018,.023,0xc2cbd0,0,shutterSteel)
}
for(const side of [-1,1])B(garageX+side*(garageHalf-.27),-1.95,shutterZ,.17,3.78,.18,0x37434e,0,shutterSteel)
B(garageX,-3.72,shutterZ,shutterW,.12,.13,0x263038)
B(garageX,-.44,-47.51,2*garageHalf-.06,.13,.11,0xf2bc43)
block(garageX,(-54.42+shutterZ)/2,2*garageHalf+.2,54.42+shutterZ)
const roofPanel=mat({transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide,color:0xffffff,roughness:.25,metalness:.35,envMapIntensity:1.35})
function barrelCanopy(x,z,w,d,h,rise,n,tint,solid=false){
 let arc=(i,zz)=>[x+w*(i/14-.5),h+rise*(1-(i/7-1)**2),zz]
 for(let i=0;i<14;i++){
 let p=arc(i,z),q=arc(i+1,z)
 put(cube,solid?basic:roofPanel,tint,(p[0]+q[0])*.5,(p[1]+q[1])*.5,z,Math.hypot(p[0]-q[0],p[1]-q[1])+.005,.045,d,0,0,atan2(q[1]-p[1],q[0]-p[0]))
 if(!(i%2))B(p[0],p[1]-.071,z,.076,.1,d,solid?0xd3dadd:0x536b77)
 }
 for(let j=0;j<=n;j++){
 let zz=z+d*(j/n-.5)
 for(let i=0;i<14;i++)line(arc(i,zz),arc(i+1,zz),.099,solid?0xd3dadd:0x486074,basic,cube)
 for(let s of [-1,1]){
 let xx=x+s*(w/2-.26)
 B(xx,h*.5,zz,.155,h,.17,solid?0xd3dadd:0x344f65);block(xx,zz,.18,.18)
 line([xx,h-.8,zz],[xx-s*1.12,h+.24,zz],.116,solid?0xd3dadd:0x496174,basic,cube)
 if(!j)B(xx,h-.05,z,.2,.2,d,solid?0xd3dadd:0x2d536e)}
 if(j%2===1)B(x,h+rise-.19,zz,2,.06,.135,0xfff8da,0,lit)
 }}
barrelCanopy(garageX,-34,2*garageHalf+.63,29,3.36,1.18,7,0x94b7be)
// 封闭地下车库入口后方实体结构（与碰撞体对齐，并随 halfTurn 自动镜像到东北入口）
{
 const gw=2*garageHalf+.36,gd=6.9,gz=-50.8,gh=3.48,gy=-.08
 B(garageX,gy+gh/2,gz,gw,gh,gd,0xb5b8b8)
 B(garageX,.24,gz,gw+.12,.64,gd+.12,0x616a71)
 B(garageX,gy+gh+.08,gz,gw+.24,.22,gd+.24,0xd0d4d6)
 B(garageX,gy+gh+.21,gz,gw-.16,.08,gd-.16,roof)
 // 封堵雨棚后缘抛物线拱口（z = -48.5，匹配 barrelCanopy 曲线）
 const cw=2*garageHalf+.63,ch=3.36,cr=1.18
 const gp=new T.Shape()
 gp.moveTo(-cw/2,ch)
 for(let i=1;i<=14;i++)gp.lineTo(cw*(i/14-.5),ch+cr*(1-(i/7-1)**2))
 gp.closePath()
 put(new T.ExtrudeGeometry(gp,{depth:.22,bevelEnabled:false}),basic,0xb5b8b8,garageX,0,-48.61,1,1,1)
 // 背面排风百叶装饰，区分实体墙面与普通方盒
 for(const s of [-1,1]){
  B(garageX+s*2.2,1.95,-54.27,2.8,1.55,.08,0x4c5861)
  for(let k=0;k<7;k++)B(garageX+s*2.2,1.35+k*.2,-54.32,2.62,.05,.09,0x85949e)
 }
}
B(garageX,3.39,-19.48,5.14,.71,.095,0x194565);sign('P  地下车库',garageX,3.39,-19.42,4.55,.46,'#ffffff',0,false,'','Microsoft YaHei')
area='东北 · 地下车库入口'
// 将南坡道连同顶棚、入口标牌和碰撞体绕两入口中点旋转半周。
const halfTurn=new T.Matrix4().makeRotationY(pi).setPosition(2*garageX,0,-187)
for(const [key,b] of [...batches]){
 const inst=b.inst.slice(garageStart.inst.get(key)||0).map(([m,c])=>[m.clone().premultiply(halfTurn),c])
 if(inst.length)batches.set([area,b.g.id,b.m.id].join('/'),{...b,area,inst})
}
for(const o of blocks.slice(garageStart.bl))blocks.push({...o,x:2*garageX-o.x,z:-187-o.z})
area='东南 · 电动车棚'
const shedX=99,shedZ=-55,shedW=11.8,shedD=31,shedDoor=2.2
{
 const paint=0xf9faf7,trim=0xb7c4ca,steel=0x506977,h=3.08,rise=1.38
 const side=shedW/2-.26,gate=shedDoor/2,head=2.46
 patchGround(shedX,shedZ,shedW+.9,shedD+.8,0xaaa8a1,.045,paving)
 barrelCanopy(shedX,shedZ,shedW,shedD,h,rise,8,0xffffff,true)
 // Match the fourteen roof facets and close the arch above each doorway.
 const profile=new T.Shape()
 profile.moveTo(-shedW/2,h)
 for(let i=1;i<=14;i++)profile.lineTo(shedW*(i/14-.5),h+rise*(1-(i/7-1)**2))
 profile.closePath()
 const arch=new T.ExtrudeGeometry(profile,{depth:.16,bevelEnabled:false})
 for(const t of [-1,1]){
  const x=shedX+t*side,z=shedZ+t*(shedD/2-.12)
  B(x,h/2,shedZ,.15,h,shedD,paint)
  block(x,shedZ,.15,shedD)
  B(x+t*.08,.19,shedZ,.035,.3,shedD,trim)
  put(arch,basic,paint,shedX,0,z-.08,1,1,1)
  B(shedX,(h+head)/2,z,2*side,h-head,.16,paint)
  for(const k of [-1,1]){
   const mid=shedX+k*(side+gate)/2
   B(mid,head/2,z,side-gate,head,.16,paint)
   block(mid,z,side-gate,.16)
   B(mid,.19,z+t*.09,side-gate,.3,.04,trim)
   B(shedX+k*(gate+.045),head/2,z,.09,head,.24,steel)
  }
  // The sliding leaf rests beside the opening, clear of the centre aisle.
  const door=shedX+t*(gate*2+.13)
  B(shedX+t*gate,head+.055,z+t*.17,2*shedDoor+.56,.11,.14,steel)
  B(door,head/2+.02,z+t*.175,shedDoor,head-.06,.09,trim)
  B(door,head/2+.02,z+t*.23,shedDoor-.1,head-.16,.03,paint)
  B(door,1.67,z+t*.25,1.68,.73,.035,steel)
  B(door,1.67,z+t*.275,1.58,.63,.025,0x89aabb,0,pane)
  B(door-t*.89,1.12,z+t*.30,.055,.45,.085,steel)
  B(shedX,3.24,z+t*.16,4.9,.73,.17,0x1e5360)
  sign('电动车停放处',shedX,3.24,z+t*.26,4.18,.46,'#ffffff',t>0?0:pi,false,'','Microsoft YaHei')
 }
}
const racks=[]
const tyre=new T.TorusGeometry(.245,.046,6,18)
for(let s of [-1,1]){
 let x=shedX+s*3.12
 B(x+s*1.12,.5,-55,.06,.78,27,0x576c71)
 for(let j=0;j<24;j++){
 let z=-42-j*1.12
 ground(x,z,2.43,.043,white,.055)
 if((j*3+s+5)%7<2)continue
 z-=.51
 area="棚内车辆";racks.push([x,z,s*pi/2])
 let c=pick([0x875046,0xe6e4d6,0x26415b,0x6e9093,0x596d73])
 for(let k of [-1,1]){let xx=x+k*.61;put(tyre,basic,0x202735,xx,.34,z,1,1,1);line([xx,.34,z],[xx-k*.21,.57,z],.045,grey);E(xx,.34,z,.082,.082,.059,grey)}
 B(x,.454,z,1.04,.13,.39,0x364445);E(x-s*.36,.649,z,.453,.238,.245,c)
 E(x-s*.34,.871,z,.413,.088,.226,ink)
 line([x+.45*s,.47,z],[x+.34*s,1.21,z],.061,c);B(x+.34*s,1.21,z,.069,.057,.72,ink)
 E(x+s*.445,1.053,z,.148,.155,.232,c);E(x+s*.568,1.053,z,.05,.088,.143,white)
 area="东南 · 电动车棚"
 }
}
for(const v of [-64.7,-119.3]){
 for(const t of [-1,1]){
  for(let i=0;i<3;i++)racks.push([-41.84,v+t*(8.05-i*1.18),t*pi/2])
  racks.push([-42.66,v+t*9.96,-1.43],[-44.04,v+t*9.17,-.18])
 }
}
area='校道'
for(let z=-416;z<0;z+=7)for(let x of [z<-184?123:113,z<-184?132:125,-279])if(abs(z+295)>7&&!(x>0&&z>-60)&&abs(z+249)>5)trees.push([x,z,R(8,13),0])



area='钟楼 · 时光路'
const cx=-132,cz=-205
Y(cx,.05,cz,23,.052,0xd5cbbd,cyl64)
for(let i=0;i<24;i++){let a=i*pi/12;ground(cx+sin(a)*17,cz+cos(a)*17,.18,11,grey,.091,basic,a)}
for(let r of [11.6,20.7,22])ring(cx,cz,r,.22,grey,.093,0,tau,120)
for(let i=0;i<4;i++){
 let a=i*pi/2
 for(let k=0;k<2;k++){
 let r=10.84-k*.21,b=1.58+k*.17,shape=new T.Shape(),start=Math.asin(b/r)
 shape.moveTo(b,b);shape.lineTo(Math.sqrt(r*r-b*b),b);shape.absarc(0,0,r,start,pi/2-start,false);shape.closePath()
 let g=new T.ExtrudeGeometry(shape,{depth:k?.29:.25,bevelEnabled:false,curveSegments:24})
 put(g,k?grass:basic,k?0x627e34:grey,cx,.07,cz,1,1,1,a,-pi/2)
 }
 for(let j=0;j<7;j++){let t=a+.292+j*.163;plant(cx+sin(t)*9.43,cz+cos(t)*9.43,.84,j%3?0x547539:0x854338,.36)}
 for(let s of [1,2]){
  const ang=a+s*.521,x=cx+sin(ang)*21.6,z=cz+cos(ang)*21.6
  if(onRoad(x,z,.85))lamp(cx+sin(ang)*15.35,cz+cos(ang)*15.35)
  else lamp(x,z)
 }
}
block(cx,cz,5.08,5.08)
B(cx,.26,cz,5.06,.4,5.06,0x858783)
B(cx,.5,cz,4.8,.14,4.8,0xc4bcae)
area='时光路 · 水池与树阵'
ground(-211,-205,115,36,0xd6c3a9,.036,paving)
for(let j=0;j<13;j++)ground(-262+j*8.7,-205,.16,35.6,0xa38b78,.043)
const pondX=-235,pondZ=-205
ground(pondX,pondZ,12.55,12.55,pondColor,.21,pondSurface)
block(pondX,pondZ,2.16,1.95)
for(let t of [-1,1]){
 ground(pondX+t*5,pondZ+7.15,2.13,.66,0x707b81,.052,wetStone,t*.19)
 flowerBed(pondX+5*t,pondZ-6.91,.045)
}

const pondNozzles=[]
{
 area='田径场旁 · 水池景石'
 const granite=stoneFinish(377,.39,52),polish=stoneFinish(71,.24,38)
 B(pondX,.292,pondZ,1.39,.324,1.57,0x65382e,0,polish)
 B(pondX,.46,pondZ,1.44,.059,1.63,0x91574a,0,polish)
 // An open hook along the clock-tower sightline. Blend limestone lobes before
 // removing pockets, so the stone is continuous even when viewed from behind.
 const nx=32,ny=82,nz=54,step=.042,stride=[1,nx,nx*ny]
 const field=new Float32Array(nx*ny*nz).fill(.6)
 function lobe(u,h,v,w,b,d,carve=false){
  let xx=v/step+16,yy=h/step+6,zz=u/step+27
  const bounds=(center,r,n)=>[max(1,Math.floor(center-(r+.16)/step)),min(n-2,Math.ceil(center+(r+.16)/step))]
  const [x0,x1]=bounds(xx,d,nx),[y0,y1]=bounds(yy,b,ny),[z0,z1]=bounds(zz,w,nz)
  for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   let i=x+nx*(y+ny*z)
   const f=(sqrt(((x-xx)*step/d)**2+((y-yy)*step/b)**2+((z-zz)*step/w)**2)-1)*min(w,b,d)
   const a=carve?-field[i]:field[i],k=max(0,.083-abs(f-a))
   field[i]=(carve?-1:1)*(min(a,f)-k*k/.332)
  }
 }
 for(const row of [
  [0,.087,0,.28,.15,.22],[-.24,.29,-.02,.216,.265,.188],[-.20,.501,0,.142,.22,.226],[.25,.29,.02,.118,.226,.115],[.35,.425,.04,.164,.102,.119],
  [.015,.694,0,.242,.215,.227],[-.264,.85,.05,.161,.145,.147],[-.122,.93,.08,.18,.257,.257],[.233,.947,-.04,.244,.288,.203],
  [.573,.995,0,.169,.083,.147],[.455,1.113,.026,.095,.186,.127],[.164,1.324,-.035,.269,.325,.255],[.277,1.583,.021,.248,.347,.253],
  [.51,1.726,.128,.202,.122,.125],[.377,1.955,.033,.196,.318,.19],[.194,2.235,.021,.287,.328,.219],[.317,2.515,.012,.127,.175,.116],
  [-.064,2.384,.054,.33,.241,.263],[-.09,2.683,.116,.16,.203,.16],[-.37,2.294,.03,.234,.239,.177],
  [-.566,2.17,-.04,.155,.298,.198],[-.493,1.963,-.036,.202,.175,.199],[-.519,1.79,0,.137,.216,.131],[-.663,1.657,.014,.164,.064,.081]
 ])lobe(...row)
 for(const hole of [[.206,1.29,0,.103,.13,.52],[-.449,2.188,0,.067,.084,.5],[-.079,.84,.09,.071,.09,.42],[.36,1.658,-.218,.076,.103,.17],[-.08,2.428,-.2,.131,.077,.165]])lobe(...hole,true)
 // Surface nets: one vertex per boundary cell. Ripple the surface at three scales.
 const nodes=new Int32Array(field.length),pos=[],colors=[],idx=[]
 const edges=[0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1]
 for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
  const i=x+nx*(y+ny*z)
  if(abs(field[i])>.13)continue
  const grit=sin(i*13.593+14.65)*43173.711
  field[i]+=.039*sin(.69*y+1.14*z)*cos(.91*x+.59*z)+.09*(grit-Math.floor(grit)-.5)+.033*sin(.74*z-.72*x-.45*y+sin(x+z))
 }
 for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
  const i=x+nx*(y+ny*z),a=field[i]
  if(abs(a)>.2)continue
  let sx=0,sy=0,sz=0,count=0
  for(let k=0;k<8;k++){
   const p=field[i+edges[k]]
   for(let j=0;j<3;j++)if(!(k&(1<<j))){
    const q=field[i+edges[k]+stride[j]]
    if((p<0)===(q<0))continue
    const f=p/(p-q)
    sx+=(k&1)+(j===0?f:0);sy+=((k>>1)&1)+(j===1?f:0);sz+=(k>>2)+(j===2?f:0);count++
   }
  }
  if(!count)continue
  nodes[i]=pos.length/3
  pos.push((x+sx/count-16)*step,(y+sy/count-6)*step,(z+sz/count-27)*step)
  const c=.048+.032*cos(x*41+y*32-z*11)+.14*max(0,sin(x*13-y*1.3+z))**10
  colors.push(c*.82,c*.89,c*.95)
  for(let j=0;j<3;j++)if((a<0)!==(field[i+stride[j]]<0)){
   const b=stride[(j+1)%3],d=stride[(j+2)%3]
   let m=nodes[i],n=nodes[i-b],o=nodes[i-b-d],p=nodes[i-d]
   if(a<0)idx.push(m,n,o,m,o,p);else idx.push(m,p,o,m,o,n)
  }
 }
 const rock=new T.BufferGeometry()
 rock.setAttribute('position',new T.Float32BufferAttribute(pos,3));rock.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 rock.setIndex(idx);rock.computeVertexNormals()
 put(rock,mat({vertexColors:true,roughness:.32,envMapIntensity:.7}),0xffffff,pondX,.488,pondZ,1,1,1)
 // A square manifold and 64 instanced nozzles. Their mouths also seed the jets.
 const bronze=mat({roughness:.31,metalness:.69,envMapIntensity:.82})
 const tip=turned([[.026,0],[.026,.032],[.019,.04],[.016,.094],[.019,.096],[.019,.107],[.009,.107],[.009,.09]],10)
 for(let s of [-1,1])for(let axis=0;axis<2;axis++){
  const at=(u,y,v)=>[pondX+(axis?u:v),y,pondZ+(axis?v:u)]
  line(at(-1.72,.237,s*1.72),at(1.72,.237,s*1.72),.026,0x564734,bronze)
  for(let j=0;j<16;j++){
   const u=s*(-1.72+j*.215)
   Y(...at(u,.282,s*1.72),.032,.115,0x594437,cylinder,bronze)
   Y(...at(u,.337,s*1.72),1,1,0x95734d,tip,bronze)
   const [x,y,z]=at(u,.444,s*1.72)
   pondNozzles.push([x-pondX,y-.219,z-pondZ])
  }
  for(let j=0;j<12;j++){
   const u=(j-5.5)*(axis?13.12:12.16)/12,len=(axis?13.12:12.16)/12
   B(...at(u,.199,s*6.32),len-.008,.382,.48,0x687079,axis?0:pi/2,granite)
   B(...at(u,.387,s*6.32),len-.005,.032,.489,0xa49f92,axis?0:pi/2,polish)
  }
 }
}
for(let s of [-1,1]){
 for(let j=0;j<5;j++){
 let x=-253+j*21
 lamp(x,pondZ+s*13.7)
 for(let k of [-1,1])trees.push([x+6.4*k,pondZ+s*15,6.8,0])
 }
}
for(let x of [-205,-192,-180,-167]){
 let w=(x===-205||x===-167)?9:6
 B(x,.21,pondZ,w,.35,10,con);ground(x,pondZ,w-.64,9.36,green,.396,grass)
 for(let s of [-1,1]){plant(x+s*(w*.5-.95),pondZ+3,.78,0x7b8d43,.36);plant(x+s*(w*.5-.95),pondZ-3,.78,0x718443,.36)}
 trees.push([x,pondZ,8,0]);block(x,pondZ,w,10)
}
area='钟楼 · 时光路'



// Recess the stone shaft behind the two adjoining glass elevations.
B(cx,11.47,cz,3.24,22.08,3.24,0xdedbd3)
for(let side of [-1,1]){
 B(cx+side*1.91,11.47,cz-1.94,.76,22.08,.72,0xe8e5dd)
 B(cx+1.94,11.47,cz+side*1.91,.72,22.08,.76,0xe8e5dd)
}
// Projected corner bay, with two glazed returns and a capped top.
{
 const edge=2.98,width=3.85,mid=edge-width/2
 B(cx-mid,11.03,cz+mid,width,21.02,width,0x1e3442)
 grid(cx-mid,11.03,cz+edge, width,21,2,11,0,0x365972)
 grid(cx-edge,11.03,cz+mid,width,21,2,11,-pi/2,0x365972)
 grid(cx+.87,11.03,cz+2.32,1.32,21,1,11,pi/2,0x28495f)
 grid(cx-2.32,11.03,cz-.87,1.32,21,1,11,pi,0x28495f)
 B(cx-edge-.08,11.03,cz+edge+.08,.14,21.11,.14,white)
 B(cx-mid,21.62,cz+mid,4.16,.19,4.16,0x908174)
 B(cx-mid,21.74,cz+mid,3.94,.08,3.94,0xb3a794)
 B(cx-mid,.29,cz+mid,4.13,.51,4.13,grey)
 block(cx-mid,cz+mid,4.13,4.13)
}
B(cx,25.23,cz,4.8,5.53,4.8,0xeeeae1)
B(cx,28,cz,4.62,.12,4.62,roof)
line([cx,28,cz],[cx+.51,30.53,cz-.41],.041,0x777c80)
for(let i=0;i<4;i++){
 const a=i*pi/2,pt=(r,u=0,v=0)=>[cx+sin(a)*r+cos(a)*u,25.23+v,cz+cos(a)*r-sin(a)*u]
 B(...pt(2.33,0,2.8),4.8,.21,.15,con,a)
 for(let k of [-1,1]){
  put(new T.CylinderGeometry(.32,.13,.66,12),basic,0x7e8181,...pt(.96,k*.36,3.13),1,1,1,a,pi/2)
  put(cyl64,basic,0x35373c,...pt(1.3,k*.36,3.13),.26,.04,.26,a,pi/2)
 }
 for(let j=0;j<12;j++){
  const t=j*pi/6
  put(cube,basic,0x555459,...pt(2.45,1.67*sin(t),1.67*cos(t)),j%3?.122:.23,.53,.11,a,0,-t)
 }
 for(let [t,l,w,r,col] of [[2.68,1.14,.16,2.54,ink],[-.59,1.68,.107,2.59,ink],[1.08,1.8,.055,2.64,red]])
  put(cube,basic,col,...pt(r,l*.39*sin(t),l*.39*cos(t)),w,l*1.22,.05,a,0,-t)
 put(cyl64,basic,red,...pt(2.69),.12,.08,.12,a,pi/2)
}
area='田径场'
const sportsFloors=[]
const stageRise=1.56/siteScale, stageSteps=8, stageTread=1.1/(stageSteps-1)
const fx=-198,fz=-330
// All stadium geometry is relative to the track centre. Negative Z points north.
// One real metre below the previous field. The campus stays at y=0.
// Distances in a corner are measured outwards from the field centre.
// From the track the first flight runs across the field, then turns 90° at the light.
const fieldBed=-2-1/siteScale,backR=51.615,arcEnd=.76,straightEnd=68,upperEnd=25.88
const gateInner=45.35,gateOuter=51.45,gateCentre=(gateInner+gateOuter)/2,gateZ=79.5
const turnZ=gateZ-3.84,stairFoot=gateInner-3,lowerSteps=14,upperSteps=16
const stepRise=-fieldBed/(lowerSteps+upperSteps),landingLevel=fieldBed+lowerSteps*stepRise
// Relative rise of the three overhead rails, in metres. Handrails stay at tread height.
const gateLift=4/siteScale,gateBarY=i=>2.08+.235*i+gateLift
const stoneX=fx+41.35-2.5/siteScale,stoneZ=fz+gateZ+1.65
const exitEdge=40,exitWidth=backR-exitEdge,exitPaving=0xcac5bb
const stadiumCorners=[[1,-1,'东北口'],[1,1,'东南口'],[-1,1,'西南口'],[-1,-1,null]].map(([s,t,name])=>({
 name,x:fx+s*(exitEdge+exitWidth/2),z0:fz+t*94,width:exitWidth,s,t,
 point:(u,v)=>[fx+s*u,fz+t*v]
}))
const fieldExits=stadiumCorners.filter(c=>c.name)
const sprintFinish=42.18,sprintStart=sprintFinish-100
function isFieldGround(x,z){return abs(x-fx)<=61 && abs(z-fz)<=94}
function fieldLevel(x,z){
 if(!isFieldGround(x,z))return 0
 const X=abs(x-fx),Z=abs(z-fz)
 if(X>=backR)return 0
 if(x<fx&&z<fz){
  const ax=backR*sin(arcEnd),az=42.18+backR*cos(arcEnd)
  const limit=X<ax?42.18+sqrt(backR**2-X**2):az+(straightEnd-az)*(X-ax)/(backR-ax)
  return Z>=limit?0:fieldBed
 }
 if(X>=gateInner){
  if(Z>=gateZ)return 0
  if(Z>=turnZ)return landingLevel+stepRise*Math.ceil((Z-turnZ)*upperSteps/(gateZ-turnZ))
  if(Z>=straightEnd)return landingLevel
  return fieldBed
 }
 if(Z>=straightEnd&&Z<turnZ&&X>=stairFoot)
  return fieldBed+stepRise*Math.ceil((X-stairFoot)*lowerSteps/(gateInner-stairFoot))
 const ax=backR*sin(arcEnd),az=42.18+backR*cos(arcEnd)
 const edge=X<ax?42.18+sqrt(backR**2-X**2):az+(gateZ-az)*(X-ax)/(gateInner-ax)
 return Z>=edge?0:fieldBed
}

function outline(x,z,w,d,y=.086,c=white){for(let s of [-1,1]){ground(x+s*w/2,z,.109,d,c,y);ground(x,z+s*d/2,w,.109,c,y)}}
{
 const bed=fieldBed,deck=bed+.04,run=bed+.061,pitchLine=bed+.094
 const rail=[0x398cc6,0xf2c53d,0xb6363c],post=0xf7f6ec,steel=0x737d83
 const rodGeo=new T.CylinderGeometry(1,1,1,6,1,true)
 const rod=(a,b,r,c=steel)=>line(a,b,r,c,basic,rodGeo)
 // Watertight stepped and planar sections, avoiding zero-area faces at the joints.
 function geoBuilder(){
  let pts=[],idx=[]
  return {
   quad(a,b,c,d){
    let k=pts.length/3;pts.push(...a,...b,...c,...d);idx.push(k,k+1,k+2,k,k+2,k+3)
   },
   finish(){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();return g}
  }
 }
 function band(x,z,y,r0,r1,start,end,color,n=80,material=basic){
  let b=geoBuilder(),p=(r,a)=>[r*sin(a),0,r*cos(a)]
  for(let i=0;i<n;i++){let a=start+(end-start)*i/n,u=a+(end-start)/n;b.quad(p(r0,a),p(r1,a),p(r1,u),p(r0,u))}
  put(b.finish(),material,color,x,y,z,1,1,1)
 }
 // The only parapet is on the outer edge. Clear concrete and rail heights are one world metre each.
 const meter=1/siteScale
 function parapet(a,b,top=0,trim=0){
  const [x,z]=a,[u,v]=b,L=Math.hypot(u-x,v-z),A=atan2(z-v,u-x),X=(u+x)/2,Z=(z+v)/2
  B(X,(deck+top+meter)/2,Z,L+.026,top+meter-deck,.18,0xdddcd5,A)
  B(X,top+meter-.033,Z,L+.027,.066,.284,0xf2eee4,A)
  block(X,Z,L+.024,.26,A)
  const n=Math.ceil((L-trim)/2.88),k=1-trim/L
  for(let i=0;i<=n;i++)B(x+(u-x)*k*i/n,top+meter*1.5,z+(v-z)*k*i/n,.063,meter,.063,post,A)
  for(let j=0;j<3;j++){const y=top+meter*(1.23+.329*j);rod([x,y,z],[x+(u-x)*k,y,z+(v-z)*k],.041,rail[j])}
 }
 ground(fx,fz,122,188,0xcbbfb3,deck,paving)
 for(let side of [-1,1]){
   let x=fx+side*backR
   if(side>0)parapet([x,fz-gateZ],[x,fz+gateZ])
   else for(let t of [-1,1])parapet([x,fz+t*upperEnd],[x,fz+t*(t<0?straightEnd:gateZ)])
   B(fx+side*(61+backR)/2,bed/2,fz,61-backR,-bed,188,0xbcbab3)
 }
 // A solid section in a vertical plane, used for sloping cheeks and ramp returns.
 function section(profile,depth,x,y,z,yaw=0){
  const shape=new T.Shape(profile.map(([u,h])=>new T.Vector2(u,h)))
  const geom=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}).translate(0,0,-depth/2)
  put(geom,basic,0xf0eee8,x,y,z,1,1,1,yaw)
 }
 // Tubes bend up from the rail behind the last seats and pass through the piers.
 function bentRail(points,color,radius=.064){
  const path=new T.CurvePath(),v=points.map(p=>V(...p))
  let p=v[0]
  for(let i=1;i<v.length-1;i++){
   const c=v[i],a=c.clone().lerp(v[i-1],min(.42,.16/c.distanceTo(v[i-1])))
   const b=c.clone().lerp(v[i+1],min(.42,.16/c.distanceTo(v[i+1])))
   path.add(new T.LineCurve3(p,a))
   path.add(new T.QuadraticBezierCurve3(a,c,b));p=b
  }
  path.add(new T.LineCurve3(p,v[v.length-1]))
  put(new T.TubeGeometry(path,144,radius,10,false),basic,color,0,0,0,1,1,1)
 }
 function gateBadge(x,z,t,number){
  const paint=texture(256,256,(c,w,h)=>{
   c.fillStyle='#f7f5ec';c.fillRect(0,0,w,h)
   c.fillStyle='#006950';c.fillRect(0,128,w,128)
   for(const [r,color] of [[124,'#00553d'],[117,'#f7f5ec'],[111,'#006950']]){
    c.beginPath();c.arc(128,128,r,0,tau);c.strokeStyle=color;c.lineWidth=5;c.stroke()
   }
   c.textAlign='center';c.textBaseline='middle'
   c.fillStyle='#006950';c.font='bold 94px Microsoft YaHei,sans-serif';c.fillText(t>0?'南':'北',128,82)
   c.fillStyle='#fffdf2';c.font='bold 104px Georgia,serif';c.fillText(number,128,181)
  })
  const disk=new T.CircleGeometry(.435,48),badge=mat({map:paint})
  for(const face of [-1,1]){
   put(cyl64,basic,0x165443,x,3.28+gateLift,z+face*.28,.452,.096,.452,0,pi/2)
   put(disk,badge,white,x,3.28+gateLift,z+face*.331,1,1,1,face<0?pi:0)
  }
 }
 for(const r of stadiumCorners){
  const {s,t,point:P}=r
  const pos=(u,y,v)=>[fx+s*u,y,fz+t*v]
  const arcPoint=a=>P(backR*sin(a),42.18+backR*cos(a))
  const outer=geoBuilder()
  function piece(a,b,trim=0){
   parapet(a,b,0,trim)
   const q=[[a[0],0,a[1]],[b[0],0,b[1]],[b[0],0,r.z0],[a[0],0,r.z0]]
   if(s*t>0)q.reverse()
   outer.quad(...q)
  }
  for(let i=0;i<21;i++)piece(arcPoint(arcEnd*i/21),arcPoint(arcEnd*(i+1)/21))
  if(!r.name){
   piece(arcPoint(arcEnd),P(backR,straightEnd))
   put(outer.finish(),grass,0x829f57,0,0,0,1,1,1)
   continue
  }
  piece(arcPoint(arcEnd),P(gateInner,gateZ),1.95)
  put(outer.finish(),grass,0x829f57,0,0,0,1,1,1)
  // Continue the full concrete apron past the turf cutout to the campus path.
  ground(...P((gateInner+backR)/2,(gateZ+94)/2),backR-gateInner,94-gateZ,exitPaving,.04,paving)
  ground(...P((exitEdge+gateInner)/2,(gateZ+94)/2),gateInner-exitEdge,94-gateZ,exitPaving,.04,paving)
  const midZ=(straightEnd+turnZ)/2,midX=(gateInner+backR)/2
  function step(u,v,w,d,k){
   const h=stepRise*k
   B(...pos(u,deck+h/2,v),w,h,d,0xc5bcb0)
   B(...pos(u,deck+h-.017,v),w,.034,d,0xeee8dd)
  }
  const tread=(gateInner-stairFoot)/lowerSteps,depth=(gateZ-turnZ)/upperSteps
  for(let j=0;j<lowerSteps;j++)step(stairFoot+tread*(j+.5),midZ,tread,turnZ-straightEnd-.16,j+1)
  step(midX,midZ,backR-gateInner-.16,turnZ-straightEnd-.16,lowerSteps)
  for(let j=0;j<upperSteps;j++)step(midX,turnZ+depth*(j+.5),backR-gateInner-.16,depth,lowerSteps+j+1)
  // Close the end of the straight stand and the return under the blue seats.
  for(const edge of [straightEnd,turnZ]){
   const limit=edge===straightEnd?47.68:gateInner
   section([[0,0],[s*(limit-stairFoot),0],[s*(limit-stairFoot),.15+stepRise*lowerSteps],
    ...(limit>gateInner?[[s*(gateInner-stairFoot),.15+stepRise*lowerSteps]]:[]),[0,.15]],.15,fx+s*stairFoot,deck,fz+t*edge)
   block(...P((stairFoot+limit)/2,edge),limit-stairFoot,.15)
  }
  const lift=landingLevel+.04
  section([[0,0],[gateZ-turnZ,0],[gateZ-turnZ,.15-deck],[0,lift+.15-deck]],.18,fx+s*gateInner,deck,fz+t*turnZ,-t*pi/2)
  block(...P(gateInner,(turnZ-.34+gateZ)/2),.20,gateZ-(turnZ-.34))
  // Paired white sign piers, single outer pier, and three nested returns.
  for(const u of [gateInner-.62,gateInner,gateOuter]){
   B(...pos(u,2.08+gateLift/2,gateZ),.39,4.24+gateLift,.46,0xf6f3e9)
   block(...P(u,gateZ),.39,.46)
  }
  gateBadge(...P(gateInner-.31,gateZ),t,s>0?2:1)
  const bendX=backR*sin(arcEnd),bendZ=42.18+backR*cos(arcEnd)
  for(let j=0;j<3;j++){
   const y=meter*(1.23+.329*j),high=gateBarY(j),u=gateInner-1.17-.24*j
   const z=v=>gateZ+(bendZ-gateZ)*(gateInner-v)/(gateInner-bendX)
   bentRail([pos(gateInner-1.99,y,z(gateInner-1.99)),pos(u,y,z(u)),pos(u,high,gateZ),pos(gateOuter+.64,high,gateZ)],rail[j])
   bentRail([pos(gateInner,y,gateZ),pos(gateInner,y,gateZ-.36),pos(gateInner,lift+y,turnZ+.14),pos(gateInner,lift+y,turnZ-.14)],rail[j],.044)
  }
  // Round over the end of the three-colour stair rail.
  const endY=lift+meter*1.559
  for(const j of [0,2]){
   const dy=(j-1)*meter*.329
   bentRail([pos(gateInner,endY+dy,turnZ-.14),pos(gateInner,endY+dy,turnZ-.31),pos(gateInner,endY,turnZ-.31)],rail[j],.044)
  }
  rod(pos(gateInner,endY,turnZ-.14),pos(gateInner,endY,turnZ-.31),.044,rail[1])
  for(const v of [turnZ+.13,(turnZ+gateZ)/2,gateZ-.42]){
   const base=lift+(v-turnZ)/(gateZ-turnZ)*(-landingLevel)
   for(let offset of [-.05,.05])Y(...pos(gateInner,base+.49,v+offset),.028,.99,post)
  }
  for(let h of [1.29,1.47])rod(pos(gateInner-.62,h,gateZ-.235),pos(gateInner-1.83,h,gateZ-.235),.031,white)
  B(...pos(gateOuter-.27,1.81+gateLift,gateZ-.26),.41,.094,.21,white)
  Y(...pos(gateOuter-.42,1.68+gateLift,gateZ-.26),.11,.18,white)
  E(...pos(gateOuter-.42,1.59+gateLift,gateZ-.26),.095,.09,.095,0x343a42)
 }

 // Synthetic track with 84.36 m straights and eight continuous 1.22 m lanes.
 area='田径场 · 跑道与足球场'
 const arc=42.18,turfRadius=36.5,edge=turfRadius+8*1.22
 // Red run-off follows the seats, with a rectangular cut-out for each gate landing.
 for(const {s,t,name} of stadiumCorners){
  const points=!name?[[0,0],[47.66,0],[47.66,straightEnd]]:[[0,0],[47.65,0],[47.65,straightEnd],[stairFoot+.02,straightEnd],[stairFoot+.02,turnZ+.02],[gateInner,turnZ+.02]]
  for(let j=24;j>=0;j--){
   const a=arcEnd*j/24
   points.push([47.65*sin(a),arc+47.65*cos(a)])
  }
  const apron=new T.Shape(points.map(([u,v])=>new T.Vector2(s*u,-t*v)))
  put(new T.ShapeGeometry(apron).rotateX(-pi/2),grass,0x9e4744,fx,deck+.005,fz,1,1,1)
 }

 ground(fx,fz,2*(edge+1.14),arc*2,0x658c83,deck+.009,grass)
 ground(fx,fz,2*(edge+.64),arc*2,0xa24743,run,grass)
 for(let s of [-1,1]){
  const cz0=fz+s*arc,a=s>0?-pi/2:pi/2
  band(fx,cz0,deck+.009,edge+.63,edge+1.14,a,a+pi,0x658c83,94,grass)
  band(fx,cz0,run,turfRadius-.18,edge+.64,a,a+pi,0xa24743,94,grass)
  Y(fx,run+.002,cz0,turfRadius,.012,0xa24743,cyl64,grass)
  for(let i=0;i<=8;i++){
   let r=turfRadius+i*1.22
   ground(fx+s*r,fz,.079,arc*2,white,run+.021)
   band(fx,cz0,run+.021,r-.0395,r+.0395,a,a+pi,white,94)
  }
  if(s>0)for(let j=0;j<5;j++)ground(fx+s*41.38,fz+s*(arc-j*2.15),9.78,.086,white,run+.023)
  for(let i=0;i<8;i++){
   let r=turfRadius+.61+i*1.22,d=i*tau*1.22/r
   if(i!==0)ground(fx-s*r*cos(d),cz0+s*r*sin(d),.087,1.19,white,run+.022,basic,s>0?d+pi/2:d+pi*1.5)
   for(let k=-2;k<=2;k++)ground(fx+s*(r-.51),fz+14*k,.22,.109,i%2?0xa8cedb:0xf8cf59,run+.02)
  }
 }
 // West sprint chute shares the oval straight. Preserve the curved lane markings at the merge.
 const sprintX=fx-41.38, extra=-arc-sprintStart
 ground(sprintX,fz-arc-(extra+4)/2,10.64,extra+4,0xa24743,run+.011,grass)
 for(let i=0;i<=8;i++)ground(fx-turfRadius-i*1.22,fz-arc-extra/2,.079,extra,white,run+.026)
 for(const z of [sprintStart,sprintFinish])ground(sprintX,fz+z,9.84,.085,white,run+.028)
 // Lane digits at the home straight.
 const laneDigits=new T.MeshStandardMaterial({map:texture(1536,256,(g,w,h)=>{
  g.textAlign='center';g.textBaseline='middle';g.font='bold italic 167px Arial';g.fillStyle='#fffaf3'
  for(let i=0;i<8;i++)g.fillText(String(i+1),w*(i+.5)/8,h*.53)
 }),alphaTest:.5,roughness:.88,metalness:0,envMapIntensity:.28})
 for(let s of [-1,1])ground(fx+s*41.38,fz+(s<0?sprintStart-1.1:arc-1.085),9.76,1.75,0xffffff,run+.029,laneDigits,s>0?0:pi)
 for(let i=0;i<20;i++){
  let z=(i+.5)*5.25-52.5
  // Extend the mowing bands up to the inner lane without covering its curved edge.
  const points=[]
  for(const side of [-1,1])for(let k=0;k<=12;k++){
   const v=z+side*(k/12-.5)*5.25,dz=max(0,abs(v)-arc)
   points.push(new T.Vector2(side*sqrt(36.46**2-dz**2),-v))
  }
  put(new T.ShapeGeometry(new T.Shape(points)).rotateX(-pi/2),grass,i%2?0x3b784e:0x568e57,fx,run+.014,fz,1,1,1)
 }
 // Green sector on the south apron.
 const sector=new T.BufferGeometry()
 sector.setAttribute('position',new T.Float32BufferAttribute([-212.9,run+.025,-267.2,-197.5,run+.025,-254.8,-193,run+.025,-266.7],3))
 sector.computeVertexNormals();put(sector,grass,0x4c8052,0,0,0,1,1,1)
 outline(fx,fz,68,105,pitchLine)
 ground(fx,fz,68,.11,white,pitchLine+.001)
 band(fx,fz,pitchLine,9.09,9.21,0,tau,white)
 Y(fx,pitchLine,fz,.17,.009,white)
 for(let s of [-1,1]){
  let z=fz+s*52.5
  outline(fx,z-s*8.25,40.3,16.5,pitchLine);outline(fx,z-s*2.75,18.32,5.5,pitchLine)
  band(fx,z-s*11,pitchLine,9.09,9.21,s>0?2.216:-.926,s>0?4.067:.926,white,30)
  Y(fx,pitchLine,z-s*11,.157,.009,white)
  B(fx,pitchLine+2.44,z,7.45,.12,.12)
  for(let t of [-1,1]){
   let x=fx+t*3.66
   B(x,pitchLine+1.22,z,.12,2.44,.12)
   rod([x,pitchLine+2.44,z],[x,pitchLine+2.3,z+s*.98],.05,white)
   rod([x,pitchLine+2.3,z+s*.98],[x,pitchLine,z+s*2],.05,white)
   block(x,z+s,.12,2.12)
   Y(fx+t*34,pitchLine+.76,z,.034,1.52,white)
   B(fx+t*34+.22,pitchLine+1.37,z,.42,.29,.04,gold);block(fx+t*34,z,.09,.09)
   let a=s>0?(t>0?pi:pi/2):(t>0?-pi/2:0)
   band(fx+t*34,z,pitchLine,.95,1.05,a,a+pi/2,white,10)
  }
  block(fx,z+s*1.76,7.44,.6)
  // Closed net on all three sides, preserving the playable mouth.
  for(let j=0;j<=32;j++){
   let x=fx-3.66+j*.22875
   rod([x,pitchLine+2.44,z],[x,pitchLine+2.3,z+s*.98],.009,white)
   rod([x,pitchLine+2.3,z+s*.98],[x,pitchLine,z+s*2],.01,white)
  }
  for(let i=0;i<=10;i++){
   let d=2-i*.102,y=pitchLine+i*.23
   B(fx,y,z+s*d,7.32,.019,.023)
   for(let t of [-1,1])B(fx+t*3.66,y,z+s*d*.5,.018,.019,d)
  }
  for(let t of [-1,1]){
   const closed=s<0&&t<0,x=fx+(closed?53:50.35)*t,z1=fz+s*(straightEnd+1.28),baseY=closed?.04:landingLevel+.04
   Y(x,baseY+11,z1,.205,22,post);Y(x,baseY+.405,z1,.475,.81,con)
   block(x,z1,.91,.91)
   // Forty individual luminaires. Two back rails per pole, five tilting fixtures per rail.
   for(let j=0;j<2;j++){
    let y=baseY+19.9+j*1.33
    B(x,y,z1,.32,.17,5.18,steel)
    for(let k=-2;k<=2;k++){
     let zz=z1+k*1.004
     put(cube,basic,ink,x-t*.275,y+.25,zz,.51,.855,.874,0,0,t*.38)
     put(cube,lit,0xfff2cf,x-t*.546,y+.141,zz,.082,.715,.741,0,0,t*.38)
     B(x-t*.43,y+.695,zz,.66,.064,.92,steel)
    }
   }
  }
 }
 // End terraces. Radial concrete voussoirs, blue molded seat pans and clear stair aisles.
 area='田径场 · 弧形看台'
 function wedge(r0,r1,h,L,R,n){
  let b=geoBuilder(),p=(r,a,y)=>[r*sin(a),y,r*cos(a)]
  for(let i=0;i<n;i++){
   let a=L+(R-L)*i/n,c=L+(R-L)*(i+1)/n
   b.quad(p(r0,a,h),p(r1,a,h),p(r1,c,h),p(r0,c,h))
   b.quad(p(r0,a,0),p(r0,a,h),p(r0,c,h),p(r0,c,0))
   b.quad(p(r1,c,0),p(r1,c,h),p(r1,a,h),p(r1,a,0))
   b.quad(p(r0,c,0),p(r1,c,0),p(r1,a,0),p(r0,a,0))
  }
  b.quad(p(r0,L,0),p(r1,L,0),p(r1,L,h),p(r0,L,h))
  b.quad(p(r0,R,h),p(r1,R,h),p(r1,R,0),p(r0,R,0))
  return b.finish()
 }
 // A bent seat with a slightly raised front lip and a taller back lip.
 const seatGeo=(()=>{
  let b=geoBuilder(),sl=[[-.23,.049],[-.16,.024],[.145,.024],[.214,.124],[.243,.121],[.197,-.025],[-.219,-.025]]
  function p(i,u){return [u*.234,sl[i][1],sl[i][0]]}
  for(let i=0;i<sl.length;i++){
   let j=(i+1)%sl.length;b.quad(p(i,-1),p(j,-1),p(j,1),p(i,1))
  }
  for(let u of [-1,1]){
   let q=(i,j,k,l)=>b.quad(...(u<0?[l,k,j,i]:[i,j,k,l]).map(n=>p(n,u)))
   q(0,1,2,6);q(6,2,4,5)
  }
  return b.finish()
 })()
 // Five rows across the existing footprint. Keep the top aligned with the concourse.
 seatGeo.name='stadium-seat'
 const rows=5,tread=3.84/rows,firstRise=.627,terrace=0xaaa69e
 const tier=j=>j<0?0:firstRise+j*(-deck-firstRise)/(rows-1)
 function terraceY(u,aisle){
  const j=min(rows-1,Math.floor(u/tread)),h=tier(j)
  return deck+.004+(aisle&&u-j*tread<tread/2?(tier(j-1)+h)/2:h)
 }
 const blueSeats=[0x95c7de,0xb1d4e5,0x80bbdb,0x9ecde5],ivorySeats=[0xf0e9d7,0xe7dfcc,0xe2dccd,0xebe6d9],roseSeats=[0xe2b7b0,0xe4bdbd,0xe9c0ba,0xe7beb5]
 function seat(x,y,z,a,i){
  const X=abs(x-fx),Z=abs(z-fz)
  const colors=Z>straightEnd?(X<13?ivorySeats:blueSeats):Z>43.8?ivorySeats:x>fx&&Z>26.6?roseSeats:blueSeats
  put(seatGeo,basic,colors[abs(i)%4],x,y+.031,z,1,1,1,a)
 }
 function bank(end,side,l,r,id){
  let z=fz+end*arc,phase=end<0?pi:0,k=end*side
  let a=phase+k*(l+r)/2,half=(r-l)/2-.014
  const pt=(radius,angle,y)=>[fx+radius*sin(angle),y,z+radius*cos(angle)]
  for(let j=0;j<rows;j++){
   let r0=47.66+j*tread,h=tier(j)
   put(wedge(r0,r0+tread,h,-half,half,12),basic,j%2?terrace:0xd3d4cc,fx,deck,z,1,1,1,a)
   let n=Math.floor((r0+.38)*half*2/.55)
   for(let i=0;i<n;i++){
    let b=a+half*((i+.5)*2/n-1)
    seat(...pt(r0+tread/2,b,deck+h),b,i+5*j+id)
   }
   for(let t of [-1,1])for(let v=0;v<2;v++)
    put(wedge(r0+v*tread/2,r0+(v+1)*tread/2,h-((h-tier(j-1))/2)*(1-v),-.0065,.0065,2),basic,0xe5e2dc,fx,deck,z,1,1,1,a+t*(half+.007))
  }
  sportsFloors.push((X,Z)=>{
   let u=Math.hypot(X-fx,Z-z)-47.66
   if(u<0||u>=3.84)return
   let d=abs(atan2(X-fx,Z-z)-a);d=min(d,tau-d)
   if(d<=half+.014)return terraceY(u,d>half)
  })
 }
 // Finish the curve with a short fan of seats parallel to the gate return.
 for(const {s,t,name} of stadiumCorners){
  for(let j=0;j<3;j++)bank(t,s,j*arcEnd/3,(j+1)*arcEnd/3,j)
  const joinAngle=name?arcEnd+.001:arcEnd
  const start=r=>[r*sin(joinAngle),42.18+r*cos(joinAngle)]
  const stop=r=>!name?[r,straightEnd]:[gateInner-.08,gateZ+r-51.5]
  for(let j=0;j<rows;j++){
   const r=47.66+tread*j,h=tier(j)
   const poly=[start(r),stop(r),stop(r+tread),start(r+tread)]
   const sh=new T.Shape(poly.map(([u,v])=>new T.Vector2(s*u,-t*v)))
   const slab=new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false}).rotateX(-pi/2)
   put(slab,basic,j%2?terrace:0xd3d4cc,fx,deck,fz,1,1,1)
   const [u,v]=start(r+tread/2),[U,V]=stop(r+tread/2),a=atan2(s*t*(v-V),U-u)
   const len=Math.hypot(U-u,V-v),n=Math.floor((len-.46)/.55)
   for(let k=0;k<n;k++){
    const f=(k+.5)/n
    seat(fx+s*(u+(U-u)*f),deck+h,fz+t*(v+(V-v)*f),a+(t<0?pi:0),k+j)
   }
   sportsFloors.push((X,Z)=>enclosed(s*(X-fx),t*(Z-fz),poly)?deck+h+.004:undefined)
  }

 }
 // The straight runs stop before the floodlights, beside the lower steps.
 for(const {s,t,name} of stadiumCorners){
  area=s>0?'田径场 · 东看台':'田径场 · 西看台'
  const ends=[s>0?9:9.2,26.6,43.8,straightEnd]
  for(let i=0;i<3;i++){
   const length=ends[i+1]-ends[i],span=length-1.44,z=fz+t*(ends[i]+length/2)
   for(let j=0;j<rows;j++){
    const x=fx+s*(47.66+(j+.5)*tread),h=tier(j)
    B(x,deck+h/2,z,tread,h,span,j%2?terrace:0xd3d4cc)
    if(j===0){
     B(fx+s*(47.66-.018),deck+.185,z,.036,.35,span-.02,0xb58551)
     B(fx+s*(47.66-.028),deck+.405,z,.056,.09,span-.02,0x83a9ba)
    }
    const n=Math.floor(span/.545)
    for(let k=0;k<n;k++)seat(x,deck+h,z+span*((k+.5)/n-.5),s*pi/2,k+j*3)
    for(let edge of [-1,1])for(let v of [0,1]){
     const rise=h-(1-v)*(h-tier(j-1))/2
     B(x+s*(v-.5)*tread/2,deck+rise/2,z+edge*(length-.72)/2,tread/2,rise,.71,0xe3e0db)
    }
   }
   sportsFloors.push((X,Z)=>{
    const u=s*(X-fx)-47.66,v=abs(Z-z)
    if(u>=0&&u<3.84&&v<=length/2)return terraceY(u,v>span/2)
   })
  }
  if(name){
   section([[0,0],[s*3.84,0],[s*3.84,.49-deck],[0,firstRise]],.22,fx+s*47.66,deck,fz+t*(straightEnd+.11))
   block(fx+s*(47.66+1.92),fz+t*(straightEnd+.11),3.88,.24)
  }
 }
 area='田径场 · 西看台'
 block(fx-53.44,fz,4.08,18.48)
 // All ten upper rows reach the same aisle. A closed cheek follows their rake.
 const upperStart=9.57,upperRise=.255
 for(let t of [-1,1]){
  const len=upperEnd-upperStart,z=fz+t*(upperStart+len/2)
  for(let j=0;j<10;j++){
   const x=fx-51.82-j*.64,h=(j+1)*upperRise
   B(x,h/2,z,.64,h,len,j%2?terrace:0xd3d4cc)
   for(let k=0;k<29;k++){
    const offset=upperStart+len*(k+.5)/29
    if(abs(x-(fx-57.22))<.49&&[12.14,18.21].some(p=>abs(p-offset)<.48))continue
    if(offset<upperStart+1.7)continue
    seat(x,h,fz+t*offset,-pi/2,k+j)
   }
  }
  B(fx-51.55,deck/2-.005,z,.18,-deck-.01,len-.02,terrace)
  B(fx-58.04,1.415,z,.25,2.83,len+.22,white)
  for(const end of [upperStart,upperEnd]){
   if(end===upperStart){section([[0,0],[-4.05,0],[-4.05,1.94],[0,.34]],.22,fx-51.5,0,fz+t*(end-.115));continue}
   section([[0,0],[-6.52,0],[-6.52,2.83],[0,.34]],.22,fx-51.5,0,fz+t*(end+.115))
   rod([fx-51.5,.34,fz+t*(end+.115)],[fx-58.04,2.83,fz+t*(end+.115)],.045,post)
  }
  block(fx-58.04,z,.25,len+.22)
  block(fx-53.525,fz+t*(upperStart-.115),4.05,.22)
  block(fx-54.76,fz+t*(upperEnd+.115),6.52,.22)
  sportsFloors.push((X,Z)=>{
   const u=fx-X-51.5
   if(u>=0&&u<6.4&&abs(Z-z)<=len/2)return .004+upperRise*(1+Math.floor(u/.64))
  })
 }

 area='田径场 · 主席台'
 const stage=deck+stageRise,front=fx-46.62,rear=fx-51.4
 // 后侧保留与最高排齐平的实体平台，内侧是玻璃观景面。
 B(fx-54.74,deck/2,fz,6.68,-deck,18.4,0xe8e6df)
 B(fx-53.44,.44,fz,4.08,.88,18.4,0xe8e6df)
 B(fx-54.74,5.22,fz,6.68,.49,18.4,0xe8e6df)
 // 两面玻璃之间保持透视，留言从西侧通道正读。
 const clearPane=new T.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.18,side:T.DoubleSide,depthWrite:false,roughness:.045,metalness:.12,ior:1.5,clearcoat:1,clearcoatRoughness:.035,envMapIntensity:1.45})
 function viewingWindow(x,y,h,n,a){
  panel(x,y,fz,18.37,h,0x88afbc,a,clearPane)
  for(let i=0;i<=n;i++)B(x,y,fz+18.37*(i/n-.5),.065,h,i%3?.018:.052,0x8e9796)
  for(let t of [-1,1])B(x,y+t*h/2,fz,.1,.072,18.42,0xa4a7a1)
 }
 viewingWindow(fx-55.5,3.77,2.45,12,-pi/2)
 // 每扇玻璃独立使用实拍笔迹的透明纹理。
 const windowInk=['INK_0','INK_1','INK_2','INK_3','INK_4','INK_5','INK_6','INK_7','INK_8']
 for(const [i,src] of windowInk.entries()){
  const url=/^(?:data:|https?:\/\/|\/assets\/)/.test(src)?src:'data:image/png;base64,'+src
  const decal=new T.TextureLoader().load(url,()=>{dirty=true})
  decal.colorSpace=T.SRGBColorSpace;decal.anisotropy=4
  const inkMat=new T.MeshBasicMaterial({map:decal,side:T.DoubleSide,transparent:true,depthWrite:false,alphaTest:.025})
  panel(fx-55.54,3.79,fz+(i-4.5)*1.531,1.45,2.16,0xffffff,-pi/2,inkMat)
 }
 // Faint marker strokes on adjacent west-facing panes, below the photo inscriptions.
 for(const [i,words,height,angle] of [[4,'double L',2.975,-.052],[5,'lkr ❤lhj',2.915,.037],[9,'cjz❤wry',2.94,-.046]]){
  const note=texture(768,160,(g,w,h)=>{
   g.translate(w*.5,h*.49);g.rotate(angle);g.transform(1,0,-.13,1,0,0)
   g.textBaseline='middle';g.textAlign='center'
   let x=-words.length*30
   for(let k=0;k<words.length;k++){
    g.save();g.translate(x+30,6*sin(k*2.7+i));g.rotate(.085*sin(k*4+i))
    g.font=words[k]==='❤'?'52px "Segoe UI Symbol"':'78px "STXingkai","KaiTi","Segoe Print",cursive'
    g.fillStyle='rgba(14,22,38,'+(.49+.09*cos(k*3))+')'
    g.fillText(words[k],0,0,63);g.restore();x+=60
   }
   g.globalCompositeOperation='destination-out';g.fillStyle='rgba(0,0,0,.46)'
   for(let j=0;j<2000;j++)g.fillRect(358*sin(j*17.31),70*cos(j*3.07),2+j%6,1+j%3)
  })
  const marker=new T.MeshBasicMaterial({map:note,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false})
  panel(fx-55.548,height,fz+(i-4.5)*1.531+.1,.94,.196,0xffffff,-pi/2,marker)
 }
 // 主席台后侧最后两格留言玻璃
 const messages=jxPhoto('ATLAS_ref1700')
 messages.transparent=true;messages.depthWrite=false;messages.side=T.DoubleSide
 messages.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  vec3 rgb=diffuseColor.rgb;
  float shade647=dot(rgb,vec3(.299,.587,.114));
  diffuseColor.a*=0.94*(1.-smoothstep(.025,.18,shade647));`)
 }
 artifact(messages,fx-55.54,3.79,fz+5*1.531,3.008,1.43,-pi/2,crop647(.03,.015,.98,.94))

 const topRow=upperRise*10
 B(fx-56.81,topRow/2,fz,2.67,topRow,2*upperStart,0xe8e6df)
 B(fx-58.02,2.69,fz,.25,.28,2*upperStart,white)
 block(fx-58.02,fz,.25,upperStart*2)
 sportsFloors.unshift((X,Z)=>fx-X>=55.48&&fx-X<=58.15&&abs(Z-fz)<=upperStart?.004+topRow:undefined)
 for(let k=-4;k<=4;k++)B(fx-57.98,3.765,fz+k*2.27,.18,2.43,.18,white)
 for(let k=-12;k<=12;k++)B(fx-58.02,3.2,fz+k*upperEnd/12,.083,.82,.083,white)
 for(const [y,color] of [[3.04,0x286799],[3.29,0xf2bc41],[3.54,0xb62231]])
  rod([fx-58.02,y,fz-upperEnd],[fx-58.02,y,fz+upperEnd],.046,color)
 B(fx-53,deck+3.46,fz,5.11,.34,18.98,white)
 viewingWindow(fx-50.60,deck+5.79,4.27,12,pi/2)
 for(let t of [-1,1])grid(fx-53.05,deck+5.79,fz+t*9.24,4.96,4.27,6,1,t>0?0:pi,0x426074)
 const mid=(front+rear)/2
 // Single tiled finish above the plinth. Grout is painted into the texture.
 const tiles=texture(512,512,(c,w,h)=>{
  c.fillStyle='#984e56';c.fillRect(0,0,w,h)
  c.strokeStyle='#763d45';c.lineWidth=5;c.strokeRect(0,0,w,h)
 })
 tiles.repeat.set(6,23)
 const plinth=stageRise-.045
 B(mid,deck+plinth/2,fz,front-rear,plinth,18.4,0xeee9e0)
 B(front+.02,stage-.31,fz,.05,.53,14.91,0xb12026)
 sign('十八岁遇上高考   是成长与奋斗的双向奔赴   亦是少年逐梦最美的征程',front+.052,stage-.3,fz,14.45,.34,'#ffcd72',pi/2)
 B(front+.018,deck+.11,fz,.08,.22,18.38,0xd4cec3)
 B(mid,stage-.023,fz,front-rear+.012,.046,18.42,white,0,mat({map:tiles}))
 for(let t of [-1,1]){
  const z=fz+t*8.27
  for(let i=0;i<stageSteps-1;i++){
   let h=stageRise*(i+1)/stageSteps
   B(front+stageTread*(stageSteps-1.5-i),deck+h/2,z,stageTread,h,1.58,white)
  }
  B(rear+.034,stage+.98,z,.07,1.96,1.08,0xcdd0cf)
  B(rear+.08,stage+.91,z+t*.36,.06,.065,.15,grey)
  for(let i=0;i<16;i++){
   let h=.1+i*.088
   B(front-.15-i*.30,stage+h/2,fz+t*9.12,.302,h,.16,white)
  }
  for(let j=0;j<3;j++)rod([front,stage+.17+j*.15,fz+t*9.12],[rear,stage+1.58+j*.15,fz+t*9.12],.036,[0x286799,0xf2bc41,0xb62231][j])
  for(let i=0;i<=4;i++)Y(front-i*1.19,stage+.25+i*.35,fz+t*9.12,.033,.51,grey)
  block(mid,fz+t*9.12,front-rear+.12,.22)
  put(cube,basic,0x23232c,front-.39,stage+.219,fz+t*6.5,.42,.34,.58,0,0,-.26)
  block(front-.39,fz+t*6.5,.48,.62)
 }
 const mural=texture(2048,416,(c,w,h)=>{
  const bg=c.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#85121d');bg.addColorStop(.65,'#da3530');bg.addColorStop(1,'#a41121')
  c.fillStyle=bg;c.fillRect(0,0,w,h)
  c.strokeStyle='#ffd691';c.lineWidth=3
  for(let i=0;i<28;i++){
   c.globalAlpha=.42;c.beginPath();c.moveTo(0,320+i*4)
   for(let j=0;j<120;j++)c.lineTo(j*18,354+i*3-abs(sin(j*.19+i*.013))*53-28*sin(j*.081))
   c.stroke()
   c.globalAlpha=.74
   for(let s of [-1,1]){
    c.beginPath();c.moveTo(1730,360);c.quadraticCurveTo(1730+s*94,239+i*3,1730+s*(67+i*9),90+i*9);c.stroke()
   }
  }
  c.globalAlpha=1;c.fillStyle='#ffe19a';c.font='bold 118px STXingkai,KaiTi,serif'
  c.textAlign='center';c.fillText('破茧成蝶   一起向未来',w*.5,h*.56)
 })
 panel(rear+.029,(stage+deck+3.29)/2,fz,13.66,3.29-stageRise,0xffffff,pi/2,new T.MeshStandardMaterial({map:mural,roughness:.82,metalness:0,envMapIntensity:.28}))
 B(rear+.98,deck+3.46,fz,.18,.52,13.4,0x1d1f24)
 sign('破茧成蝶  一起向未来  ·  介休一中田径场',rear+1.09,deck+3.46,fz,12.6,.30,'#ff7548',pi/2,false,'','STXingkai,KaiTi,serif',true)
 // Red banners are mounted on the back, clear of the track.
 for(let t of [-1,1]){
  B(fx-58.17,2.19,fz+t*17.7,.07,.81,15.8,0xc21d24)
  sign('顽强拼搏    奋勇争先',fx-58.215,2.19,fz+t*17.7,9.45,.51,'#ffe196',-pi/2,false,'','STXingkai,KaiTi,serif',true)
 }
 for(let i=-6;i<=6;i++)Y(rear+.51,deck+3.282,fz+i*1.36,.085,.02,0xffe8c8)

 B(fx-52.88,deck+8.16,fz,11.13,.451,42.5,white)
 for(let j=-3;j<=3;j++)for(let t of [-1,1]){
  let x=fx-52.72+t*4.5,z=fz+j*6.07
  if(abs(j)>1){B(x,deck+4,z,.39,8,.41,white);block(x,z,.39,.41)}
  B(x,deck+8.98,z,.21,1.25,.21,grey)
 }
 for(let i=-3;i<=4;i++){
  let z=fz+(i-.5)*6.07,x=fx-52.72
  Y(x,deck+11.85,z,.063,7.04,grey)
  for(let t of [-1,1])rod([x,deck+15.26,z],[x+t*6.54,deck+9.79,z],.031,grey)
  for(let t of [-1,1])if(abs(i-.5+t*.5)<=3)rod([x,deck+15.26,z],[x,deck+12.54,z+t*3.035],.022,grey)
  if(i<4)rod([x,deck+15.26,z],[x,deck+15.26,z+6.07],.027,grey)
  for(let k=0;k<10;k++)rod([x-6.54+k*1.308,deck+9.55-(k%2)*.75,z],[x-6.54+(k+1)*1.308,deck+9.55-(1-k%2)*.75,z],.045,grey)
 }
 const membrane=(()=>{
  const b=geoBuilder(),steps=8
  let p=(x,z,t)=>[x*t,3.15*(1-t)**1.6+.23*t*(abs(x)/6.54)*(abs(z)/3.035),z*t]
  const corners=[[-6.54,-3.035],[-6.54,3.035],[6.54,3.035],[6.54,-3.035]]
  for(let k=0;k<4;k++){
   let a=corners[k],c=corners[(k+1)%4]
   const pt=(i,t)=>p(a[0]+(c[0]-a[0])*i/steps,a[1]+(c[1]-a[1])*i/steps,t)
   for(let j=0;j<6;j++)for(let i=0;i<steps;i++){
    let t=.036+.964*j/6,s=t+.964/6
    b.quad(pt(i,t),pt(i,s),pt(i+1,s),pt(i+1,t))
   }
  }
  let top=corners.map(([x,z])=>p(x,z,.036))
  b.quad(...top)
  return b.finish()
 })()
 const cloth=mat({side:T.DoubleSide})
 for(let i=-3;i<=3;i++)put(membrane,cloth,0xf4f4f0,fx-52.72,deck+9.57,fz+i*6.07,1,1,1)
 for(let t of [-1,1])B(fx-52.72+t*6.54,deck+9.565,fz,.11,.185,42.49,white)


 area='田径场 · 裁判台'
 {
  const center=fz+58,y=deck+.035,n=16,d=.44,h=.284,L=n*d+1.45
  const start=fx-21.645-L/2,width=3.66
  sideFront(start,center,()=>{
  const x=0,z=0
  B(x,y,z+L/2,width+.16,.12,L,white)
  for(let i=0;i<n;i++){
   const depth=i===n-1?d+1.45:d,v=z+i*d+depth/2
   B(x,y+(i+1)*h-.142,v,width,h,depth,white)
   B(x,y+(i+1)*h,z+i*d+.04,width-.01,.018,.063,grey)
  }
  for(let t of [-1,1]){
   const u=x+t*(width/2+.01)
   rod([u,y,z],[u,y+n*h-.12,z+n*d],.11,white)
   rod([u,y+.97,z],[u,y+n*h+.97,z+n*d],.028,white)
   rod([u,y+n*h+.97,z+n*d],[u,y+n*h+.97,z+L],.028,white)
   for(let i=0;i<=n;i+=2)Y(u,y+i*h+.47,z+i*d,.025,1.03,white)
   Y(u,y+(n*h+.97)/2,z+L,.054,n*h+.97,white)
   rod([u,y,z+L],[u,y+n*h/2,z+n*d/2],.047,grey)
   block(u,z+L/2,.085,L)
  }
  B(x,y+n*h+.97,z+L,width+.06,.05,.05,white)
  block(x,z+L,width+.06,.08)
  },1)
  sportsFloors.push((X,Z)=>{
   const u=X-start
   if(abs(Z-center)<=width/2&&u>=0&&u<=L)return y+.01+h*min(n,1+Math.floor(u/d))
  })
 }
 // Three separate hoists on the east centreline. The centre flag and mast are larger.
 area='田径场 · 东侧旗台'
 B(fx+49.57,deck+(firstRise-.10)/2,fz,3.86,firstRise-.10,18,0xb58551)
 B(fx+49.57,deck+firstRise-.05,fz,3.91,.10,18,0x83a9ba)
 sportsFloors.push((X,Z)=>abs(X-fx-49.57)<=1.93&&abs(Z-fz)<=9?deck+firstRise+.004:undefined)
 for(let i=-1;i<=1;i++)block(fx+49.64,fz+i*4.5,.63,.63)
 for(let i=-1;i<=1;i++){
  let x=fx+49.64,z=fz+i*4.5,top=deck+(i?11.4:12.77)
  let shaft=new T.CylinderGeometry(.064,.101,1,12)
  Y(x,deck+firstRise+.16,z,.349,.32,0x777e80)
  Y(x,deck+firstRise+.37,z,.236,.11,0xe2e5e5)
  Y(x,(top+deck+firstRise+.45)*.5,z,1,top-deck-firstRise-.27,post,shaft)
  Y(x,top+.15,z,1,.14,gold,new T.CylinderGeometry(.108,.069,1,16))
  rod([x-.081,top-.022,z+.057],[x-.098,deck+1.36,z+.065],.009,0xece5d4)
  clothFlag(x,top,z+.084,i?2.75:3.22,-pi/2,i!==0)
 }
 
 // Southeast corner at upper grade, west of the upper flight. Front points south.
 area='田径场 · 校训石'
 {
  const x=stoneX,z=stoneZ
  ground(x,z,6.18,1.68,0xc2b7a3,.05,paving)
  B(x,.204,z,5.75,.408,1.25,0x1b1b23)
  B(x,.415,z,5.77,.04,1.26,0x39363c)
  const rock=new T.Shape()
  rock.moveTo(-2.25,0);rock.lineTo(-2.216,1.67);rock.lineTo(-1.94,2.14)
  rock.lineTo(.56,2.19);rock.bezierCurveTo(1.07,2.2,1.34,1.8,1.54,1.43)
  rock.bezierCurveTo(1.84,.93,2.15,.74,2.24,0);rock.closePath()
  put(new T.ExtrudeGeometry(rock,{depth:.72,bevelSize:.054,bevelThickness:.06,bevelSegments:4}),basic,0xafa59d,x,.435,z-.36,1,1,1)
  const face=new T.ShapeGeometry(rock),{position,uv}=face.attributes
  for(let i=0;i<position.count;i++)uv.setXY(i,(750+315*position.getX(i))/1500,(26+315*position.getY(i))/760)
  const inscription=jxPhoto('ATLAS_stone0');inscription.emissiveMap=inscription.map;inscription.emissive.setScalar(.55)
  put(face,inscription,0xffffff,x,.435,z+.424,1,1,1)
  block(x,z,5.75,1.26)
 }
 
// Two tree rows outside the retaining wall. Keep approaches and the stone clear.
 for(let i=-91;i<=91;i+=5.8){

  if(abs(i-83)>5.2)trees.push([fx-65,fz+i,11.2,0])
 }
}


area='篮球场 · 排球场'
const hoops=[],rimOffset=12.54,rimHeight=3.05,courtRed=0xc6584f,netGreen=0x0b6344
// The teal sports coating shares the grass shader but is a hard playing surface.
function onCourtDeck(x,z,margin=0){
 return x>=-267-margin&&x<=-141+margin&&z>=-178.5-margin&&z<=-17.5+margin
}
// Colour seams belong in the clearance strips, never inside a court.
for(let [l,r,end] of [[-267,-192,-83.4],[-192,-141,-52.4]]){
 ground((l+r)/2,(end-178.5)/2,r-l,end+178.5,0x298b79,.05,grass)
 ground((l+r)/2,(end-17.5)/2,r-l,-17.5-end,0xbf5047,.05,grass)
}
const netCord=cube.clone(),netCount=12
let netMesh
// 局部 +Y 是绳尾。按篮圈位置分配阵风相位，断绳的短端摆幅较小。
const twine=mat()
twine.onBeforeCompile=shader=>{
 shader.uniforms.netTime=uTime
 shader.vertexShader='uniform float netTime;\n'+shader.vertexShader.replace('#include <project_vertex>',[
 'vec4 mvPosition=instanceMatrix*vec4(transformed,1.);',
 'vec3 hook=instanceMatrix[3].xyz-.5*instanceMatrix[1].xyz;',
 'float phase=hook.x*.84+hook.z*.31;',
 'float tail=(position.y+.5)*length(instanceMatrix[1].xyz);',
 'float gust=sin(netTime*2.7+phase)+.36*sin(netTime*5.2+phase*2.);',
 'mvPosition.xz+=tail*vec2(.124*gust,.068*cos(netTime*3.7+phase));',
 'mvPosition.y+=tail*.012*gust*gust;',
 'mvPosition=modelViewMatrix*mvPosition;',
 'gl_Position=projectionMatrix*mvPosition;'
 ].join('\n'))
}
const basketRim=new T.TorusGeometry(.24,.029,6,18)
for(let i=0;i<5;i++)for(let j=0;j<(i<3?3:4);j++){
 let x=-253.6+i*24.8,z=-161.6+j*31.18
 hoops.push([x,z])
}
for(const [x,z] of hoops){
 outline(x,z,15,28);ground(x,z,15,.092,white,.085);ring(x,z,1.8,.092,white,.09,0,tau,32)
 for(let s of [-1,1]){
 let u=z+s*14.61,v=z+s*rimOffset
 ground(x,z+s*11.1,4.89,5.8,courtRed,.064)
 outline(x,z+s*11.1,4.9,5.8)
 ring(x,z+s*8.2,1.8,.084,white,.09,0,tau,28)
 ring(x,v,6.74,.084,white,.09,s>0?pi/2:-pi/2,s>0?pi*1.5:pi/2,46)
 for(let t of [-1,1])ground(x+t*6.74,z+s*13.27,.084,1.46,white,.09)
 B(x,.28,u,.91,.48,1.22,netGreen);B(x,1.56,u,.23,2.72,.23,netGreen)
 line([x,1.94,u],[x,3.24,v+.5*s],.081,netGreen)
 B(x,3.48,v+.35*s,1.82,1.1,.073,white)
 for(let t of [-1,1]){B(x+.31*t,3.31,v+.301*s,.035,.49,.023,courtRed);B(x,3.31+t*.236,v+.301*s,.66,.039,.024,courtRed)}
 put(basketRim,basic,red,x,rimHeight,v,1,1,1,0,pi/2)
 for(let k=0;k<netCount;k++)for(let sign of [-1,1]){
  const a=k*tau/netCount,b=a+sign*tau/netCount
  const phase=Math.floor(abs(x*4+v*7))%12,j=(k+phase+12)%12
  const torn=j===0||j===1||j===2&&sign<0||j===9&&sign>0
  const drop=torn?.066+.12*(.5+.5*sin(k*13+v+sign)):.32+.036*sin(3*b+phase)
  const angle=torn?a+sign*.18:b,r=torn?.208:.148
  line([x+.23*sin(a),3.04,v+.23*cos(a)],[x+r*sin(angle),3.04-drop,v+r*cos(angle)],.008,j%4?0xe7dfcb:0xbfb6a2,twine,netCord)
 }
 }}
const badmintonTop=.061+(.901+.546+.016)*humanScale
for(let j=0;j<2;j++)for(let i=2;i<(j?5:9);i++){
 let x=-259+i*13.72,z=-35-j*31
 ground(x,z,11.25,21,0x346697,.07);outline(x,z,9,18);ground(x,z,9,.11,white,.09)
 for(let s of [-1,1])Y(x+s*5,(badmintonTop+.07)/2,z,.055,badmintonTop-.07,white)
 for(let t=0;t<6;t++)B(x,badmintonTop-.016-t*.11,z,10,.032,.027,t?ink:white)
 for(let i=-40;i<=40;i++)B(x+i*.125,badmintonTop-.291,z,.012,.56,.014,ink);block(x,z,10,.11)}
area='篮球场 · 菱形围网'
// Keep fractional wire coverage in mipmaps so distant panels stay see-through.
const meshScreen=map=>mat({side:T.DoubleSide,map,transparent:true,depthWrite:false,forceSinglePass:true})
const wireMat=meshScreen(texture(1024,640,(g,w,h)=>{
 g.strokeStyle='#ffffff';g.lineWidth=2.7
 for(let i=-1;i<=16;i++)for(let j=-1;j<=10;j++){
  const u=i*64,v=j*64
  g.beginPath();g.moveTo(u,v+32);g.lineTo(u+29,v+2);g.lineTo(u+35,v+2)
  g.lineTo(u+64,v+32);g.lineTo(u+35,v+62);g.lineTo(u+29,v+62)
  g.closePath();g.stroke()
 }
}))
const climbRails=[]
function courtFence(x,z,n,dx,dz){
 climbRails.push({x,z,dx, dz,n})
 let w=Math.hypot(dx,dz),a=atan2(-dz,dx)
 for(let j=0;j<=n;j++){
 let xx=x+dx*j,zz=z+dz*j
 B(xx,2.11,zz,.113,4.22,.113,netGreen);B(xx,.19,zz,.22,.33,.22,grey)
 if(j===n)break
 xx+=dx/2;zz+=dz/2
 for(let h of [.23,2.12,4.02])B(xx,h,zz,w,.073,.074,netGreen,a)
 for(let y of [1.18,3.07])panel(xx,y,zz,w,1.9,netGreen,a,wireMat)
 }
 block(x+n*dx/2,z+n*dz/2,n*w,.126,a)
}
for(let z of [-83.4,-50.5])courtFence(-267,z,9,3,0)
courtFence(-240,-83.4,9,0,(-50.5+83.4)/9)
courtFence(-240,-50.5,8,0,(-22.4+50.5)/8)
courtFence(-240,-20.2,1,0,2.7)
for(let h of [2.12,4.02])B(-240,h,-21.3,2.2,.073,.074,netGreen,pi/2)
panel(-240,3.07,-21.3,2.2,1.9,netGreen,-pi/2,wireMat)
area='西侧排球场'
const westVolleyball=[[-252,-35],[-252,-66]]
// Mipmapped square mesh, with a separate bottom tape and white suspension band.
const volleyNet=meshScreen(texture(2000,200,(g,w,h)=>{
 g.fillStyle='#ffffff'
 for(let i=0;i<w;i+=20)g.fillRect(i,0,2.3,h)
 for(let j=0;j<h;j+=20)g.fillRect(0,j,w,2.3)
}))
for(const [x,z] of westVolleyball){
 ground(x,z,17,29,0x2766a1,.058)
 ground(x,z,9,18,0x367fb2,.067)
 outline(x,z,9,18,.081)
 ground(x,z,8.9,.066,white,.083)
 panel(x,1.99,z,10,1,0x162836,0,volleyNet)
 B(x,2.46,z,10,.072,.045,white)
 B(x,1.51,z,10,.05,.03,white)
 block(x,z,10.5,.09)
 for(const side of [-1,1]){
  ground(x,z+side*3,8.9,.065,white,.083)
  const post=x+side*5.28
  Y(post,1.36,z,.067,2.6,0xced6d7)
  Y(post,.89,z,.133,1.66,0x174784)
  Y(post,.1,z,.2,.072,0x49515c)
  for(const y of [.24,1.59])Y(post,y,z,.136,.046,white)
  for(const y of [1.51,2.46])line([x+side*5,y,z],[post,y,z],.015,white)
  const antenna=x+side*4.5
  B(antenna,1.99,z,.057,1,.049,white)
  for(let k=0;k<8;k++)Y(antenna,2.546+.1*k,z,.019,.1,k%2?white:0xdc302b)
  for(const t of [-1,1]){
   const u=x+t*4.5
   ground(u,z+side*9.29,.06,.16,white,.082)
   for(let k=0;k<5;k++)ground(u+t*(.28+.35*k),z+side*3,.15,.065,white,.082)
  }
 }
}
area='小体育馆'
B(-193,2.57,-11,27,5.14,10,0xbac7cd);block(-193,-11,27,10)
B(-193,.36,-11,27.13,.71,10.12,con)
for(let t of [-1,1]){
 put(cube,basic,0x7592a4,-193,5.61,-11+t*2.65,27.62,.18,5.39,0,t*.18)
 for(let k=-13;k<=13;k++)line([-193+k,6.2,-11],[-193+k,5.23,-11+5.3*t],.055,white,basic,cube)
 for(let k=-3;k<=3;k++)grid(-193+k*3.7,3.43,-11+t*5.08,3.26,1.76,3,2,t>0?0:pi)
 for(let k=0;k<18;k++)B(-193+t*13.5,5.13+.026*k,-11,.12,.06+.052*k,10-k*.55,0xbac7cd)
 grid(-193+13.58*t,1.61,-11,3.2,3.1,4,2,t*pi/2)
 B(-193+14.22*t,3.27,-11,1.62,.14,4,white)
}
sign('小体育馆',-179.39,4.25,-11,5,.82,'#274962',pi/2)
area='篮球场 · 菱形围网'
for(let x of [-267,-141])for(let [a,b] of [[-178.5,-134],[-129.6,-86],[-81.6,-17.5]]){
 let n=Math.round((b-a)/3);courtFence(x,a,n,0,(b-a)/n)
}
for(let z of [-178.5,-17.5]){
 courtFence(-267,z,20,3,0);courtFence(-201,z,20,3,0)
}
for(let t of [-1,1])for(let i=-60;i<=60;i+=5){
 let z=-99+i
 if(abs(z+132)>5&&abs(z+84)>5)trees.push([-204+t*65,z,7.2,0])
 if(abs(i)>4&&!(i>6&&i<26))trees.push([-204+i,-99+t*83,8,0])
}
// Tiered west sideline, with the west entrances kept at court level.
area='篮球场 · 西侧台阶'
const westSteps={edge:-264.38,tread:.59,rise:.18,count:4,runs:[[-177.6,-134.6],[-129,-86.6],[-81,-51.2]]}
// One solid per tier. Filter the joint and nosing in the surface shader
// instead of drawing overlapping stone caps and strips at the same depth.
const stepStone=surface(`
 vec3 n=abs(inverseTransformDirection(normal,viewMatrix));
 float inset=${westSteps.edge}-wp.x;
 float jointDist=abs(fract(wp.z/3.+.5)-.5)*3.;
 float edgeDist=abs(mod(inset,${westSteps.tread})-.06);
 vec2 aa=max(.0001*vec2(1.),.5*fwidth(wp.xz));
 vec2 width=vec2(.014,.007);
 vec2 lines=(1.-smoothstep(width-aa,width+aa,vec2(edgeDist,jointDist)))*min(vec2(1.),width/aa);
 float top=step(.9,n.y);
 float lip=step(${westSteps.rise}-.048,mod(wp.y-.05,${westSteps.rise}));
 outgoingLight*=mix(vec3(.52,.53,.49),vec3(1.),max(top,lip));
 outgoingLight*=1.-top*max(.66*lines.x,.46*lines.y);
`,'detail')
for(const [start,end] of westSteps.runs){
 const {edge,count,tread,rise}=westSteps
 for(let i=0;i<count;i++){
  const x=edge-(i+.5)*tread,top=.05+(i+1)*rise,z=(start+end)/2,d=end-start-i*.8
  B(x,top/2,z,tread,top,d,0xd4cec0,0,stepStone)
 }
}
// 东侧偏北的门洞。上方固定网，门扇在各自的铰链轴上转动。
const courtDoors=[],pitchDoors=[],gateTie=new T.Group()
let pitchDoorManual=0,pitchDoorOpen=0
{
 const z=-131.8,x=-141,steel=0x142332,oldArea=area,oldBase=base
 area='篮球场 · 北门横梁'
 function tornEdge(i){
  const a=tau*i/72,r=1+.044*sin(9*a)+.028*cos(17*a)+.035*sin(23*a)
  return [.683+.171*cos(a)*r,.5+.438*sin(a)*r]
 }
 const mesh=(cols,rows,torn=false)=>meshScreen(texture(cols*28,rows*28,(g,w,h)=>{
  g.strokeStyle='#fff';g.lineWidth=1.52
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const a=i*28+2*sin(i*3+j*.85),b=j*28+1.75*sin(i*1.23+j*4)
   g.beginPath();g.moveTo(a-14,b);g.lineTo(a-2,b-13);g.lineTo(a+2,b-13)
   g.lineTo(a+14,b);g.lineTo(a+1,b+14);g.closePath();g.stroke()
  }
  if(torn){
   g.globalCompositeOperation='destination-out';g.fillStyle='#fff';g.beginPath()
   for(let i=0;i<72;i++){const [u,v]=tornEdge(i);g.lineTo(w*u,h*v)}
   g.closePath();g.fill()
  }
 }))
 for(const s of [-1,1])line([x,.05,z+s*2.15],[x,4.19,z+s*2.15],.053,steel)
 for(const h of [2.24,4.16])line([x,h,z-2.16],[x,h,z+2.16],.038,steel)
 panel(x,3.2,z,4.3,1.92,steel,-pi/2,mesh(36,17))
 // 门前砖面与球场相接
 brickRect(-138,z,6,4.35,.081)
 oldBase.add(gateTie);base=gateTie;area='北门 · 绑绳'
 for(let i=0;i<18;i++){
  const p=t=>[x-.46+.046*cos(t),1.18+.023*sin(2*t),z+.21*sin(t)]
  line(p(tau*i/18),p(tau*(i+1)/18),.012,0x544f35)
 }
 const intact=mesh(17,9)
 for(const s of [-1,1]){
  area='篮球场 · 北门'+s
  const leaf=new T.Group()
  oldBase.add(leaf);base=leaf
  leaf.position.set(x,0,z+s*2.08)
  const angle=s*pi/2
  leaf.rotation.y=angle+s*.23
  courtDoors.push({leaf,angle,s})
  for(const y of [.14,1.13,2.12])B(.997,y,0,2.05,.059,.057,steel)
  for(const u of [0,1.995])B(u,1.13,0,.062,2,.06,steel)
  for(const y of [.38,1.86])line([0,y-.081,0],[0,y+.081,0],.047,0x35404b)
  for(const h of [.635,1.625])panel(.997,h,0,1.95,.96,steel,0,s<0&&h<1?mesh(17,9,true):intact)
  for(const h of [.38,1.86])B(-.045,h,0,.15,.054,.054,steel)
  if(s<0){
   // 断丝和镂空沿同一圈不规则椭圆生成。
   for(let i=0;i<72;i++){
    const [u,v]=tornEdge(i),a=tau*i/72
    const p=[.022+1.95*u,1.115-.96*v,0]
    if(i%5===0||i%7===1){
     const l=.025+.046*abs(sin(i*13))
     const q=[p[0]-l*cos(a),p[1]+l*sin(a),.023*sin(i)]
     line(p,q,.0038,steel)
     line(q,[q[0]+.015*sin(i),q[1]+.012*cos(i),q[2]+.012],.0032,steel)
    }
   }
  }
  for(const u of [.066,1.93])line([u,2.03,.034],[u,2.06,.034],.012,0x949895)
 }
 area=oldArea;base=oldBase
}
{
 const oldArea=area,oldBase=base
 const leaf=new T.Group()
 area='西侧排球场 · 网门'
 oldBase.add(leaf);base=leaf
 leaf.position.set(-240,0,-22.34)
 const angle=-pi/2
 leaf.rotation.y=angle+.18
 pitchDoors.push({leaf,angle})
 for(const y of [.15,1.11,2.06])B(1.04,y,0,2.08,.058,.058,netGreen)
 for(const u of [0,2.06])B(u,1.105,0,.06,1.97,.06,netGreen)
 for(const y of [.42,1.82])line([0,y-.08,0],[0,y+.08,0],.048,0x35404b)
 for(const h of [.63,1.585])panel(1.03,h,0,2,.9,netGreen,0,wireMat)
 B(2.02,1.11,.08,.06,.16,.14,0x35404b)
 area=oldArea;base=oldBase
}
function updateCourtDoors(p){
 const distance=Math.hypot(p.x+141,p.z+131.8)
 const opening=clamp((4.2-distance)/2,0,1)
 gateTie.visible=opening===0
 for(const {leaf,angle,s} of courtDoors)leaf.rotation.y=angle+s*(.23+opening*1.22)
 const pDist=Math.hypot(p.x+240,p.z+21.3)
 const goal=max(pitchDoorManual,clamp((4.2-pDist)/2,0,1))
 if(abs(goal-pitchDoorOpen)>.002){pitchDoorOpen+=(goal-pitchDoorOpen)*.22;if(typeof dirty!=='undefined')dirty=true}
 else pitchDoorOpen=goal
 for(const {leaf,angle} of pitchDoors)leaf.rotation.y=angle+.18+pitchDoorOpen*1.32
}
area='篮球场 · 运动群雕'
const sportsBase={x:-143.45,z:-98,half:2.32,wing:6.15,front:3.16,run:.68}
function sportsStepY(x,z){
 const {x:sx,z:sz,half,wing,front,run}=sportsBase
 const u=abs(z-sz),v=sx-x
 if(u<=half||u>wing||v>front||v< -1.722)return null
 if(v<front-4*run)return .78
 return .063+.178*min(4,1+Math.floor((front-v)/run))
}
{
 const {x:sx,z:sz,half,wing,front,run}=sportsBase
 const granite=stoneFinish(909,.39,53),tile=stoneFinish(24,.28,46)
 const stone=0xa7543d,trim=0xbd654e
 // The red stone rostrum has a square landing, curved apron and flanking stairs.
 B(sx,.398,sz,3.46,.796,2*half,stone,0,granite)
 for(let i=-2;i<=2;i++)for(let k=0;k<4;k++)B(sx+(k-1.5)*.87,.827,sz+2*i*half/5,.863,.066,2*half/5-.007,trim,0,tile)
 const roundFront=new T.CylinderGeometry(1,1,1,48,1,false,pi,pi)
 Y(sx-1.734,.406,sz,1.54,.812,0xcb957c,roundFront,granite)
 Y(sx-1.735,.818,sz,1.584,.079,trim,roundFront,tile)
 for(let i=0;i<32;i++){
  const t=pi*(i+.5)/32
  for(let [y,h,r] of [[.406,.71,1.548],[.743,.046,1.562]])
   B(sx-1.734-r*sin(t),y,sz+r*cos(t),.144,h,.042,[0xb95a40,0xaf4731,0xab4f37,0xb75a42][(i*7+i%3)%4],-t,granite)
 }
 for(let s of [-1,1]){
  for(let i=0;i<4;i++){
   const h=.063+.178*(i+1),x=sx-front+(i+.5)*run,z=sz+s*(half+wing)/2
   B(x,h/2,z,run,h-.017,wing-half,stone,0,granite)
   for(let j=0;j<4;j++)B(x-.008,h-.012,sz+s*(half+(j+.5)*(wing-half)/4),run+.008,.024,(wing-half)/4-.006,trim,0,tile)
  }
  B(sx+.642,.39,sz+s*(half+wing)/2,2.16,.78,wing-half,stone,0,granite)
 }
 hedge(sx+2.076,sz,.635,15,1.06)
 B(sx-1.65,.882,sz,.418,.044,.78,0x48423b,0,tile)
 B(sx-1.65,.91,sz,.367,.015,.736,0x887957,0,tile)
 block(sx,sz,3.49,2*half)
 for(let j=0;j<6;j++){
  const v=(j+.5)/6*1.54
  block(sx-1.73-v,sz,.268,2*sqrt(1.54**2-v**2))
 }
 const steel=mat({roughness:.243,metalness:.86,envMapIntensity:1.02})
 // Warm paving and dark treetops around the court interrupt the sky reflection.
 steel.customProgramCacheKey=()=>'court-steel-v1'
 steel.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float trees=.21+.065*sin(r.z*26.+r.x*19.)+.054*cos(r.x*64.);
   float horizon=smoothstep(trees-.12,trees+.095,r.y);
   float floorWeight=1.-smoothstep(-.31,.03,r.y);
   float variation=sin(7.*r.x+3.*r.z)*sin(9.*r.z-4.*r.y);
   float glint=pow(max(0.,dot(r,normalize(vec3(-.87,.27,-.56)))),48.);
   vec3 tint=mix(vec3(.26,.29,.18),vec3(.92,.86,.83),horizon);
   float shadow=.56+.14*variation+.095*sin(8.*r.y+4.*r.z);
   tint=mix(tint,vec3(1.14,1.03,.96)*shadow,floorWeight);
   outgoingLight*=tint+glint*1.37;
   #include <opaque_fragment>`)
 }
 const chrome=steel.clone();chrome.onBeforeCompile=steel.onBeforeCompile
 chrome.customProgramCacheKey=steel.customProgramCacheKey;chrome.roughness=.146;chrome.metalness=.957
 // Photo space (x, y, depth), converted to a right-handed model facing the court.
 const scale=1/151,pt=([x,y,d])=>V(x-993,990-y,d),from=p=>[p.x+993,990-p.y,p.z]
 const pos=[],index=[],colors=[]
 function section(rings,tint=1){
  const first=pos.length/3,n=rings[0].length
  for(const [j,ring] of rings.entries())for(let k=0;k<n;k++){
   pos.push(...ring[k].toArray());colors.push(tint,tint*.98,tint*.936)
   let a=first+(j-1)*n+k,b=first+(j-1)*n+(k+1)%n
   if(j)index.push(a,a+n,b,b,a+n,b+n)
  }
  const end=first+n*(rings.length-1)
  for(let i=1;i<n-1;i++)index.push(first,first+i,first+i+1,end,end+i+1,end+i)
 }
 // Faceted tapered muscle masses with changing roll and a narrow welded edge.
 function sweep(p,q,profile,n=10,tint=1,normal=V(0,0,1)){
  const a=pt(p),b=pt(q),axis=b.clone().sub(a).normalize()
  if(abs(normal.dot(axis))>.96)normal=V(1,0,0)
  const u=V().crossVectors(axis,normal).normalize(),v=V().crossVectors(u,axis)
  section(profile.map(([t,w,h=w,roll=0,offset=0])=>{
   const c=a.clone().lerp(b,t).addScaledVector(v,offset)
   return Array.from({length:n},(_,i)=>{
    const phi=tau*i/n+roll
    return c.clone().addScaledVector(u,w*cos(phi)).addScaledVector(v,h*sin(phi))
   })
  }),tint)
 }
 const rod=(p,q,r,b=r,tint=1)=>sweep(p,q,[[0,r],[1,b]],7,tint)
 function limb(p,q,r,type){
  const rows=type===0?[[0,.67],[.21,1],[.5,.9],[.85,.56],[1,.51]]:
    type===1?[[0,.725],[.23,.97],[.48,.92],[.88,.54],[1,.55]]:
    type===2?[[0,.84],[.22,1.12],[.51,.98],[.84,.77],[1,.57]]:
    [[0,.64],[.24,1.02],[.45,.91],[.84,.52],[1,.49]]
  sweep(p,q,rows.map(([t,k])=>[t*1.076-.038,r*k,r*k*(type===2?1.08:.93),.08*t,r*.074*sin(t*pi)]),9)
 }
 function leg(hip,knee,ankle,toe,r){
  limb(hip,knee,r,0);limb(knee,ankle,r*.688,1)
  if(ankle[1]<900){
   sweep(ankle,toe,[[-.15,14,14],[.16,16,17],[.56,12,15],[.94,9,14],[1,4,8]],8,1,V(0,1,0))
   return
  }
  const heel=pt(ankle),end=pt(toe),forward=end.clone().sub(heel);forward.y=0
  const length=forward.length();forward.normalize()
  const across=V(forward.z,0,-forward.x)
  section([[-5,-11,length,12],[-1,-13,length+2,14],[10,-12,length,14],[18,-11,length*.48,13],[32,-10,12,12]].map(([y,b,f,w])=>
   [[w,0],[w*.95,f*.79],[w*.6,f],[-w*.53,f],[-w,f*.82],[-w,0],[-w*.66,b],[w*.66,b]].map(([x,d])=>{
    const v=heel.clone().addScaledVector(across,x).addScaledVector(forward,d);v.y=y;return v
   })))
  shade(sx-(ankle[2]+toe[2])/302,sz+((ankle[0]+toe[0])*.5-993)*scale,.59,.68,.865)
 }
 function arm(shoulder,elbow,wrist,fingers,ball){
  limb(shoulder,elbow,19,2);limb(elbow,wrist,17,3)
  const w=pt(wrist),f=pt(fingers),normal=ball?w.clone().sub(pt(ball)).normalize():V(0,1,0)
  const across=V().crossVectors(f.clone().sub(w),normal).normalize()
  const palm=w.clone().lerp(f,.52)
  if(ball){const c=pt(ball);palm.sub(c).normalize().multiplyScalar(44).add(c)}
  sweep(wrist,from(palm),[[-.15,8,7],[.55,13,8],[1,12,6]],8,1,normal)
  for(let j=-1.5;j<=1.5;j++){
   const p=palm.clone().addScaledVector(across,j*5.5),q=f.clone().addScaledVector(across,j*6.4)
   if(ball){
    const c=pt(ball)
    q.sub(c).normalize().multiplyScalar(41).add(c)
    if(q.distanceTo(p)>48)q.lerp(p,.33)
   }
   const mid=p.clone().lerp(q,.5).addScaledVector(normal,2.6)
   rod(from(p),from(mid),3.53,3.12);rod(from(mid),from(q),3.16,2.16)
  }
  rod(from(w.clone().lerp(palm,.57)),from(palm.clone().addScaledVector(across,17).addScaledVector(normal,-6)),5,3.6)
 }
 function head(p,angle,tilt){
  const c=pt(p),r=new T.Euler(tilt,angle,0,'YXZ')
  const face=(x,y,z)=>V(x,y,z).applyEuler(r).add(c)
  function planeRings(rows,tint){
   section(rows.map(([y,w,front,back,drift=0])=>[[w,0],[.86*w,.69*front],[.46*w,front],[0,front+1],[-.46*w,front],[-.86*w,front*.69],[-w,0],[-.91*w,-back*.65],[-.49*w,-back],[.49*w,-back],[.91*w,-back*.65]].map(([x,z])=>face(x,y+drift*z/30,z))),tint)
  }
  planeRings([[-35,11,22,-9],[-29,19,25,5],[-11,26,25,20],[-3,27,23,25],[4,27,26,26],[12,26,25,27],[27,17,16,18]])
  planeRings([[6,27,25,29,6],[18,29,27,29],[30,23,20,23],[35,11,11,13]],.86)
  for(const s of [-1,1]){
   rod(from(face(1,4,26)),from(face(21*s,7,18)),3.1,2.2)
   rod(from(face(s*5,0,25)),from(face(s*16,1,22)),1.3,1,.42)
   rod(from(face(s*26,-9,0)),from(face(s*27,3,0)),3.8,4.8,.88)
  }
  section([[-11,6,34],[-6,5,32],[5,2,27]].map(([y,w,z])=>[face(w,y,22),face(0,y,z),face(-w,y,22),face(0,y,17)]))
  rod(from(face(-8,-19,25)),from(face(8,-19,25)),1,1,.45)
 }
 function torso(rows,top,yaw,tilt){
  const rim=rows.map(([x,y,z,w,d,slope=0,twist=0,vee=0])=>{
   const ring=[]
   for(let k=0;k<12;k++){
    const u=cos(k*pi/6),v=sin(k*pi/6)
    ring.push(pt([x+w*u,y+slope*u+vee*max(v,0)**5,z+twist*u+d*v]))
   }
   return ring
  })
  section(rim)
  const [x,y,z]=rows[rows.length-1]
  sweep([x,y+13,z],top,[[0,33,27],[.43,21,19],[1,19,18]],9)
  const trim=rim[rim.length-2]
  for(let i=0;i<6;i++)rod(from(trim[i]),from(trim[i+1]),2.4,2.4,.69)
  head(top,yaw,tilt)
 }
 // Low dribble. A wide stance puts both soles on the same granite slab.
 torso([[1026,860,102,30,21],[1027,839,102,49,33],[1025,824,104,38,28],[1024,797,104,38,28,0,0,6],[1024,788,107,41,30,1,0,4],[1025,784,108,45,34,2,0,4],[1029,744,111,65,38,10,-9,10],[1028,717,109,70,36,14,-11,16],[1027,700,106,37,26,9,-4,8]], [1073,696,128],.87,.25)
 leg([1004,836,106],[919,856,136],[848,968,127],[800,981,153],32)
 leg([1048,840,98],[1095,887,128],[1025,963,88],[1054,979,126],33)
 arm([971,709,119],[864,722,128],[822,797,135],[830,858,156],[860,841,136])
 arm([1091,736,98],[1118,818,104],[1141,900,143],[1193,926,165])
 // The centre athlete arches left and balances a ball on the raised hand.
 torso([[965,705,0,28,23],[966,678,0,51,34,-13],[975,629,6,40,31,-11],[977,607,8,38,30,-9],[970,585,6,47,35,-11],[936,557,8,62,39,2,16,10],[914,519,7,64,38,5,17,21],[910,506,6,60,36,6,16,18],[916,489,7,31,27,3,12,12]],[928,454,33],.99,.15)
 leg([948,681,7],[958,807,6],[893,963,12],[888,979,60],30)
 leg([989,677,-3],[1033,809,19],[982,967,-4],[985,978,38],31)
 arm([866,521,-8],[762,521,3],[791,415,12],[756,374,16],[795,370,12])
 arm([967,526,24],[1012,614,59],[929,657,57],[898,700,63])
 // Upper figure. The raised leg meets the second ball and the trailing foot
 // touches the athlete below to keep the original interlocked silhouette.
 torso([[964,477,-72,29,21],[961,454,-68,43,33,3],[976,418,-64,35,26,4],[1000,382,-60,42,30,13],[1026,356,-61,52,34,17,4,12],[1028,326,-57,54,33,15,8,13],[1032,315,-53,32,25,12,12]],[1050,294,-36],1.21,-.26)
 leg([949,447,-61],[934,373,-28],[840,390,1],[818,396,9],30)
 leg([987,456,-70],[1037,573,-51],[979,635,-16],[948,646,-5],31)
 arm([1000,318,-33],[1078,230,-12],[1124,229,-7],[1155,219,3])
 arm([1054,343,-68],[1124,295,-48],[1187,247,-28],[1227,254,-26],[1215,219,-24])
 // Keep broad facets in the stainless steel while softening the tiny triangle edges.
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 mesh.setIndex(index);mesh.computeVertexNormals()
 const faces=mesh.toNonIndexed(),n=faces.attributes.normal.clone(),v=V(),m=V()
 faces.computeVertexNormals()
 const normal=faces.attributes.normal
 for(let i=0;i<n.count;i++){
  v.fromBufferAttribute(normal,i).lerp(m.fromBufferAttribute(n,i),.48).normalize()
  normal.setXYZ(i,v.x,v.y,v.z)
 }
 steel.vertexColors=true
 put(faces,steel,0xf8f4f0,sx,.884,sz,scale,scale,scale,-pi/2)
 const sphere=new T.SphereGeometry(1,40,26),seam=new T.TorusGeometry(1,.008,5,52)
 const seamMat=mat({roughness:.4,metalness:.6})
 for(const ball of [[860,841,136],[795,370,12],[1215,219,-24]]){
  const p=pt(ball),r=39.7*scale,world=[sx-p.z*scale,.884+p.y*scale,sz+p.x*scale]
  E(...world,r,r,r,0xfbf6ed,sphere,chrome)
  for(let turn of [0,pi/2])put(seam,seamMat,0x6f6960,...world,r,r,r,-.41,turn+.12,.32)
 }
}












































// I8 raster 3740 x 4012, 840 pixels per 100 m. Axes through clock and south gate.
function satPoint(u,v){
 let dx=u-1427,dz=v-2014
 return [-132+(.99981954*dx+.01899657*dz)/8.4,-205+(.99981954*dz-.01899657*dx)/8.4]
}
const [px,pz]=satPoint(2302,1203),[sxGarden,szGarden]=satPoint(2136,1037)
const [eastX,eastZ]=satPoint(2394,1235)
const [forkX,forkZ]=satPoint(2263,1300)
const eastPlaza={x:eastX,z:eastZ,r:3.55,y:3.69}
function onEastPlaza(x,z){
 const u=abs(x-eastX),v=abs(z-eastZ),d=eastPlaza.r*cos(pi/8)
 return max(u,v,(u+v)/Math.SQRT2)<=d
}
const gardenPaths=[],gardenSteps=[]
area='③ · 小绵山双坡'
// Digitised summit lines of the two patches marked ③. The south-west wedge ④ remains flat.
const westCrest=[[-105,-319,4.1],[-97,-316.3,5.45],[-89.5,-314,6],[-78,-310,5.32],[-69.5,-307.7,4.64]]
const eastCrest=[[-18,-305,5.6],[-6,-304,6.11],[7,-305.2,7.15],[18,-304.1,8],[32,-304,6.83],[41,-305.2,5.55]]
const capHeight=4.48/1.25,liftPavilion=capHeight-2.39
function smooth(t){t=clamp(t,0,1);return t*t*(3-2*t)}
function ridge(x,z,crest,left,right,north,south){
 let a=crest[0],b=crest[crest.length-1]
 if(x<=left||x>=right||z<=north||z>=south)return 0
 let envelope=smooth((x-left)/(a[0]-left))*smooth((right-x)/(right-b[0]))
 for(let j=1;j<crest.length;j++)if(x<=crest[j][0]||j===crest.length-1){a=crest[j-1];b=crest[j];break}
 let t=clamp((x-a[0])/(b[0]-a[0]),0,1)
 let mid=a[1]+t*(b[1]-a[1]),peak=a[2]+smooth(t)*(b[2]-a[2])
 let r=(z-mid)/(z<mid?north-mid:south-mid)
 let h=(1-smooth(r))*(1+.041*sin(x*.47+z*.35)*sin(pi*r)**2)
 return (peak/1.25+(crest===westCrest?5/siteScale:0))*envelope*h
}
function hill(x,z){
 if(z< -329||z> -270||x< -118||x>55)return 0
 if(x< -53){
  const edge=-291.8+min(0,(x+80)*.41)
  return ridge(x,z,westCrest,-117,-54,-327.8,edge)
 }
 let h=ridge(x,z,eastCrest,-48,54.5,-328,-274+min(5,(x-10)*.034))
 // Flat footing, blended into the eastern slope next to the pavilion.
 let u=x-px,v=z-pz,r=Math.hypot(u/(u<0?15.8:20),v/(v<0?18.7:20.7))
 let apron=capHeight*(1-smooth((r-.232)/.768))
 let delta=abs(h-apron)
 let mound=max(h,apron)+max(0,.49-delta)**2/.49*.25*smooth(min(h,apron)*3)
 const natural=capHeight+(mound-capHeight)*smooth((Math.hypot(u,v)-4.1)/4.8)
 const flat=1-smooth((Math.hypot(x-eastX,z-eastZ)-4.15)/4.8)
 const graded=natural+(3.54-natural)*flat
 // Common landing where the descending flights join on the slope.
 return 1.78+(graded-1.78)*smooth((Math.hypot(x-forkX,z-forkZ)-1.55)/5)
}
// Separate surfaces leave the valley footpath open. Sample on a 0.5 m grid in project space.
for(const [x,z,w,d] of [[-85.6,-310,64,37.6],[3.6,-301,102.4,56.8]]){
 const hg=new T.PlaneGeometry(w,d,Math.round(w/.4),Math.round(d/.4));hg.rotateX(-pi/2)
 const p=hg.attributes.position
 for(let i=0;i<p.count;i++){
  let u=p.getX(i)+x,v=p.getZ(i)+z
  p.setY(i,max(.008,hill(u,v)))
 }
 hg.computeVertexNormals();put(hg,slopeLawn,0x496832,x,0,z,1,1,1)
}


area='小绵山 · 石径'
// Three stone paths meet the stair foot. One level landing replaces the
// overlapping ends of the three flights and carries a pebble mosaic.
const pavilionLanding={x:px+5.255,z:pz+1.17,w:2.61,d:4.54,y:3.695}
function atPavilionLanding(x,z,pad=0){
 const a=pavilionLanding
 return abs(x-a.x)<=a.w/2+pad&&abs(z-a.z)<=a.d/2+pad
}
{
 const {x,z,w,d,y}=pavilionLanding
 const curb=stoneFinish(765,.71,39)
 const pebbles=texture(320,512,(g,w,h)=>{
  g.fillStyle='#959080';g.fillRect(0,0,w,h)
  for(let j=0;j<38;j++)for(let i=0;i<16;i++){
   const u=(i+j*.5)%16*20,v=j*14
   g.save();g.translate(u,v);g.rotate(.39*sin(j*19+i*31));g.scale(.91+.09*cos(11*i+j),1+.06*sin(i*j))
   g.fillStyle='#55493f';g.beginPath();g.ellipse(.9,1,9.9,6.7,0,0,tau);g.fill()
   g.fillStyle=['#ae9c81','#c3a788','#8b806f','#ad9282','#837769','#c7b6a4'][Math.floor(3+2.99*sin(i*8.45+j*2.87))]
   g.beginPath();g.ellipse(0,0,9.7,6.13,0,0,tau);g.fill()
   g.strokeStyle='#e2d8b97d';g.lineWidth=1.1;g.beginPath();g.ellipse(0,-1,8.1,4.4,0,pi+.5,pi*1.77);g.stroke();g.restore()
  }
 })
 const path=mat({map:pebbles,roughness:.84})
 B(x,y-.269,z,w,.51,d,0x9e9484,0,curb)
 for(let i=0;i<4;i++){
  const u=x+w*((i+.5)/4-.5)
  for(const s of [-1,1]){
   B(u,y-.023,z+s*(d/2-.087),w/4-.004,.046,.174,0xcdbda6,0,curb)
   B(u,y-.025,z+s*.995,w/4-.004,.05,.161,0xc4af99,0,curb)
  }
  ground(u,z,w/4-.012,1.829,0xffffff,y-.004,path)
  for(const s of [-1,1])B(u,y-.018,z+s*1.583,w/4-.008,.036,1.012,0xd2c5ad,0,curb)
 }
}
function gardenWay(nodes,width=1.85,stone=false,steps=false){
 const curve=new T.CatmullRomCurve3(nodes.map(([u,v])=>{let [x,z]=satPoint(u,v);return V(x,0,z)}))
 const climb=steps||nodes[0][0]===2249; let count=Math.max(2,Math.ceil(curve.getLength()/(climb?.349:stone?.93:1.65)))
 let pts=curve.getSpacedPoints(count)
 gardenPaths.push([width,pts.map(v=>[v.x,v.z])])
 let last=0
 for(let j=1;j<=count;j++){
  let a=pts[j-1],b=pts[j],x=(a.x+b.x)/2,z=(a.z+b.z)/2,d=a.distanceTo(b),ang=atan2(b.x-a.x,b.z-a.z)
  let top=.048+(stone?.016:0)+gardenPaths.length*.00065
  if(climb){
   let raw=max(...[-.43,0,.43].map(f=>hill(x+width*f*cos(ang),z-width*f*sin(ang))))
   top=.061+Math.ceil(raw/.137)*.137
   if(j>1)top=clamp(top,last-.145,last+.145)
   top+=gardenPaths.length*.0004;last=top
   if(atPavilionLanding(x,z,-.19))continue
   if(atPavilionLanding(x,z,.32)&&z>pz-1.18)top=pavilionLanding.y-.032
   gardenSteps.push({x,z,w:width/2,d:d/2+.035,c:cos(ang),s:sin(ang),top})
  }
  let h=climb?.77:.068
  B(x,top-h/2,z,width,h,d+.026,stone?[0xbbb6a8,0xc1bcae,0xc8c1b5,0xb9b3a7][j%4]:[0xd6c7ad,0xd4c4aa,0xd1bea3][j%3],ang,paving)
  for(let side of [-1,1])B(x+side*width*.5*cos(ang),top-h*.5,z-side*width*.5*sin(ang),.136,h+.025,d+.052,0x9d917e,ang)
  if(stone)B(x,top+.006,z,width-.12,.014,.021,0x988f82,ang)
 }
}
// Paths traced as centre lines, including the fork west of the pavilion.
gardenWay([[1421,1073],[1536,1158],[1617,1229],[1712,1275],[1779,1293],[1832,1308],[1892,1305],[1959,1301],[2033,1304],[2066,1314],[2140,1349],[2221,1402],[2310,1486],[2368,1555]],2.48)
gardenWay([[1779,1293],[1808,1446],[1861,1595],[1936,1733],[2028,1868],[2043,1939],[2051,2019]],2.18)
gardenWay([[2249,986],[2261,1025],[2211,1074],[2154,1112],[2112,1132],[2087,1155],[2068,1231],[2066,1314]],1.78,true)
gardenWay([[2136,1037],[2154,1112]],1.72,true)
gardenWay([[2336,1204],[2345,1209],[2348,1224],[2333,1242],[2305,1258],[2291,1274],[2263,1300],[2244,1349],[2223,1381],[2221,1402]],1.94,true,true)
gardenWay([[2348,1224],[2376,1209],[2394,1207],[2415,1200],[2464,1232],[2497,1267],[2558,1266],[2595,1321],[2606,1423],[2640,1499],[2660,1540]],1.67,true,true)
gardenWay([[2348,1224],[2345,1170],[2333,1110],[2314,1036],[2261,1025]],1.56,true,true)


gardenWay([[1504,989],[1496,1189],[1492,1443],[1471,1765],[1463,1798]],2.43)
// From the east fork, skirt the west side of the fence and descend to the lower path.
gardenWay([[2376,1209],[2374,1224],[2374,1244],[2382,1252],[2394,1255],[2393,1274],[2384,1288],[2356,1301],[2315,1308],[2285,1305],[2263,1300]],1.64,true,true)
// Fan-shaped brick landing at the north road, below the asphalt edge.
{
 const [x]=satPoint(2249,986),z=-328.75
 const fan=new T.Shape()
 fan.moveTo(-6,0)
 fan.absarc(0,0,6,pi,tau,false)
 fan.closePath()
 put(new T.ShapeGeometry(fan),paving,0xa57565,x,.055,z,1,1,1,0,-pi/2)
 for(let r of [2.1,4.2,5.89])ring(x,z,r,.19,0xd7cbbb,.062,-pi/2,pi/2,42)
 for(let a of [-1.07,-.54,.54,1.07])ground(x+3*sin(a),z+3*cos(a),.21,5.96,0xd7cbbb,.063,paving,a)
}
function pavilionStepY(x,z){
 if(onEastPlaza(x,z))return eastPlaza.y
 if(abs(x-px)<=2.5&&abs(z-pz)<=2.5)return liftPavilion+2.87
 if(atPavilionLanding(x,z))return pavilionLanding.y
 if(abs(z-pz)<=1.17&&x>=px+2.5&&x<=px+3.95)return liftPavilion+2.87-.145*clamp(Math.ceil((x-px-2.5)/.48),1,3)
 let y=hill(x,z)+.014
 for(let a of gardenSteps){
  let u=x-a.x,v=z-a.z
  if(abs(u*a.c-v*a.s)<=a.w+.07&&abs(u*a.s+v*a.c)<=a.d)y=max(y,a.top)
 }
 return y
}
area='小绵山 · 亭子'
const pavilionZone=zoneStart()
{
 const stone=stoneFinish(854,.68,43),timber=mat({roughness:.48}),tileGlaze=mat({roughness:.43,envMapIntensity:.61})
 const teal=0x14505b,navy=0x182f47,red=0xcf2015,railRed=0x9d3024,slate=0x49586a
 // Hand-painted beam: a scalloped landscape cartouche between blue-green scrolls.
 const beamArt=mat({map:texture(1536,320,g=>{
  function path(d,c,stroke,width=4){
   const p=new Path2D(d)
   if(c){g.fillStyle=c;g.fill(p)}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p)}
  }
  g.lineJoin='round';g.lineCap='round'
  g.fillStyle='#0a2643';g.fillRect(0,0,1536,320)
  for(const [y,h,c] of [[8,5,'#4eb6a2'],[30,82,'#12314b'],[114,88,'#762119'],[204,91,'#0c4a52'],[300,6,'#38978e']]){
   g.fillStyle=c;g.fillRect(0,y,1536,h)
  }
  for(const s of [1,-1]){
   g.save();if(s<0){g.translate(1536,0);g.scale(-1,1)}
   g.strokeStyle='#d7a040';g.lineWidth=4;g.strokeRect(26,15,76,274)
   for(let k=0;k<4;k++){
    g.save();g.translate(40,k*66+24)
    path('M0 56V0H48V40H15V16H32V26',null,'#51b6a6',6);g.restore()
   }
   for(let j=0;j<6;j++){
    g.fillStyle='#f0ad39';g.beginPath();g.arc(12,44+44*j,7,0,tau);g.fill()
   }
   for(const [y,col] of [[31,'#e57733'],[207,'#ffd257']]){
    g.save();g.translate(125,y);g.scale(1,.96)
    path('M0 14Q38 -13 62 26Q70 45 151 41Q75 54 45 29C17 -5 -2 47 27 39Q42 32 26 26Q19 24 17 28 M0 72C28 42 64 64 75 45 M133 41Q140 4 99 9Q82 11 100 26 M151 42Q166 71 132 70Q112 62 126 58',null,col,8)
    g.restore()
   }
   path('M127 131H227L254 155H430V189H363L336 161H175L153 143H194 M127 188H210V173H168L145 155H126Z',null,'#f2ad45',7)
   path('M284 220L502 190L549 260L305 285Z','#e5a43f','#f9d279')
   for(let j=0;j<4;j++){
    g.save();g.translate(317+42*j,247-6*j);g.rotate(-.14)
    path('M-9 0L0 -12L8 -1L0 12Z M-16 0H16',null,'#78481c',3);g.restore()
   }
   path('M280 83Q307 23 399 63Q426 69 464 34Q417 100 354 70Q320 51 300 92Z','#37978c','#59c2aa')
   g.restore()
  }
  const frame='M425 10L1111 10Q1130 40 1090 68Q1112 103 1069 128Q1077 171 1033 179Q1014 232 970 223Q943 266 897 251Q849 289 812 271Q768 319 724 271Q687 289 639 251Q593 266 566 223Q522 232 503 179Q459 171 467 128Q424 103 446 68Q406 40 425 10Z'
  path(frame,'#b43e22','#44afa4',15);path(frame,null,'#ffe59a',5)
  const windowPath='M480 28H1056Q1025 181 768 251Q511 181 480 28'
  path(windowPath,'#f7b443','#6d2614',12)
  g.save();g.clip(new Path2D(windowPath))
  for(let k=0;k<3;k++){
   g.beginPath();g.moveTo(440,245)
   for(let j=0;j<=140;j++){
    const x=460+j*4.4
    const y=106+41*k+24*sin(j*.11+k*3)+12*cos(j*.24-k)+6*sin(j*1.31)+3*cos(j*3.815)
    g.lineTo(x,y)
   }
   g.lineTo(1090,270);g.closePath();g.fillStyle=['#c47b32','#65512a','#193e39'][k];g.fill()
  }
  path('M741 276Q860 212 829 194T894 144Q859 169 888 186Q921 213 786 276Z','#f9d870')
  path('M615 230L648 86L654 233 M650 147L588 112L647 136 M648 108L705 86L650 119','#432c23')
  for(let j=0;j<27;j++){
   g.fillStyle=j%3?'#163a33':'#314e37';g.beginPath()
   g.ellipse(650+64*sin(j*1.8),87+23*cos(j*.78)+j%5,28,7,.11*sin(j),0,tau);g.fill()
  }
  g.restore()
 }),roughness:.69,emissive:0x110a03})
 const bamboo=mat({map:texture(512,300,g=>{
  g.fillStyle='#249a87';g.fillRect(0,0,512,300)
  for(let j=0;j<16;j++){
   g.save();g.translate((j*127.1)%512,(j*47.4)%300);g.rotate(.6*sin(j*11))
   g.fillStyle='#0f3641';g.fillRect(-1,-75,2,94)
   for(let k=-3;k<=3;k++){
    g.save();g.translate(0,k*13);g.rotate((k%2?1:-1)*(.7+.34*sin(j+k)))
    g.fill(new Path2D('M0 0Q-10 -16 0 -33Q6 -12 0 0'));g.restore()
   }
   g.restore()
  }
 }),roughness:.57})
 const roundel=mat({map:texture(128,128,g=>{
  g.fillStyle='#20414f';g.fillRect(0,0,128,128)
  g.strokeStyle='#fbd66a';g.lineWidth=11;g.stroke(new Path2D('M14 76V14H74V44H51V75H81V52H114V114H54V87H14Z'))
 }),emissive:0x432b04})
 const tileEnd=mat({map:texture(128,128,g=>{
  g.fillStyle='#3d4c5f';g.fillRect(0,0,128,128);g.translate(64,64)
  for(let j=0;j<8;j++){
   g.rotate(pi/4);g.strokeStyle='#93a0a6';g.lineWidth=4;g.stroke(new Path2D('M0 -12Q26 -32 0 -44Q-21 -27 0 -12'))
  }
  for(let r of [8,50,57]){g.beginPath();g.arc(0,0,r,0,tau);g.stroke()}
 })})
 const columnBase=turned([[.34,0],[.34,.04],[.306,.061],[.282,.094],[.246,.163],[.266,.184],[.308,.238],[.309,.291],[.293,.35],[.235,.394],[.22,.41],[.225,.431],[.18,.447]])
 const pillar=new T.CylinderGeometry(1,1,1,28)
 B(px,2.48,pz,5.03,.666,5.03,0x435259,0,stone)
 for(let i=0;i<3;i++){
  const x=px+2.74+i*.48,y=2.725-.145*i
  B(x,y-.234,pz,.48,.46,2.31,0xbdb1a4,0,stone)
  B(x,y-.016,pz,.49,.032,2.32,0xd4cfc2,0,stone)
 }
 for(let s of [-1,1]){
  put(cube,stone,0xb6afa6,px+3.22,2.418,pz+s*1.26,1.54,.466,.216,0,0,-.293)
  for(let j=0;j<2;j++)for(let i=0;i<5;i++)for(let axis of [0,1]){
   const u=(i-2)*1.005
   B(px+(axis?u:2.514*s),2.294+.342*j,pz+(axis?2.514*s:u),.991,.335,.034,0x536e79,axis?0:pi/2,stone)
  }
 }
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)B(px+i*1.018,2.84,pz+j*1.018,1.012,.067,1.012,(i+j)%2?0xcdbdaf:0xd3c3b7,0,stone)
 for(const s of [-1,1])for(const t of [-1,1]){
  const x=px+s*1.85,z=pz+t*1.85
  Y(x,2.874,z,1,1,0x3a4b5c,columnBase,stone)
  Y(x,4.5,z,.199,2.46,red,pillar,timber)
  Y(x,5.95,z,.213,.868,0xffffff,pillar,bamboo)
  for(const y of [5.515,6.376])Y(x,y,z,.222,.071,0x173e6b,pillar,timber)
  block(x,z,.55,.55)
 }
 // Four identical hip panels. Tile courses run parallel to the slope and
 // terminate against the diagonal ridge, instead of converging at the crown.
 const W=3.42,half=14
 function roofY(u,v){
  return 6.17+1.6*(1-v)**2+.45*(1-v)+1.0*abs(u)**3.3*(.4+.6*v)
 }
 const points=[],indices=[]
 function strip(cols,rows,point){
  const start=points.length/3
  for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
   points.push(...point(k/cols,j/rows))
   if(j&&k){const i=start+j*(cols+1)+k;indices.push(i-cols-2,i-1,i,i-cols-2,i,i-cols-1)}
  }
 }
 strip(112,28,(t,v)=>{
  let u=(2*t-1)*v
  return [W*u,roofY(u,v)-.032-.018*cos(tau*half*u),W*v]
 })
 for(let j=-half+1;j<half;j++)strip(8,16,(t,f)=>{
  const a=t*pi,u=(j-.387*cos(a))/half,edge=max(.02,abs(u)),v=edge+(1.032-edge)*f
  return [W*u,roofY(u,v)+.085*sin(a)+.009,W*v]
 })
 const skin=new T.BufferGeometry()
 skin.setAttribute('position',new T.Float32BufferAttribute(points,3));skin.setIndex(indices);skin.computeVertexNormals()
 const roofMat=mat({side:T.DoubleSide,roughness:.46,envMapIntensity:.72})
 const disc=new T.CircleGeometry(.095,16),boss=new T.SphereGeometry(1,9,6)
 const gable=turned([[.21,0],[.225,.064],[.178,.105],[.112,.133],[.114,.19],[.154,.214],[.165,.26],[.117,.3],[.148,.369],[.184,.48],[.176,.613],[.145,.68],[.076,.747],[.001,.767]])
 for(let i=0;i<4;i++){
  const a=i*pi/2
  const xyz=(u,y,v)=>[px+sin(a)*v+cos(a)*u,y,pz+cos(a)*v-sin(a)*u]
  const rail=(u,y,v,w,h,d,col,m=timber)=>B(...xyz(u,y,v),w,h,d,col,a,m)
  const top=(u,v,y=0)=>xyz(W*u,roofY(u,v)+y,W*v)
  put(skin,roofMat,0x53677c,px,0,pz,1,1,1,a)
  rail(0,5.927,1.85,3.55,.762,.34,navy)
  for(const s of [-1,1]){
   panel(...xyz(0,5.924,1.85+.172*s),3.41,.719,0xffffff,a+(s<0?pi:0),beamArt)
   rail(0,5.554,1.85+.148*s,3.63,.05,.083,teal)
  }
  rail(0,6.353,1.85,3.79,.118,.41,0x77251d)
  rail(0,5.466,1.85,3.69,.108,.26,0x163f49)
  // Open stepped lattice and corner returns under the painted lintel.
  for(let j=-4;j<=4;j++){
   const u=j*.354
   for(const s of [-1,1]){
    rail(u+s*.089,5.301+s*.056,1.85,.034,.207,.072,teal)
    rail(u+s*.155,5.301-s*.031,1.85,.162,.034,.072,teal)
   }
   rail(u,5.212,1.85,.211,.034,.072,teal)
   rail(u+.089,5.153,1.85,.034,.126,.072,teal)
   rail(u,5.407,1.85,.211,.034,.072,teal)
  }
  rail(0,5.096,1.85,3.54,.051,.094,teal)
  for(let s of [-1,1])rail(s*1.64,4.89,1.85,.059,.59,.097,teal)
  for(let s of [-1,1])for(let j=0;j<3;j++){
   const u=1.125+.18*j,y=5.007-.155*j
   rail(s*u,y,1.85,.04,.186,.073,teal)
   rail(s*(u+1.68)/2,y-.075,1.85,1.72-u,.04,.08,teal)
   rail(s*1.78,6.32+.073*j,1.82,.51+j*.16,.088,.36+.13*j,j===1?teal:navy)
  }
  for(let j=-half;j<half;j++){
   const u=j/half,v=(j+1)/half,k=(j+.5)/half
   line(top(u,1,-.105),top(v,1,-.105),.142,0xa13020,timber,cube)
   line(top(u,.982,-.222),top(v,.982,-.222),.126,0x272637,timber,cube)
   const start=max(.54,abs(k))
   line(top(k,start,-.21),top(k,.994,-.198),.109,0x432526,timber,cube)
   panel(...top(k,1.012,-.195),.102,.108,0xffffff,a,roundel)
   if(j>-half)put(disc,tileEnd,0xffffff,...top(u,1.031,.006),1,1,1,a)
   E(...top(k,1.018,-.028),.071,.057,.082,0x7f8890,boss,tileGlaze)
  }
  for(let j=0;j<22;j++){
   const v=j/22,f=(j+1)/22
   line(top(-v,v,.05),top(-f,f,.05),.215,slate,tileGlaze,cube)
   line(top(-v,v,.154),top(-f,f,.154),.046,0x82929f,tileGlaze)
   line(top(-v,v,-.16),top(-f,f,-.16),.182,navy,timber,cube)
  }
  // Guardian figures are seated on, and face along, each rising ridge.
  for(let j=0;j<6;j++){
   const v=.978-.092*j,s=j===0?1.32:1
   const beast=(k,h)=>xyz(-W*(v+k*s),roofY(-v,v)+.132+h*s,W*(v+k*s))
   E(...beast(0,.063),.083*s,.074*s,.084*s,slate,boss,tileGlaze)
   E(...beast(.011,.143),.053*s,.059*s,.054*s,slate,boss,tileGlaze)
   line(beast(.014,.144),beast(.028,.128),.037*s,0x394757,tileGlaze)
   line(beast(-.011,.058),beast(-.026,.15),.028*s,slate,tileGlaze)
   line(beast(.009,.178),beast(.003,.224),.018*s,slate,tileGlaze)
   for(let t of [-1,1])line(beast(.008*t,.06),beast(.014*t,-.014),.022*s,slate,tileGlaze)
  }
  if(i!==1){
   for(let d of [1.495,1.675,1.855])rail(0,3.311,d,3.7,.096,.171,railRed)
   for(let d of [-1.38,-.48,.48,1.38])rail(d,3.075,1.71,.091,.408,.349,railRed)
   rail(0,3.822,2.066,3.805,.097,.153,railRed)
   rail(0,3.296,1.974,3.72,.088,.101,railRed)
   for(let j=-9;j<=9;j++){
    let u=j*.178
    for(let k=0;k<5;k++){
     const point=t=>xyz(u,3.307+t*.5,1.968+.104*t-.058*sin(t*pi))
     line(point(k/5),point((k+1)/5),.052,railRed,timber,cube)
    }
   }
   block(px+sin(a)*1.74,pz+cos(a)*1.74,3.74,.67,a)
  }
 }
 Y(px,8.245,pz,1,1,slate,gable,tileGlaze)
}
for(let [key,batch] of batches)for(let j=pavilionZone.inst.get(key)||0;j<batch.inst.length;j++)batch.inst[j][0].elements[13]+=liftPavilion
area='小绵山 · 石像'
{
 // The garden platform is distinct from the inscribed bronze in front of the theatre.
 let x=sxGarden,z=szGarden
 const base8=new T.CylinderGeometry(1,1,1,8,1,false,pi/8),stone=0xd2c9ba
 for(let k=0;k<2;k++)Y(x,.082+k*.145,z,3.6-k*.23,.15,stone,base8)
 B(x,.437,z,2.55,.31,2.55,0xac9f91)
 B(x,.813,z,1.42,.46,1.43,grey)
 B(x,1.062,z,1.59,.095,1.6,stone)
 jxStoneFigure(x,1.11,z,.71,.673,0xdddace,false)
 for(let k=0;k<8;k++){
  let a=(k+.5)*pi/4,t=(k+1.5)*pi/4
  let u=x+2.229*sin(a),v=z+2.229*cos(a)
  B(u,.884,v,.135,1.19,.135,0x56524a)
  E(u,1.51,v,.102,.103,.102,0x7a6651)
  for(let h of [.53,.974,1.318])line([u,h,v],[x+2.229*sin(t),h,z+2.229*cos(t)],.063,0x504a41,basic,cube)
  block(x+2.48*sin(a+pi/8),z+2.48*cos(a+pi/8),2.73,1.82,a+pi/8)
 }
}
// A second, fenced stone figure on the east shoulder of the pavilion.
// Keep the older garden monument and its independent approach intact.
area='小绵山 · 亭东雕塑'
{
 const {x,z,y,r}=eastPlaza
 const octagon=new T.CylinderGeometry(1,1,1,8,1,false,pi/8)
 Y(x,y-.32,z,r,.60,0x928c82,octagon)
 Y(x,y-.055,z,r-.07,.11,0xd6cbbb,octagon,paving)
 for(let j=0;j<8;j++){
  const a=pi*j/4
  B(x+1.54*sin(a),y+.002,z+1.54*cos(a),2.58,.012,.065,0xaea599,a)
  B(x+3.12*sin(a),y+.002,z+3.12*cos(a),2.58,.014,.085,0xb2a797,a)
 }
 B(x,y+.09,z,1.91,.18,1.91,0xaba297)
 B(x,y+.24,z,1.65,.12,1.65,0x756f68)
 B(x,y+.51,z,1.32,.44,1.32,0x655d55)
 B(x,y+.76,z,1.51,.1,1.51,0xd5cbb9)
 jxStoneFigure(x,y+.81,z,-.42,.83,0xe1daca,false)
 const fence=0x615f56,finial=0xd6c7a6
 for(let s of [-1,1]){
  for(let t of [-1,1]){
   Y(x+s*1.22,y+.61,z+t*1.22,.056,1.22,fence)
   E(x+s*1.22,y+1.25,z+t*1.22,.083,.098,.083,finial)
  }
  for(let h of [.12,1.02]){
   B(x,y+h,z+s*1.22,2.44,.052,.06,fence)
   B(x+s*1.22,y+h,z,.06,.052,2.44,fence)
  }
  for(let i=-5;i<=5;i++){
   Y(x+i*.207,y+.61,z+s*1.22,.022,1.04,fence)
   Y(x+s*1.22,y+.61,z+i*.207,.022,1.04,fence)
  }
 }
 block(x,z,2.5,2.5)
}

area='小绵山 · 灌木与花径'
function nearGardenWay(x,z,margin){
 if(onRoad(x,z,margin))return true
 for(let [w,p] of gardenPaths)for(let [u,v] of p)if((x-u)**2+(z-v)**2<(w/2+margin)**2+.76)return true
 return Math.hypot(x-eastX,z-eastZ)<eastPlaza.r+margin||abs(x-px)<3.65+margin&&abs(z-pz)<4.33+margin||Math.hypot(x-sxGarden,z-szGarden)<4.46+margin
}
let gardenGrove=[]
for(let [u,v,rx,rz,n] of [[1665,1070,124,62,18],[1740,1196,100,62,15],[1619,1338,67,107,21],[1701,1466,95,43,12],[1686,1700,97,97,24],[1970,1490,91,99,15],[1969,1076,122,67,12],[2193,1160,56,79,8],[2605,1071,235,67,38],[2846,1213,65,122,14],[2410,1390,80,88,10],[2064,1756,86,75,10],[2670,1420,132,91,16],[1881,1802,77,78,8]]){
 for(let i=0;i<n*3&&n;i++){
  let [x,z]=satPoint(u+R(-rx,rx),v+R(-rz,rz))
  if((x>px-11&&x<px+11&&z<pz)||nearGardenWay(x,z,1.68)||gardenGrove.some(([a,b])=>Math.hypot(x-a,z-b)<3.85)||Math.hypot(x-px,z-pz)<11||Math.hypot(x-cx,z-cz)<25||Math.hypot(x-2,z+205)<59)continue
  gardenGrove.push([x,z]);trees.push([x,z,R(5.5,11.8),pick([0,0,0,1,2,2])]);n--
 }
}
for(let k=0;k<690;k++){
 let x=R(-120,47),z=R(-326,-219)
 if(nearGardenWay(x,z,1.52)||Math.hypot(x-cx,z-cz)<25||Math.hypot(x-2,z+205)<61||x>30&&z>-267)continue
 plant(x,z,R(.4,1.37),pick([0x566a2f,0x78872d,0x537e39,0x5f6f27,0x6f3a29]),hill(x,z))
}
for(let k=0;k<168;k++){
 let x=px+R(-16,17),z=pz+R(-13,18)
 if(nearGardenWay(x,z,1.05))continue
 let y=hill(x,z),r=R(.23,.96)
 plant(x,z,r,pick([0x476831,0x86a03f,0x457137,0x729239]),y)
 if(k%3===1)for(let j=0;j<6;j++){
  let a=j*2.4;E(x+cos(a)*r*.61,y+r*1.23,z+sin(a)*r*.61,.078,.064,.072,pick([0xffdf7a,0xfff2d4,0xfff9de]))
 }
}
// Tufts following the grade, shaded in groups. No solid collision on individual blades.
for(let col of [0x54702d,0x86a641,0x93aa4a,0xbdbe61]){
 let pts=[]
 for(let k=0;k<1850;k++){
  let x=px+R(-15.5,15.5),z=pz+R(-12,18)
  if(nearGardenWay(x,z,.6)||onEastPlaza(x,z)||(abs(x-px)<3.4&&abs(z-pz)<3.4)||onRoad(x,z,2.5))continue
  for(let j=0;j<7;j++){
   let a=j*2.4+k,u=x+R(-.14,.14),v=z+R(-.14,.14),y=hill(u,v)-.017,h=R(.09,.38),r=R(.015,.036)
   pts.push(u-r*cos(a),y,v+r*sin(a),u+r*cos(a),y,v-r*sin(a),u+h*.47*sin(a),y+h,v+h*.47*cos(a))
  }
 }
 let geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));geom.computeVertexNormals()
 put(geom,mat({side:T.DoubleSide}),col,0,0,0,1,1,1)
}


seed=3288782277
const gardenStart=zoneStart()
for(let k=0;k<11;k++){
 let z=-290+k*6
 if(abs(z+261)>11){let h=R(6,9);if(!onRoad(56,z-72,2.6)){hedge(56,z,2.8,5.91,.62);trees.push([56,z,h,0])}}
}
for(let i=0;i<9;i++){let z=-200+i*4;if(abs(z+193)>9&&!onRoad(67,z-72,2))plant(67,z,1.4,0x608335)}
shiftZone(gardenStart,0,-72)
area='校道'
for(let t of [-1,1])for(let z=-418;z<-14;z+=6.1){if((t>0||z>-232)&&abs(z+205)>24&&abs(z+247)>6&&abs(z+410)>6)trees.push([-132+t*5.5,z,R(8,12),0])}
for(let i=0;i<46;i++){let x=-110+i*5;if(abs(x)>23)trees.push([x,-5,10.2,0]);if(abs(x)>28&&abs(x-48)>6){trees.push([x,-162,8,0]);trees.push([x,-177,9.2,i%4?0:1])}}
for(let x of [-124,-136])for(let i=0;i<23;i++)if((x>-130||i<12)&&abs(i-10)>1&&i!==13&&i!==21){if(!onRoad(x,-22-i*18,.8))lamp(x,-22-i*18)}
B(-136,1.3,-126,.32,2.6,1.18,ink);sign('知行合一',-135.82,2.24,-126,.99,.49,'#ffffff',pi/2,false,'#e96721')
for(let i=0;i<4;i++)sign(['篮球场','田径场','小绵山','时光路'][i],-135.81,1.7-i*.41,-126,1,.37,'#ffffff',pi/2,false,'#664f44')
const ear=new T.CylinderGeometry(.018,1,1,10)
function cat(x,z,c){
 E(x,.25,z,.25,.23,.39,c);E(x,.46,z+.27,.21,.19,.18,c)
 for(let t of [-1,1]){Y(x+t*.135,.63,z+.24,.09,.18,c,ear);E(x+t*.083,.471,z+.43,.039,.013,.022,ink);E(x+t*.078,.398,z+.43,.069,.049,.048,0xffe4c6)}
 E(x,.42,z+.481,.023,.019,.016,0x793832)
 tube([[x,z*0+.19,z-.22],[x+.29,.15,z-.4],[x+.31,.156,z+.08],[x+.18,.15,z+.2]],.058,c)
 for(let i=-1;i<=1;i++)B(x+i*.052,.574,z+.4,.02,.077,.019,0xa24a21)
 shade(x,z,.91,1.27,.094)}
cat(-17,-47,0xe7943d);cat(-18.22,-46.34,0xfac368)
area='绿篱与路缘'
for(let i=0;i<57;i++){let x=-270+i*7.4;trees.push([x,-431,R(7,11),0])}
for(let i=0;i<11;i++)for(let j=0;j<3;j++){let x=68+R(-33,33),z=[-66,-116,-162][j];if(j===1&&x<92)continue;trees.push([x,z,R(5,8),i%3?0:1])}


for(let s of [-1,1]){
 for(let i=0;i<8;i++){
 let z=-21-i*16.5
 const opening=s<0?[-35.38,-84.38,-133.38].find(c=>abs(c-z)<5.5):null
 if(i!==2&&i!==5){
  if(opening){
   const start=z-5.5,end=opening-1.8
   hedge(s*21.24,(start+end)/2,1.28,end-start,.8)
   ground(-20.1,opening,1.5,2.65,0xbfa58c,.078,paving)
  }else if(s<0){
   const start=Math.max(z-5.5,teachingBlocks[Math.floor(i/3)].z+12+2.8)
   hedge(s*21.24,(start+z+5.5)/2,1.28,z+5.5-start,.8)
  }else hedge(s*21.24,z,1.28,11,.8)
 }
 for(let k=0;k<6;k++){
  let v=z+k*1.75-4.38,r=R(.47,.92),c=pick([0x435927,0x808635,0x54332f])
  if(s>0)plant(s*20.92,v,r,c)
  else if(i!==2&&i!==5&&(opening?v<opening-3.6:v>teachingBlocks[Math.floor(i/3)].z+12+3.1))plant(-21.34,v,Math.min(r,.46),c)
 }
 }
 for(let i=0;i<33;i++){
 let z=-231-i*5.85;if(abs(z+247)<7||abs(z+410)<7)continue
 if(abs(z+231.5)>6.2&&!onRoad(-132+s*4.37,z,.48)&&!(s>0&&z<-384&&z>-406))B(-132+s*4.37,.092,z,.26,.16,5.75,con)
 if(!onRoad(-132+s*7.28,z,1.6)&&s>0&&abs(z+310)>5&&i%6&&abs(z+332)>6&&abs(z+378)>6&&!(z<-385&&z>-405))hedge(-132+s*7.28,z,1.32,5.8,.82)
 }
 for(let j=0;j<5;j++){let z=-36-j*30+(s>0&&j===2?7:0);Y(-202+s*60,7,z,.115,14,white);B(-202+s*60,13.5,z,.17,.17,4,grey);for(let t=-1;t<=1;t++)B(-202+s*60,13.53,z+t*1.35,.61,.4,.6,0xffebc8)}
}
area='校园 · 木条长椅'
function bench(x,z,a){
 const slat=(u,y,v,w,h,d,c)=>B(x+u*cos(a)+v*sin(a),y,z-u*sin(a)+v*cos(a),w,h,d,c,a)
 for(let i=-2;i<=2;i++)slat(0,.484,.106*i,2.17,.061,.091,i%2?0x99502a:0xb97142)
 for(let i=0;i<3;i++)slat(0,.656+.123*i,-.26-.018*i,2.17,.108,.055,i===1?0xb57141:0x985532)
 for(let t of [-1,1]){
  for(let u of [-.193,.193])slat(.85*t,.246,u,.066,.46,.063,ink)
  slat(.85*t,.087,0,.124,.086,.553,ink)
  slat(.85*t,.423,0,.078,.065,.56,ink)
  slat(.85*t,.668,-.326,.061,.595,.067,ink)
  slat(.96*t,.56,.15,.051,.269,.051,ink)
  slat(.96*t,.675,-.048,.078,.066,.453,ink)
 }
 block(x,z,2.19,.66,a)
}
for(let t of [-1,1]){
 // 已按要求移除校园内全部长凳
}
// The dining-to-classroom route, east of the circular road.
area='食堂至教学楼 · 光荣榜'
{
 const brick=0xc69b80
 ground(47,-149.65,55,2.95,brick,.073,paving)
 ground(70,-193.5,11.2,81,0x496832,.045,campusLawn)
 ground(47,-156.55,54,10.65,0x496832,.081,campusLawn)












 B(34,12.36,-149.89,5.28,18.32,1.88,white)
 grid(34,12.38,-150.91,5.19,18.07,4,15,pi,0x397392)
 grid(31.28,12.38,-149.93,1.91,18.07,2,15,-pi/2)
 for(let x of [31.91,36.09])B(x,1.6,-149.98,1.05,3.2,1.95,white)
 grid(34,1.57,-150.08,3.13,3,2,2,pi,0x141f2c)
 B(34,.16,-150,3.15,.32,1.94,con)
 sign('实验楼',32,2.45,-151.01,.91,.42,'#fff1bc',pi,false,'#b32520')
 for(let k=0;k<5;k++)grid(26.91,2.07+3.74*k,-149.98,6.57,2.03,6,2,pi,0x53697f)
 B(47,.59,-149.45,1.22,1.18,.79,0x1c5377);B(47,1.21,-149.45,1.31,.1,.86,ink)
}


area='允升堂 · 入口步道'
ground(69.6,-287,4.2,64,0xc1ae96,.047,paving)
const diningTrees=[-251,-246,-239.5,-233,-226.5]
// Brick promenade wraps the screen and ties the two entrances to the curved road.
{
 const brick=0xb68172,band=0xd6bba6
 const court=new T.Shape()
 // The apron overlaps both asphalt edges below their finished height.
 court.moveTo(43,259.3)
 court.lineTo(77,259.3)
 court.quadraticCurveTo(79,259.3,79,257.3)
 court.lineTo(79,255.2)
 court.lineTo(72.63,255.2)
 court.lineTo(72.63,227.2)
 court.lineTo(81.5,227.2)
 court.lineTo(81.5,212.8)
 court.lineTo(70,212.8)
 court.quadraticCurveTo(67,212.8,65.4,213.5)
 court.lineTo(62,213.5)
 court.lineTo(62,221.6)
 court.quadraticCurveTo(67.37,221.6,67.37,225)
 court.lineTo(67.37,251.5)
 court.quadraticCurveTo(67.37,254.7,64,254.7)
 court.lineTo(43,254.7)
 court.closePath()
 put(new T.ShapeGeometry(court),paving,brick,0,.074,0,1,1,1,0,-pi/2)
 for(let x of [67.43,72.54])ground(x,-240.95,.15,27.13,band,.081)
 for(let z of [-224,-230,-236,-242,-248,-254])ground(70,z,5.13,.09,band,.081)
 for(let z of diningTrees){
  const x=66.91
  ground(x,z,1.64,1.64,0x665045,.082)
  for(let s of [-1,1]){
   ground(x+s*.82,z,.082,1.7,band,.085)
   ground(x,z+s*.82,1.7,.082,band,.085)
  }
 }
}

ground(67.3,-318,7.5,6,0xc1ae96,.052,paving)
area='综合楼外廊 · 光荣榜'
for(let i=0;i<8;i++){
 const ang=1.04+i*.125
 const row=zoneStart()
 const z=0,x=0
 B(x,1.61,z,.24,1.81,6.46,0x55251c)
 B(x,2.716,z,.95,.13,6.84,0x773020)
 B(x-.45,2.804,z,.061,.086,6.84,0xe6b660)
 for(let t of [-1,1]){
  B(x,1.36,z+t*3.17,.21,2.73,.19,0x502318)
  B(x,.17,z+t*3.17,.43,.33,.43,con)
 }
 B(x-.13,1.656,z,.04,1.61,6.09,0xae201d)
 sign('光 荣 榜',x-.17,2.23,z,1.87,.388,'#ffda7c',-pi/2)
 for(let k of [-1,1]){
  B(x-.164,2.23,z+k*1.985,.03,.021,1.71,gold)
  B(x-.17,1.41,z+k*1.47,.045,1.025,2.79,0xf8e4b6)
  sign(['勤学之星','优秀集体','运动之星','艺术风采','志愿服务','科技创新'][(i*2+(k+1)/2)%6],x-.202,1.765,z+k*1.47,1.18,.205,'#8d261c',-pi/2,false,'','Microsoft YaHei')
  for(let n=-2;n<=2;n++){
   let v=z+k*1.47+n*.486
   B(x-.201,1.345,v,.013,.457,.37,0xfaf2db)
   B(x-.215,1.345,v,.012,.404,.315,[0x9eb2bb,0x8fa4b2,0xc0a28c][(n+2+i)%3])
   E(x-.228,1.397,v,.011,.086,.073,white)
   E(x-.228,1.223,v,.011,.079,.125,white)
   B(x-.208,1.047,v,.018,.03,.247,0xa66d4b)
  }
 }
 const matRow=new T.Matrix4().makeRotationY(-ang-pi/2)
 matRow.setPosition(arcCenter+56.53*sin(ang),0,tz-56.53*cos(ang))
 for(let [key,b] of batches)for(let k=row.inst.get(key)||0;k<b.inst.length;k++)b.inst[k][0].premultiply(matRow)
}
area='广场 · 银杏叶'
for(let i=0;i<440;i++){let x=(rand()<.5?-1:1)*R(14.7,19.6),z=R(-146,-19);ground(x,z,R(.08,.2),R(.037,.12),pick([0xe6a334,0xb37321,0xf4cb57]),.078,leafPrint,R(0,pi))}
area='远景 · 山峦';base=world
for(let i=0;i<46;i++){let a=i*tau/46;E(-67+sin(a)*R(650,810),-47,-170+cos(a)*R(640,800),R(110,260),R(86,152),R(110,220),0x67828b)}


area='界外 · 街道'
road(155,-218,22,470);road(-291,-218,11,465);road(-70,-448,505,11)
for(let i=0;i<72;i++){let z=-432+i*6;if(z< -309||z> -264)trees.push([142,z,10,0])}
// Preserve the original foliage and classroom random sequence.
for(let i=0;i<1362;i++)rand()
base=land


for(let i=trees.length-1;i>=0;i--){
 let [x,z]=trees[i]
 if(abs(x+18.8)<.2&&[-43,-92,-141].some(c=>z-c>3&&z-c<29)){trees.splice(i,1);continue}
 if((z< -125&&z> -312&&abs(x-71)<4.35)||((abs(z+355)<4.5||abs(z+402)<4.5)&&(abs(x-46)<6||abs(x+121)<7))||onRoad(x,z,1.12)||(z<-196&&z>-264&&x>42&&x<62)||(x>-127&&x<59&&z<-212&&z>-329&&nearGardenWay(x,z,1.34))||(x>=84&&x<=135&&z>=-60&&z<=-14)||isFieldGround(x,z)||fieldExits.some(r=>abs(r.z0-z)<16&&abs(r.x-x)<r.width/2+.6)||abs(x-pondX)<7&&abs(z+205)<7||abs(x-cx)<23&&abs(z-cz)<3)trees.splice(i,1)
}
// The north path already meets the road at the field boundary.
for(const r of fieldExits)if(r.t>0)patchGround(r.x,r.z0+6.75,r.width,13.5,exitPaving,.04,paving)
// East edge: paired rows inside a continuous planted verge against the bleachers.
{
 const oldArea=area, oldSeed=seed
 area='田径场 · 东侧林带'
 const greenBed=(x,z,w,d)=>{
  B(x,.034,z,w,.095,d,0x496832,0,campusLawn)
  for(let side of [-1,1])B(x+side*w/2,.074,z,.12,.156,d,0xc6c0af)
 }
 // Keep the stadium wall visible beside a continuous brick footway.
 brickRect(-144.42,-330,3.80,168,.072)
 brickRect(-132,-316.5,5.8,141,.071)
 brickRect(-132,-408.5,5.8,11,.071)
 brickRect(-133.3,-395,3.2,16,.071)
 for(let x of [-144.83,-133.77])for(let [lo,hi] of (x<-140?[[-413,-247]]:[[-413,-382.1],[-374.9,-335.6],[-328.4,-247]]))B(x,.098,(lo+hi)/2,.17,.163,hi-lo,0xc3b49c)
 for(let i=0;i<42;i++){
  let z=-411+i*3.96+.52*sin(i*6.92)
  for(let x of [-145.53,-132.75]){
   if(x>-139&&(i===0||abs(z+378.5)<4||abs(z+332)<5))continue
   ground(x,z,1.23,1.23,0x534331,.089)
   for(let t of [-1,1])B(x,.105,z+t*.63,1.29,.074,.058,0xa38a6d)
  }
  if(i%4===1&&abs(z+378.5)>5){
   Y(-131.75,2.9,z,.079,5.8,0xe4d09b)
   line([-131.75,5.76,z],[-133.05,6.19,z],.063,0xcac3a5)
   B(-133.21,6.17,z,.84,.1,.29,0xffefc1,0,lit)
  }
 }






 // Fan out from the south landing onto the road, with the north connection at the far end.
 ground(-139,-231.5,30,6.4,0xcabca9,.054,paving)
 ground(-141,-224.7,25,22.6,0xcabca9,.063,paving)
 ground(-109,-173.4,3.28,24.8,0x54585a,.121,asphalt)
 area=oldArea;seed=oldSeed
}
// Blue marks between the clock and auditorium, aligned on the paved axis.
const bedRoadOutline=[];const timeBeds=[-92,-71.5,-50.4]
{
 const oldSeed=seed;seed=113
 area='时光路 · 三座花坛'
 // Match the two 80-sided plaza rims. Overlap the connecting lanes past their kerbs.
 const edge=bedRoadOutline
 for(let i=18;i>=-15;i--)edge.push([cx+23*cos(i*tau/80),cz+23*sin(i*tau/80)])
 edge.push([-122,-230],[-118,-227],[-108,-220],[-99,-218.5],[-56,-218.5],[-55,-216.5],[-54,-215.4],[-52,-214.9],[-39,-214.9])
 // Stop the asphalt at the plaza rim and blend into the southern sidewalk.
 const rim=i=>[-hallPlaza*cos(i*tau/80),tz+hallPlaza*sin(i*tau/80)]
 const corner=new T.QuadraticBezierCurve(new T.Vector2(...edge.at(-1)),new T.Vector2(-36.55,-214.9),new T.Vector2(...rim(-2)))
 for(const p of corner.getPoints(10).slice(1))edge.push([p.x,p.y])
 for(let i=-1;i<=4;i++)edge.push(rim(i))
 edge.push([-36.6,-192.9],[-37.6,-192.4],[-39,-192.1],[-41,-192],[-96,-192],[-102,-191],[-108,-187],[-113,-182],[-120,-179.6],[-128.4,-176.6])
 const shape=new T.Shape(edge.map(([x,z])=>new T.Vector2(x,-z)))
 put(new T.ShapeGeometry(shape),asphalt,0x54585a,0,.123,0,1,1,1,0,-pi/2)
 const bloom=new T.IcosahedronGeometry(1,0)
 for(const [j,x] of timeBeds.entries()){
  const z=-205,w=[17.35,17.25,18.05][j],d=10.1
  block(x,z,w,d)

  B(x,.244,z,w,.45,d,0x606765);B(x,.473,z,w+.12,.133,d+.12,0xbbbdb3)
  B(x,.553,z,w-.56,.067,d-.56,0x63543b)
  for(let s of [-1,1]){
   B(x,.765,z+s*4.27,w-1.05,.47,.86,0x396330,0,grass)
   B(x+s*(w/2-.95),.765,z,.85,.47,7.75,0x396330,0,grass)
  }
  B(x,.844,z,w-3.1,.56,7.36,0x50763b,0,grass)
  for(let t=-7;t<=7;t++)for(let k of [-1,1])E(x+t*.875,1.11,z+k*2.82,.71,.46+R(-.12,.16),.91,pick([0x41733c,0x466f33,0x5e843c]),bloom,grass)
  for(let t=-2;t<=2;t++)plant(x+t*2.28,z,1.25,t%2?0x5d8a39:0x345e2d,.97)
  for(let k=0;k<360;k++){
   let u=R(-6.85,6.85),v=R(-.49,.49)+1.66*(k%2?-1:1)+.39*sin(u*.81)
   E(x+u,1.18+R(.012,.19),z+v,.146,.149,.133,pick((k+j)%5?[0xcd3045,0xe04b48,0xf79872]:[0xfff1bd,0xffcd60]),bloom)
  }
 }
 seed=oldSeed
}
// ① Four independent green patches. The central beds ⑦ are outside them.
const grovePathZ=x=>-178-(x+26)*14/83,links=[-42,-54,-67,-80,-96]
// End below the raised kerbs. The road ribbons clip each crossing to their curved edges.
path([[-30,grovePathZ(-30)],[-109,-164]],2.4,0xb87e60,.089,paving)
const groveWalk=-153.5
for(let x of links)path([[x,groveWalk],[x,-191]],1.15,0xdaceb2,.081,paving)
function onNewPath(x,z){
 return (x>-111&&x<-24&&(abs(z-grovePathZ(x))<1.8||z<groveWalk+.5&&z>-193&&links.some(u=>abs(x-u)<1.15)))||
  (abs(x+38)<2.6&&(abs(z+67.5)<17.5||abs(z+116.5)<17.5))||
  (abs(x-34.2)<2.6&&z>-84&&z<-50)||abs(x+268.65)<1.15
}
const forestPlots=[
 [[-111,-187],[-78,-187.6],[-45,-188.4],[-35,-183],[-23.8,-164],[-26,-158.4],[-107,-158.8],[-112,-160.5]],
 [[-48,-222],[-44,-231],[-38,-238],[-30,-230],[-25,-220],[-29,-216.5],[-44,-218]],
 [[21,-165],[27,-174],[35,-170],[31,-161],[22,-156.8]],
 [[51,-152],[65,-166],[76,-182],[83,-195],[113,-194.5],[124,-191],[124,-143],[98,-144],[94,-152]]
]
function enclosed(x,z,points){
 let yes=false
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  let [u,v]=points[j],[a,b]=points[i]
  if((v>z)!=(b>z)&&x<(a-u)*(z-v)/(b-v)+u)yes=!yes
 }
 return yes
}
const forestCounts=[]
const oldSeed=seed
seed=937179
const forestOccupied=trees.map(([x,z])=>[x,z])
const hardPoints=[[-107,-187],[23,-181],[30,-165],[0,-172],[-30,-116],[17,-115]]
function clearForForest(x,z,space){
 if(wingApproach(x,z))return false
 if((x>18&&x<71&&abs(z+155)<3.08)||(abs(x-71)<4.25&&z< -125)||(x<0&&abs(z+192)<4.9)||abs(x-119)<5.7||onRoad(x,z,space+.35)||Math.hypot(x-1.95,z+205)<20.2||Math.hypot(x+132,z+205)<23.4)return false
 if(hardPoints.some(([u,v])=>Math.hypot(x-u,z-v)<4))return false
 for(let o of blocks){
  let u=x-o.x,v=z-o.z
  if(abs(u*o.c-v*o.s)<o.w+space&&abs(u*o.s+v*o.c)<o.d+space)return false
 }
 return true
}
for(let [index,poly] of forestPlots.entries()){
 let xx=poly.map(v=>v[0]),zz=poly.map(v=>v[1]),l=min(...xx),r=max(...xx),n=min(...zz),s=max(...zz)
 let count=0
 for(let trial=0;trial<2200;trial++){
  let x=R(l,r),z=R(n,s)
  if(!enclosed(x,z,poly)||!clearForForest(x,z,2.3))continue
  let h=R(7.3,12.3)
  if(forestOccupied.some(([u,v])=>(x-u)**2+(z-v)**2<(h*.26+1.52)**2))continue
  let t=pick([0,0,0,0,2,2,1])
  forestOccupied.push([x,z]);trees.push([x,z,h,t,1]);count++
 }
 forestCounts.push(count)
 area='① · 林下植被'
 for(let k=0;k<count*3;k++){
  let x=R(l,r),z=R(n,s)
  if(!enclosed(x,z,poly)||!clearForForest(x,z,1.18))continue
  if(forestOccupied.some(([u,v])=>(x-u)**2+(z-v)**2<.85))continue
  let c=pick([0x385531,0x62813f,0x516536,0x709043]),h=R(.22,.58)
  if((x>16&&x<75&&abs(z+155)<6.4)||(abs(x-70)<5.1&&z<-155))continue
  if(Math.hypot(x,z-tz)<hallPlaza+1.53*h)continue
  if(index===0&&(x< -84||onNewPath(x,z)))continue;  shrub(x,z,h*1.28,c,0)
 }
}
seed=oldSeed

area='林荫与银杏'
// 图4：操场东侧林荫小道（砖铺路缘、密植双排白底红环大树拱廊与路灯；避让升旗台三面旗帜防止穿模）









// 小绵山空地增植树木（避开亭子中心）
for(let [tx,tz] of [[-108,-295],[-98,-282],[-86,-292],[-72,-285],[-60,-298],[-45,-284],[-32,-292],[-18,-280],[-6,-288],[10,-282],[24,-286],[38,-282],[46,-296],[-94,-318],[-78,-320],[-42,-318],[-22,-320],[8,-318],[28,-320],[-64,-276],[-26,-276],[18,-276]]){
 if(Math.hypot(tx-px,tz-pz)>11)trees.push([tx,tz,R(8.2,11.8),0,true])
}
// 允升堂南边至实验楼北边之间改为草坪荒地
ground(74,-179,68,46,0x496832,.056,campusLawn)
for(let i=0;i<26;i++){
 let x=R(44,104),z=R(-198,-160),r=R(.45,.95),c=pick([0x5a7a38,0x738c42,0x85994d])
 if(abs(x-70)>6&&!onRoad(x,z,1.1)&&z<-162)plant(x,z,r,c,.06)
}
seed=4048261035
// Additional avenue trees share the sampled road normals, leaving all junctions clear.
{
 let hold=seed;seed=414
 for(let idx of [0,1,3])for(let sign of [-1,1]){
  let last=null
  for(const [x,z,u,v] of roads9[idx].frames){
   if(idx===3&&(z>-21||x>-119)||idx===0&&(z>-239||x>36&&z>-416)||idx===1&&z>-161)continue
   if(last&&Math.hypot(x-last[0],z-last[1])<6.15)continue
   const X=x+sign*u*5.28,Z=z+sign*v*5.28
   if(isFieldGround(X,Z)||Z< -431||onRoad(X,Z,1.15)||nearGardenWay(X,Z,1.6)||hill(X,Z)>.25)continue
   if([-355,-402,-332,-378,-155,-132,-84,-276].some(c=>abs(c-Z)<4.2)||abs(X+37)<5&&Z<-410)continue
   if(trees.some(([a,b])=>Math.hypot(a-X,b-Z)<4.65))continue
   if(blocks.some(o=>{const dx=X-o.x,dz=Z-o.z;return abs(dx*o.c-dz*o.s)<o.w+1.02&&abs(dx*o.s+dz*o.c)<o.d+1.02}))continue
   trees.push([X,Z,R(11.3,13.45),0,0,1]);last=[x,z]
  }
 }
 seed=hold
}
const leaves=texture(1024,1024,g=>{
 g.scale(4/3,4/3);g.translate(384,384);g.lineCap='round';let ls=64197
 const lr=(a,b)=>a+((ls=Math.imul(ls,1664525)+1013904223>>>0)/4294967296)*(b-a)
 for(let i=0;i<22;i++){
  g.save();g.rotate(2.399*i+lr(-.14,.14));const L=lr(224,344),bend=lr(-34,34)
  g.strokeStyle='rgba(102,91,68,.94)';g.lineWidth=3.1;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(L*.5,bend,L,0);g.stroke()
  for(let j=1;j<=11;j++)for(let s of [-1,1]){
   const t=j/12,x=L*t,y=bend*4*t*(1-t)
   g.save();g.translate(x,y);g.rotate(s*lr(.42,1.28)+atan2(bend*4*(1-2*t),L)*.55)
   const h=lr(30,59)*(1-.18*t),w=lr(9,17),b=Math.round(lr(155,255)),d=Math.round(b*.66)
   let gr=g.createLinearGradient(0,0,h,0);gr.addColorStop(0,'rgb('+d+','+Math.round(d*1.06)+','+Math.round(d*.84)+')');gr.addColorStop(.48,'rgb('+b+','+b+','+b+')');gr.addColorStop(1,'rgb('+Math.round(b*.86)+','+Math.round(b*.88)+','+Math.round(b*.79)+')')
   g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(h*.28,-w,h*.71,-w*.86,h,0);g.bezierCurveTo(h*.69,w,h*.27,w*.94,0,0);g.fill()
   g.strokeStyle='rgba(64,64,54,.44)';g.lineWidth=1.15;g.stroke()
   g.strokeStyle='rgba(78,75,64,.48)';g.lineWidth=.95;g.beginPath();g.moveTo(2,0);g.lineTo(h*.91,0);g.stroke()
   for(const s of [-1,1])for(let k of [.24,.4,.56,.72]){g.strokeStyle='rgba(75,73,62,.29)';g.lineWidth=.75;g.beginPath();g.moveTo(h*k,0);g.lineTo(h*(k+.18),s<0?w*.43:-w*.43);g.stroke()}
   g.restore()
  }
  g.restore()
 }
})
let leafMat=mat({map:leaves,alphaTest:.31,side:T.DoubleSide,vertexColors:true,roughness:.78,metalness:0,envMapIntensity:.3})
leafMat.alphaToCoverage=true
leafMat.color.setRGB(1.08,1.1,.95)
leafMat.envMapIntensity=.45
function crown(type){
 let positions=[],uv=[],cols=[],norm=[],idx=[]
 for(let i=0;i<124;i++){
 let a=R(0,tau),v=R(-.95,1),r=sqrt(1-v*v)*(type?(.86-.48*v):1)*R(.55,1.01)
 let x=r*sin(a),y=v,z=r*cos(a),b=R(0,tau),w=R(.192,.392),ang=R(-1.05,1.05),p=positions.length/3
 let l=R(.82,1.29)*(1.02+v*.27)
 for(let [u,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
 positions.push(x+w*(u*cos(b)-t*sin(b)*sin(ang)),y+w*t*cos(ang),z+w*(u*sin(b)+t*cos(b)*sin(ang)));uv.push((u+1)/2,(t+1)/2)
 cols.push(l+t*.09,l+t*.09,l+t*.09);norm.push(...V(x+u*w*cos(b),.7+y+t*w,z+u*w*sin(b)).normalize().toArray())}
 idx.push(p,p+1,p+2,p,p+2,p+3)}
 let g=new T.BufferGeometry();for(let [name,data,n] of [['position',positions,3],['normal',norm,3],['color',cols,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,n));g.setIndex(idx);return g}
const barkRelief=mat({map:texture(256,512,g=>{
 g.fillStyle='#c3b4a3';g.fillRect(0,0,256,512)
 for(let i=0;i<640;i++){
  const x=(i*131)%256,y=(i*107)%512
  g.strokeStyle=i%3?'#53493594':'#fff8dc95';g.lineWidth=1+i%4;g.beginPath()
  for(let j=0;j<19;j++)g.lineTo(x+3*sin(i+j*.4)+sin(j*4),y+j*(1+i%5))
  g.stroke()
 }
})})
let crowns=[crown(0),crown(1),crown(0),crown(0)],trunk=new T.CylinderGeometry(.48,1,1,9)
const bough=new T.CylinderGeometry(.36,1,1,5,1,true)
let treeSeed=41327
function jitter(){treeSeed=(Math.imul(1664525,treeSeed)+1013904223)>>>0;return treeSeed/4294967296}
for(let [u,v] of [[-10,-286],[11,-308]])for(let i=0;i<27;i++){
 const a=i*2.4,x=u+sqrt(i)*2.27*sin(a),z=v+sqrt(i)*1.94*cos(a)
 if(!nearGardenWay(x,z,1.45)&&Math.hypot(x-px,z-pz)>7)trees.push([x,z,11+i%5,i%2,1])
}
area='南场果树与单杠'
ground(-233.15,-233,9.3,5.8,0x496832,.064,campusLawn)

for(let t of [-1,1])ground(-254.31,-330+t*56.5,9.4,75.02,0x496832,.024,campusLawn)

ground(-201,-232.55,63,4.78,0x496832,.084,campusLawn)
for(let i=0;i<5;i++){
 let x=-225+i*12,z=-233
 Y(x,1.16,z,.104,2.32,0x654936)
 for(let j=0;j<6;j++){
  let a=j*2.4
  E(x+.76*sin(a),2.45+.32*(j%3),z+.76*cos(a),1,.92,.94,j%2?0x578530:0x789637)
  E(x+1.6*sin(a),2.38+.31*(j%3),z+1.6*cos(a),.102,.12,.106,0xba3e23)
 }
}
for(let z of [-232,-234]){
 for(let x of [-238,-235])Y(x,1.1,z,.056,2.2,0x135c63)
 B(-236.5,2.2,z,3.12,.08,.08,grey)
}

for(let i=trees.length-1;i>=0;i--){
 const [x,z]=trees[i],r=Math.hypot(x-1.95,z+205)
 if((abs(z+378.5)<8&&(abs(x+117)<10||abs(x-44)<10))||(r<61&&r>54&&x>22)||(x>53&&x<115&&z<-382&&z>-414)||(x>127&&z>-286&&z<-253)||(Math.hypot(x-40,z+262)<11)|| (abs(x+148)<6&&abs(z+330)<12))trees.splice(i,1)
}
for(let i=trees.length-1;i>=0;i--){
 let [x,z]=trees[i]
 if((x>99&&z>-66&&z<-12)||(x>-139.8&&x<-125&&z<-245&&z>-416)||(x>-153&&x<-142&&abs(z+330)<13))trees.splice(i,1)
}
for(let i=trees.length-1;i>=0;i--){
 const [x,z]=trees[i]
 if((x>-128&&x<-119&&(abs(z+67.5)<2.4||abs(z+116.5)<2.4))||(x>-148&&x<-117&&z>-236&&z<-210)||(x>-119&&x<-105&&z>-162&&z<-22)||
 (x>17&&x<75&&abs(z+155)<5.4)||(abs(x-70)<3.2&&z>-318&&z<-155)||onRoad(x,z,.38))trees.splice(i,1)
}
for(let i=trees.length-1;i>=0;i--){
 let [x,z]=trees[i]
 if(x>-146.4&&x<-122&&z<-246&&z>-414)trees.splice(i,1)
}
for(let i=0;i<42;i++)for(let x of [-145.53,-132.75]){
 let z=-411+i*3.96+.52*sin(i*6.92)
 if(x>-139&&(i===0||abs(z+378.5)<4||abs(z+332)<5))continue
 trees.push([x,z,13,0,0,2])
}

area='田径场 · 东侧地下通道'
{
 // Doubled-width (6.6m) sloped underground passage with translucent blue arch canopy.
 barrelCanopy(underpassX,-395,6.8,16,2.15,1.35,6,0x2375b3)
 const upSlope=new T.PlaneGeometry(underpassHalf*2,underpassZ0-underpassZ1,2,32)
 upSlope.rotateX(-pi/2)
 const upPos=upSlope.attributes.position
 for(let i=0;i<upPos.count;i++){
  const zz=upPos.getZ(i)+(underpassZ0+underpassZ1)/2
  upPos.setY(i,underpassLevel(underpassX,zz)+.032)
 }
 upSlope.computeVertexNormals()
 put(upSlope,paving,0x8d8f8b,underpassX,0,(underpassZ0+underpassZ1)/2,1,1,1)
 // Traction ribs along the ramp surface.
 for(let k=1;k<22;k++){
  const zz=underpassZ0-k*(underpassZ0-underpassZ1)/22
  B(underpassX,underpassLevel(underpassX,zz)+.042,zz,underpassHalf*2-.3,.02,.08,0x5f6568)
 }
 // Retaining concrete side walls with solid collisions.
 for(let t of [-1,1]){
  const wx=underpassX+t*(underpassHalf-.06)
  B(wx,-.95,-395,.28,3.6,16,0xb2b6b6)
  B(wx,.88,-395,.36,.12,16,0x5c666d)
  block(wx,-395,.36,16)
 }
 // Fully sealed north headwall + parabolic arch gable matching barrelCanopy.
 B(underpassX,-1.18,underpassZ1-.08,underpassHalf*2+.3,2.95,.22,0x1a222b)
 B(underpassX,.28,underpassZ1-.10,underpassHalf*2+.34,.56,.26,0x4c5862)
 B(underpassX,1.36,underpassZ1-.08,underpassHalf*2+.26,1.62,.26,0xb2b6b6)
 B(underpassX,2.15,underpassZ1-.08,underpassHalf*2+.32,.18,.32,0x344f65)
 for(const mx of [-2.2,0,2.2])B(underpassX+mx,1.36,underpassZ1-.20,.14,1.60,.12,0x344f65)
 B(underpassX,1.22,underpassZ1+.06,underpassHalf*2+.06,1.88,.08,0x1c252f)
 {
  const uw=6.8,uh=2.15,ur=1.35
  const upArch=new T.Shape()
  upArch.moveTo(-uw/2,uh)
  for(let i=1;i<=14;i++)upArch.lineTo(uw*(i/14-.5),uh+ur*(1-(i/7-1)**2))
  upArch.closePath()
  put(new T.ExtrudeGeometry(upArch,{depth:.24,bevelEnabled:false}),basic,0x9fa8ae,underpassX,0,underpassZ1-.20,1,1,1)
 }
 block(underpassX,underpassZ1-.1,underpassHalf*2+.3,.35)
}

// Reserve travel lanes, building footprints and canteen forecourts.
function reserved21(x,z){
 if(x>35&&x<91&&abs(z+116.5)<17.6||x>91&&x<106&&z>-71&&z<-38)return true
 if(z< -131&&z> -196&&abs(x-119)<8||z>=-204&&z<=-187&&abs(x-119+(z+188)*.6)<5)return true
 if(x>-215&&x<-178&&z>-17&&z<-4)return true
 if(abs(x+109)<2.5&&z>-188&&z<-161)return true
 if(x>67.4&&x<80&&z>-261&&z<-212)return true
 if((x>43&&x<69&&abs(z+257)<3.5)||(x>61&&x<70&&abs(z+218)<3.4))return true
 if(x>70&&x<121&&z>-274&&z<-245)return true
 
 if((x>41&&x<59&&abs(z+378.5)<35)||(x>65&&x<124&&abs(z+378.5)<19))return true
 if(x>-154&&x<-132&&z<-213&&z>-231)return true
 if(x>-132&&x<55&&z<-275&&z>-330&&nearGardenWay(x,z,.9))return true
 if(enclosed(x,z,bedRoadOutline))return true
 if(onRoad(x,z,.64))return true
 if(x>-118&&x<-27&&abs(z+192)<4.66)return true
 if(x>68&&x<124.6&&z<-288&&z>-348||x>68&&x<116&&z<-198&&z>-256)return true
 if(abs(x-128)<4.2&&z<=-203||abs(x-119)<4.55&&z<-64&&z>-188||abs(x+274)<4.28&&z<-14)return true
 if(abs(x-69.6)<2.6&&z>-318&&z<-233)return true
 if(abs(z+205)<4.58&&x<-145&&x>-272)return true
 return blocks.some(o=>o.w*o.d>6&&abs((x-o.x)*o.c-(z-o.z)*o.s)<o.w+.52&&abs((x-o.x)*o.s+(z-o.z)*o.c)<o.d+.52)
}
for(let i=trees.length-1;i>=0;i--)if(replant25(trees[i][0],trees[i][1])||reserved21(trees[i][0],trees[i][1]))trees.splice(i,1)
function replant25(x,z){return (x>60&&x<66.8&&z>-245&&z<-223)|| (x>-114&&x<-84&&z>-188&&z<-158)||(x>-131&&x<56&&abs(z+332)<7.4)}
trees.push([-101,-173,8,0,true],[-92,-180,9.2,0,true])
for(let z of diningTrees)trees.push([66.91,z,7.8,0,0,3])
for(let side of [-1,1])for(let i=0;i<27;i++){
 let x=-126+6.78*i,z=-332+side*5.25
 if(abs(x+37)<5||abs(x+124)<2.5||nearGardenWay(x,z,.65))continue
 trees.push([x,z,7.6+1.4*sin(i*5.1+side),0,0,3])
}
for(let [x,z] of [[-47,-161],[-60,-177],[-60,-185],[-89,-185],[-103,-185]])trees.push([x,z,15,0,true,4])
for(let i=trees.length-1;i>=0;i--){const [x,z]=trees[i];if(z< -131&&z> -201&&abs(x-119-clamp((-182-z)/21,0,1)*9)<7.5)trees.splice(i,1)}
for(let i=trees.length-1;i>=0;i--){
 const [x,z]=trees[i]
 if(x>-142&&x<-133&&abs(z+131.8)<2.55)trees.splice(i,1)
}
function clearEntrance(x,z){
 return (x>-53&&x< -23&&z< -214.9&&z> -244)||(x>19&&x<41&&z< -156&&z> -180)
}
for(let i=trees.length-1;i>=0;i--)if(clearEntrance(...trees[i]))trees.splice(i,1)
for(let tree of trees){
 let [x,z,h,t,inForest]=tree
 // 行道树根部留出方形土面，四边窄石压边。
 const schoolTree=x>=-95&&x<=-43&&teachingBlocks.some(b=>abs(abs(z-b.z)-10.8)<.05)
 if(schoolTree){
  ground(x,z,1.34,1.34,0x614738,.106,teachingPaint)
  for(const side of [-1,1]){
   B(x+side*.69,.094,z,.09,.104,1.47,0xb4aca0,0,teachingPaint)
   B(x,.094,z+side*.69,1.29,.104,.09,0xb4aca0,0,teachingPaint)
  }
 }else if(!inForest&&!onNewPath(x,z)&&onRoad(x,z,2.16)&&!onRoad(x,z,.56)&&hill(x,z)<.02){
  ground(x,z,1.02,1.02,0x604734,.096,grass)
  for(const side of [-1,1]){
   B(x+side*.52,.107,z,.075,.05,1.115,0xa08a73)
   B(x,.107,z+side*.52,.965,.05,.075,0xa08a73)
  }
 }
 const plot=forestPlots.find(poly=>enclosed(x,z,poly))
 const wild=inForest||plot||hill(x,z)>.01||gardenGrove.some(([u,v])=>x===u&&z===v)
 if(plot&&!inForest){
  for(let i=0;i<10;i++){
   let u=x+4*jitter()-2,v=z+5*jitter()-2.5
   if(!replant25(u,v)&&!reserved21(u,v)&&enclosed(u,v,plot)&&clearForForest(u,v,1.6)&&!trees.some(q=>q!==tree&&Math.hypot(q[0]-u,q[1]-v)<3.1)){x=u;z=v;break}
  }
 }
 h*=wild?.59+.63*jitter():.89+.21*jitter()
 let spread=wild?.79+.42*jitter():.81+.38*jitter()
 tree[0]=x;tree[1]=z;tree[2]=h
 area=inForest?'① · 森林':'林荫与银杏'
 let foot=hill(x,z)
 if(foot>.01)area='③ · 坡地树木'
 const avenue=tree[5]||(!wild&&((x< -120&&x> -140)||onRoad(x,z,2.66)||z< -311&&x<48))
 const pine=!avenue&&t===2, autumn=t===1&&!wild&&!avenue
 if(avenue)h=R(8.85,14.5)+.58*sin(z*.28+x*.15)
 if(tree[5]===2)h=R(9.45,15.2)+.6*sin(z*.46)
 tree[2]=h
 // Coordinate-based variation keeps neighbouring plantings stable after edits.
 if(!wild){
  const hash=k=>{let v=sin(x*37.87+z*89.41+k*19.31)*43758.5453;return v-Math.floor(v)}
  const age=hash(1)
  h=avenue?(tree[5]===2?8.2:7.5)+age*7.6:h*(.71+.54*age);if(tree[5]===3)h=5.8+age*3
  spread=.79+.39*hash(2)
  tree[2]=h
 }
 // Crown clearance above the three hoists, including the south flag's free edge.
 if(x>fx+51&&x<fx+65&&z>fz-21&&z<fz+24){
  const gap=max(0,fz-5-z,z-fz-8)
  h=tree[2]=min(h,4.85+.055*gap*gap)
  spread=min(spread,.88)
 }
 if(clearEntrance(x,z)||Math.hypot(x-26.24,z+4.45)<3.5||onNewPath(x,z))continue
 if(tree[5]===4)h=tree[2]=15
 // Maintain the approach sightlines without changing trunk positions.
 if(x>eastX-6&&x<eastX+5&&z>eastZ+3&&z<eastZ+19)h=tree[2]=min(h,3.7)
 if(x>50&&x<68&&z>-254&&z<-222)h=tree[2]=min(h,x<65?7:5.5)
 const r=h*(avenue?.016+.007*jitter():.018),bark=pick([0x4d4138,0x493a2e,0x493e35,0x53493c])
 if(!pine)leafSources.push([x,z,h,foot])
 const col=(autumn||plot&&!pine&&abs(z-grovePathZ(x))<5)?pick([0xffce31,0xf1a921,0xe4b42c,0xf6d644]):pine?0x325a3a:pick([0x507639,0x668438,0x456a34,0x70943d,0x385e31,0x7c983f,0x628035])
 const crownWidth=spread*h*(tree[5]===2?.573:pine?.209:avenue?.426:wild?.342:.359)
 // Keep a break in the canopy above each cross-path.
 const w=x> -106&&x< -35&&z> -191&&z<groveWalk?min(crownWidth,max(1.05,(min(...links.map(u=>abs(u-x)))-.58)*.84)):crownWidth
 if(tree[5]===2){
  let s=x<-139?1:-1
  for(let a of [-1,1]){
   let mid=[x+(.67+.54*jitter())*s,foot+h*.365,z+a*(.93+.63*jitter())]
   line([x,foot+max(2.45,h*.216),z],mid,.174,bark,basic,bough)
   line(mid,[x+w*.52*s,foot+h*.56,z+a*w*.32],.116,bark,basic,bough)
  }
 }
 const nearTree=abs(abs(x)-18.8)<.5||autumn||abs(x-pondX)<19&&abs(z-pondZ)<19||abs(x)<30&&z> -35
 Y(x,foot+h*.292,z,r,.584*h,nearTree?0x866849:bark,trunk,nearTree?barkRelief:basic)
 Y(x,foot+.58,z,r*1.055,1.16,0xe9e6d9,cylinder)
 Y(x,foot+1.201,z,r*1.045,.086,0x922f1f,cylinder)
 const theta=R(0,tau)
 for(let i=0;i<(pine?3:5);i++){
  const a=theta+i*2.399,point=(d,v,b=0)=>[x+w*d*sin(a+b),foot+h*v,z+w*d*cos(a+b)]
  const basePt=point(0,R(.245,.37)),fork=point(R(.23,.4),R(.42,.54))
  line(basePt,fork,r*.64,nearTree?0x866849:bark,nearTree?barkRelief:basic,bough)
  for(let j of [-1,1]){
   const tip=point(R(.53,.88),R(.614,.78),j*R(.12,.45))
   line(fork,tip,r*.31,bark,basic,bough)
  }
 }
 const type=pine?1:pick([0,2,3])
 put(crowns[type],leafMat,tree[5]===2?(sin(z)>0?0x35602b:0x477333):col,x+(tree[5]===2?(x<-139?1.38:-1.38):0),foot+h*.706,z,w,h*(pine?.35:avenue?.283:.308),w*R(.75,1.16),theta,avenue?R(-.13,.13):0,avenue?R(-.12,.12):0)
 if(foot<.02){let radius=tree[5]===2?3.35:w*3.8;shade(x,z,radius,radius)}
}
seed=3094450676
const occlusion=texture(512,512,(g,w,h)=>{
 g.fillStyle='#fff';g.fillRect(0,0,w,h)
 const mask=document.createElement('canvas');mask.width=w;mask.height=h
 const mg=mask.getContext('2d')
 mg.fillStyle='#000'
 for(const b of blocks){
  if(!(b.w>1&&b.d>1))continue
  mg.save();mg.translate(b.x+320,452+b.z);mg.rotate(-atan2(b.s,b.c))
  mg.fillRect(-b.w,-b.d,2*b.w,2*b.d);mg.restore()
 }
 for(const [blur,strength] of [[4,.25],[1.5,.36]]){
  g.save();g.filter='blur('+blur+'px)';g.globalAlpha=strength
  g.drawImage(mask,0,0);g.restore()
 }
})
occlusion.flipY=false;occlusion.colorSpace=T.NoColorSpace;occlusion.wrapS=occlusion.wrapT=T.ClampToEdgeWrapping
// 三处独立室内参考空间，仅约束内部尺寸，不绑定楼层和校园建筑坐标。
const roomFans=[]
const classroomTubes=new T.MeshBasicMaterial()
function rotatingBlades(x,y,z,wallFan,speed){
 const rotor=new T.Group()
 rotor.position.set(x,y,z)
 const finish=mat({color:wallFan?0x555653:0x9ea8b6})
 for(let i=0;i<3;i++){
  const a=tau*i/3
  const blade=new T.Mesh(cube,finish)
  if(wallFan){
   blade.scale.set(.021,.194,.08)
   blade.position.set(0,.124*cos(a),.124*sin(a))
   blade.rotation.x=a
  }else{
   blade.scale.set(.684,.018,.109)
   blade.position.set(.448*cos(a),0,-.448*sin(a))
   blade.rotation.set(.115,a,0,'YXZ')
  }
  rotor.add(blade)
 }
 room.add(rotor)
 roomFans.push({rotor,axis:wallFan?'x':'y',speed})
}
const spacing647=1.3, rowGrowth=7*.876*(spacing647-1), extra647=rowGrowth-1
const rearExtension=5.5+extra647,rearDoor=9.06+extra647,chipCount=18
const classRows=[7,8,7],classDesks=[],classAC=[-.27,2.65]
const classroomSeats=[],stoolFootprints=[]
// Foot clearance follows the turned seat, independently of the desk behind it.
function stoolAt(x,z,pad){
 for(const seat of stoolFootprints){
  const dx=x-seat.x,dz=z-seat.z
  if(abs(dx)>.4||abs(dz)>.4)continue
  const u=max(0,abs(dx*seat.c-dz*seat.s)-.169),v=max(0,abs(dx*seat.s+dz*seat.c)-.135)
  if(u*u+v*v<pad*pad)return seat
 }
}
const stoolPad=.055,stoolTop=.474
const classPaint=surface(`
 vec3 face=abs(inverseTransformDirection(normal,viewMatrix));
 vec2 p=vec2(face.x>face.z?wp.z:wp.x,wp.y);
 float grain=(noise(p*162.)-.5)*(1.-smoothstep(.002,.02,length(fwidth(p))));
 float patina=fb(p*vec2(2.5,1.9))-.5;
 float rub=smoothstep(.58,.84,fb(p*vec2(6.,31.)))*(1.-smoothstep(.43,1.25,p.y));
 outgoingLight*=.987+.086*grain+.104*patina-.13*rub-.18*exp(-max(p.y,0.)*5.);
`,'detail')
const honeyWood=surface(`
 vec3 face=abs(inverseTransformDirection(normal,viewMatrix));
 vec2 p=vec2(wp.x+.45*wp.z,wp.z+wp.y*.64);
 float knot=length(vec2(.47,1.)*(fract(p*vec2(1.45,1.88))-.5));
 float grain=p.y+.015*noise(p*vec2(4.,7.))+.025*exp(-knot*14.)+.003*sin(22.*p.x);
 float lines=sin(460.*grain+3.*noise(p*vec2(3.,44.)))*exp(-fwidth(grain)*95.);
 float pores=noise(vec2(14.*p.x,grain*480.));
 float tone=.9+.19*fb(vec2(3.*p.x,grain*48.))+.048*lines+.11*(pores-.5)-.23*exp(-knot*39.);
 outgoingLight*=vec3(tone,tone*.987,tone*.94)*(.77+.23*face.y);
 vec3 view=normalize(cameraPosition/${siteScale}-wp);
 outgoingLight+=vec3(.095,.077,.046)*pow(max(0.,dot(view,normalize(vec3(1.,.61,.14)))),8.)*face.y;
`,'detail')
const rostrum={left:-3.79,right:3.93,back:-4.85,front:-2.81,top:.152,entry:1.36}
const lectern={x:-2.54,z:-3.23,w:1.7,d:.71}
const hallBanks=[-12,0,12]
const hallRows=Array.from({length:25},(_,i)=>({z:-2.4+i*.92+(i>=12?1.8:0),h:i*.24}))
function classroomFloor(x,z){
 if(x< -10){
  let h=.012
  for(const row of hallRows)if(z>=row.z-.46)h=row.h+.012
  return h
 }
 const r=rostrum
 if(x>r.right-r.entry)return .012
 return x>=r.left&&x<=r.right&&z>=r.back&&z<=r.front?r.top+.007:.012
}
const glassTarget=new T.WebGLCubeRenderTarget(safeMode?64:256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
const windowGlass=new T.MeshPhongMaterial({color:0xcbe6ea,transparent:true,opacity:.145,depthWrite:false,side:T.DoubleSide,envMap:glassTarget.texture,combine:T.MixOperation,reflectivity:.58,shininess:90})
windowGlass.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
 diffuseColor.a += .39*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
 #include <opaque_fragment>`)
}
let glassReady=false
function captureClassroom(){
 if(glassReady||!room.visible||abs(actor.position.x)>9)return
 const probe=new T.CubeCamera(.08,55,glassTarget)
 probe.position.set(0,2.16,2.7).multiplyScalar(siteScale)
 const visible=actor.visible
 actor.visible=false;windowGlass.visible=false
 try{probe.update(render,scene);glassReady=true}
 finally{actor.visible=visible;windowGlass.visible=true}
}
const classroomDoors=[]
function doorHit(d,x,z,r,a=d.pivot.rotation.y){
 const dx=x-4.01,dz=z-d.z
 const u=dx*cos(a)-dz*sin(a),v=dx*sin(a)+dz*cos(a)
 return Math.hypot(u-clamp(u,-1.24,0),v)<r+.055
}
function interiorHit(x,z,camera=false,eyeY=null,feet=0){
  const pad=(camera?.135:.306)*humanScale
  function rect(cx,cz,w,d){return abs(cx-x)<w*.5+pad&&abs(cz-z)<d*.5+pad}
  if(x < -10){
    if(abs(x+34)>18.25-pad||z< -4.98+pad||z>24.25-pad)return true
    for(const c of hallBanks)for(const [start,end] of [[0,11],[12,24]]){
     const a=hallRows[start].z,b=hallRows[end].z
     if(rect(-34+c,(a+b)/2,10.4,b-a+.72))return true
    }
    return false
  }
  if(x>15){
    if(abs(z)>4.24-pad||abs(x-28)>3.06-pad)return true
    for(const s of [-1,1]){
      for(const a of [-2.85,1.01])if(rect(28+2.431*s,a,1.397,2.17))return true
      for(const a of [-.897,3.008])if(rect(28+2.451*s,a,1.419,1.69))return true
    }
    return false
  }
  if(x < -3.72+pad||x>7.14-pad||z< -6.28+pad||z>(x<4?4.79+rearExtension:6.28+rearDoor-3.45)-pad)return true
  if(x<4.12+pad&&(z< -4.79+pad||z>4.79+rearExtension-pad))return true
  if(abs(x-4.02)<.142+pad&&min(abs(z+3.45),abs(z-rearDoor))>.65-pad)return true
  for(const d of classroomDoors)if(doorHit(d,x,z,pad))return true
  if(camera&&eyeY>1.55)return false

  if(rect(2.86,10.02+extra647,.516,.404)||rect(-2.92,3.84+rowGrowth,1.02,.46)||rect(-.65,4.62+rearExtension,6.18,.52)||rect(3.681,7.91+extra647,.39,.87)||rect(lectern.x,lectern.z,lectern.w,lectern.d))return true
  const radius=camera?pad:.14
  if(Math.hypot(x-.89,z-4.085-rowGrowth)<radius+.147)return true
  const seat=stoolAt(x,z,camera?pad:stoolPad)
  if(seat&&(seat.occupied||(camera?(eyeY??0)<stoolTop+.05:feet<stoolTop-.001)))return true
  for(const [cx,cz,inverted,sx,sz,c,s] of classDesks){
   if(abs(cx-x)>.55||abs(cz-z)>.95)continue
   if(Math.hypot(max(0,abs((cx-x)*c-(cz-z)*s)-.29),max(0,abs((cx-x)*s+(cz-z)*c)-.22))<radius)return true

  }
  return false
}
;(()=>{
 base=room
 const wall=0xf1ebdf,pale=0xf6f5e9,metal=0x929999,edge=0x707d7b,wood=0xe3bb7a,oak=0xa45d32,board=0x193d39,strip=0x83352c,
  canvas=(w,h,fn)=>mat({map:texture(w,h,fn),roughness:.88}),
  screenCanvas=(w,h,fn)=>new T.MeshBasicMaterial({map:texture(w,h,fn)}),
  print=(x,y,z,w,h,m,a=0)=>panel(x,y,z,w,h,0xffffff,a,m)
 const newDoor=jxPhoto('ATLAS_refb141'),oldDoor=jxPhoto('ATLAS_ref23a0')
 // 304门左侧的横砖与竖砖。各砖以独立UV拼接，避免拉宽长墙。
 const tile=newDoor.clone()
 tile.color.setRGB(1.27,1.21,1.12)
 function tiled(x,z0,z1){
  const face=x>6?-1:1,baseX=x+face*.004
  const vertices=[],uv=[],idx=[]
  function row(y,h,w,offset,vertical){
   for(let u=z0-offset,k=0;u<z1;u+=w,k++){
    const l=max(z0,u),r=min(z1,u+w),n=vertices.length/3
    if(r-l<.001)continue
    const t=vertical?.469:.526+.001*sin(k*3+y)
    const b=t+(vertical?.044:.009)
    const a=vertical?.014:.012,d=vertical?.026:.049
    const u0=a+d*(l-u)/w,u1=a+d*(r-u)/w
    vertices.push(baseX,y,l,baseX,y+h-.002,l,baseX,y+h-.002,r-.002,baseX,y,r-.002)
    uv.push(u0,1-b,u0,1-t,u1,1-t,u1,1-b)
    idx.push(n,n+1,n+2,n,n+2,n+3)
   }
  }
  B(x, .99,(z0+z1)/2,.005,1.8,z1-z0,0x846f5a,0,classPaint)
  row(.09,.22,.078,0,true)
  for(let i=0;i<17;i++)row(.31+i*.08,.08,.24,i%2*.12,false)
  row(1.67,.22,.078,0,true)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  tile.side=T.DoubleSide
  put(g,tile,0xffffff,0,0,0,1,1,1)
  B(x,.048,(z1+z0)/2,.047,.096,z1-z0,0x493c34)
 }
 function barlight(x,z,y=3.18){
   for(let u of [-1,1])Y(x+u*.512,(y+3.64)*.5,z,.008,3.64-y,ink)
   B(x,y,z,1.394,.056,.249,0xdddacb)
   B(x,y-.033,z,1.348,.012,.22,0xfffce7,0,classroomTubes)
   for(let i=0;i<34;i++)B(x-.66+i*.04,y-.041,z,.004,.005,.226,metal)
   for(let s of [-1,1])B(x,y-.046,z+s*.034,1.341,.032,.043,0xfffce7,0,classroomTubes)
 }
 function sashes(x,z,w,low,rail,high,count){
  const span=w/count
  for(let k=0;k<count;k++){
   const u=z+span*(k+.5),xx=x+(k%2?.011:-.011)
   for(const [a,b] of [[low,rail],[rail,high]])
    put(plane,windowGlass,0xffffff,xx,(a+b)/2,u,span-.018,b-a-.018,1,pi/2)
   const edge=u+(k%2?-1:1)*(span/2-.051)
   B(xx,(low+rail)/2,edge,.037,.119,.019,0x535f61,0,classPaint)
   B(xx,(low+rail)/2,u-span/2+.021,.022,rail-low,.008,0x505b5c,0,classPaint)
  }
  for(const h of [low,rail,high])B(x,h,z+w/2,.053,.014,w,0x748282,0,classPaint)
 }
 function frame(x,z,step,y0,y1,count){
   sashes(x,z,step,y0,y1-.62,y1,count)
   for(let i=0;i<=count;i++)B(x,(y0+y1)/2,z+step*i/count,.08,y1-y0,.047,0xd8dddb)
   for(const y of [y0,y1-.62,y1])B(x,y,z+step/2,.08,.052,step,0xe5e4dc)
 }
 function outside(x,z,y){
   for(let i=0;i<5;i++){let zz=z+(i-2)*2.8;Y(x,y*.5,zz,.133,y,0x58423d)
    E(x,y,zz,1.87,2.75,2.1,[0x658439,0x92ae56,0x568447,0x708b3b,0x67915a][i],crowns[i%2],leafMat)}
 }
 area='教室 · 窗墙与书桌'
 const ext=rearExtension
 const terrazzo=surface(`
 vec2 p=wp.xz/.6;
 vec2 d=abs(fract(p+.5)-.5);
 float gap=1.-smoothstep(.001,.006+fwidth(p.x),min(d.x,d.y));
 float chip=smoothstep(.71,.93,noise(wp.xz*173.));
 outgoingLight*=.98-.21*gap-.26*chip+.064*noise(wp.xz*41.);
 `,'detail')
 B(0,-.055,ext/2,8.26,.12,10.21+ext,0xd9d6cd,0,terrazzo)
 B(0,3.71,ext/2,8.3,.14,10.2+ext,pale)
 // 后门前的走廊窗与前窗同高。壁扇和挂钩留在实墙上。
 const end647=rearDoor-.70,mid647=(2.75+end647)/2,len647=end647-2.75
 B(4.024,1.049,mid647,.178,2.102,len647,wall)
 B(3.918,.527,mid647,.042,1.05,len647,0xa5aaa7)
 B(3.906,.06,mid647,.057,.115,len647,strip)
 B(4.024,2.104,mid647,.178,.093,len647,0xb0b8b0)

 for(const [a,b] of [[2.75,2.95],[4.43,4.75],[6.28,7.57],[end647-.27,end647]])
  B(4.024,2.62,(a+b)/2,.178,.955,b-a,pale)
 for(const [a,b] of [[2.95,4.43],[4.75,6.28],[7.57,end647-.27]]){
  const w=b-a,z=(a+b)/2
  for(let k=0;k<=2;k++)B(4.05,2.62,a+k*w/2,.064,.954,.038,metal)
  B(4.05,2.98,z,.066,.038,w,metal)
  sashes(4.066,a,w,2.15,2.98,3.093,2)
 }
 const bay=ext/3
 B(-4.03,.477,4.97+ext/2,.194,.954,ext+.06,metal)
 B(-4.03,3.39,4.97+ext/2,.18,.58,ext+.06,pale)
 B(-3.975,.961,4.97+ext/2,.343,.074,ext+.06,0xded4c2)
 for(const z of [4.9,4.9+bay,4.9+2*bay]){
  frame(-4.026,z,bay,.982,3.089,4)
  B(-4.03,2,z+bay,.211,2.26,.185,wall)
 }
 B(0,3.51,5.02,8.12,.25,.21,pale)
 for(const x of [-2,2])for(const z of [5.83,8.02,10.19])barlight(x,z,2.97)
 outside(-8.12,8,2.08)
 for(const s of [-1,1]){
   B(0,1.82,5*s+(s>0?ext:0),8.24,3.64,.16,wall)
   B(0,.54,4.91*s+(s>0?ext:0),8.15,1.09,.06,metal)
   B(0,.069,4.866*s+(s>0?ext:0),8.15,.131,.054,strip)
   for(const z of [-3.82,-1.27,.58,2.84])barlight(s*1.994,z,2.91)
 }
 B(-4.03,.477,0,.194,.954,9.96,metal);B(-4.03,3.39,0,.18,.58,9.96,pale)
 B(-3.975,.961,0,.343,.074,9.94,0xded4c2)
 // 四根柱仅围成三个窗间。
 const joints=[-4.83,-1.62,1.62,4.83]
 joints.forEach((z,i)=>{
   B(-4.03,2,z,.211,2.26,.413,wall)
   B(-3.884,2.02,z,.125,2.39,.32,wall)
   if(i<joints.length-1)frame(-4.026,z+.171,joints[i+1]-z-.342,.982,3.089,4)
 })
 B(-3.873,3.234,0,.15,.113,9.93,pale)
 for(const z of [-4.12,4.12])B(0,3.532,z,8.13,.242,.22,pale)
 outside(-8.12,0,2.08)
 // 647班 · 红底金字、双黑板与后墙书柜
 const enamel=0xc0c4bf,cream=0xf3eee1,steel=0x858989
 let state647=647
 const mix647=()=>((state647=(Math.imul(state647,1664525)+1013904223)>>>0)/4294967296)
 const jitter=n=>(mix647()-.5)*n
 const covers=[0x6e9ba4,0xab4752,0xe4d396,0x65784a,0x9494be,0xf6f0db]
 const colour=()=>covers[Math.floor(mix647()*covers.length)]
 function banner(txt,z,y,w,h,back=false,sub=''){
  const cloth=canvas(3072,sub?300:240,(g,W,H)=>{
   const grad=g.createLinearGradient(0,0,0,H)
   grad.addColorStop(0,'#a61a22');grad.addColorStop(.56,'#d52c2e');grad.addColorStop(1,sub?'#fad57b':'#bb2023')
   g.fillStyle=grad;g.fillRect(0,0,W,H)
   for(let i=0;i<W;i++){g.fillStyle='rgba(77,0,0,'+(.035+.026*sin(i*.027)+mix647()*.039)+')';g.fillRect(i,0,1,H)}
   g.fillStyle='#ffc14e';g.textAlign='center';g.textBaseline='middle'
   g.font=sub?'bold 176px KaiTi,STKaiti,serif':'bold 152px SimHei,Microsoft YaHei,sans-serif'
   const step=(W-144)/txt.length
   Array.from(txt).forEach((c,i)=>g.fillText(c,72+step*(i+.5),sub?101:125,step*.96))
   if(sub){g.fillStyle='#331d19';g.font='bold 94px SimHei';g.fillText(sub,W/2,243,W-94)}
  })
  print(0,y,z,w,h,cloth,back?pi:0)
 }
 banner('任尔此行从何始　岂妨吾志抵群星',4.83+ext,3.19,7.42,.55,true)
 banner('明方向冲刺清北　定目标全达211',-4.8,3.27,7.36,.63,false,'语文130+数学135+英语140+物理95+化学95+生物95=690分')
 for(const [z,t] of [[1.12,'笃学苦熬数九寒　苦读百日酬夙愿　待到明朝功成日　直抵云端胜万难'],[-2.02,'语数英360分+理化生240分=600分']]){
  B(0,3.365,z,7.92,.55,.15,pale)
  banner(t,z+.079,3.37,7.79,.51)
  for(const s of [-1,1])B(0,3.09,z+s*.075,7.92,.016,.02,red)
 }
 for(const s of [-1,1]){
  B(s*3.8,1.68,1.12,.24,3.35,.68,pale)
  B(s*3.668,1.74,1.12,.024,2.67,.676,0xa31626)
  const text=s<0?['心驰宏略声振寰楼','吾辈定为冠军侯']:['志冲星汉名彰魁首','明朝孰携锦礼至']
  text.forEach((v,i)=>sign(v,s*3.65,1.84,1.12+s*(i-.5)*.318,.262,2.23,'#ffce68',-s*pi/2,true,'','KaiTi'))
 }
 B(0,1.71,4.826+ext,6.06,1.49,.095,edge)
 for(let j=-1;j<=1;j++){
  B(j*2,1.71,4.77+ext,1.966,1.434,.039,board)
  const [photo,uv]=[
   ['ATLAS_board1a42',[.10,.002,.866,.966,.107,0,.878]],
   ['ATLAS_boardddb0',[.08,0,.849,.945,.084,0,.858]],
   ['ATLAS_boardbcaa',[.137,.084,.842,.999,.11,0,.843]]
  ][j+1]
  artifact(jxPhoto(photo,j<1),j*2,1.71,4.747+ext,1.96,1.43,pi,uv)
 }
 // The upper wall is recessed 38 mm behind the wainscot. Fill only behind the print.
 const noticeZ=8.105,noticeY=1.365,noticeW=1.54,noticeH=.89
 const topY=noticeY+noticeH/2,trimY=1.052
 B(3.916,(topY+trimY)/2,noticeZ,.038,topY-trimY,noticeW,wall)
 B(3.896,noticeY,noticeZ,.002,noticeH,noticeW,0x933336)
 artifact(blurredPhoto('ATLAS_admission55',[[0,.16,1,.84]],20,true),3.894,noticeY,noticeZ,noticeW,noticeH,-pi/2,[0,.041,1,.973,.047,0,.944])
 for(const x of [-3,-1,1,3]){
  B(x,1.71,4.742+ext,.046,1.48,.041,0xb0a99c)
  B(x,1.48,4.715+ext,.021,.114,.016,edge)
 }
 for(const y of [.978,2.445])B(0,y,4.74+ext,6.06,.048,.065,0xbab6aa)
 B(0,.969,4.69+ext,6.05,.018,.115,metal)
 B(.75,1.005,4.685+ext,.159,.054,.076,ink,.06)
 for(let k=0;k<5;k++){
  B(-.77+k*.098,.985,4.68+ext,.068,.014,.013,[white,0xee99ac,cream][k%3],sin(k)*.4)
 }
 B(-.65,.485,4.603+ext,6.18,.935,.49,0x26383a)
 for(let i=0;i<9;i++)for(let j=0;j<3;j++){
  const x=-.65+(i-4)*.678,y=.18+j*.295
  B(x,y,4.34+ext,.643,.265,.03,0x435250)
  for(let k=0;k<1+mix647()*4;k++)B(x+jitter(.18),y-.103+.034*k,4.31+ext,.32,.03,.048,colour())
  B(x,y+.09,4.28+ext,.072,.024,.02,enamel)
 }
 for(const s of [-1,1]){
  B(s*1.39,1.77,-4.793,2.79,1.49,.137,edge)
  B(s*1.39,1.77,-4.712,2.75,1.44,.028,0x282e30)
  B(s*2.91,2.798,-4.76,.24,.31,.17,cream)
  for(let i=0;i<17;i++)B(s*2.91,2.7+i*.012,-4.669,.17,.005,.006,steel)
 }
 B(0,1.006,-4.668,5.61,.056,.166,enamel)
 B(0,1.77,-4.652,2.34,1.414,.08,ink)
 print(0,1.77,-4.606,2.27,1.34,screenCanvas(1024,600,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#1eb7f5');grad.addColorStop(1,'#093caa')
  g.fillStyle=grad;g.fillRect(0,0,w,h);g.fillStyle='#68d3fc'
  for(let i=0;i<4;i++)g.fillRect(588+i%2*97,180+Math.floor(i/2)*100,92,94)
  for(let i=0;i<37;i++){const x=16+62*Math.floor(i/8),y=14+i%8*68;g.fillStyle=['#f7d78d','#fff','#3caf7b'][i%3];g.fillRect(x,y,22,24);g.fillStyle='#fff';g.fillRect(x-8,y+30,40,3)}
  g.fillStyle='#142c58';g.fillRect(0,572,w,28)
 }))
 B(.15,2.74,-4.739,.426,.411,.074,ink)
 print(.15,2.74,-4.69,.39,.38,canvas(256,256,(g,w,h)=>{
  g.fillStyle='#f5f0de';g.fillRect(0,0,w,h);g.fillStyle='#202020';g.font='24px Arial';g.textAlign='center'
  for(let i=1;i<=12;i++)g.fillText(i,128+102*sin(i*pi/6),137-102*cos(i*pi/6))
  g.lineWidth=7;g.beginPath();g.moveTo(84,90);g.lineTo(128,128);g.lineTo(190,105);g.stroke()
 }))
 sign('优秀班集体',-.72,2.746,-4.741,.79,.363,'#ffdb76',0,false,'#ac2024','KaiTi')
 B(3.415,2.48,-4.762,.56,.45,.17,enamel)
 B(3.407,2.919,-4.775,.273,.263,.12,pale)
 E(3.322,2.836,-4.707,.013,.013,.008,0x49adff,ball,lit)
 for(let i=0;i<6;i++)for(let k=0;k<22;k++)B(3.45+i*.033+.024*sin(k*.28),2.32+k*.015,-4.673,.01,.009,.006,edge)
 Y(3.598,2.239,-4.756,.058,.048,cream)
 E(3.598,2.18,-4.756,.077,.073,.077,pale)
 E(3.573,2.16,-4.692,.035,.033,.024,ink)
 E(3.568,2.16,-4.673,.017,.017,.009,0x0c1a27)
 line([3.58,2.7,-4.76],[3.69,3.53,-4.76],.009,ink)
 // 黑板至第一排之间的通长木台
 const {left,right,back,front,top}=rostrum
 const span=right-left,cx=(left+right)/2,depth=front-back
 const cut=rostrum.entry,edgeX=right-cut,edgeZ=front-cut
 function timberPanel(x,z,w,d,n){
  B(x,(top-.028)/2,z,w,top-.028,d,0x89532e,0,honeyWood)
  for(let i=0;i<n;i++){
   B(x,top-.014,z-d/2+(i+.5)*d/n,w,.028,d/n-.003,[0xc18a50,0xc8955b,0xc79152,0xbb864c,0xc59055][i%5],0,honeyWood)
  }
 }
 timberPanel((left+edgeX)/2,(front+back)/2,span-cut,depth,12)
 B((left+edgeX)/2,top-.023,front+.002,span-cut,.046,.012,0x995f33,0,honeyWood)
 B(edgeX+.002,top-.023,(front+back)/2,.012,.046,depth,0x995f33,0,honeyWood)
 B((right+edgeX)/2,.007,(front+back)/2,cut, .004,depth,0xcabfaf,0,paving)
 const {x:lx,z:lz}=lectern
 B(lx,top+.46,lz,1.56,.92,.61,oak,0,honeyWood)
 B(lx,top+.938,lz,lectern.w,.046,lectern.d,0x69452d,0,honeyWood)
 B(lx,top+.982,lz,lectern.w,.0415,lectern.d,0x296fa8,0,new T.MeshStandardMaterial({roughness:.55}))
 // 白钢架课桌和方凳
 const sheet=canvas(384,512,(g,w,h)=>{
  g.fillStyle='#fffdf0';g.fillRect(0,0,w,h);g.fillStyle='#585558';g.font='bold 16px SimSun';g.fillText('高三英语综合训练',113,30)
  for(let y=48;y<500;y+=13)for(let x=18;x<363;x+=5){g.fillStyle='#67686e';g.fillRect(x,y,2+mix647()*2,2+mix647()*5)}
  g.strokeStyle='#c83e34';g.lineWidth=2
  for(let i=0;i<9;i++){g.beginPath();g.ellipse(45+mix647()*280,46+13*Math.floor(mix647()*34),22,8,.1,0,tau);g.stroke()}
 })
 function stool(x,z,flip,a,lift=0){
  const y=(flip?.829:.446)+lift,t=flip?1:-1
  B(x,y,z,.338,.04,.27,metal,a);B(x,y-t*.021,z,.321,.014,.255,wood,a,honeyWood)
  for(const i of [-1,1])for(const j of [-1,1]){
   const X=x+i*.145*cos(a)+j*.109*sin(a),Z=z+j*.109*cos(a)-i*.145*sin(a)
   B(X,y+t*.218,Z,.021,.399,.021,enamel,a)
   B(X,y+t*.411,Z,.026,.034,.026,ink,a)
   B(X,y-t*.031,Z,.011,.005,.011,edge,a)
  }
  for(const i of [-1,1])B(x+i*.145*cos(a),y+t*.298,z-i*.145*sin(a),.019,.02,.225,metal,a)
 }
 // 参考桌面照片里的绿皮教辅、牛皮纸资料袋、练习册和活页本
 const subjects=['生物','化学','数学','英语','物理','语文']
 const topics=['遗传与进化','化学反应原理','函数与导数','Reading & Writing','力与运动','古诗文阅读']
 const palette=['#33864a','#bc8b53','#387898','#655988','#b44936','#2e7270']
 const books=subjects.map((subject,k)=>canvas(384,512,(g,w,h)=>{
  g.fillStyle=k===1?'#cba875':'#f1ebd5';g.fillRect(0,0,w,h)
  const col=palette[k]
  g.fillStyle=col;g.fillRect(0,0,10,h)
  g.font='bold 33px SimHei';g.fillStyle='#26221d'
  g.fillText(k===1?'天舟高考':'高三  ·  一轮复习',30,53)
  g.fillStyle=k===1?'#efeada':col;g.fillRect(16,85,361,k===1?142:362)
  g.fillStyle=k===1?'#202427':'white';g.font='bold 64px SimHei';g.fillText(subject,42,166)
  g.font='22px SimSun';g.fillText(topics[k],45,211)
  if(k!==1){
   g.strokeStyle='#fffffe77'
   for(let n=0;n<15;n++){g.beginPath();g.ellipse(227,330,115,40+n*3,n*.1+k,0,tau);g.stroke()}
  }
  g.fillStyle='#353329';g.font='16px SimSun';g.fillText('班级 __________     姓名 __________',35,484)
 }))
 const pages=Array.from({length:18},(_,k)=>canvas(384,512,(g,w,h)=>{
  const subject=k%6,style=Math.floor(k/6),col=palette[subject]
  g.fillStyle=['#faf9f0','#fffdf6','#f5f5ea'][style];g.fillRect(0,0,w,h)
  g.fillStyle=col;g.font='bold 18px SimHei';g.fillText(subjects[subject]+'　'+topics[subject],32,31)
  g.fillRect(26,42,332,2)
  g.font='13px KaiTi'
  const formulas=['Aa × Aa     AA : Aa : aa = 1 : 2 : 1','2H₂ + O₂ → 2H₂O','f′(x) = 3x² − 2x + 1','Read the passage and answer the questions.','F = ma      v² − v₀² = 2ax','长风破浪会有时，直挂云帆济沧海。']
  for(let r=0;r<26;r++){
   let y=65+16*r
   if(r%7===0){g.fillStyle='#293843';g.fillText((r/7+1)+'.  '+formulas[subject],29,y);continue}
   g.fillStyle=style===2?'#a4bace':'#c2bcb4';g.fillRect(29,y+3,327,1)
   if(style===2&&r%3)continue
   g.strokeStyle=style?'#4e6489':'#545555'
   for(let n=0;n<28+(r+k)%13;n++){
    let x=30+n*8
    g.beginPath();g.moveTo(x,y);g.lineTo(x+2,y-4-3*sin(n*r+k));g.lineTo(x+4,y-1);g.lineTo(x+7,y-4+3*cos(k*n+r));g.stroke()
   }
   if((r+k)%6===0){g.strokeStyle='#c44236';g.beginPath();g.ellipse(72+9*k,y-4,29,7,-.07,0,tau);g.stroke()}
  }
  if(style===2)for(let r=0;r<22;r++){g.fillStyle='#5f6469';g.fillRect(5,15+22*r,8,4)}
 }))
 const opened=new T.PlaneGeometry(1,1,32,10)
 const pos=opened.attributes.position
 for(let i=0;i<pos.count;i++){
  const u=pos.getX(i)+.5,v=pos.getY(i)
  pos.setZ(i,.013*sin(pi*u)+.012*u**6*(v+.5)**3)
 }
 opened.computeVertexNormals()
 const label647=canvas(512,160,(g,w,h)=>{
  g.fillStyle='#d73934';g.fillRect(0,0,w,h);g.fillStyle='#fff2d9';g.fillRect(9,8,494,144)
  g.fillStyle='#27322c';g.font='bold 54px SimHei';g.fillText('多柠檬茶',17,96)
  g.fillStyle='#276536';g.fillRect(280,16,210,60);g.fillStyle='white';g.font='32px SimHei';g.fillText('东方树叶',313,59)
  g.fillStyle='#ae6855';g.font='27px SimHei';g.fillText('LEMONTEA   果味饮料',164,135)
 })
 const yin=jxPhoto('ATLAS_ref60a4'),clips=jxPhoto('ATLAS_refb906')
 function personal(x,z,id){
  const base=.784
  function box(u,v,d,w,h,l,c,a=0){B(x+u,base+v,z+d,w,h,l,c,a)}
  function round(u,v,d,r,h,c){Y(x+u,base+v,z+d,r,h,c)}
  function bead(u,v,d,w,h,l,c){E(x+u,base+v,z+d,w,h,l,c)}
  const red=0xc3272a,blue=0x179ab7,pink=0xf3a1bd
  if(id<=2){
   artifact(id===1?yin:clips,x,.7846,z,.576,.431,0,id===1?[.138,.323,.861,.936,.008,0,.957]:[.138,.333,.796,.782,.01,0,.91],true)
   for(const u of id===1?[-.227,.228]:[-.235]){
    round(u,.048,-.166,.032,.096,id===1?red:metal)
    round(u,.096,-.166,.0325,.003,steel)
    round(u,.098,-.166,.03,.002,ink)
    if(id===1)artifact(yin,x+u,.832,z-.134,.056,.087,0,crop647(.839,.247,.896,.346))
    for(let k=-2;k<=2;k++)line([x+u+k*.008,.88,z-.166],[x+u+k*.015,.94+.009*cos(k*4),z-.166+.02*sin(k)],.0038,[ink,red,0xeab83d,cream,ink][k+2])
   }
   if(id===1){
    box(.227,.018,.01,.1,.034,.29,0x1b1d27,-.05)
    box(.228,.036,.01,.003,.003,.285,steel,-.05)
    bead(-.171,.021,-.15,.019,.021,.02,red);bead(-.171,.05,-.15,.022,.02,.018,0xee9e48)
    for(let k of [-1,1])bead(-.171+k*.009,.055,-.134,.003,.003,.003,ink)
    box(0,.005,-.194,.335,.009,.044,pale)
    print(x+.107,.846,z-.193,.099,.124,sheet)
    return
   }
   box(-.077,.086,-.21,.397,.17,.009,0xf0ab95)
   artifact(clips,x-.077,.87,z-.204,.39,.166,0,crop647(.157,.1,.468,.335))
   for(let k=0;k<13;k++){
    const u=-.263+k*.043
    box(u,0,.216,.04,.016,.026,k===2?blue:ink)
    for(let side of [-1,1]){
     const p=[x+u+side*.016,.79,z+.225],q=[x+u+side*.009,.758,z+.251]
     line(p,q,.0013,metal);line(q,[x+u,.754,z+.252],.0013,metal)
    }
   }
   box(.153,.008,.018,.243,.014,.35,cream)
   artifact(clips,x+.153,.8,z+.018,.243,.35,0,[.569,.36,.785,.751,.63,0,.992],true)
   box(.013,.005,.015,.026,.009,.21,ink);box(.013,.015,.009,.044,.014,.045,0x333333)
   box(-.17,.013,-.162,.052,.026,.043,pale)
   return
  }
  put(plane,pages[id*3],white,x-.086,.787,z+.038,.222,.306,1,.09,-pi/2)
  if(id===3){
   round(-.013,.093,-.145,.044,.186,0x19151e);round(-.013,.203,-.145,.046,.036,pink)
   sign('可口可乐',x-.013,.875,z-.099,.03,.129,'#ee8bad',0,true)
   box(.126,.106,-.162,.178,.212,.008,blue)
   print(x+.126,.89,z-.156,.177,.21,canvas(400,480,g=>{
    g.fillStyle='#149acc';g.fillRect(0,0,400,480);g.fillStyle='white';g.fillRect(7,5,386,225)
    g.font='18px KaiTi';g.textAlign='center'
    for(let k=0;k<49;k++){let u=9+k%7*54,v=14+Math.floor(k/7)*30;g.strokeRect(u,v,54,30);g.fillStyle='#363744';g.fillText(['英语','自习','语文','数学','物理','生物','化学'][k*5%7],u+27,v+22)}
    for(let k=0;k<31;k++){let u=34+k%7*55,v=260+Math.floor(k/7)*45;g.fillStyle='#cee473';g.beginPath();g.arc(u,v,21,0,tau);g.fill();g.fillStyle='#117977';g.fillText(k+1,u,v+6)}
   }))
   for(let k=0;k<12;k++)bead(.125+.018*cos(k),.211+.014*sin(k),-.147,.011,.011,.01,0xb09acc)
   for(let k=0;k<5;k++){
    let u=-.04+k*.058
    bead(u,.015,-.068,.022,.015,.019,[white,0x4e3063,0xc6e991,0xeadea7,blue][k])
    bead(u,.035,-.068,.017,.016,.016,k===4?0xffc38b:cream)
    for(let s of [-1,1])bead(u+s*.007,.037,-.054,k?.002:.008,.004,.003,ink)
   }
  }else{
   box(.18,.024,-.116,.19,.046,.077,0x222333,.08)
   round(.125,.019,.012,.032,.038,steel);round(.125,.065,.012,.027,.06,0x60288e)
   for(let s of [-1,1]){
    bead(.125+s*.026,.117,.012,.03,.031,.03,pale)
    bead(.125+s*.027,.119,.04,.006,.006,.005,ink)
    put(ball,classPaint,0x888994,x+.125+s*.028,.948,z-.008,.014,.054,.003,0,-.35,-s*.42)
   }
   for(let k=0;k<10;k++)line([x+.125-k*.004,.892-k*.004,z+.027+k*.009],[x+.121-k*.004,.888-k*.004,z+.036+k*.009],.005,k%2?ink:red)
  }
 }

 // Separate page blocks, bindings and covers, with stable offsets for each pile.
 function studyStack(x,y,z,count,key,a=0){
  for(let k=0;k<count;k++){
   const n=key+7*k,r=a+.14*sin(n),u=x+.014*cos(n),v=z+.012*sin(n*2)
   const h=.014+.009*(1+cos(3*n))*.5,w=.199+.009*sin(n),d=.274+.013*cos(n)
   const c=covers[n%6]
   B(u,y+h/2,v,w,h,d,k%3?0xece9da:0xfffbef,r)
   B(u,y+h+.001,v,w+.004,.002,d+.004,c,r)
   B(u-w*.5*cos(r),y+h/2,v+w*.5*sin(r),.005,h,d,c,r)
   y+=h+.002
   if(k===count-1)put(plane,key%3?books[n%6]:pages[n%18],white,u,y+.001,v,w,d,1,r,-pi/2)
  }
 }
 function details(x,z,key){
  const side=key%2?1:-1,u=x+side*.175,v=z-.14
  studyStack(u,.784,z+.061,1+key%6,key)
  for(let k=0;k<4;k++)put(plane,pages[(key+k)%18],white,x-side*.097+.022*sin(key+k),.786+k*.0015,z+.044+.022*cos(k),.244,.313,1,.31*sin(key*3+k),-pi/2)
  const mode=key%5
  if(mode===0){
   for(let k=-2;k<=2;k++)put(ball,basic,0x657641,x-side*.09+k*.024,.795,z+.05,.043,.005,.113-.021*Math.abs(k),-.45*k)
   line([x-side*.09,.799,z+.14],[x-side*.09,.799,z-.003],.002,0xb9b378)
  }else B(x-side*.132,.798,z+.061,.011,.012,.154,mode===1?red:ink,.5*sin(key))
  if(mode===1){
   B(u,.825,v,.16,.082,.103,0xefe499)
   B(u,.867,v,.088,.003,.016,edge)
   put(plane,basic,white,u,.899,v,.087,.065,1,0,.32,.08)
  }else if(mode===2){
   Y(u,.835,v,.042,.102,ink)
   for(let k=-3;k<=3;k++)put(cylinder,basic,k%2?ink:covers[k+3]||red,u+k*.011,.91+.012*sin(k),v+.016*sin(k),.005,.136,.005,0,0,-k*.07)
  }else if(mode===3){
   Y(u,.89,v,.04,.212,key%2?0x942034:0x324569)
   Y(u,1,v,.041,.012,metal);Y(u,1.023,v,.039,.034,ink)
  }else{
   B(x-side*.09,.81,v,.205,.052,.072,mode?0x394568:0x28252a)
   B(x-side*.09,.837,v,.19,.003,.004,metal)
   B(x-side*.01,.84,v,.026,.006,.009,0xb2ac98)
  }
 }
 /*DESK647*/
 for(let i=0;i<9;i++)for(let j=0;j<classRows[Math.floor(i/3)];j++){
  const group=Math.floor(i/3),col=i%3-1
  // Clear the window pillar and keep the corner seat closest to the rear door.
  const memory=memorySeat(i,j)
  const inset=group===0&&j===3?.12-.014*i:0
  const x=(group-1)*2.768+col*(.586+.069*spacing647)+.048*sin(5*j+group*2)+jitter(.018)+inset
  const z=-2.51+j*.876*spacing647+(j?jitter(.183):.036+jitter(.096))+(memory===2?.16:0)
  const angle=.112*sin(i*4.3+j*9.1)
  const turnDesk=new T.Matrix4().makeRotationY(angle)
  turnDesk.setPosition(x-x*cos(angle)-z*sin(angle),0,z+x*sin(angle)-z*cos(angle))
  deskTransform=turnDesk

  const flip=!memory&&j>=3&&((i===0||i===8)&&j%2===0||j===4&&i===4)
  B(x,.748,z,.586,.04,.444,enamel);B(x,.774,z,.58,.019,.438,0xe3b772,0,honeyWood)
  B(x,.5,z,.532,.026,.397,metal);B(x,.623,z-.189,.533,.232,.025,edge)
  for(const t of [-1,1]){
   B(x+t*.263,.619,z,.022,.253,.409,enamel)
   B(x+t*.263,.036,z,.042,.038,.398,edge)
   for(const d of [-1,1]){
    B(x+t*.263,.274,z+d*.173,.027,.48,.028,metal)
    Y(x+t*.253,.785,z+d*.183,.007,.004,0x67523c)
   }
  }
  let sx=flip||memory===2?x:x+jitter(.236)
  let sz=memory===2?z+.48:flip?z:z+((i+j)%4===0?.24:j===6&&group!==1?.54:.452)+jitter(.104)
  deskTransform=null
  if(i===5&&j===7){
   sx=.49;sz=4.12+rowGrowth
   stool(.89,sz-.035,false,.12)
   studyStack(.89,.474,sz-.035,11,72,pi/2+.12)
  }
  classDesks.push([x,z,flip,sx,sz,cos(angle),sin(angle)])
  const seatAngle=jitter(flip?.56:1.49),key=i*13+j*7
  stool(sx,sz,flip,seatAngle)
  const occupied=!flip&&sz-z>.33&&((j===classRows[group]-1&&[1,3,5,7].includes(i))||key%17===1)
  if(!flip)stoolFootprints.push({x:sx,z:sz,c:cos(seatAngle),s:sin(seatAngle),occupied})
  if(occupied)studyStack(sx,.474,sz,5+key%7,key,seatAngle+pi/2)
  else if(!flip&&sz-z>.33)classroomSeats.push({x:sx,z:sz,top:.466,yaw:atan2(sx-x,sz-z)})
  deskTransform=turnDesk
  studyStack(x-.117,.513,z+.018,3+key%6,key,pi*.02)
  studyStack(x+.116,.513,z+.035,1+key%7,key+9)
  if(key%3&&sz-z>.35){
   B(x,.241,z,.511,.018,.334,metal)
   for(let k=0;k<9;k++){
    B(x-.08,.261+.023*k,z,.288,.021,.232,covers[(key+k)%6],.041*sin(k))
    B(x-.08,.261+.023*k,z+.118,.13,.009,.003,pale)
   }
   for(let k=0;k<5;k++)B(x+.093+k*.031,.365,z,.027,.23,.224,covers[(key+k)%6])
  }
  for(const t of [-1,1])for(let k=0;k<4;k++)B(x+t*.263,.322+k*.04,z+.188,.009,.009,.003,ink)
  shade(x,z+.09,.94,.86,.009)
  if(memory){memoryDesk(memory,x,z);continue}
  if(flip)continue
  const id=['2/1','4/7','5/3','6/1'].indexOf(i+'/'+j)+1
  if(id){personal(x,z,id);continue}
  if(key%4<2){details(x,z,key);continue}
  const n=(i+j)%5===1?0:Math.floor(mix647()*10),side=i%2?1:-1
  if((i+j)%3===1)put(plane,label647,white,x+.116,.786,z+.12,.258,.079,1,jitter(.11),-pi/2)
  const variant=(i*7+j*11)%18
  const openBook=(i+2*j)%4===0
  if((i+2*j)%4===2){
   const a=jitter(.9)
   for(let r=0;r<5;r++)put(plane,pages[(variant+r)%18],white,x-side*.096+jitter(.068),.792+r*.002,z+.04+jitter(.071),.222,.312,1,a+jitter(.53),-pi/2)
  }
  for(let k=0;k<n&&!openBook;k++){
   const X=x+side*.112+jitter(.069),a=jitter(.48)
   B(X,.794+k*.024,z,.243,.021,.314,k%3?pale:colour(),a)
   B(X,.806+k*.024,z,.246,.003,.316,colour(),a)
   if(k===n-1)put(plane,books[variant%6],white,X,.808+k*.024,z,.245,.315,1,a,-pi/2)
  }
  if(openBook){
   B(x,.791,z,.414,.014,.292,0xe9e4cf)
   for(const t of [-1,1])put(opened,pages[(variant+(t>0?6:0))%18],white,x+t*.103,.799,z,.206,.291,1,0,-pi/2)
  }else put(plane,pages[variant],white,x-side*.115,.79,z+.028,.213,.315,1,jitter(.6),-pi/2)
  if(mix647()<.75)B(x-side*.11,.811,z+.06,.011,.01,.16,ink,jitter(1.4))
  if(mix647()<.52){
   Y(x-side*.202,.889,z-.165,.039,.204,colour())
   Y(x-side*.202,1.002,z-.165,.041,.022,edge)
  }
  if(!openBook&&n&&mix647()<.44)B(x+side*.112,.834+n*.024,z+.049,.193,.052,.069,0x23334c,jitter(.55))
  if(mix647()<.38&&key%3===0){
   B(x,.221,z+.174,.259,.396,.167,0x1a2535)
   B(x,.176,z+.267,.222,.242,.049,0x29384b)
  }
 }
 deskTransform=null
 stool(-3.22,3.75+rowGrowth,false,.59)
 classroomSeats.push({x:-3.22,z:3.75+rowGrowth,top:.466,yaw:-pi/2})
 stool(-2.62,3.92+rowGrowth,false,-.21)
 for(let k=0;k<12;k++)B(-2.62+jitter(.061),.49+k*.013,3.92+rowGrowth+jitter(.02),.294,.012,.246,cream,jitter(.37))
 // Select faces directly on the supplied product photos. Each quad uses TL, TR, BR, BL.
 function photoMaterial(url){
  const map=new T.TextureLoader().load(url,()=>{dirty=true})
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=min(8,render.capabilities.getMaxAnisotropy())
  return mat({map,roughness:.59})
 }
 const cardsPhoto=photoMaterial('data:image/jpeg;base64,SGS_CARDS_DATA')
 const boxPhoto=photoMaterial('data:image/png;base64,SGS_BOX_DATA')
 function photoQuad(w,h,[ax,ay,bx,by,cx,cy,dx,dy]){
  const geo=new T.PlaneGeometry(1,1,8,8),uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++){
   const u=uv.getX(i),v=uv.getY(i)
   uv.setXY(i,((ax+(bx-ax)*u)*v+(dx+(cx-dx)*u)*(1-v))/w,
    1-((ay+(by-ay)*u)*v+(dy+(cy-dy)*u)*(1-v))/h)
  }
  return geo
 }
 const lid=photoQuad(800,800,[118,348,578,367,578,713,118,670])
 const spine=photoQuad(800,800,[582,364,681,329,681,647,582,711])
 const cards=[
  [190,482,265,483,239,536,157,534],[285,484,358,485,346,538,264,536],
  [378,486,452,487,456,541,370,540],[155,539,235,542,201,614,105,612],
  [262,542,347,544,332,618,232,615],[369,545,455,548,460,622,359,618]
 ].map(q=>photoQuad(600,986,q))
 function placeSgsSet(x,y,z,a=0){
  const X=(u,v)=>x+u*cos(a)+v*sin(a),Z=(u,v)=>z-u*sin(a)+v*cos(a)
  const bx=X(-.107,-.019),bz=Z(-.107,-.019)
  B(bx,y+.025,bz,.162,.05,.124,0x752119,a)
  B(bx,y+.041,bz,.165,.021,.127,0xad2222,a)
  put(lid,boxPhoto,0xffffff,bx,y+.052,bz,.164,.126,1,a,-pi/2)
  put(spine,boxPhoto,white,bx+.083*cos(a),y+.026,bz-.083*sin(a),.126,.05,1,a+pi/2)
  for(let k=0;k<9;k++){
   const u=.024+.0005*sin(k*3),v=-.06,ang=a-.1+.012*sin(k)
   B(X(u,v),y+.001+k*.0019,Z(u,v),.063,.0019,.089,k%2?0xd2c6b1:0xefe6d2,ang)
   if(k===8)put(cards[5],cardsPhoto,white,X(u,v),y+.0176,Z(u,v),.063,.089,1,ang,-pi/2)
  }
  const spread=[[-.084,.101,-.23],[-.018,.093,.05],[.052,.079,.16],[.116,.063,.37],[.135,-.047,-.15],[.176,-.03,-.46]]
  spread.forEach(([u,v,turn],i)=>{
   const level=y+.001+i*.00095
   B(X(u,v),level,Z(u,v),.063,.0008,.089,0x292023,a+turn)
   put(cards[(i+3)%6],cardsPhoto,0xffffff,X(u,v),level+.00055,Z(u,v),.063,.089,1,a+turn,-pi/2)
  })
 }
 // 教室后方书柜顶面摆放两处三国杀牌局装饰
 placeSgsSet(-1.45,.956,4.55+ext,.22)
 placeSgsSet(.85,.956,4.56+ext,-.35)
 // 门扇末端遮住桶身的一部分，后柜向窗侧让位
 const bx=2.86,bz=10.02+extra647
 const blackBin=new T.MeshStandardMaterial({roughness:.62})
 B(bx,.026,bz,.49,.04,.38,0x090a0d,0,blackBin)
 for(const side of [-1,1]){
  B(bx+side*.236,.284,bz,.018,.538,.38,0x191b20,0,blackBin)
  B(bx,.284,bz+side*.181,.46,.538,.018,0x181a1e,0,blackBin)
  B(bx+side*.242,.55,bz,.032,.04,.404,0x25282e,0,blackBin)
  B(bx,.55,bz+side*.186,.466,.04,.032,0x25282e,0,blackBin)
  B(bx+side*.247,.457,bz,.009,.04,.132,0x090a0d,0,blackBin)
 }
 B(3.69,.368,8.063+extra647,.296,.631,.49,0x676968)
 for(let i=0;i<11;i++)B(3.535,.367,7.845+extra647+i*.043,.018,.588,.013,0xb6b7b2)
 for(const s of [-1,1]){
  B(3.747,.815,8.063+extra647+s*.078,.016,.317,.016,steel)
  for(const t of [-1,1])E(3.69+t*.113,.045,8.063+extra647+s*.19,.031,.043,.033,ink)
  B(3.69,.368,8.063+extra647+s*.223,.319,.652,.018,edge)
 }
 B(3.747,.97,8.063+extra647,.037,.034,.207,ink)
 E(3.69,.194,7.573+extra647,.172,.193,.214,0x877151)
 put(new T.TorusGeometry(.105,.013,6,24),basic,oak,3.69,.368,7.573+extra647,1,1,1,pi/2)
 // 讲桌物品相对于蓝色桌面摆放
 const deskY=top+1.003
 for(let i=0;i<14;i++)B(lx-.494+jitter(.077),deskY+.01+i*.021,lz-.03,.336,.02,.388,i%4?pale:colour(),jitter(.25))
 for(let k=0;k<4;k++)put(plane,pages[3+k],white,lx+.13,deskY+.001+k*.002,lz+.01,.218,.313,1,k*.17,-pi/2)
 B(lx+.45,deskY+.023,lz-.12,.16,.046,.067,0xddd5c3,.2)
 B(lx+.58,deskY+.023,lz+.05,.16,.046,.067,0xb9b2a4,-.39)
 for(let k=0;k<7;k++)E(lx+.46+k*.009,deskY+.028,lz-.01+.02*sin(k),.061,.028,.05,0xad1540)
 B(lx-.17,deskY+.032,lz+.21,.125,.064,.091,0x9e2325)
 for(let k=0;k<16;k++)Y(lx-.21+k%5*.02,deskY+.055,lz+.185+Math.floor(k/5)*.017,.007,.084+.012*sin(k),cream)
 for(let k=0;k<12;k++)line([lx+.1,deskY+.024,lz-.06],[lx+.174,deskY+.04+.03*sin(k*tau/12),lz-.06+.03*cos(k*tau/12)],.005,white)
 E(lx+.097,deskY+.024,lz-.06,.017,.017,.017,cream)
 for(let k=0;k<3;k++)B(lx+.275+.018*k,deskY+.008,lz+.112,.009,.01,.147,k?red:ink,-.41)
 B(3.147,2.137,-4.851,.626,.397,.081,enamel)
 print(3.147,2.137,-4.806,.603,.373,canvas(800,500,g=>{
  g.fillStyle='#e4e5dd';g.fillRect(0,0,800,500);g.fillStyle='#1165b2';g.fillRect(14,60,772,423)
  g.textAlign='center';g.font='bold 38px SimHei';g.fillStyle='black';g.fillText('介 休 市 第 一 中 学',400,49)
  g.fillStyle='white';g.fillText('知行合一　惟精惟一',400,103)
  g.fillText('公历  2026 年 6 月 5 日　28 ℃',400,162)
  g.fillText('距离高考仅剩　　　天',400,345);g.fillText('祝高三考生金榜题名',400,438)
  g.fillStyle='#211a28';g.fillRect(172,183,456,92);g.fillRect(500,286,82,75)
  g.fillStyle='#ff6035';g.shadowColor='red';g.shadowBlur=14;g.font='bold 78px monospace';g.fillText('19:15:33',400,254);g.fillText('2',541,348)
 }))
 for(let k=0;k<2;k++)B(3.31,1.79-.16*k,-4.79,.44,.12,.063,0x536585)
 B(3.31,1.715,-4.846,.52,.385,.051,metal)
 print(3.36,1.24,-4.835,.22,.32,sheet)
 B(3.87,2,6.48,.055,1.4,.32,0x17212b)
 E(3.855,2.44,6.48,.05,.328,.216,ink)
 sign('VICTOR',3.796,2.18,6.48,.113,.69,'white',-pi/2,true,'#182231','Arial')
 B(3.857,2.041,7.075,.09,.79,.42,0x1b2538)
 B(3.849,2.532,7.075,.115,.31,.44,red)
 // 窗帘、分体空调、吊扇、壁扇
 const fabric=mat({side:T.DoubleSide,map:texture(512,512,(g,w,h)=>{
  for(let x=0;x<w;x++){
   const light=183+30*sin(x*.147)+16*cos(x*.294)+jitter(9)
   g.fillStyle='rgb('+light+','+(light-3)+','+(light-12)+')';g.fillRect(x,0,1,h)
  }
  g.fillStyle='#37312639';for(let y of [12,157,467])g.fillRect(0,y,w,13)
 })})
 for(const z of [-3.21,0,3.21,5.97,8.08,10.19]){
  for(const s of [-1,1]){
   const width=z>2?.25:z<0?1.24:.85
   const g=new T.PlaneGeometry(width,2.29,60,8)
   const p=g.attributes.position
   for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i)
    p.setXYZ(i,u*(1-.057*v),v+.033*cos(u*11)+.018*sin(u*41),.042*sin(u*56+v*.34)+.011*cos(u*112))
   }
   g.computeVertexNormals()
   put(g,fabric,white,-3.777,1.989,z+s*(1.407-width/2),1,1,1,pi/2)
  }
 }
 for(const z of classAC){
  B(-3.788,3.348,z,.288,.356,1.194,0xf2f1e9)
  B(-3.636,3.243,z,.024,.081,1.04,0x394044)
  for(let k=0;k<14;k++)B(-3.621,3.243,z-.49+k*.075,.02,.075,.009,metal)
  B(-3.616,3.216,z,.045,.014,1.065,enamel)
  line([-3.81,3.162,z-.62],[-3.81,3.162,z-1.51],.018,cream)
 }
 for(const z of [-.36,2.64,6.98]){
  Y(0,3.334,z,.023,.61,steel);Y(0,3.084,z,.067,.156,enamel)
  Y(0,2.967,z,.136,.09,0x909baa);E(0,2.916,z,.115,.046,.115,enamel)
  if(z===6.98||z===-.36)rotatingBlades(0,2.982,z,false,z===6.98?7.6:6.2)
  else for(let j=0;j<3;j++){
   const a=j*tau/3+z
   put(cube,basic,0x9ea8b6,.448*cos(a),2.982,z-.448*sin(a),.684,.018,.109,a,.115)
  }
 }
 const grille=new T.TorusGeometry(1,.014,4,44)
 // Mount brackets on the solid end walls and window mullions.
 for(const z of [-.91,2.53,4.59,7.4]){
  if(z===2.53)B(4.024,2.61,z,.18,1.02,.285,wall)
  B(3.878,2.811,z,.124,.296,.152,cream)
  line([3.88,2.756,z],[3.562,2.875,z],.039,steel)
  E(3.601,2.839,z,.119,.082,.082,metal)
  if(z===-.91||z===4.59)rotatingBlades(3.496,2.82,z,true,z===4.59?13:15)
  else for(let i=0;i<3;i++){
   const a=i*tau/3
   put(cube,basic,0x555653,3.496,2.82+.124*cos(a),z+.124*sin(a),.021,.194,.08,0,a)
  }
  for(let i=1;i<=9;i++){const r=.026*i;put(grille,basic,0x343535,3.452,2.82,z,r,r,r,pi/2)}
  for(let i=0;i<32;i++)line([3.417,2.82,z],[3.452,2.82+.235*cos(i*tau/32),z+.235*sin(i*tau/32)],.0027,0x393839)
  E(3.408,2.82,z,.024,.057,.057,0xd1bd86)
 }
 for(const z of [-1.9,1.94]){
  B(3.885,3.222,z,.065,.15,1.484,edge)
  for(let i=0;i<42;i++)B(3.846,3.222,z-.699+i*.034,.01,.152,.009,enamel)
 }
 print(3.913,1.306,1.992,1.311,1.156,canvas(768,640,(g,w,h)=>{
  g.fillStyle='#eee6d1';g.fillRect(0,0,w,h);g.fillStyle='#a72820';g.fillRect(0,0,w,58)
  g.fillStyle='#ffdf95';g.font='bold 35px SimHei';g.fillText('2026 年高考倒计时',209,42)
  g.font='19px SimSun';g.fillStyle='#423634';g.strokeStyle='#ad8376'
  for(let i=0;i<200;i++){let x=i%10*76,y=58+Math.floor(i/10)*29;g.strokeRect(x,y,76,29);g.fillText(200-i,x+15,y+22)}
 }),-pi/2)
 // Front corridor window: 18 individually labelled crisp cans.
 const cans=[['#cc2826','番茄味'],['#187b49','青瓜味'],['#e77c17','原味'],['#334792','烧烤味']].map(([color,name])=>canvas(512,512,(g,w,h)=>{
  g.fillStyle=color;g.fillRect(0,0,w,h)
  for(let x of [128,384]){
   g.fillStyle='#faf2cf';g.beginPath();g.ellipse(x,147,108,62,-.14,0,tau);g.fill()
   g.fillStyle='#c22a1d';g.textAlign='center';g.font='900 59px Microsoft YaHei';g.fillText('可比克',x,169)
   g.fillStyle='#fff';g.font='bold 24px Arial';g.fillText('Copico',x,232)
   for(let k=0;k<4;k++){g.fillStyle=k%2?'#f5bc44':'#ffde77';g.beginPath();g.ellipse(x-21+k*13,365-k*24,64,30,.33,0,tau);g.fill()}
   g.fillStyle='#fff';g.font='bold 29px SimHei';g.fillText(name,x,463)
  }
  const shade=g.createLinearGradient(0,0,w,0)
  for(let i=0;i<=8;i++)shade.addColorStop(i/8,i%2?'#ffffff16':'#00000039')
  g.fillStyle=shade;g.fillRect(0,0,w,h)
 }))
 const tube=new T.CylinderGeometry(1,1,1,32,1,true)
 let canIndex=0
 ;[2,2,1,1,2,1,2,2,1,1,2,1].forEach((n,k)=>{
  for(let j=0;j<n;j++){
   const x=3.986,z=-2.49+k*.119,y=2.1505+j*.252
   put(tube,cans[canIndex++%4],white,x,y+.124,z,.039,.232,.039,.18*sin(k*1.84))
   Y(x,y+.004,z,.04,.008,metal)
   Y(x,y+.246,z,.041,.012,cream)
  }
 })
 if(canIndex!==chipCount)throw Error('窗台数量')
 area='教学走廊 · 砖带与门窗'

 const extendHall=rearDoor-3.45
 // 门槛高程与教室连续，两扇门从走廊向教室内部打开。
 B(5.665,-.056,extendHall/2,3.09,.122,12.77+extendHall,0xcabfaf,0,paving)
 B(5.665,3.71,extendHall/2,3.09,.14,12.77+extendHall,wall)
 B(4.024,1.049,0,.178,2.102,5.5,wall);B(4.024,.497,0,.193,.993,5.5,metal)
 B(4.024,3.368,extendHall/2,.178,.551,12.78+extendHall,pale)
 B(4.024,2.104,0,.178,.093,5.51,0xb0b8b0)
 tiled(4.13,-2.75,end647)
 for(let j=0;j<3;j++){
   let z=-2.75+j*1.84
   B(4.025,2.606,z,.166,.981,.246,pale)
   for(let k=0;k<2;k++)B(4.079,2.606,z+.137+k*.79,.034,.951,.046,metal)
   sashes(4.073,z+.137,1.58,2.15,2.979,3.093,2)
   B(4.025,2.979,z+.902,.088,.04,1.768,metal)
 }
 for(let s of [-1,1]){
   const dz=s>0?extendHall:0
   B(4.023,1.588,dz+s*5.257,.178,3.165,2.376,wall)
   tiled(4.13,s>0?dz+4.07:-6.445,s>0?dz+6.445:-4.07)
   B(4.021,2.338,dz+3.45*s,.198,.107,1.391,oak)
   for(let j of [-1,1])B(4.021,1.545,dz+3.45*s+.667*j,.195,3.092,.09,oak)
   const doorGlass=mat({transparent:true,opacity:.16,depthWrite:false})
   B(4.027,2.729,dz+3.45*s,.068,.693,1.191,0x91aeb8,0,doorGlass)
   const center=dz+s*3.45,door=dz+s*4.083,front=s<0
   const paper=front?newDoor:oldDoor
   artifact(paper,4.071,2.73,center,.924,.262,pi/2,front?crop647(.33,.245,.66,.306):crop647(.299,.181,.699,.259))
   sign('304',4.13,2.34,center,.144,.048,'#ffc576',pi/2,false,'#9b2420','Arial')
   for(let j of [-1,1]){
    const l=front?(j<0?.79:.123):(j<0?.879:.017)
    artifact(paper,4.138,1.495,center+j*.858,.287,1.716,pi/2,crop647(l+.006,front?.391:.357,l+(front?.098:.104),front?.756:.813))
   }
   const pivot=new T.Group(),leaf=new T.Group()
   pivot.position.set(4.01,0,door);leaf.position.set(-4.01,0,-door)
   pivot.add(leaf);room.add(pivot)
   classroomDoors.push({pivot,z:door,s,step:0,target:0})
   const prevArea=area
   base=leaf;area='教室 · '+(front?'前门':'后门')
   // 观察窗四周拼合实木门扇
   for(const [x,y,w,h] of [[3.39,.78,1.24,1.532],[3.39,2.096,1.24,.332],[2.968,1.738,.396,.384],[3.812,1.738,.396,.384]])
     B(x,y,door,w,h,.082,0x743729,0,classPaint)
   B(3.39,1.738,door,.45,.385,.013,0x99b3bb,0,doorGlass)
   for(let j of [-1,1]){
    const a=j<0?pi:0
    for(let k of [-1,1]){
     B(3.39+k*.225,1.738,door+.044*j,.028,.406,.018,oak)
     B(3.39,1.738+k*.19,door+.044*j,.456,.026,.018,oak)
    }
    artifact(paper,3.39,2.074,door+.048*j,.411,.16,a,front?crop647(.43,.425,.575,.465):crop647(.4,.398,.603,.45),false,0,2)
    if(j===-s)artifact(paper,3.39,1.062,door+.049*j,.77,.792,a,front?crop647(.366,.524,.635,.678):crop647(.319,.522,.665,.714),false,0,1)
    B(2.881,.978,door+.058*j,.046,.21,.035,0x493a2d)
    B(2.881,.978,door+.091*j,.023,.17,.025,metal)
   }

   base=room;area=prevArea
   B(5.657,.575,dz+6.35*s,3.127,1.15,.153,wall)
   B(5.657,3.35,dz+6.35*s,3.127,.606,.153,pale)
   for(let j=0;j<5;j++)B(4.15+j*.752,2.078,dz+6.35*s,.061,1.956,.085,metal)
   B(5.65,2.443,dz+s*6.35,3.11,.067,.08,metal)
   for(let j=0;j<20;j++)B(4.173+j*.151,.991,dz+s*6.138,.025,1.331,.024,edge)
   B(5.629,1.676,dz+s*6.138,3.022,.057,.053,edge)
   B(5.642+s*1.105,.011,extendHall/2,.08,.009,12.56+extendHall,0x7c675a)
 }
 B(7.255,.945,extendHall/2,.179,1.89,12.77+extendHall,0xb99f85);B(7.255,3.362,extendHall/2,.179,.565,12.77+extendHall,pale)
 tiled(7.153,-6.37,6.37+extendHall)
 for(let j=0;j<7;j++){
   let z=-6.27+j*(12.54+extendHall)/6
   B(7.255,2.026,z,.222,2.116,.228,wall)
   if(j<6)frame(7.255,z+.132,(12.54+extendHall)/6-.264,1.89,3.078,4)
 }
 for(const z of [-4.1,0,4.1,7.4,10.6])barlight(5.669,z,3.403)
 outside(12.07,0,2.428)
 B(4.236,1.501,.047,.179,.351,.243,0xd7912b);B(4.35,1.501,.108,.081,.352,.069,ink)
 // 卧室独立参考空间
 area='宿舍 · 双层铺与书桌'
 B(28,-.06,0,6.28,.13,8.68,0xe1dacb,0,makePaving())
 B(28,3.485,0,6.28,.17,8.68,pale)
 B(28,1.71,4.33,6.3,3.42,.16,wall)
 B(28,1.16,4.22,1.2,2.31,.1,0x8e6245)
 B(28,1.7,4.16,.77,.55,.04,blue,0,pane)
 B(28,.49,-4.32,6.31,.98,.16,pale);B(28,3.25,-4.32,6.31,.39,.16,pale)
 grid(28,2.02,-4.31,5.9,2.08,6,2,0,0x96ccd8)
 for(let z of [-2.6,0,2.6])barlight(28,z,3.12)
 for(let s of [-1,1]){
  B(28+s*3.14,1.71,0,.16,3.42,8.64,wall)
  for(let i=0;i<9;i++)Y(28+s*(2.22+i*.087),1.84,-4.1,.073,2.78,i%2?edge:metal)
  let x=28+s*2.42
  for(let z of [-2.85,1.01]){
   for(let t of [-1,1])for(let u of [-1,1])Y(x+.547*t,1.22,z+u*1.018,.031,2.44,metal)
   for(let y of [.466,1.91]){
    B(x,y,z,1.14,.093,2.04,edge)
    B(x,y+.086,z,1.066,.117,1.963,0x8cabc8)
    for(let k=-8;k<=8;k++)B(x,y+.149,z+k*.109,1.057,.01,.034,0xe0f0f5)
    E(x,y+.205,z-.734,.436,.079,.208,0xebefe7)
    for(let j=0;j<3;j++)B(x,y+.2+j*.078,z+.58,.96,.074,.64,j%2?0x95a6cb:0x6e85a7)
    for(let t of [-1,1])B(x,y+.39,z+t*1.017,1.126,.041,.042,metal)
   }
   B(x-s*.547,2.382,z-.276,.039,.054,1.5,metal)
   for(let i=0;i<6;i++)Y(x-s*.547,2.16,z-1.017+i*.297,.018,.45,metal)
   for(let t of [-1,1])Y(x-s*.59,1.09,z+.74+t*.205,.023,1.83,edge)
   for(let i=0;i<7;i++)B(x-s*.59,.31+i*.257,z+.74,.059,.039,.45,metal)
   B(x,.128,z,1.103,.043,2.03,metal)
   for(let i=0;i<3;i++)for(let k of [-1,1])E(x-s*.32,.218,z-.68+i*.46+k*.071,.16,.073,.058,i%2?0x263453:ink)
  }
  for(let z of [-.897,3.008]){
   B(x+s*.226,.73,z,.765,.062,1.605,0x3c7eae)
   B(x+s*.226,.77,z,.765,.029,1.565,wood)
   for(let t of [-1,1])for(let j of [-1,1])B(x+s*.226+.348*t,.371,z+.746*j,.04,.735,.04,metal)
   B(x-s*.4,.452,z,.392,.049,.406,wood)
   for(let j of [-1,1])B(x-s*.4,.224,z+.157*j,.344,.43,.035,metal)
   for(let j=0;j<5;j++)B(x+s*.277,.861+j*.022,z-.48,.306,.027,.245,j%2?0xf3e5ce:0x73a2ab)
   Y(x+s*.352,.9,z+.35,.062,.22,0x7aa3b9)
  }
  // 宿舍内景书桌与下铺摆放三国杀卡牌装饰
  placeSgsSet(x+s*.16,.786,-.82,s>0?.4:-.35)
  placeSgsSet(x+s*.16,.786,2.95,s>0?-.28:.5)
  placeSgsSet(x-s*.1,.621,1.02,s>0?.18:-.22)
 }
 area='礼堂 · 舞台与座席'
 const mid=-34,velvet=0x832233,indoorPaving=makePaving()
 B(mid,-.065,5,37.6,.14,39,0x826451,0,indoorPaving)
 B(mid,12.91,5,37.6,.21,39,0xdab691)
 B(mid,6.4,24.5,37.6,12.8,.18,0xb6947f)
 B(mid,6.4,-14.5,37.6,12.8,.18,0x70402b)
 const stageMatrix=new T.Matrix4().makeScale(1.70,1.45,1.45).setPosition(-.70*mid,0,2.25)
 deskTransform=stageMatrix
 B(mid,.397,-8.45,20,.794,6.82,0xc48242)
 B(mid,.8,-8.45,20,.05,6.82,0xd2975c)
 B(mid,7.321,-5.583,21.92,3.026,.54,0x694232)
 B(mid,6.318,-5.263,16.46,.809,.14,0x231e20)
 const hallBanner=screenCanvas(3840,160,(g,w,h)=>{
  g.fillStyle='#160e14';g.fillRect(0,0,w,h)
  g.font='bold 126px "Microsoft YaHei",SimHei,sans-serif'
  g.fillStyle='#ff2425';g.textAlign='center';g.textBaseline='middle'
  g.shadowBlur=12;g.shadowColor='#f00000'
  g.fillText('怀赤心　驭长风　骋万里——介休一中2026届高三毕业典礼',w/2,h*.51,w-100)
 })
 hallBanner.toneMapped=false
 print(mid,6.318,-5.18,16.3,.79,hallBanner)
 const stage=screenCanvas(1600,640,(g,w,h)=>{
  const l=g.createLinearGradient(0,0,w,h);l.addColorStop(0,'#48edda');l.addColorStop(.53,'#04a4db');l.addColorStop(1,'#0044a4');g.fillStyle=l;g.fillRect(0,0,w,h)
  for(let i=0;i<8;i++){g.fillStyle=['#8ce5fc','#f1f6d4','#fbc34d','#028bbc'][i%4];g.beginPath();g.moveTo(0,510+i*13);g.bezierCurveTo(520,300+i*51,1150,821-i*9,w,432+i*16);g.lineTo(w,h);g.lineTo(0,h);g.fill()}
  g.fillStyle='#fffaf0';g.font='bold 94px KaiTi';g.fillText('怀赤心  驭长风',94,230);g.fillText('骋万里',441,366);g.font='38px Microsoft YaHei';g.fillText('介休一中 2026 届高三毕业典礼',114,443)
  g.fillRect(1175,65,8,412)
  for(let i=0;i<3;i++){g.beginPath();g.moveTo(1162,71+115*i);g.quadraticCurveTo(1070,135+99*i,980-i*32,155+i*111);g.lineTo(1160,178+i*113);g.fill();g.beginPath();g.moveTo(1202,55+121*i);g.quadraticCurveTo(1325,158+113*i,1426,194+i*109);g.lineTo(1199,158+120*i);g.fill()}
  g.beginPath();g.moveTo(889,425);g.lineTo(1488,466);g.lineTo(1424,519);g.lineTo(981,508);g.fill()
 })
 B(mid,3.213,-11.444,12.14,4.86,.281,ink);print(mid,3.22,-11.285,12,4.74,stage)
 for(let s of [-1,1]){
  for(let j=0;j<15;j++)Y(mid+s*(7.63+j*.208),3.2,-5.94,.138,5.86,j%2?velvet:0x581e2b)
  for(let j=0;j<7;j++)B(mid+s*9.23,5.992-j*.368,-4.93,.839,.354,.703,0x232229)
  for(let j=0;j<4;j++)B(mid+s*8.44,.904+j*.195,-10.52-j*.26,1.586,.18,.36,wood)
 }
  for(const t of [-1,1])B(mid+t*5.3,1.05,-5.56,1.24,.45,.66,ink)
 deskTransform=null
 for(const t of [-1,1]){
  B(mid+t*18.65,6.4,5,.26,12.8,39,0xae805c)
  for(let i=0;i<36;i++)B(mid+t*18.41,6.4,-4+i*.8,.18,12.8,.58,0xd8bca2)
 }
 for(let r=0;r<hallRows.length;r++){
  const {z,h}=hallRows[r],end=r===24?24.42:hallRows[r+1].z-.46
  B(mid,h-.08,(z-.46+end)/2,37,.16,end-z+.46,0xac8c74)
  for(const dx of [-17.8,-6,6,17.8])B(mid+dx,h-.035,z-.46,1,.035,.025,0xffbc56,0,lit)
  for(const c of hallBanks)for(let k=0;k<16;k++){
   const x=mid+c+(k-7.5)*.65
   B(x,h+.22,z,.22,.44,.25,ink)
   B(x,h+.445,z,.56,.14,.48,0xb01e32)
   put(cube,basic,velvet,x,h+.76,z+.226,.58,.8,.14,0,-.09)
   B(x,h+1.08,z+.26,.47,.17,.16,0x59222d)
   for(const t of [-1,1])B(x+t*.29,h+.61,z,.055,.075,.49,0x38262a)
  }
 }
 for(const t of [-1,1]){
  B(mid+t*9.6,9.28,24.36,4.2,7,.1,0x45262a)
  B(mid+t*9.6,7.37,24.28,3.36,3.2,.1,0x22232b)
  B(mid+t*9.6,9.12,24.21,.75,.19,.045,0x55ffad,0,lit)
 }
 for(const [y,msg] of [[10.74,'跻身晋中一流　挺进山西前列'],[9.32,'走在介休前列　办人民满意的教育']])
  sign(msg,mid,y,24.32,msg.length*.8,.96,'#621717',pi,false,'','KaiTi,Microsoft YaHei,serif')
 deskTransform=stageMatrix
 for(let i=0;i<80;i++)Y(mid+(i-39.5)*.195,5.67,-5.64,.13,.42+.08*cos(i),velvet)
 for(let j=0;j<4;j++){
  const z=-6.25-j*1.47,y=5.62+j*.12
  B(mid,y,z,15,.085,.095,ink)
  for(const k of [-7,0,7])Y(mid+k,(8.82+y)/2,z,.016,8.82-y,ink)
  for(let i=0;i<18;i++){
   const x=mid+(i-8.5)*.81
   B(x,y-.21,z,.64,.31,.36,ink)
   if(j<2)B(x,y-.29,z+.19,.54,.13,.025,0xffdf9b,0,lit)
   else Y(x,y-.39,z,.123,.045,i%2?0x999bff:0xebafff,cylinder,lit)
  }
 }
 deskTransform=null
 for(let i=-5;i<=5;i++)for(let j=0;j<7;j++)Y(mid+i*3.28,12.74,-3.38+4.21*j,.171,.093,0xffefda,cylinder,lit)
 base=land
})()


base=land
for(let {area,base,g,m,inst} of batches.values()){
 let mesh=new T.InstancedMesh(g,m,inst.length)
 if(g===netCord)netMesh=mesh
 inst.forEach(([mat,c],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,c)})
 mesh.name=area;mesh.receiveShadow=m!==ao;mesh.castShadow=base!==world&&g!==plane&&m!==pane&&m!==roofPanel;mesh.frustumCulled=true
 if(area!=="棚内车辆")base.add(mesh)
}
