// 647 • All lengths in the portrait are mm. Local +X is the subject's right,
// h is height above the chin, d is measured forward from the tragus (-Z).
function makeTeacher647(T, person, portraitTexture, texture) {
 const {PI:pi, sin, cos, abs, sqrt, min, max, exp, sign, atan2} = Math
 const tau = 2*pi, clamp = T.MathUtils.clamp
 const V = (...v)=>new T.Vector3(...v)
 const mix = (a,b,t)=>a+(b-a)*t
 const smooth = (a,b,x)=>{
  const t=clamp((x-a)/(b-a),0,1)
  return t*t*(3-2*t)
 }
 const bell = (x,w)=>exp(-((x/w)**2))
 const joint=(parent,x,y,z)=>{
  const node=new T.Group()
  node.position.set(x,y,z)
  parent.add(node)
  return node
 }
 const mat=(color,roughness=.83)=>new T.MeshStandardMaterial({color,roughness})
 const {pelvis,headPivot,chin,eye}=makeTeacher647.dimensions
 const chest=joint(person,0,0,0),head=joint(chest,0,headPivot,-.019)
 const teacherRig={bodyNode:person,chestNode:chest,headNode:head,legNodes:[],
  restBodyY:pelvis*person.scale.y,eyeHeight:(pelvis+headPivot-chin+eye)*person.scale.y}
 const teacherNear=[],outfits=[]
 const skin=mat(0xb88674,.76)
 // Shape preserving cubic interpolation. A change of slope at a lip or the
 // tip of the nose must not introduce an extra peak on either side.
 function profile(rows){
  const slopes=rows.map((r,i)=>r.map((v,j)=>{
   const prev=rows[i-1],next=rows[i+1]
   const a=prev?(v-prev[j])/(r[0]-prev[0]):0
   const b=next?(next[j]-v)/(next[0]-r[0]):0
   return !prev?b:!next?a:a*b<=0?0:2*a*b/(a+b)
  }))
  return x=>{
   let lo=0,hi=rows.length-1
   while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(rows[mid][0]>x)hi=mid
    else lo=mid
   }
   const a=rows[lo],b=rows[hi],dx=b[0]-a[0]
   const t=clamp((x-a[0])/dx,0,1),u=1-t
   const values=[]
   for(let i=1;i<a.length;i++){
    values.push(mix(a[i],b[i],t*t*(3-2*t))+dx*t*u*(u*slopes[lo][i]-t*slopes[hi][i]))
   }
   return values
  }
 }
 function shape(node,material,xyz,index,uv,colors){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  if(index)g.setIndex(index)
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,material)
  mesh.castShadow=mesh.receiveShadow=true
  node.add(mesh)
  return mesh
 }
 function grid(node,material,cols,rows,point,wrap=false,reverse=false){
  const xyz=[],idx=[],uv=[],rgb=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,v=j/rows,[x,y,z,s=u,t=v,r,g,b]=point(u,v,i,j)
   xyz.push(x,y,z)
   uv.push(s,t)
   if(r!==undefined)rgb.push(r,g,b)
   if(i&&j){
    const k=j*(cols+1)+i
    idx.push(k-cols-2,k,k-cols-1,k-cols-2,k-1,k)
   }
  }
  if(reverse)idx.reverse()
  const mesh=shape(node,material,xyz,idx,uv,rgb.length?rgb:null)
  if(wrap){
   const n=mesh.geometry.attributes.normal
   for(let j=0;j<=rows;j++){
    const a=j*(cols+1),b=a+cols
    const seam=V().fromBufferAttribute(n,a).add(V().fromBufferAttribute(n,b)).normalize()
    n.setXYZ(a,...seam.toArray())
    n.setXYZ(b,...seam.toArray())
   }
  }
  return mesh
 }

 // Each two-joint surface uses the original game joints as bones, in their
 // bind pose. This keeps elbows, knees and neck watertight when posing.
 function bindSurface(source,parent,child,influence,anchor=null){
  const g=source.geometry,pos=g.getAttribute('position')
  const index=new Uint16Array(4*pos.count),weight=new Float32Array(4*pos.count)
  for(let i=0;i<pos.count;i++){
   const w=influence(pos.getX(i),pos.getY(i),pos.getZ(i))
   index[i*4+1]=1
   const fixed=anchor?anchor.weight(pos.getX(i),pos.getY(i),pos.getZ(i)):0
   weight[i*4]=(1-w)*(1-fixed)
   weight[i*4+1]=w*(1-fixed)
   if(anchor){
    index[i*4+2]=2
    weight[i*4+2]=fixed
   }
  }
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(index,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4))
  const node=source.parent
  source.removeFromParent()
  const mesh=new T.SkinnedMesh(g,source.material)
  mesh.name=source.name
  node.add(mesh)
  person.updateWorldMatrix(true,true)
  mesh.bind(new T.Skeleton(anchor?[parent,child,anchor.node]:[parent,child]),mesh.matrixWorld)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=false
  return mesh
 }

 // Reference cross sections: h, half width, front plane, temple depth,
 // rear contour, rounding of the cheek. The throat recedes under the mandible.
 const section=profile([
  [-120,77,43,-23,-89,.98],[-87,70,42,-23,-87,1],[-64,64,39,-21,-85,1],
  [-40,61,39,-19,-81,1],[-24,59.8,41,-16,-78,1],[-12,59.4,45,-12,-75,1],
  [-6,59.2,51,-8,-74,1],[-1,59.2,66,-6,-74,1],[1,59.3,81,-4.8,-74,1.01],
  [6,60,91,-2,-74,1.04],[12,62,95,1,-74,1.1],[18,64,96,3,-74,1.14],
  [25,66,94.8,4,-74,1.16],[32,67.6,94.2,5,-75,1.14],[43,69.7,95.2,6,-78,1.12],
  [55,72,97.5,6,-82,1.09],[66,73.4,98,6,-88,1.05],[77,74.4,95,5,-95,.97],
  [92,75.8,90.5,4,-102,.87],[104,76,89.4,4,-105,.82],[121,75.5,88,3,-112,.87],
  [135,75,90.5,1,-116,.90],[150,75,90,-2,-117,.89],[168,75,86,-4,-114,.9],
  [184,74,78,-6,-108,.94],[198,70,70,-6,-99,.97],[209,63,62,-6,-90,1],
  [219,52,49,-5,-76,1],[227,35,33,-4,-56,1],[232,14,12,-4,-27,1],[233,.1,-3.9,-4,-4.1,1]
 ])
 // Dorsum, soft triangle and alar wings, relative to the facial plane.
 const nose=profile([
  [71,0,6,0],[75,7.2,5.6,.5],[78,13,7.3,4.5],[81,17.2,9,8.2],
  [84,21,10.7,10.1],[88,24.9,11.9,8.8],[91,25.7,12.4,6.6],
  [94,25.4,12,4.6],[98,23.2,10.9,2.6],[105,18.9,10.3,.6],
  [116,12,9.8,0],[124,8,9.4,0],[131,6,10,0],[143,3.2,10.5,0],[162,0,12,0]
 ])
 const lip=profile([
  [28,0],[33,-.3],[36,1.9],[40,5.6],[43,6.7],[46,6.2],[48,5.2],
  [49,4.6],[50.2,6.3],[53,8.5],[55,8.9],[58,8.6],[62,6.9],[68,4.3],[78,0]
 ])
 function jawRise(a,h){
  return 25*smooth(.24,1.9,abs(a))*(1-smooth(-4,85,h))*smooth(-88,-4,h)+3*bell(h,14)
 }
 function features(x,h,d){
  const r=abs(x),b=(a,y,w,k)=>bell(r-a,w)*bell(h-y,k)
  // Orbital margin and malar fat pad. The eye fissure slopes down at the outside.
  d+=1.7*b(32,147,23,9)-3.9*b(31,123,19,9)+2.4*b(32,133,22,7)+4.8*b(46,101,23,15)
   -2*b(61,139,10,17)-1.7*b(55,65,15,27)+3*b(25,66,14,21)
  const eye=(r-32.5)/16.7
  if(abs(eye)<1.62 && h>98&&h<147){
   const center=122.6-1.25*eye+(x>0?.65:-.65)
   const v=h-center,m=smooth(1.45,.52,abs(eye)),arched=max(0,1-eye*eye)
   const upper=3.9*arched,lower=-2.5*arched
   d+=m*(6.4*bell(v,10.2)+.85*bell(v-upper-.85,1.5)-1.2*bell(v-upper-4.9,1.6)
    +.92*bell(v-lower+1.6,2)-.63*bell(v-lower+8-abs(eye)*3,2.2))
  }
  if(r<44&&h>71&&h<162){
   const [height,width,wing]=nose(h)
   d+=height*bell(x,width)+wing*bell(r-14,6.25)
    -2.5*b(9,81.7,3.6,2.3)-1.65*b(21,83,2.45,7)
  }
  if(h<92){
   const q=h+2.7*(x/28)**2+.022*x
   d+=lip(q)[0]*bell(x,22.5)+.95*b(4.2,67,2.6,8)-.92*b(0,65,2.8,6)
    -1.6*b(27,47,3,4)-1.8*b(22+(84-h)*.47,69,3.3,17)
    +.44*b(0,17,24,10)+.45*b(0,30,21,4.8)+2.2*b(0,73,12,4)
    +1.05*b(16,38,14,12)+1.1*b(19,61,11,7)
  }
  return d
 }
 // The part sits left of centre on the subject. The short sides taper
 // separately above the ears, the nape and the two temporal corners.
 const hairline=profile([
  [0,199,199],[.28,196,199],[.54,189,202],[.74,184,195],[.92,180,185],
  [1.08,169,176],[1.19,142,147],[1.27,123,128],[1.32,110,114],
  [1.39,107,109],[1.48,110,111],[1.55,113,113],[1.69,115,115],
  [1.84,96,96],[1.97,76,75],[2.16,60,60],[2.54,48,48],[2.97,40,40],[pi,41,41]
 ])
 function hairEdgeAt(a){
  return hairline(abs(a))[a<0?1:0]+.82*sin(a*33)+.49*sin(a*66)+.32*cos(a*85)
 }
 const portrait=joint(head,0,-chin,0)
 portrait.scale.setScalar(.001)
 const faceMat=mat(0xffffff,.78)
 faceMat.vertexColors=true
 faceMat.map=portraitTexture
 const heights=[-120,-106,-95,-85,-77,-70,-63,-56,-49,-42,-35]
 for(let y=-28;y<232;y+=y< -6?4:y<=7?.75:y<33?2:y<64?1:y<73?2:y<96?1:y<110?2:y<137?1:y<165?2:4)heights.push(y)
 heights.push(232,233)
 const rows=heights.map(h=>section(h))
 const face=grid(portrait,faceMat,192,heights.length-1,(u,v,i,j)=>{
  const a=tau*(u-.5)-.64*sin(tau*(u-.5)),c=cos(a),h=heights[j]
  const [w,front,mid,back,power]=rows[j],x=w*sin(a)
  let d=mid+(c>0?(front-mid)*c**power:(mid-back)*c)
  if(c>0)d=mix(d,features(x,h,d),smooth(0,.33,c))
  const jaw=jawRise(a,h)
  if(h<0)d+=5.5*smooth(0,-45,h)*bell(c,.44)
  // Fade the fold under the chin into the sternomastoid and jaw angle.
  if(c>0&&h<34){
   d-=bell(h-1,13)*smooth(6,43,abs(x))*11*c
   d+=2.6*bell(h+26,34)*bell(abs(x)-37-h*.26,6.4)+2.5*bell(h+35,11)*bell(x,10)
  }
  const roots=bell(h-115,13)*bell(abs(a)-1.37,.20)+bell(h-90,31)*bell(abs(a)-1.7,.16)
  // Short hairs cast a soft shadow through the tapered sideburn and nape.
  const temple=smooth(.81,1.4,abs(a))
  const hairShadow=h>14?smooth(-5-temple*5,6,h+jaw-hairEdgeAt(a))*(.26+.25*temple):0
  const f=(abs(x)-13)/37
  const brow=c>.5?bell(h-(146.7+2.6*sin((f+.02)*pi)-3.7*f),4.1)*
   smooth(-.12,.1,f)*smooth(1.14,.78,f):0
  const shade=(1-.17*smooth(-10,-75,h)-.12*bell(h+35,25)*bell(x,28)-.15*roots)*
   (1-hairShadow)*(1-.30*brow)
  const uvY=h>=-28?.24+.76*(h+30)/284:mix(.218,.24+.76*2/284,(h+120)/92)
  return [x,h+jaw,-d,.5+a/tau,uvY,shade,shade,shade]
 },true)
 face.name='面部 · 眼眶、鼻翼、唇峰和下颌'
 const visage=bindSurface(face,chest,head,(x,h,z)=>smooth(-64,38,h+max(0,-z-49)*1.2))

 // Keep the tear ducts and corners of the mouth still. Relative morphs
 // compress the exposed eye and lip line while preserving lid thickness.
 const attributes=visage.geometry.attributes
 const blink=[],lips=[]
 const highlights=[],eyes=[]
 const glint=mat(0xb4a699,.25)
 const lightPoint=new T.SphereGeometry(.47,8,6)
 for(let i=0;i<attributes.position.count;i++){
  const {position:p}=attributes,x=p.getX(i),h=p.getY(i),z=p.getZ(i)
  const r=abs(x),axis=(r-32)/17
  const y=h-(x>0?123.7:122.4)+axis*1.04
  const lid=z< -40?smooth(1.14,.63,abs(axis))*smooth(16,5,abs(y)):0
  blink.push(0,(-2.1-.80*clamp(y,-4.5,4.5))*lid,-.56*lid)
  const line=h-50.5+3.4*(x/26)**2+.039*x
  const mouth=z< -60?smooth(29,12,r)*smooth(12,3.4,abs(line)):0
  lips.push(0,-.75*clamp(line,-3.1,3.1)*mouth,-1.45*bell(line,2.6)*mouth)
 }
 visage.geometry.morphAttributes.position=[blink,lips].map(data=>new T.Float32BufferAttribute(data,3))
 visage.geometry.morphTargetsRelative=true
 visage.updateMorphTargets()
 // Model the visible part of each eye between the lids. Sample the same
 // socket profile as the face, including the offset between the two eyes.
 function faceDepth(x,h){
  const [w,front,mid,,power]=section(h)
  return features(x,h,mid+(front-mid)*(1-(x/w)**2)**(.5*power))
 }
 const eyeMat=mat(0xffffff,.48)
 eyeMat.vertexColors=true
 const sclera=new T.Color(0xc59e90),iris=new T.Color(0x553528),pupil=new T.Color(0x21171a)
 const rimColor=new T.Color(0x382022)
 for(const side of [-1,1]){
  const centerX=side===1?32.4:-31.1,centerY=side===1?123.7:122.4
  const shut=[]
  const eye=grid(portrait,eyeMat,68,14,(u,v)=>{
   const a=u*2-1,x=side*(32.1+15.35*a)
   const arch=(1-a*a)**.78
   const lift=mix(-2.28,3.16,v)*arch
   const y=centerY-1.07*a+lift
   const dx=x-centerX,dy=y-centerY-.49,distance=sqrt(dx*dx+dy*dy)
   const cornea=bell(distance,5.9)
   const depth=faceDepth(x,y)+(.21+.55*cornea)*arch
   const inner=sin(35*atan2(dy,dx)+.9*sin(distance*1.9))
   const shade=(.27+.63*arch)*(.88-.7*v**2)
   const c=sclera.clone().multiplyScalar(.65-.29*abs(a))
     .lerp(rimColor,smooth(6.4,5.52,distance))
     .lerp(iris.clone().multiplyScalar(1+.19*inner),smooth(5.6,4.44,distance))
     .lerp(pupil,smooth(2.64,1.95,distance))
     .multiplyScalar(shade).lerp(rimColor,.88*smooth(.81,.99,v))
   shut.push(0,-2.1-.99*lift,.4+.7*cornea)
   return [x,y,-depth,u,v,c.r,c.g,c.b]
  },false,side<0)
  eye.name=side>0?'右眼 · 角膜和虹膜':'左眼 · 角膜和虹膜'
  eye.geometry.morphAttributes.position=[new T.Float32BufferAttribute(shut,3)]
  eye.geometry.morphTargetsRelative=true
  eye.updateMorphTargets()
  eye.castShadow=false
  eyes.push(eye)
  const catchlight=new T.Mesh(lightPoint,glint)
  const x=centerX+1.03,y=centerY+1.29
  catchlight.position.set(x,y,-faceDepth(x,y)-.90)
  catchlight.scale.set(.93,.71,.54)
  catchlight.castShadow=false
  portrait.add(catchlight)
  highlights.push(catchlight)
 }
 teacherRig.expression=(blinkAmount,closedMouth)=>{
  const lid=mix(.085,1,blinkAmount)
  visage.morphTargetInfluences[0]=lid
  visage.morphTargetInfluences[1]=closedMouth
  for(const eye of eyes){
   eye.morphTargetInfluences[0]=lid
   eye.visible=blinkAmount<.92
  }
  for(const highlight of highlights)highlight.visible=blinkAmount<.22
 }

 // Pinna in the same coordinate system. The return at the back rolls into
 // the scalp, with a raised helix surrounding the bowl and its two ridges.
 const earMat=faceMat.clone()
 earMat.vertexColors=true
 const rim=new T.CatmullRomCurve3([
  [79,64,-3],[78,67,4],[76,78,7],[77,92,6],[77,104,5],[80,117,2],
  [86,125,-6],[91,129,-15],[95,125,-23],[96,114,-29],[94,102,-27],
  [92,93,-24],[90,83,-20],[87,73,-15],[84,66,-10]
 ].map(p=>V(...p)),true)
 const cartilage=profile([[0,0,0,.64],[.16,.27,1,.72],[.29,.49,5,.92],
  [.39,.62,5.6,.99],[.51,.72,2.4,.82],[.62,.78,2,.80],[.76,.92,5.3,1.07],
  [.82,.973,3,1],[.865,.998,1,.94],[.917,.968,-1.9,.88],[.966,.81,-6,.78],[1,.42,-16,.70]])
 for(const t of [1,-1]){
  const ear=grid(portrait,earMat,52,34,(u,v)=>{
   const p=rim.getPoint(u),[k,relief,value]=cartilage(v)
   const h=mix(91,p.y,k),d=mix(-5,p.z,k),r=bell(h-91,15)
   const x=mix(77.5,p.x,k)+min(0,relief)*1.32+max(0,relief)*smooth(61,83,h)*smooth(-.5,-18,d)
    +3.2*bell(d-2,3.9)*r+3*bell(h-70,6)-1.5*bell(h-95,5)*bell(d+4,5)
   return [t*x,h,-d,.08+.22*u,.016+.195*v,value,value,value]
  },true,t<0)
  ear.name=t>0?'右耳 · 耳轮和耳甲':'左耳 · 耳轮和耳甲'
 }
 function scalp(a,v,extra=0){
  a=atan2(sin(a),cos(a))
  const edge=hairEdgeAt(a)
  const h=mix(edge,233,sin(v*pi*.5))
  // The base of the hair follows the raised back of the jaw. Invert that
  // displacement where the nape intersects the head to keep the taper flush.
  let base=h
  if(h<86)for(let i=0;i<6;i++)base=h-jawRise(a,base)
  const [w,front,mid,back,p]=section(base)
  const c=cos(a),s=sin(a),forward=smooth(-.22,.66,c),crown=smooth(140,231,h)
  const part=bell(a+.70+.35*v,.081)*forward
  const crest=bell(a-.03,.84)*forward
  const swell=smooth(0,.26,v)*(1-smooth(.67,1,v))
  const bulk=3.8+smooth(107,186,h)*4.3+forward*(.6+crest*.8)-part*3.3
   -2.2*bell(a-1.44,.48)*bell(h-152,39)+6*bell(a+1.51,.72)*bell(h-169,34)
  const texture=.28*sin(a*60+v*6)+.54*cos(a*19+v*5)
  const lift=smooth(0,.12,v)*(crown*5.8+swell*(crest*.5-part*3+texture)
    +2.96*smooth(0,-.9,c)*smooth(204,226,h)*(1-smooth(.79,1,v)))
  const nape=smooth(-.21,-.84,c)*smooth(120,62,h)
  const thickness=bulk*swell-1.5*(1-smooth(0,.055,v))+texture*.27+extra
    +nape*(.92+.45*bell(h-76,16))*smooth(0,.05,v)
  const shift=3.7*swell*crown*forward+sin(2*a)*.65*swell
  const x=w*s+thickness*s*(1-v*v)+shift
  const d=mid+(c>0?(front-mid)*c**p:(mid-back)*c)+thickness*c*(1-v*v)
    +nape*.29*(1-smooth(0,.07,v))
  const value=(.88+.12*crown+.24*smooth(1,.04,v)+.075*texture)*(1-.27*part)
    +(1.6+3.5*smooth(118,60,h))*(1-forward)*smooth(.16,.03,v)
    +1.65*smooth(.09,.01,v)*smooth(.85,1.4,abs(a))
  const fade=smooth(.155,0,v)*smooth(.94,1.35,abs(a))
  return [x,h+lift+v*extra,-d,value,fade]
 }
 const hair=mat(0x212128,.77)
 hair.vertexColors=true
 const hairCap=grid(portrait,hair,146,30,(u,v)=>{
  const [x,h,z,t,fade]=scalp((u-.5)*tau,v)
  return [x,h,z,u,v,t+fade*3.6,t+fade*1.5,t+fade*.5]
 },true)
 hairCap.name='短侧分 · 发际线与后颈'
 // Tapered ribbons follow the combing direction on each side of the part.
 // Seeded once on construction, with one draw call for the entire groom.
 let seed=647
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const fibers=[],colors=[],triangles=[]
 for(let i=0;i<1870;i++){
  const a0=tau*(rnd()-.5)
  const hairEdge=i%3===0,front=smooth(1.58,.78,abs(a0))
  const v0=hairEdge?.012*rnd():.84*rnd()**1.5
  const length=(.055+.17*rnd()+front*.135)*(1-.78*v0)
  const sweep=(a0<-.69?1:-1)*(.72+.48*rnd())*front-.039*sin(a0)
  const strand=(.7+1.25*rnd()**2)*(i%39===0?2.3:1)
  const radius=(.15+rnd()*.49)*(1-.27*v0)
  const first=fibers.length/3,fall=hairEdge?rnd()*(1+front*3):0
  const arch=.45+1.7*rnd(),steps=front>.5?7:5
  for(let j=0;j<=steps;j++){
   const s=j/steps,v=v0+length*s
   const a=a0+sweep*s*(.44+.40*length)-.045*sin(s*pi)*front
   const [x,h,z,t,fade]=scalp(a,v,.23+arch*sin(s*pi)-.71*s**4)
   const w=radius*(.14+.86*sin(pi*s)**.53)*(1-.46*fade)
   for(const side of [-1,1]){
    fibers.push(x+w*side*cos(a),h-fall*(1-s)**3,z+w*side*sin(a))
    const c=t*strand*(1+.15*side)
    colors.push(c+3.2*fade,c+1.26*fade,c*1.035+.45*fade)
   }
   if(j){
    const k=first+2*j
    triangles.push(k-2,k,k-1,k-1,k,k+1)
   }
  }
 }
 // Sparse, tapered eyebrows. Their roots sit on the brow ridge itself.
 // The inner hairs rise vertically and the last third lies along the arch.
 for(const side of [-1,1])for(let i=0;i<167;i++){
  const f=rnd(),root=13+f*37
  const row=(rnd()+rnd()-1)*4.4
  const rise=1.4*(1-f)-.82*f
  const dir=.12+rnd()*.39+rise
  const length=(2.6+3.3*rnd())*(.97-.23*f)
  const first=fibers.length/3
  const value=(side===1?9:7)*(.74+.56*rnd())
  const size=.053+.089*rnd()
  for(let j=0;j<=4;j++){
   const t=j/4
   const x=(root+length*t*cos(dir-.5*t))*side
   const y=145.3+2.6*sin((f+.02)*pi)-2.1*f+row+length*t*sin(dir-.47*t)
   const z=-faceDepth(x,y)-.19-.18*sin(t*pi)
   const w=(1-t*t)*size
   for(const edge of [-1,1]){
    fibers.push(x-side*edge*w*sin(dir),y+edge*w*cos(dir),z)
    colors.push(value,value*.57,value*.25)
   }
   if(j){
    const k=first+2*j
    if(side>0)triangles.push(k-2,k-1,k,k-1,k+1,k)
    else triangles.push(k-2,k,k-1,k-1,k,k+1)
   }
  }
 }
 const strands=shape(portrait,hair,fibers,triangles,null,colors)
 strands.name='短发 · 分缝、发束和眉毛'
 strands.castShadow=false
 // Tailoring uses metres in the existing game skeleton. The inside shirt,
 // open jacket and cotton T-shirt share the shoulder landmarks only.
 function pair(parent){
  const formal=joint(parent,0,0,0),casual=joint(parent,0,0,0)
  casual.visible=false
  outfits.push({formal,casual})
  return [formal,casual]
 }
 function seam(parent,material,points,r=.0012,closed=false){
  const path=new T.CatmullRomCurve3(points.map(q=>V(q[0],q[1],q[2])),closed)
  const g=new T.TubeGeometry(path,max(10,points.length*2),r,6,closed)
  const mesh=new T.Mesh(g,material)
  parent.add(mesh)
  return mesh
 }
 const ballShape=new T.SphereGeometry(1,16,10)
 function oval(parent,material,x,y,z,w,h,d){
  const mesh=new T.Mesh(ballShape,material)
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
  parent.add(mesh)
  return mesh
 }
 function textile(color,dark=false){
  const cloth=mat(color,.92)
  cloth.vertexColors=true
  if(dark){
   const threads=texture(128,128,g=>{
    g.fillStyle='#e2e0df';g.fillRect(0,0,128,128)
    for(let i=0;i<128;i+=4){
     g.fillStyle='#b0afab';g.fillRect(i,0,1,128)
     g.fillStyle='#faf9f6';g.fillRect(0,i,128,1)
     g.fillStyle='#bbb9b7';g.fillRect(0,i+1,128,1)
    }
   })
   threads.repeat.set(10,6)
   cloth.map=threads
  }
  return cloth
 }
 const coat=textile(0x817f81,true),cotton=textile(0xd7e5f9)
 const inner=textile(0x241e20),trousers=textile(0x292d35)
 const thread=mat(0x595657),ribbing=mat(0xc1cdd8),buttons=mat(0x322a27,.38)
 const [jacket,tee]=pair(chest)
 const torso=profile([
  [-.085,.202,.156,.134,.78],[-.03,.194,.147,.131,.81],[.025,.18,.14,.121,.90],
  [.105,.172,.143,.107,.95],[.174,.173,.139,.106,.95],[.26,.181,.128,.114,.93],
  [.34,.186,.127,.119,.96],[.398,.188,.12,.118,.97],[.437,.194,.113,.116,.97],
  [.468,.19,.1,.107,.95],[.487,.176,.086,.096,.94],[.502,.158,.078,.088,.97],
  [.517,.124,.074,.082,1],[.526,.094,.072,.079,1],[.535,.072,.07,.073,1]
 ])
 const opening=profile([[-.085,.061],[-.025,.027],[.04,.019],[.14,.008],[.221,.009],
  [.27,.015],[.34,.027],[.405,.041],[.476,.056],[.52,.061],[.535,.058]])
 function garment(kind,y,a){
  const suit=kind==='suit',inside=kind==='inside',tshirt=kind==='tee'
  const [w,front,back,box]=torso(y)
  const c=cos(a),s=sin(a),k=inside?.955:suit?1.045:1
  const x=s*w*k
  const tension=tshirt?.013*sin(13*x-3*y)+.085*x:-.034*x
  const bunch=y-tension
  const folds=(.008*bell(bunch-.025,.014)-.005*bell(bunch-.044,.01)
    +.008*bell(bunch-.073+.11*x,.015)-.004*bell(bunch-.095,.012)
    +.006*bell(bunch-.135-.15*x,.013)*abs(s)
    +.005*sin(67*x+11*y)*bell(y-.08,.072))*(tshirt?1:.42)
  const drape=(.0036*sin(56*x+y*11)+.0026*cos(110*x-6*y))*bell(y-.23,.17)
  const axilla=bell(abs(x)-.141,.042)*bell(y-.325,.105)
  const chestFold=.004*cos(92*y+56*abs(x))*axilla
    +.004*bell(y-.43,.087)*sin(y*31+abs(x)*97)
  const vertical=.0047*bell(abs(x)-.095,.016)*bell(y-.282,.205)
  const delta=folds+drape+chestFold+vertical
  const z=-sign(c)*abs(c)**box*((c>0?front:back)*k+delta)
  const neck=smooth(.444,.535,y)
  const py=y+neck*(suit?.048:smooth(1,0,max(0,c))*.020-.014*max(0,c))
   +smooth(.06,-.062,y)*(suit?.005*cos(a*2):.045*s*s+.004*sin(3*a))
  const shade=1-.19*axilla-.21*neck-.17*bell(y-.03,.059)*abs(s)**5
   +delta*(tshirt?16:10)-.15*smooth(-.03,-.086,y)
  return [x,py,z-neck*.014,shade]
 }
 function garmentAtX(kind,y,x,offset=0){
  const width=torso(y)[0]*(kind==='suit'?1.045:kind==='tee'?1:.955)
  const p=garment(kind,y,Math.asin(clamp(x/width,-.992,.992)))
  p[2]-=offset
  return p
 }
 // Raise each side of the loose hem over its own thigh during a stride
 // or a seated pose. The stitching has to follow the fabric too.
 const hems=[]
 function hem(mesh){
  const g=mesh.geometry,p=g.attributes.position
  g.morphAttributes.position=[-1,1].map(side=>{
   const delta=[]
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const w=smooth(.012,-.085,z)*smooth(-.046,.046,x*side)
    delta.push(0,w*max(0,.121+.23*(y+.081)-y),-w*.096*smooth(.15,-.081,y))
   }
   return new T.Float32BufferAttribute(delta,3)
  })
  g.morphTargetsRelative=true
  mesh.updateMorphTargets()
  hems.push(mesh)
  return mesh
 }
 teacherRig.drape=()=>{
  for(const [i,l] of teacherRig.legNodes.entries()){
   const bend=clamp((l.thigh.rotation.x-chest.rotation.x-.15)/1.18,0,1)
   for(const mesh of hems)mesh.morphTargetInfluences[i]=bend
  }
 }
 for(const [kind,parent,material,low] of [['inside',jacket,inner,-.002],['suit',jacket,coat,-.081],['tee',tee,cotton,-.045]]){
  const suit=kind==='suit'
  const main=grid(parent,material,72,64,(u,v)=>{
   const y=mix(low,.535,v)
   const gap=suit?Math.asin(opening(y)[0]/(1.045*torso(y)[0])):0
   const a=gap+u*(tau-2*gap)
   const [x,h,z,shade]=garment(kind,y,a)
   return [x,h,z,u,v,shade,shade,shade]
  },!suit)
  main.name=suit?'灰纹西装':kind==='tee'?'棉质短袖':'深色圆领内衫'
  material.side=T.DoubleSide
  teacherNear.push(hem(main))
  if(!suit){
   const points=Array.from({length:48},(_,i)=>garment(kind,.535,tau*i/48))
   teacherNear.push(seam(parent,kind==='tee'?ribbing:buttons,points,kind==='tee'?.0038:.0026,true))
   // The hollow below the neck has to stay covered when the head turns.
   const collar=skin.clone()
   collar.vertexColors=true
   const neckBase=grid(parent,collar,48,5,(u,v)=>{
    const [x,y,z]=garment(kind,.535,u*tau)
    const k=1-.47*v,tone=.43+.065*sin(pi*v)
    return [x*k,y-.002+.005*sin(v*pi),mix(-.014,z,k),u,v,tone,tone,tone]
   },true)
   neckBase.name='锁骨 · 领口内侧'
   teacherNear.push(neckBase)
  }
 }
 const lapels=profile([[-.081,.001],[.235,.002],[.297,.017],[.4,.047],
  [.467,.062],[.48,.042],[.491,.064],[.504,.046],[.52,.026],[.535,.002]])
 for(const s of [-1,1]){
  const lapelPoint=(y,v)=>{
   const x=s*(opening(y)[0]+lapels(y)[0]*v)
   return garmentAtX('suit',y,x,.0016+sin(v*pi)*.004+.005*(1-v)*smooth(.08,.338,y))
  }
  const lapel=grid(jacket,coat,8,86,(u,v)=>{
   const [x,y,z,shade]=lapelPoint(mix(.235,.534,v),u)
   const c=shade*(.81+.17*u)
   return [x,y,z,u*.066,v*.72,c,c,c]
  })
  lapel.name='驳头 · 缺口领'
  teacherNear.push(lapel)
  for(const u of [0,1]){
   const line=Array.from({length:64},(_,i)=>lapelPoint(mix(u?.235:-.081,.534,i/63),u))
   const trim=seam(jacket,thread,line,u?.0009:.0017)
   teacherNear.push(u?trim:hem(trim))
  }
  const welt=Array.from({length:10},(_,i)=>garmentAtX('suit',.115-i*.0012,s*(.081+i*.009),.003))
  teacherNear.push(seam(jacket,thread,welt,.0024))
  const flap=grid(jacket,coat,10,4,(u,v)=>{
   const [x,y,z]=garmentAtX('suit',.114-u*.011-.033*v,s*(.081+u*.081),.002+.003*v)
   return [x,y,z,u*.08,v*.06,.89,.89,.89]
  })
  teacherNear.push(flap)
 }
 teacherNear.push(seam(jacket,thread,Array.from({length:10},(_,i)=>
  garmentAtX('suit',.338+i*.0009,-.082-i*.008,.002)),.002))
 for(const y of [.14,.249]){
  const [x,h,z]=garmentAtX('suit',y,opening(y)[0]+.011,.007)
  teacherNear.push(oval(jacket,buttons,x,h,z,.008,.008,.003))
 }
 const ink=cotton.clone()
 ink.map=portraitTexture
 const monogram=grid(tee,ink,12,12,(u,v)=>{
  const [x,h,z,s]=garmentAtX('tee',.368+.078*v,-.076-u*.078,.0012)
  return [x,h,z,(800+192*u)/1792,(18+192*v)/1152,s,s,s]
 })
 monogram.name='左胸印花'
 teacherNear.push(monogram)
 // Horizontal section curves share a continuous elbow and knee. The
 // position of each hinge is the same as in the editor and ball rig.
 function tube(node,material,rows,slices,rings,detail){
  const rowAt=profile(rows)
  return grid(node,material,slices,rings,(u,v)=>{
   const a=tau*u,y=mix(rows[0][0],rows[rows.length-1][0],v)
   const [rx,rz,dz=0,dx=0]=rowAt(y)
   const [x,h,z,shade=1]=detail?detail(rx*sin(a)+dx,y,dz-rz*cos(a),a):[rx*sin(a)+dx,y,dz-rz*cos(a)]
   return [x,h,z,u*.35,v,shade,shade,shade]
  },true)
 }
 const belt=mat(0x191d27),metal=mat(0x484548,.38),glass=mat(0x101623,.21)
 const leather=mat(0x252428,.53),sole=mat(0x1d1d21,.86),lace=mat(0x504943)
 const pantsShape=[
  [-.807,.054,.064,0],[-.793,.055,.062,.001],[-.773,.051,.061,.002],
  [-.749,.055,.063,.004],[-.694,.055,.062,.006],[-.58,.062,.074,.013],
  [-.515,.064,.078,.01],[-.456,.062,.069,0],[-.415,.066,.076,-.003],
  [-.35,.067,.076,0],[-.254,.075,.089,0],[-.19,.081,.097,-.001],
  [-.122,.088,.11,0],[-.071,.091,.114,.002],[-.028,.087,.107,.003],[.026,.078,.092,.003]
 ]
 const forearm=skin.clone()
 forearm.vertexColors=true
 const jacketSleeve=[
  [-.579,.026,.030],[-.577,.044,.046],[-.573,.046,.049],[-.551,.045,.050],[-.49,.048,.054],[-.395,.056,.059],
  [-.319,.06,.067],[-.29,.063,.066],[-.227,.062,.064],[-.103,.067,.076],
  [-.03,.067,.082],[.008,.062,.082],[.037,.053,.075],[.054,.04,.056],[.065,.001,.001]
 ]
 const teeSleeve=[
  [-.206,.056,.064],[-.203,.064,.073],[-.179,.063,.068],[-.097,.064,.075],[-.035,.064,.076],
  [.004,.062,.077],[.031,.052,.068],[.048,.034,.048],[.055,.001,.001]
 ]
 const bareArm=[
  [-.584,.023,.030],[-.548,.026,.031],[-.50,.027,.033],[-.447,.033,.038],
  [-.385,.041,.044],[-.345,.042,.045],[-.302,.038,.042],[-.266,.041,.046],
  [-.218,.045,.051],[-.177,.048,.052],[-.125,.051,.058]
 ]
 for(const t of [-1,1]){
  const thigh=joint(person,t*.089,0,0),shin=joint(thigh,0,-.428,0),foot=joint(shin,0,-.397,0)
  const arm=joint(chest,t*.192,.458,0),fore=joint(arm,0,-.303,0)
  const wrist=joint(fore,0,-.274,0),fingers=joint(wrist,0,-.081,0)
  teacherRig.legNodes.push({t,thigh,shin,foot,arm,fore,wrist,fingers})
  const [long,short]=pair(arm)
  const sleeve=tube(long,coat,jacketSleeve,32,74,(x,y,z,a)=>{
   const elbow=bell(y+.299,.071)
   const pleat=elbow*(.0058*sin(125*y+2*sin(a))+.0035*cos(202*y+2*cos(a)))
   const drape=.0018*sin(7*a+12*y)+.0013*sin(11*a+23*y)
   const k=1+(pleat+drape)*smooth(.048,-.10,y)*14
   const cap=smooth(-.05,.055,y)
   return [x*k-t*.017*cap,y-t*x*.27*cap,z*k,.98+pleat*24-.15*elbow-.08*cap-.44*smooth(-.574,-.579,y)]
  })
  sleeve.name='西装袖 · 肘褶'
  const elbowWeight=(x,y)=>smooth(-.243,-.364,y)
  const shoulderWeight=(x,y)=>smooth(-.15,.102,y)*smooth(.094,-.064,t*x)
  bindSurface(sleeve,arm,fore,elbowWeight,{node:chest,weight:shoulderWeight})
  const shirtSleeve=tube(short,cotton,teeSleeve,32,23,(x,y,z,a)=>{
   const stretch=.035*sin(6*a+12*y)+.019*sin(9*a-13*y)+.036*sin(61*y+sin(3*a))*bell(y+.1,.065)
   const cap=smooth(-.06,.053,y)
   const k=1+stretch*(1-cap)+.028*bell(y+.2,.006)
   return [x*k-t*.024*cap,y-t*x*(.33*cap-.15*(1-cap)),z*k,.975+stretch*1.24-.072*cap]
  })
  shirtSleeve.name='短袖 · 袖山和折边'
  const bare=tube(short,forearm,bareArm,28,40,(x,y,z,a)=>{
   const k=1+.02*sin(3*a)*bell(y+.38,.102)
   return [x*k,y,z*k+.006*bell(y+.3,.043),1-.26*smooth(-.226,-.175,y)-.06*bell(y+.30,.03)]
  })
  bare.name='前臂 · 肘和腕'
  bindSurface(bare,arm,fore,elbowWeight,{node:chest,weight:shoulderWeight})
  const capSleeve=bindSurface(shirtSleeve,arm,chest,shoulderWeight)
  teacherNear.push(capSleeve)
  const [cuff,casual]=pair(fore)
  for(let i=0;i<3;i++)oval(cuff,buttons,t*.039,-.251+.013*i,.015,.003,.005,.005)
  if(t===-1){
   tube(casual,belt,[[-.263,.027,.033],[-.26,.029,.034],[-.241,.029,.036],[-.238,.028,.035]],26,5)
   const watch=joint(casual,-.026,-.25,-.014)
   watch.rotation.y=1.14
   const bezel=new T.Mesh(new T.CylinderGeometry(.022,.022,.009,40),metal)
   bezel.rotation.x=pi/2
   watch.add(bezel)
   const dial=new T.Mesh(new T.CircleGeometry(.0198,40),glass)
   dial.position.z=-.005;dial.rotation.y=pi
   watch.add(dial)
   oval(watch,metal,-.022,0,0,.002,.0035,.0032)
  }
  const palm=tube(wrist,forearm,[[-.098,.004,.02],[-.087,.015,.036],[-.066,.019,.041],
   [-.029,.021,.037],[-.005,.024,.031],[.017,.024,.030],[.040,.021,.024]],20,16,
   (x,y,z)=>[x,y,z,.98+.02*sin(z*294)])
  palm.name='腕掌连接'
  bindSurface(palm,fore,wrist,(x,y)=>smooth(.017,-.035,y))
  oval(wrist,skin,0,-.005,0,.023,.028,.029)
  oval(wrist,skin,-t*.014,-.044,-.031,.014,.033,.017).rotation.x=.40
  oval(wrist,skin,-t*.022,-.074,-.045,.010,.024,.011).rotation.z=-t*.22
  for(let i=0;i<4;i++){
   const len=[.068,.076,.07,.056][i],z=(i-1.5)*.0186
   const finger=tube(fingers,forearm,[[-len,.003,.003],[-len+.004,.007,.0076],[-len*.68,.0076,.0081],
    [-len*.48,.0088,.009],[-len*.24,.0086,.009],[.007,.010,.010]],12,14,
    (x,y,d)=>{
     const bend=-y/len
     const nail=smooth(.005,.007,t*x)*smooth(.74,.82,bend)*smooth(.006,.0035,abs(d))
     return [x-t*(.004*bend+.016*bend*bend),y,z*(1+.028*bend)+d,.97+.044*sin(y*193)+.16*nail]
    })
   finger.name='手指'
  }
  const leg=tube(thigh,trousers,pantsShape,32,62,(x,y,z,a)=>{
   const ankle=bell(y+.764,.034),knee=bell(y+.438,.057)
   const folded=knee*(.0031*sin(121*y-2*sin(a))-.0021*cos(89*y+3*sin(a)))
    +ankle*(.0047*sin(172*y+sin(a)*3)+.003*cos(139*y+sin(a)))
   const seam=bell(abs(sin(a))-1,.0016)
   const crease=.0048*bell(x,.015)*max(0,cos(a))
   const k=1+folded*14-seam*.017
   const hip=smooth(-.182,-.048,y),inside=smooth(.014,-.073,t*x)
   const depth=mix(z*k-crease,Math.sign(z)*.119,hip*inside*smooth(0,.055,abs(z)))
   return [x*k-t*.006*hip,y,depth,.98+18*folded-.093*seam-.17*knee]
  })
  leg.name='长裤 · 膝部和裤脚'
  bindSurface(leg,thigh,shin,(x,y)=>smooth(-.363,-.497,y))
  tube(foot,sole,[[-.080,.055,.129,-.059],[-.076,.056,.134,-.059],[-.057,.056,.135,-.059],
   [-.053,.055,.132,-.059]],36,7,(x,y,z)=>[x*(1-.13*smooth(-.046,.055,z)),y,z])
  const bottom=new T.Mesh(new T.CircleGeometry(1,36),sole)
  bottom.rotation.x=pi/2
  bottom.scale.set(.055,.129,1);bottom.position.set(0,-.080,-.059)
  foot.add(bottom)
  tube(foot,leather,[[-.054,.055,.131,-.059],[-.04,.054,.13,-.058],[-.026,.053,.126,-.056],
    [-.012,.051,.107,-.04],[.013,.049,.081,-.014],[.047,.044,.059,.002]],36,17,
    (x,y,z)=>[x*(1-.13*smooth(-.046,.055,z)),y,z])
  for(let i=0;i<4;i++){
   const y=-.008+.0078*i,z=-.139+.0128*i
   seam(foot,lace,[[-.027,y-.005,z+.015],[0,y,z],[.027,y-.004,z+.015]],.0021)
  }
 }
 tube(person,trousers,[[-.135,.075,.075,0],[-.119,.103,.106,0],[-.074,.13,.114,0],
   [-.015,.168,.119,.001],[.042,.164,.108,0],[.085,.15,.087,0]],42,20,
   (x,y,z)=>[x,y,z-.002*bell(x,.013),1.06-.07*bell(x,.008)])
 function basis(direction,guide){
  const y=direction.clone().normalize().negate()
  const z=guide.clone().cross(y)
  if(z.lengthSq()<1e-8)z.set(0,abs(y.y)<.9?1:0,abs(y.y)<.9?0:1).cross(y)
  z.normalize()
  const x=y.clone().cross(z)
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
 }
 function reach(l,end,pole,fingers,guide){
  const {arm,fore,wrist}=l
  const delta=end.clone().sub(arm.position)
  const a=fore.position.length(),b=wrist.position.length()
  const length=clamp(delta.length(),abs(a-b)+.0001,a+b-.0001)
  const unit=delta.normalize()
  const along=(length*length+a*a-b*b)/(2*length)
  const bend=pole.clone().sub(arm.position)
  bend.addScaledVector(unit,-bend.dot(unit)).normalize()
  const upper=unit.clone().multiplyScalar(along).addScaledVector(bend,sqrt(max(0,a*a-along*along)))
  const lower=unit.multiplyScalar(length).sub(upper)
  const q1=basis(upper,V(1,0,0)),q2=basis(lower,guide),q3=basis(fingers,guide)
  arm.quaternion.copy(q1)
  fore.quaternion.copy(q1).invert().multiply(q2)
  wrist.quaternion.copy(q2).invert().multiply(q3)
 }
 // Reach from the teacher's own shoulders. The target is in chest space
 // so walking, turning and raising the ball all use the same grip.
 teacherRig.grip=(type,center,follow=0)=>{
  const both=type==='ball',plane=type==='plane'
  const above=smooth(.40,.75,center.y)
  for(const l of teacherRig.legNodes){
   const {t,fingers}=l
   if(!both&&t<0)continue
   const target=center.clone()
   if(both){
    target.add(V(t*.137,-.022-.060*above,.073-.040*above))
    const push=smooth(0,.39,follow),snap=smooth(.11,.48,follow)
    // The shooting arm extends, the guide hand opens, then both recover.
    target.lerp(t>0?V(.115,.917,-.308):V(-.195,.812,-.329),push)
    const direction=V(-t*.092,.24+above,-1+.58*above)
    direction.lerp(t>0?V(-.1,.88-1.48*snap,-.91):V(-.34,.76,-.74),push)
    reach(l,target,V(t*.34,.085,-.117),direction,V(1,0,t*.07))
    fingers.rotation.z=-t*(.21-.14*push)
    if(follow>.37){
     const settle=smooth(.37,1,follow)
     const relax=(joint,x,y,z)=>joint.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)),settle)
     relax(l.arm,-.079,t*.03,t*.099)
     relax(l.fore,.175,0,-t*.163)
     relax(l.wrist,0,0,0)
     relax(fingers,0,0,0)
    }
   }else{
    target.add(plane?V(.019,-.034,.095):V(.048,-.008,.058))
    reach(l,target,V(.336,.087,-.103),V(-.1,.08,-1),V(1,plane?-.26:.04,.07))
    fingers.rotation.z=plane?-.61:-1.26
   }
  }
 }
 const paper=new T.Mesh(new T.CylinderGeometry(.015,.016,.204,40,1,true),
  new T.MeshStandardMaterial({color:0xf4f5fd,roughness:.8,side:T.DoubleSide}))
 paper.position.set(.058,.135,-.464)
 paper.quaternion.setFromUnitVectors(V(0,1,0),V(-.74,.66,-.23).normalize())
 chest.add(paper)
 const coil=new T.Mesh(new T.CylinderGeometry(.009,.014,.202,36,1,true),new T.MeshStandardMaterial({color:0xc1c6d0,side:T.DoubleSide}))
 paper.add(coil)
 paper.name='讲课 · 卷起的讲义'
 paper.visible=false
 const rad=pi/180
 // Degrees, referred to the camera axis. The head is oriented independently
 // of the lean of the torso. The same poses are available in the classroom.
 const references=[
  [0,0,0,0,0,0],
  [.5,-9,3,-10.36,.34,7.55],
  [4,2,-2,-20.75,-8.18,6.26],
  [29,6,-4,60.55,6.75,-3.5]
 ]
 teacherRig.clearReference=()=>{paper.visible=false}
 teacherRig.referencePose=reference=>{
  const [heading,lean,slope,yaw,pitch,roll]=references[reference]
  chest.rotation.set(lean*rad,0,slope*rad,'ZYX')
  const facing=new T.Quaternion().setFromAxisAngle(V(0,1,0),heading*rad)
  const target=new T.Quaternion().setFromEuler(new T.Euler(pitch*rad,yaw*rad,roll*rad,'ZYX'))
  head.quaternion.copy(facing).multiply(chest.quaternion).invert().multiply(target)
  paper.visible=reference===1
  for(const l of teacherRig.legNodes){
   const {arm,fore,wrist,fingers,thigh,foot,t}=l
   arm.rotation.set(-.105,t*.07,t*.118)
   fore.rotation.set(.247,0,-t*.132)
   wrist.rotation.set(0,0,0)
   fingers.rotation.set(0,0,-t*.08)
   thigh.rotation.set(.094,0,t*(reference?.065:.022))
   l.shin.rotation.set(-.19552,0,0)
   foot.rotation.set(.10152,-.08*t,-thigh.rotation.z)
   if(!reference)continue
   if(reference===1){
    if(t>0){
     reach(l,V(.109,.166,-.456),V(.222,.263,-.230),V(-.004,-.095,-.045),V(.38,-.13,-1))
     fingers.rotation.z=-1.56
    }else{
     reach(l,V(-.095,.186,-.482),V(-.204,.298,-.257),V(.019,-.106,-.049),V(.44,.02,.89))
    }
   }else if(reference===2){
    reach(l,V(t*.173,-.005,-.025),V(t*.216,.19,.144),V(-t*.09,-.118,.061),V(1,0,t*.42))
   }else if(t>0){
    reach(l,V(-.093,.294,-.185),V(.164,.269,-.223),V(-.063,.081,-.063),V(.25,.55,-.89))
    fingers.rotation.z=-.37
   }else{
    reach(l,V(.111,.333,-.273),V(-.15,.293,-.25),V(.068,-.005,.124),V(.18,-.13,1))
    fingers.rotation.z=.62
   }
  }
  teacherRig.drape()
  return heading
 }
 return {teacherRig,teacherNear,outfits,chest,head}
}
// Rest height in the standing pose, including the sole and the short hair.
makeTeacher647.dimensions=Object.freeze({pelvis:.901,headPivot:.628,chin:.058,eye:.123,crown:.2401})
makeTeacher647.scale=(({pelvis,headPivot,chin,crown})=>1.68/(pelvis+headPivot-chin+crown))(makeTeacher647.dimensions)
