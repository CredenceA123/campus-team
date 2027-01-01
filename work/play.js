const $=s=>document.getElementById(s),ico=(path)=>'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
const paths=['M3 9l9-5 9 5-9 5-9-5M3 13l9 5 9-5M3 17l9 5 9-5','M12 7a2.5 2.5 0 1 0-.01 0M6 13l3-4 4-.2 3 4 3 1M13 9l-2 6-4 6M11 15l4 1 2 5','M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0','M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2ZM9 3v15M15 6v15','M3 11l9-8 9 8M5 9v12h5v-7h4v7h5V9','M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5','M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z']
$('mapOpen').innerHTML=ico(paths[3])+'地图';$('home').innerHTML=ico(paths[4]);$('time').innerHTML=ico(paths[5])+'<span>晴日</span>'
const outdoor=[
 ['校门',0,14,0,-.08],['心声广场',11,-45,.51,-.16],['介子楼',teachingEntranceX,-28.25,0,.03],['林宗楼',teachingEntranceX,-77.25,0,.03],['彦博楼',teachingEntranceX,-126.25,0,.03],['行政楼',17,-18,-.77,-.21],['实验楼',17,-115,-.53,-.21],['礼堂正门',-5,-163,-.11,-.19],['综合楼①',30,-165,-.65,-.21],['钟楼',-107,-187,1.02,-.25],
 ['篮球场',-204,-102,0,.07],['田径场',-184,-304,1.14,.08],['时光路',-132,-227,0,.04],['小绵山 · 1区亭子',px+10,pz+.2,pi/2,-.176],['女生公寓1号',-125,-378.5,-pi/2,-.16],['银杏树下',-17,-43,.13,.25],['教学楼庭院',-57,-61,1.06,-.08],['女生公寓2号',-125,-378.5,-pi/2,-.16],['男生公寓1号',51,-378.5,pi/2,-.16],['男生公寓2号',51,-378.5,pi/2,-.16],
 ['知辛阁 · 旧食堂',60,-318,-pi/2,-.174],['允升堂',66,-227,-1.76,-.12],['澡堂',65,-378.5,-pi/2,-.14],['开水房',100,-378.5,-pi/2,-.14],['综合楼②',15,-68,-.58,-.19],['东校门',128,-277,-pi/2,-.135],
 ...fieldExits.slice(0,3).map(r=>[r.name,r.x,r.z0+r.t*6,r.t<0?pi:0,.09]),['南侧水池',-222,-197,1.02,.22],['主席台',fx-36,fz,pi/2,-.13],['升旗台',fx+37,fz,-pi/2,-.26],['地下车库',garageX,-14,0,.06],['电动车棚',shedX,shedZ+shedD/2+4,0,.01],['孔子像',0,statueFront+3.45,0,-.155],['球场群雕',-154,-98,-pi/2,-.21],['校训石',stoneX,stoneZ+5.4,0,.038],['光荣榜',64.15,-207,pi/2,0],['东看台',fx+38,fz+21,-pi/2,-.04],['庭院长椅',-77,-116.55,.2,.24],['西北看台',fx-41.38,fz+sprintStart-3,pi,.09],['综合楼北门',38,-260,pi-.59,-.18],['操场东路',-139.3,-310,0,-.05],['彦博楼门廊',-31,-126,0,-.06]
]
const spots=[...outdoor,['教室',1.36,6.85,.185,-.12],['教学走廊',5.97,5.32,.08,.04],['宿舍内景',28,3.3,0,.05],['礼堂内景',-40,23.65,-.21,-.12]]
let roomName=''


let mode=0,yaw=0,pitch=.302,dist=99,target=V(0,6,-60),actor=new T.Group(),keys={},moving=0,steps=0,joyX=0,joyY=0,night=false,inside=false,dirty=true
// A single world transform keeps all local physics and imported geometry in register.
const project=new T.Group();project.name='介休一中 · 接力版 15.1';project.scale.setScalar(siteScale)
scene.add(project);project.add(land,world,room,actor,sun,sun.target)
sky.scale.setScalar(siteScale)
// B05 / B30 · 春秋运动服。局部 -Z 向前，鞋底标高为 0 m。
const body=new T.Group(),legs=[],studentChest=new T.Group(),studentHead=new T.Group()
actor.name='学生 · 春秋校服';body.name='骨盆';studentChest.name='躯干';studentHead.name='头'
body.scale.setScalar(humanScale);actor.add(body);body.add(studentChest);studentChest.add(studentHead)
studentHead.position.set(0,.546,-.013)
const ponytail=new T.Group()
/*STUDENT_MOTION*/
function animateStudent(dt,run,lateral=0,forward=1){
 if(ponytail.visible){
  ponytail.rotation.x+=(-.22-.18*moving*sin(steps*2)-.05*clamp(vy,-5,5)-(vault?.t? .28*sin(vault.t*19):0)-ponytail.rotation.x)*min(1,dt*10)
  ponytail.rotation.z=.17*moving*sin(steps)
 }
 for(const {foot,wrist,fingers} of legs){
  foot.rotation.set(0,0,0);wrist.rotation.set(0,0,0);fingers.rotation.set(0,0,0)
 }
 if(vault){
  const u=vault.t,reach=vaultEase(.025,.18,u)-vaultEase(.54,.72,u)
  const tuck=vaultEase(.51,.66,u)-vaultEase(.74,.89,u)
  const land=sin(pi*clamp((u-.93)/.07,0,1))+.65*sin(pi*clamp(u/.095,0,1))
  const stride=sin((u-.2)*pi/.11)*reach
  body.rotation.set(0,.53*tuck,.1*stride)
  body.position.set(0,.91-.18*land,0).multiplyScalar(humanScale)
  studentChest.rotation.set(-.48*tuck-.32*land,.4*tuck,0)
  studentHead.rotation.set(.2*tuck,0,0)
  for(const {t,arm,fore,thigh,shin,foot} of legs){
   const step=reach*(1.03+t*.65*stride)
   arm.rotation.set((2.48-.57*t*stride)*reach+.42*tuck+.7*land,0,t*(.16+.6*tuck))
   fore.rotation.set((.69+.48*t*stride)*reach+.35*tuck,0,0)
   thigh.rotation.set(step+(1.79+t*.55)*tuck+.7*land,0,t*.44*tuck)
   shin.rotation.x=-step*1.3-1.85*tuck-1.4*land
   foot.rotation.x=.2*reach
  }
  return
 }
 if(flying){
  body.position.set(0,.72,.08).multiplyScalar(humanScale)
  body.rotation.set(0,0,0);studentChest.rotation.set(-.08,0,0);studentHead.rotation.set(.06,0,0)
  for(let {t,thigh,shin,foot,arm,fore} of legs){
   thigh.rotation.set(1.42,0,t*.22);shin.rotation.x=-1.48;foot.rotation.x=.18
   arm.rotation.set(1.06,0,t*.2);fore.rotation.set(.56,0,0)
  }
  return
 }
 // 直升机引爆跳机坠落动作：头朝下倒栽葱坠落，四肢惊慌乱晃，接近地面时自动翻正缓冲落地
 if(typeof heliFall!=='undefined'&&heliFall&&air>.05){
  const tt=uTime.value,inv=clamp((air-.35)/1.35,0,1)
  body.position.set(.055*sin(tt*11)*inv,(.901+.22*inv)+air,.045*cos(tt*9.5)*inv).multiplyScalar(humanScale)
  body.rotation.set((pi-.2*sin(tt*9.3))*inv,sin(tt*3.4)*.42*inv,.28*sin(tt*7.7)*inv)
  studentChest.rotation.set(.24*sin(tt*13)*inv,.28*cos(tt*10.5)*inv,.22*sin(tt*11.5)*inv)
  studentHead.rotation.set((-.36+.26*sin(tt*15))*inv,.35*sin(tt*12.3)*inv,.18*cos(tt*14)*inv)
  for(const {t,thigh,shin,foot,arm,fore,wrist} of legs){
   const ph=t<0?0:2.35
   const legWave=sin(tt*18.5+ph),legCross=cos(tt*14.8+ph*1.4)
   const armWave=sin(tt*21.5+ph*1.15),armSide=cos(tt*17.2+ph*.85)
   thigh.rotation.set((.32+.88*legWave)*inv,.24*legCross*inv,t*(.34+.3*abs(legCross))*inv)
   shin.rotation.x=(-.58-.78*max(0,sin(tt*19.5+ph+.8)))*inv
   foot.rotation.set(.42*sin(tt*23+ph)*inv,0,t*.18*legWave*inv)
   arm.rotation.set((2.15+.82*armWave)*inv,.36*armSide*inv,t*(.82+.58*armSide)*inv)
   fore.rotation.set((.48+.68*abs(cos(tt*22.5+ph)))*inv,0,-t*.28*inv)
   wrist.rotation.set(.42*sin(tt*26+ph)*inv,0,t*.26*cos(tt*23+ph)*inv)
  }
  return
 }
 body.rotation.x=body.rotation.z=0
 if(riding){
  body.position.set(0,.889,.049)
  body.rotation.set(0,0,0);studentChest.rotation.set(-.14,0,0);studentHead.rotation.set(.12,0,0)
  for(let {t,thigh,shin,foot,arm,fore} of legs){
   const crank=wheelSets[1][0].rotation.x*.48
   let hip=1.34,knee=-1.63
   if(rideType===1){
    const {lever,platform}=cyclePedals[t<0?0:1]
    lever.rotation.x=crank;platform.rotation.x=-crank
    const down=(.889+.012*cos(2*crank)-(.39+t*.125*cos(crank)))/humanScale
    const front=(.049-(.035+t*.125*sin(crank)))/humanScale
    const length=clamp(Math.hypot(down,front),.09,.8249)
    hip=atan2(front,down)+Math.acos(clamp((.428**2+length**2-.397**2)/(.856*length),-1,1))
    knee=-Math.acos(clamp((length**2-.428**2-.397**2)/(2*.428*.397),-1,1))
   }
   if(rideType===1){
    studentChest.rotation.set(-.29,.045*sin(crank),.047*cos(crank))
    studentHead.rotation.x=.255
    body.position.y=.889+.012*cos(2*crank)
   }
   thigh.rotation.set(hip,0,t*(rideType===1?.085:.25));shin.rotation.x=knee;foot.rotation.x=-hip-knee
   arm.rotation.set(1.04,0,t*.18);fore.rotation.set(.69,0,0)
  }
  return
 }
 const v=clamp(moving,0,1),sprint=run&&!inside?1:0,phase=steps*(inside?.97:1)
 const span=(inside?.304:sprint?.494:.399)*v
 const stride=span*Math.cos(phase)
 const pelvis=.901-basketball.bend()+v*((sprint?.034:.009)*sqStudent(sin(phase))-.020*sprint)-.64*stride*stride
 const sway=.018*sin(phase)*v
 body.position.set(sway,pelvis+air,0).multiplyScalar(humanScale)
 body.rotation.y=-.105*v*cos(phase)
 studentChest.rotation.set(-v*(sprint?.225:.065),.22*v*cos(phase),-.044*v*sin(phase))
 studentHead.rotation.set(.027+.055*v,-.084*v*cos(phase),.029*v*sin(phase))
 for(let {t,thigh,shin,foot,arm,fore,wrist,fingers} of legs){
   const p=phase+(t<0?pi:0),front=cos(p),swing=max(0,-sin(p)),lift=(sprint?.263:.136)*swing**1.6*v
   const roll=v*(.11*max(0,front)**6-(sprint?.97:.489)*swing*max(0,-front+.5))
   const ay=.08+lift+max(0,-.188*roll)+max(0,.072*roll)
   const dy=pelvis-ay,dz=(front*span-lift*.71)*forward
   const dx=clamp(front*span*.61*lateral,t<0?-.22:-.078,t<0?.078:.22)
   const d=clamp(Math.hypot(dy,dz,dx),.14,.824999),a=.428,b=.397
   const knee=-Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1))
   const hip=atan2(dz,Math.hypot(dy,dx))+Math.acos(clamp((d*d+a*a-b*b)/(2*d*a),-1,1))
   const hipSide=atan2(dx,dy)
   thigh.rotation.set(hip,0,hipSide,lateral?'ZXY':'XYZ')
   shin.rotation.x=knee;foot.rotation.x=roll-hip-knee
   foot.rotation.z=-hipSide
   arm.rotation.set(-.079-v*(front*(sprint?.85:.51)+(sprint?.34:.075)),t*.03,t*(.099+.028*v))
   fore.rotation.set(.175+v*(sprint?1.28:.384)+.116*front*v,0,-t*.163)
   // Relaxed fingers close on acceleration. The wrist trails the elbow.
   const trail=sin(p-.38)*v
   wrist.rotation.set(.075*trail, t*(.052+.12*v),-t*(.042+.056*trail))
   fingers.rotation.z=-t*(.09+v*(sprint?.59:.19)+.038*trail)
   fore.rotation.y+=t*trail*(sprint?.14:.058)
   if(mode===2&&sprint){
    const pump=max(0,-front)*v
    arm.rotation.x+=.18*pump
    fore.rotation.x+=.12*pump
   }
   if(air>1.8){
    let fl=sin(uTime.value*14+(t<0?0:pi))*.55
    thigh.rotation.x=.38+fl;shin.rotation.x=-.62-abs(fl)*.35;foot.rotation.x=.2
    arm.rotation.set(1.85+fl*.35,0,t*(.85+.25*abs(fl)));fore.rotation.set(.35,0,0)
   }else if(air>0){
    let k=min(1,air*3)
    thigh.rotation.x+=k*(.52+t*.2);shin.rotation.x-=.88*k;foot.rotation.x+=.24*k
    arm.rotation.z+=t*.54*k
   }
 }
}
function sqStudent(a){return a*a}
const studentVariants=(()=>{
 const navy=0x172339,wrinkle=0x101b2d,trim=0xf7f6ed,scarlet=0xce2038,hemRed=0xab1829,
   skin=0xefbd9d,lip=0x9e4b44,hair=0x191927,shadow=0x0e1320,hair2=0x272734,
   sneaker=0xe9eff4,sole=0xccd1d4,skyBlue=0x6b9aba,
   uniforms=new T.MeshStandardMaterial({vertexColors:true,roughness:.77})
 const parts=new Map(),round=new T.SphereGeometry(1,16,10)
 function pivot(p,n,x,y,z){const q=new T.Group();q.name=n;q.position.set(x,y,z);p.add(q);return q}
 // 每个活动关节合成一个带顶点色的网格。
 function putPiece(p,g,c,x=0,y=0,z=0,sx=1,sy=1,sz=1,q=null){
   if(!parts.has(p))parts.set(p,{xyz:[],normal:[],color:[],index:[]})
   const {xyz,normal,color,index}=parts.get(p),count=xyz.length/3,col=C(c)
   const {position:pos,normal:n,color:pigment}=g.attributes,r=V()
   for(let i=0;i<pos.count;i++){
     r.fromBufferAttribute(pos,i).multiply(V(sx,sy,sz));if(q)r.applyQuaternion(q)
     xyz.push(x+r.x,y+r.y,z+r.z)
     r.fromBufferAttribute(n,i).divide(V(sx,sy,sz));if(q)r.applyQuaternion(q)
     r.normalize();normal.push(r.x,r.y,r.z)
     if(pigment)color.push(col.r*pigment.getX(i),col.g*pigment.getY(i),col.b*pigment.getZ(i))
     else color.push(col.r,col.g,col.b)
   }
   for(let i=0;i<(g.index?g.index.count:pos.count);i++)index.push(count+(g.index?g.index.getX(i):i))
 }
 const oval=(p,c,x,y,z,rx,ry,rz,rx0=0,ry0=0,rz0=0)=>putPiece(p,round,c,x,y,z,rx,ry,rz,new T.Quaternion().setFromEuler(new T.Euler(rx0,ry0,rz0)))
 function wire(p,c,r,...pts){
   for(let j=1;j<pts.length;j++){
     let a=V(...pts[j-1]),b=V(...pts[j]),dir=b.clone().sub(a),mid=a.add(b).multiplyScalar(.5)
     putPiece(p,cylinder,c,mid.x,mid.y,mid.z,r,dir.length(),r,new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()))
   }
 }
 // 高度、半宽、半深、前后偏移、V 形下沉量、左右偏移。
 // 胸前斜褶与印字共用同一条布面曲线。
 function fold(x,y){
  const u=x+.38*(y-.36)
  const taper=clamp((.078-abs(x+.094))/.024,0,1)*clamp((.055-abs(y-.37))/.027,0,1)
  return taper*(.0037*sin(u*129+1.3)+.0014*sin(u*214-.5))
 }
 function shell(p,c,rows,n=24,a=0,b=tau,gap=0,drape=false){
   const pts=[],idx=[],closed=b-a>tau-1e-5,cols=closed?n:n+1
   for(let j=0;j<rows.length;j++){
     let [y,w,d,z=0,v=0,x=0]=rows[j]
     for(let i=0;i<cols;i++){
       let t=a+i*(b-a)/n
       const px=x+(w+gap)*sin(t),py=y-v*(1-abs(sin(t)))
       pts.push(px,py,z-(d+gap)*cos(t)+(drape&&cos(t)>0?fold(px,py):0))
       if(j&&i<n){let h=j*cols+i,l=j*cols+(i+1)%cols;idx.push(h-cols,h,l,h-cols,l,l-cols)}
     }
   }
   let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();putPiece(p,g,c)
 }
 function stripes(p,rows,t,width=.13){
   const a=t*pi/2
   shell(p,wrinkle,rows,8,a-width*2.15,a+width*2.15,.0008)
   for(let side of [-1,1])shell(p,trim,rows,3,a+side*width-width*.54,a+side*width+width*.54,.0016)
 }
 const h=studentHead,m=studentChest
 oval(body,navy,0,.006,.012,.183,.106,.11)
 oval(m,skin,0,.509,-.012,.059,.108,.061)
 const split=[.298,.2,.128,-.004,.071]
 shell(m,wrinkle,[[-.042,.154,.1],[-.025,.18,.108],[.02,.182,.109]])
 shell(m,navy,[[.015,.18,.108],[.036,.197,.121],[.058,.192,.12],[.095,.202,.122],[.18,.194,.116,-.003],split])
 const chestRows=Array.from({length:9},(_,i)=>[.34+.07*i/8,.201+.007*i/8,.127-.002*i/8,-.006+.002*i/8])
 shell(m,scarlet,[split,...chestRows,[.454,.209,.11],[.482,.191,.098],[.506,.104,.088],[.5065,.059,.052]],96,0,tau,0,true)
 // 立领内外两层、拉链、袖口及胸前细白标记。
 shell(m,hemRed,[[.458,.098,.089],[.497,.116,.105,0,.041],[.549,.104,.096,0,.012]])
 shell(m,scarlet,[[.49,.108,.106,0,.042],[.545,.112,.099,0,.024],[.554,.103,.094,0,.022]])
 shell(m,wrinkle,[[.55,.105,.096,0,.023],[.56,.099,.092,0,.02],[.562,.065,.061,0,.003]])
 const zip=[[0,-.027,-.108],[0,.042,-.124],[0,.108,-.125],[0,.18,-.123],[0,.228,-.135],[0,.336,-.137],[0,.414,-.133],[0,.458,-.117],[0,.49,-.108],[0,.53,-.104]]
 wire(m,navy,.0065,...zip);wire(m,0xb9bbc2,.002,...zip.map(([x,y,z])=>[x,y,z-.005]))
 oval(m,sole,0,.486,-.118,.006,.019,.006)
 for(let t of [-1,1]){
   wire(m,wrinkle,.0042,[t*.137,.058,-.088],[t*.139,.122,-.089],[t*.159,.178,-.076])
   wire(m,navy,.007,[t*.171,.465,-.076],[t*.139,.439,-.093],[t*.105,.428,-.114],[t*.063,.428,-.124])
   wire(m,navy,.007,[t*.17,.469,.073],[t*.095,.477,.094],[0,.479,.102])
 }
 // 沿左胸弧面铺白色校名，字面朝人物前方。
 const print=texture(512,128,g=>{
  g.fillStyle='#fffdf2';g.textAlign='center';g.textBaseline='middle'
  g.font='bold 107px KaiTi,STKaiti,"Microsoft YaHei",sans-serif'
  Array.from('介休一中').forEach((ch,i)=>{
   g.save();g.translate(68+i*125,[65,61,67,62][i]);g.rotate([-.055,.029,-.042,.046][i])
   g.fillText(ch,0,0);g.restore()
  })
 })
 print.wrapS=print.wrapT=T.ClampToEdgeWrapping
 const label=new T.PlaneGeometry(.115,.029,48,8),pos=label.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=-.094-pos.getX(i),y=.362+pos.getY(i)+.0015*sin(112*x)+.032*(x+.094)
  const v=(y-.34)/.07,w=.201+.007*v
  pos.setXYZ(i,x,y,-.0096+.002*v-(.127-.002*v)*sqrt(1-(x/w)**2)+fold(x,y))
 }
 label.computeVertexNormals()
 const shades=[]
 for(let i=0;i<pos.count;i++){
  const shade=clamp(.92+label.attributes.normal.getX(i)*.34,.52,1)
  shades.push(shade,shade,shade)
 }
 label.setAttribute('color',new T.Float32BufferAttribute(shades,3))
 const badge=new T.Mesh(label,new T.MeshBasicMaterial({map:print,vertexColors:true,transparent:true,depthWrite:false,alphaTest:.09}))
 badge.name='左胸 · 介休一中';m.add(badge)
 // 两张脸共用眼线与颈部基准。鼻梁、眼窝和颊部在同一张连续皮肤网格上成形。
 const femaleFace=pivot(h,'女生面部',0,0,0),maleFace=pivot(h,'男生面部',0,0,0)
 function portrait(face,girl){
   const rows=girl?[
    [.019,.008,.016,-.045],[.032,.041,.053,-.034],[.055,.069,.081,-.020],[.083,.087,.093,-.012],
    [.114,.095,.104,-.008],[.151,.098,.106,-.003],[.188,.096,.105,0],[.223,.083,.089,.003],
    [.250,.047,.062,.005],[.264,.006,.012,.008]
   ]:[
    [.015,.009,.016,-.049],[.030,.045,.052,-.033],[.053,.075,.078,-.021],[.082,.090,.094,-.013],
    [.113,.098,.105,-.007],[.152,.101,.107,-.003],[.189,.098,.106,.001],[.223,.086,.090,.004],
    [.250,.049,.062,.006],[.264,.006,.012,.008]
   ]
   function section(y){
    const i=Math.min(rows.length-2,Math.max(0,rows.findLastIndex(row=>row[0]<=y)))
    const a=rows[i],b=rows[i+1],p=rows[Math.max(0,i-1)],q=rows[Math.min(rows.length-1,i+2)]
    const dy=b[0]-a[0],t=clamp((y-a[0])/dy,0,1),t2=t*t,t3=t2*t
    return [1,2,3].map(k=>clamp(
     (2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*dy*(b[k]-p[k])/(b[0]-p[0])+
     (-2*t3+3*t2)*b[k]+(t3-t2)*dy*(q[k]-a[k])/(q[0]-a[0]),
     Math.min(a[k],b[k]),Math.max(a[k],b[k])
    ))
   }
   const ovalWeight=(x,y,cx,cy,w,d)=>Math.exp(-(((x-cx)/w)**2+((y-cy)/d)**2))
   const nose=(x,y)=>
    (girl?.0135:.0165)*ovalWeight(x,y,0,.089,.014,.018)+.008*ovalWeight(x,y,0,.116,.012,.029)
   function detail(x,y){
    return nose(x,y)+.0049*ovalWeight(abs(x),y,.054,.092,.026,.025)
     -.0031*ovalWeight(abs(x),y,.038,.118,.020,.013)
     +.004*ovalWeight(x,y,0,.053,.034,.012)
   }
   function frontZ(x,y){
    const [w,d,z]=section(y)
    return z-d*sqrt(Math.max(0,1-(x/w)**2))-detail(x,y)
   }
   const points=[],tones=[],index=[],radial=64,height=39
   for(let j=0;j<=height;j++){
    const y=rows[0][0]+(rows.at(-1)[0]-rows[0][0])*j/height
    const [w,d,z]=section(y)
    for(let i=0;i<radial;i++){
     const t=i*tau/radial,x=w*sin(t),front=max(0,cos(t))
     points.push(x,y,z-d*cos(t)-detail(x,y)*front**4)
     const cheek=ovalWeight(abs(x),y,.051,.090,.022,.021)*front**5
     const underJaw=Math.exp(-(((y-.037)/.020)**2))
     const temple=ovalWeight(abs(x),y,.093,.151,.018,.043)*front
     const noseShade=ovalWeight(abs(x),y,.008,.081,.007,.003)*front**5
     tones.push(1+.025*cheek-.045*underJaw-.027*temple-.08*noseShade,
      1-.048*cheek-.073*underJaw-.029*temple-.13*noseShade,
      1-.055*cheek-.085*underJaw-.024*temple-.14*noseShade)
     if(j){
      const a=(j-1)*radial+i,b=(j-1)*radial+(i+1)%radial
      index.push(a,a+radial,b+radial,a,b+radial,b)
     }
    }
   }
   const shape=new T.BufferGeometry()
   shape.setAttribute('position',new T.Float32BufferAttribute(points,3))
   shape.setAttribute('color',new T.Float32BufferAttribute(tones,3))
   shape.setIndex(index);shape.computeVertexNormals()
   putPiece(face,shape,girl?0xf0bfa5:skin)
   shape.dispose()

   const eyeY=girl?.115:.113,irisR=girl?.0074:.0069
   const mouthWidth=girl?.021:.023,mouthY=girl?.061:.059
   const mouth=[
    [-mouthWidth,mouthY+.001],[-mouthWidth*.46,mouthY-.0005],
    [0,mouthY-.0018],[mouthWidth*.46,mouthY-.0005],[mouthWidth,mouthY+.0018]
   ].map(([x,y])=>[x,y,frontZ(x,y)-.0017])
   wire(face,girl?0xa85e60:0xa26760,.0012,...mouth)
   oval(face,girl?0xd08b82:0xc89485,0,mouthY-.004,frontZ(0,mouthY-.004)-.0005,mouthWidth*.63,.0032,.002)
   for(const t of [-1,1]){
    const x=t*.037,z=frontZ(x,eyeY)-.0017
    oval(face,skin,t*.096,.102,-.005,girl?.015:.018,.024,.015,0,0,t*.24)
    oval(face,0xda9880,t*.103,.103,-.015,.006,.013,.004,0,0,t*.24)
    oval(face,0xf1e9de,x,eyeY,z,girl?.0185:.0175,girl?.0078:.0071,.006,0,-t*.24)
    oval(face,0x392824,x-t*.001,eyeY,z-.0048,irisR,irisR,.003)
    oval(face,0x684736,x-t*.001,eyeY-.0007,z-.0062,irisR*.73,irisR*.72,.0021)
    oval(face,0x201918,x-t*.001,eyeY+.0004,z-.0072,irisR*.49,irisR*.55,.0017)
    oval(face,trim,x-.0019,eyeY+.0028,z-.0083,.0016,.0015,.001)
    const upper=[t*.019,eyeY+.0015,frontZ(t*.019,eyeY)-.004]
    const lid=[x,eyeY+.0067,z-.0032],tip=[t*.055,eyeY+.0026,frontZ(t*.055,eyeY)-.0036]
    wire(face,0x4a302b,girl?.00165:.00145,upper,lid,tip)
    const brow=[[.019,eyeY+.025],[.031,eyeY+.027],[.044,eyeY+.026],[.059,eyeY+.021]]
     .map(([px,py])=>[t*px,py,frontZ(t*px,py)-.001])
    wire(face,hair,.0019,brow[0],brow[1],brow[2])
    wire(face,hair,.00125,brow[2],brow[3])
   }
 }
 portrait(femaleFace,true);portrait(maleFace,false)
 oval(h,hair,0,.185,.011,.115,.103,.125)
 oval(h,shadow,0,.134,.052,.103,.109,.079)
 for(let t of [-1,1]){
   oval(h,hair,t*.093,.157,-.028,.025,.063,.053,.07,0,.088*t)
   oval(h,hair,t*.08,.139,.058,.032,.073,.054,-.09,0,.17*t)
 }
 for(let i=-4;i<=4;i++){
   const s=i*.021
   oval(h,i%3===0?hair2:hair,s,.206-.015*abs(i)/4,-.092+.032*(i/4)**2,.023,.06+.01*cos(i),.029,-.26,.06*i,i<1?-.52:.49)
 }
 for(let k=0;k<9;k++){
   let t=(k-4)/4
   oval(h,k%3===0?hair2:hair,.083*t,.199-.035*t*t,.097-.026*t*t,.027,.067,.039,-.45,-t*.17,-.34*t-.11)
 }
 for(let t of [-1,1]){
   const side=t<0?'右':'左',thigh=pivot(body,side+'大腿',t*.1,0,0),shin=pivot(thigh,side+'小腿',0,-.428,0),
     foot=pivot(shin,side+'运动鞋',0,-.397,0),arm=pivot(m,side+'上臂',t*.214,.437,0),fore=pivot(arm,side+'前臂',0,-.303,0)
   const pant=[[-.461,.056,.06],[-.431,.08,.084],[-.379,.079,.091,-.002],[-.363,.082,.095,.003],[-.35,.078,.089,.002],[-.338,.083,.094,-.001],[-.311,.084,.092],[-.18,.088,.102],[-.041,.095,.109],[.035,.087,.096],[.07,.06,.08]]
   shell(thigh,navy,pant);stripes(thigh,pant,t,.105)
   const leg=[[-.361,.055,.057],[-.335,.076,.076],[-.319,.073,.077],[-.283,.068,.072],[-.26,.073,.078,.004],[-.131,.078,.08,.005],[-.06,.079,.081],[-.012,.082,.084],[.022,.066,.075]]
   oval(shin,navy,0,0,0,.081,.091,.089);shell(shin,navy,leg);stripes(shin,leg,t,.115)
   shell(shin,wrinkle,[[-.379,.054,.061],[-.341,.063,.062]])
   // 标高由鞋底的平面确定，脚踝枢轴距地面 8 cm。
   shell(foot,sole,[[-.08,.01,.01,-.04],[-.08,.057,.124,-.061],[-.071,.061,.133,-.06],[-.054,.061,.134,-.06]])
   shell(foot,sneaker,[[-.054,.061,.134,-.06],[-.032,.061,.129,-.06],[-.018,.059,.123,-.055],[.019,.057,.079,-.013],[.044,.055,.058,.005],[.05,.045,.049,.005]])
   oval(foot,skyBlue,0,.009,-.063,.044,.024,.052,.36)
   for(let j=0;j<3;j++)wire(foot,trim,.0038,[-.038,.013+j*.009,-.103+.015*j],[0,.019+j*.009,-.108+.015*j],[.038,.013+j*.009,-.103+.015*j])
   for(let s of [-1,1])wire(foot,skyBlue,.009,[s*.05,-.041,-.137],[s*.061,-.037,-.073],[s*.054,-.006,-.005],[s*.036,.007,.043])
   const sleeve=[[-.343,.044,.055],[-.302,.066,.071],[-.282,.064,.069,.002],[-.27,.068,.075,-.002],[-.256,.064,.070],[-.236,.066,.074],[-.178,.07,.076],[-.086,.071,.082],[-.007,.072,.084],[.029,.061,.078,0,0,-t*.014],[.047,.052,.069,0,0,-t*.051],[.062,.03,.054,0,0,-t*.112]]
   shell(arm,scarlet,sleeve);stripes(arm,sleeve,t,.225)
   const elbow=[[-.247,.048,.05],[-.231,.06,.061],[-.207,.055,.056],[-.18,.061,.06],[-.131,.062,.064],[-.078,.063,.068],[-.028,.065,.071],[.011,.065,.066],[.049,.05,.054]]
   oval(fore,scarlet,0,0,0,.066,.071,.072);shell(fore,scarlet,elbow);stripes(fore,elbow,t,.205)
   shell(fore,navy,[[-.297,.045,.052],[-.266,.047,.048],[-.239,.051,.053]])
   const wrist=pivot(fore,side+'手腕',0,-.274,0),fingers=pivot(wrist,side+'指节',0,-.076,0)
   buildStudentHand({wrist,fingers,t,skin,oval,shell})
   legs.push({t,thigh,shin,foot,arm,fore,wrist,fingers})
 }
 ponytail.position.set(0,.204,.124);h.add(ponytail)
 oval(ponytail,hair,0,.008,.022,.055,.052,.058)
 oval(ponytail,0xb62236,0,-.022,.054,.043,.024,.043)
 for(let i=-3;i<=3;i++){
  oval(ponytail,i%2?hair:hair2,.009*i,-.122,.073,.022,.122-.003*i*i,.03,-.14,0,.045*i)
  oval(ponytail,hair,.014*i,-.257+.004*i*i,.076,.013,.082,.019,.22,0,-.04*i)
 }
 let profile=''
 function chooseStudent(girl){
  const next=girl?'girl':'boy'
  if(profile===next)return
  profile=next
  ponytail.visible=girl
  if($('quickAvatar'))$('quickAvatar').textContent=girl?'切换男生':'切换女生'
  studentChest.scale.x=girl?.92:1
  femaleFace.visible=girl;maleFace.visible=!girl
  h.scale.x=girl?1.04:1
  body.scale.y=humanScale*(girl?.955:1)
  $('studentBoy').classList.toggle('on',!girl)
  $('studentGirl').classList.toggle('on',girl)
  dirty=true
  document.dispatchEvent(new CustomEvent('campus:student-variant',{detail:profile}))
 }
 if($('quickAvatar'))$('quickAvatar').onclick=e=>{chooseStudent(profile!=='girl');e.currentTarget.blur()}
 $('studentBoy').onclick=()=>chooseStudent(false)
 $('studentGirl').onclick=()=>chooseStudent(true)
 chooseStudent(false)
 for(const [joint,data] of parts){
    const g=new T.BufferGeometry();g.setIndex(data.index)
    for(const name of ['position','color','normal'])g.setAttribute(name,new T.Float32BufferAttribute(data[name==='position'?'xyz':name],3))
    studentCloth(g,joint)
    const mesh=new T.Mesh(g,uniforms);mesh.receiveShadow=true;mesh.name=joint.name+' · 校服人物';joint.add(mesh)
 }
 return {maleFace,femaleFace,ponytail,get profile(){return profile},chooseStudent}
})()

const updateStudentCloth=linkStudentCloth()
const contact=new T.Mesh(plane,ao);contact.rotation.x=-pi/2;contact.scale.set(1.6,1.2,1);contact.position.y=.023;actor.add(contact)
actor.position.set(0,.09,14)

let proneTime=0
const recoveryDuration=2.84
function recoverStudent(elapsed){
 const ease=(start,end)=>{const u=clamp((elapsed-start)/(end-start),0,1);return u*u*(3-2*u)}
 const press=ease(.38,1.13), tuck=ease(.81,1.58), plant=ease(1.26,1.96), rise=ease(1.86,2.72)
 const rest=ease(2.38,recoveryDuration), brace=ease(.15,.59),release=ease(1.18,2.15)
 const y=.146-.029*sin(pi*ease(0,.3))+.092*press+.205*tuck+.009*plant+.449*rise
 const z=.075*tuck-.188*plant+.113*rise
 const lean=-1.535+.64*press-.12*tuck+.405*plant+.61*rise
 body.position.set(0,y*body.scale.y,z*humanScale)
 body.rotation.set(0,0,0)
 studentChest.rotation.set(lean,0,0)
 studentHead.rotation.set(.21+.24*press-.423*rise,.46*(1-brace),0)
 for(const {t,thigh,shin,foot,arm,fore,wrist} of legs){
  // Two-link leg IK. The leading foot plants before the trailing knee lifts.
  const lead=t<0
  const step=lead?plant:ease(1.94,2.61)
  const ankleZ=.816-.395*tuck-(lead?.564:.421)*step+(lead?.143*rest:0)
  const roll=-1.42*(1-step)
  const ankleY=.08*cos(roll)-.192*sin(roll)+(.035+.085*(lead?1:0))*sin(pi*step)
  const dy=y-ankleY,dz=z-ankleZ,d=clamp(Math.hypot(dy,dz),.04,.82499)
  const a=.428,b=.397
  const hip=atan2(dz,dy)+Math.acos(clamp((d*d+a*a-b*b)/(2*d*a),-1,1))
  const knee=-Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1))
  thigh.rotation.set(hip,0,0);shin.rotation.x=knee;foot.rotation.x=roll-hip-knee
  const shoulder=arm.position.clone().applyQuaternion(studentChest.quaternion).add(V(0,y,z))
  const palm=V(t*(.32-.05*brace),.061,-.626+.115*brace)
  const axis=palm.sub(shoulder),length=clamp(axis.length(),.04,.5769)
  axis.normalize()
  const side=V(t,0,.28+press*.7)
  side.addScaledVector(axis,-side.dot(axis)).normalize()
  const along=(length*length+.303**2-.274**2)/(2*length)
  const upper=axis.clone().multiplyScalar(along).addScaledVector(side,Math.sqrt(max(0,.303**2-along**2)))
  const lower=axis.multiplyScalar(length).sub(upper)
  const down=V(0,-1,0),align=v=>new T.Quaternion().setFromUnitVectors(down,v.normalize())
  const qa=align(upper),qf=align(lower)
  arm.quaternion.copy(studentChest.quaternion).invert().multiply(qa)
  fore.quaternion.copy(qa).invert().multiply(qf)
  wrist.quaternion.copy(qf).invert().multiply(align(V(0,0,-1)))
  const blend=(joint,x,r)=>joint.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(x,0,r)),release)
  blend(arm,.49*(1-rise)-.079,t*(.099+.22*(1-rise)))
  blend(fore,.175+.39*(1-rise),-t*.163)
  blend(wrist,0,0)
 }
}
let air=0,vy=0,riding=false,flying=false,speed=0
const scooter=new T.Group(), wheels=[]
scooter.name='电动踏板车';actor.add(scooter);scooter.visible=false
{
 const jade=0x258e91,black=0x202c34,steel=0xb5c6c8
 function piece(g,c,x,y,z,w,h,d,parent=scooter){
  const mesh=new T.Mesh(g,new T.MeshPhongMaterial({color:c,shininess:36}))
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=true;mesh.receiveShadow=true
  parent.add(mesh);return mesh
 }
 function bar(a,b,r,c){
  let p=V(...a),q=V(...b),mid=p.clone().lerp(q,.5),dir=q.sub(p)
  piece(cylinder,c,...mid.toArray(),r,dir.length(),r).quaternion.setFromUnitVectors(V(0,1,0),dir.normalize())
 }
 for(let t of [-1,1]){
  const w=new T.Group();w.position.set(0,.267,.568*t);scooter.add(w);wheels.push(w)
  piece(new T.TorusGeometry(.21,.056,12,36),black,0,0,0,1,1,1,w).rotation.y=pi/2
  piece(cylinder,steel,0,0,0,.17,.071,.17,w).rotation.z=pi/2
  piece(cylinder,black,0,0,0,.086,.135,.086,w).rotation.z=pi/2
  for(let j=0;j<6;j++){let u=j*pi/3;piece(cube,black,0,.125*cos(u),.125*sin(u),.081,.072,.046,w).rotation.x=u}
  bar([t*.085,.265,-.568],[t*.085,.705,-.45],.028,steel)
  bar([t*.088,.265,.568],[t*.088,.39,.15],.034,black)
  bar([t*.212,1.135,-.444],[t*.31,1.37,-.506],.01,black)
  piece(ball,black,t*.31,1.38,-.506,.078,.054,.027)
  piece(ball,steel,t*.31,1.38,-.489,.067,.044,.015)
  bar([t*.17,1.127,-.441],[t*.344,1.127,-.441],.027,black)
  piece(ball,0xf6b03d,t*.159,.94,-.585,.034,.035,.046)
 }
 piece(cube,black,0,.309,0,.436,.086,.755)
 piece(cube,jade,0,.261,0,.422,.055,.707)
 piece(ball,jade,0,.558,.389,.211,.23,.409)
 piece(ball,black,0,.756,.305,.198,.089,.355)
 piece(ball,0xd32726,0,.63,.769,.143,.063,.037)
 piece(ball,jade,0,.637,-.403,.22,.387,.123).rotation.x=-.23
 piece(ball,jade,0,.526,-.602,.104,.065,.24)
 bar([0,.699,-.48],[0,1.12,-.44],.044,steel)
 bar([-.23,1.123,-.44],[.23,1.123,-.44],.024,steel)
 piece(ball,jade,0,1.067,-.498,.19,.124,.145)
 piece(ball,0xfff3c8,0,1.065,-.608,.134,.082,.047)
}
const cyclePedals=[]
const rideNames=['电动车','自行车','汽车'],rideMax=[9,5.4,18],rideAccel=[5,3,10]
let rideType=0
const vehicleModels=[scooter,new T.Group(),new T.Group()],wheelSets=[wheels,[],[]]
const cockpit=new T.Group(),steeringWheel=new T.Group()
actor.add(vehicleModels[1],vehicleModels[2],cockpit)
const paintCache=new Map()
function vehiclePart(parent,g,color,x,y,z,w,h,d){
 if(!paintCache.has(color))paintCache.set(color,new T.MeshPhongMaterial({color,shininess:48}))
 const o=new T.Mesh(g,paintCache.get(color))
 o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o
}
function rideTube(parent,a,b,r,c){
 const p=V(...a),q=V(...b),mid=p.clone().lerp(q,.5),dir=q.sub(p)
 const o=vehiclePart(parent,cylinder,c,...mid.toArray(),r,dir.length(),r)
 o.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize())
 return o
}
{
 const bike=vehicleModels[1],car=vehicleModels[2],dark=0x182229,silver=0xb6c5c9,blue=0x225880,red=0xb64126
 bike.visible=car.visible=cockpit.visible=false
 const rim=new T.TorusGeometry(.287,.027,8,40),tire=new T.TorusGeometry(.232,.079,10,32)
 for(const t of [-1,1]){
  const lever=new T.Group();lever.position.set(t*.115,.316,-.026);bike.add(lever)
  rideTube(lever,[0,0,0],[0,t*.125,0],.014,silver)
  const platform=vehiclePart(lever,cube,dark,0,t*.125,0,.11,.021,.088)
  cyclePedals.push({lever,platform})
  const w=new T.Group();w.position.set(0,.315,.56*t);bike.add(w);wheelSets[1].push(w)
  vehiclePart(w,rim,dark,0,0,0,1,1,1).rotation.y=pi/2
  for(let j=0;j<16;j++)rideTube(w,[0,0,0],[0,.286*cos(j*pi/8),.286*sin(j*pi/8)],.004,silver)
  rideTube(bike,[t*.045,.315,-.56],[0,.81,-.394],.018,dark)
  rideTube(bike,[t*.045,.315,.56],[0,.31,.12],.014,red)
  rideTube(bike,[t*.045,.315,.56],[0,.75,.16],.014,red)
  rideTube(bike,[0,1.103,-.478],[t*.34,1.103,-.43],.016,silver)
  rideTube(bike,[t*.19,1.103,-.451],[t*.34,1.103,-.43],.026,dark)
  rideTube(bike,[t*.26,1.09,-.45],[t*.19,1.02,-.54],.009,dark)
  for(const s of [-1,1]){
   const wheel=new T.Group();car.add(wheel);wheelSets[2].push(wheel)
   wheel.position.set(t*.685,.31,s*1.02)
   vehiclePart(wheel,tire,dark,0,0,0,1,1,1).rotation.y=pi/2
   vehiclePart(wheel,cylinder,silver,0,0,0,.182,.17,.182).rotation.z=pi/2
   for(let j=0;j<5;j++)rideTube(wheel,[t*.09,0,0],[t*.09,.14*cos(j*tau/5),.14*sin(j*tau/5)],.016,dark)
   vehiclePart(car,cube,s<0?0xfff3cf:0xc02a21,t*.506,.556,s*1.603,.3,.108,.038)
   rideTube(car,[t*.69,.72,s*.87],[t*.57,1.22,s*.53],.045,dark)
  }
  vehiclePart(car,cube,blue,t*.703,.737,0,.062,.085,1.89)
  vehiclePart(car,cube,silver,t*.735,.653,.06,.023,.032,.14)
  vehiclePart(car,ball,blue,t*.785,.853,-.65,.124,.056,.067)
  vehiclePart(car,cube,dark,t*.31,.825,.44,.47,.42,.15)
 }
 for(const [a,b] of [[[0,.31,.12],[0,.855,.18]],[[0,.31,.12],[0,.73,-.42]],[[0,.75,.16],[0,.8,-.4]],[[0,.74,-.41],[0,1.103,-.478]]])rideTube(bike,a,b,.023,red)
 vehiclePart(bike,cylinder,dark,-.17,1.125,-.45,.039,.038,.039)
 vehiclePart(bike,ball,silver,-.17,1.15,-.45,.045,.033,.045)
 vehiclePart(bike,ball,dark,0,.829,.135,.123,.043,.17)
 vehiclePart(car,cube,blue,0,.509,0,1.435,.423,3.18)
 vehiclePart(car,cube,dark,0,.338,0,1.45,.094,3.225)
 vehiclePart(car,cube,blue,0,1.25,0,1.21,.076,1.24)
 vehiclePart(car,cube,dark,0,.49,-1.607,.61,.156,.03)
 vehiclePart(car,cube,dark,0,.764,-.686,1.37,.159,.37)
 steeringWheel.position.set(-.27,.853,-.49);car.add(steeringWheel)
 vehiclePart(steeringWheel,new T.TorusGeometry(.168,.018,10,36),dark,0,0,0,1,1,1)
 vehiclePart(steeringWheel,ball,0x344554,0,0,0,.068,.06,.034)
 for(let a of [0,pi,pi*1.5])rideTube(steeringWheel,[0,0,0],[.16*cos(a),.16*sin(a),0],.015,silver)
 for(let s of [-1,1]){
  rideTube(cockpit,[s*.23,1.025,-.08],[s*.27,1.095,-.406],.056,0x174578)
  rideTube(cockpit,[s*.27,1.094,-.36],[s*.27,1.099,-.398],.057,0xf3f4ea)
  vehiclePart(cockpit,ball,0xe8af85,s*.27,1.123,-.441,.059,.051,.068)
 }
}
function ringBell(){
 if(!riding||rideType!==1||muted)return
 unlockCampusAudio()
 if(!aud)return
 const now=aud.currentTime+.015
 for(const delay of [0,.128])for(const [f,a] of [[1096,.096],[1648,.042],[2754,.023],[3330,.017]]){
  const osc=aud.createOscillator(),g=aud.createGain(),t=now+delay
  osc.frequency.value=f*(delay?1.024:1)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(a,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.94)
  osc.connect(g).connect(master);osc.start(t);osc.stop(t+.95)
 }
}
$('bell').onclick=e=>{e.currentTarget.blur();ringBell()}
function chooseVehicle(){
 if(window.rideSeat?.active||riding||inside||flying||!mode)return
 rideType=(rideType+1)%3
 $('vehicle').textContent=rideNames[rideType]+' · V'
 actions();dirty=true
}
$('vehicle').onclick=e=>{e.currentTarget.blur();chooseVehicle()}
function setParkedModel(b){
 if((b.userData.type||0)===rideType)return
 b.clear()
 for(const child of vehicleModels[rideType].children)b.add(child.clone())
 b.userData.type=rideType
}
let driveAudio
function updateDriveAudio(){
 if(!aud||!master)return
 if(!driveAudio){
  if(!riding)return
  function channel(freq,shape){
   const src=shape?aud.createOscillator():aud.createBufferSource(),gain=aud.createGain()
   gain.gain.value=0;gain.connect(master)
   if(shape){src.type=shape;src.connect(gain)}
   else{
    src.buffer=buffer;src.loop=true
    const f=aud.createBiquadFilter();f.type='bandpass';f.frequency.value=freq
    src.connect(f).connect(gain)
   }
   src.start();return {src,gain:gain.gain}
  }
  driveAudio=[channel(510),channel(3100),channel(0,'sine'),channel(0,'triangle'),channel(0,'sine')]
 }
 const t=aud.currentTime,r=riding?abs(speed)/rideMax[rideType]:0
 const car=riding&&rideType===2,cycle=riding&&rideType===1
 const levels=[r*(snowy?.175:.116),cycle?r*(.038+.028*cos(wheelSets[1][0].rotation.x*18)):0,
  riding&&rideType===0?.038*r:0,car?.048+.048*r:0,car?.039+.025*r:0]
 driveAudio.forEach(({src,gain},i)=>{
  gain.setTargetAtTime(levels[i],t,.052)
  if(i>=2)src.frequency.setTargetAtTime(i===2?147+441*r:(54+82*r)*(i===4?2:1),t,.08)
 })
}


const fleet=racks.map(([x,z,a])=>{
 const bike=scooter.clone()
 bike.visible=true;bike.position.set(x,.036,z);bike.rotation.set(0,a,0,'YXZ')
 land.add(bike);return bike
})
let currentBike=null
function bikeHit(x,z,skip=null){
 for(const b of fleet){
  if(b===skip||!b.visible)continue
  let dx=x-b.position.x,dz=z-b.position.z
  const car=b.userData.type===2
  let a=b.rotation.y
  if(abs(dx*cos(a)-dz*sin(a))<(car?1.07:.51)&&abs(dx*sin(a)+dz*cos(a))<(car?1.89:1.07))return true
 }
 return false
}
// The same physical vehicle is recalled throughout the session.
let personal=null
function accessible(b,x,z){
 const p=actor.position
 for(let k=1;k<10;k++){
  const u=p.x+(x-p.x)*k/10,v=p.z+(z-p.z)*k/10
  if(hit(u,v,false,null,b)||abs(walkY(u,v)-p.y)>.25)return false
 }
 return true
}
function nearby(){
 if(!personal||!personal.visible||(personal.userData.type||0)!==rideType)return false
 const q=personal.position
 return q.distanceTo(actor.position)<1.83&&accessible(personal,q.x,q.z)
}
function summon(){
 const b=personal||fleet[0],p=actor.position
 const original=b.position.clone(),rot=b.rotation.clone();b.visible=false
 for(let r of [1.16,.86,1.54])for(let k of [0,8,1,7,-1,9,2,6,-2,10,3,5,-3,11,4,12]){
  const a=yaw+k*pi/8,x=p.x+r*cos(a),z=p.z-r*sin(a)
  if(!accessible(b,x,z)||abs(walkY(x,z)-p.y)>.25)continue
  for(let h of [yaw,a,a+pi/2]){
   if(!rideClear(x,z,h))continue
   const y=t=>walkY(x+t*sin(h),z+t*cos(h))
   b.position.set(x,y(0),z);b.rotation.set(Math.atan2(y(-.568)-y(.568),1.136),h,0,'YXZ')
   if(bikeOverlapsPlayer(b))continue
   setParkedModel(b);personal=b;b.visible=true;dirty=true;actions();return
  }
 }
 b.position.copy(original);b.rotation.copy(rot);b.visible=true;$('help').textContent='身旁空间不足，请走到空地再按 E'
 function bikeOverlapsPlayer(b){
  let a=b.rotation.y,dx=p.x-b.position.x,dz=p.z-b.position.z
  return abs(dx*cos(a)-dz*sin(a))<.56&&abs(dx*sin(a)+dz*cos(a))<1.1
 }
}
function rideClear(x,z,a){
 for(let r of (rideType===2?[-1.38,-.7,0,.7,1.38]:[-.52,0,.52]))for(let side of (rideType===2?[-.53,0,.53]:[0])){
  let u=x+r*sin(a)+side*cos(a),v=z+r*cos(a)-side*sin(a)
  if(hit(u,v)||abs(walkY(x,z)-walkY(u,v))>.27)return false
 }
 return true
}

function park(step){
 if(!currentBike)return
 const p=actor.position,b=currentBike
 b.position.copy(p);b.rotation.copy(actor.rotation);b.visible=true
 if(step){
  let free=false
  for(let r of [.83,1.19,1.51])for(let k=0;k<16&&!free;k++){
   let a=yaw+pi*k/8,x=p.x+r*cos(a),z=p.z-r*sin(a)
   if(!hit(x,z)&&abs(walkY(x,z)-p.y)<.25){
    p.set(x,walkY(x,z),z);free=true
   }
  }
  if(!free){b.visible=false;speed=0;return}
 }
 currentBike=null;vehicleModels[rideType].visible=riding=false;speed=0;actor.rotation.x=0
}
function resetMotion(){vault=null;basketball.stop();park(false);if(window.heliReset)heliReset();air=vy=speed=0}
function nearClassPc(){
 if(!inside||!mode||roomName!=='教室'||window.__isClassPcOpen?.())return false
 // Distance to the nearest point on the 2.27-wide screen, in player metres.
 const {x,z}=actor.position
 return z>=-4.606&&Math.hypot(max(0,abs(x)-1.135),z+4.606)<=humanScale
}
function actions(){
 $('bell').hidden=!(riding&&rideType===1)
 $('vehicle').hidden=inside||!mode||flying||riding
 $('actions').hidden=!mode;$('ride').hidden=inside||!mode||flying;$('jump').hidden=riding||flying
 $('ride').textContent=riding?'下车 · E':nearby()?'上车 · E':'召车 · E'
 const hb=$('heliBtn'),bb=$('boomBtn'),pb=$('pcBtn')
 if(hb){hb.hidden=inside||!mode;hb.textContent=flying?'降落 · F':(typeof heliNear==='function'&&heliNear())?'登机 · F':'直升机 · F'}
 if(bb){bb.hidden=inside||!mode||!(flying||(typeof heliOut!=='undefined'&&heliOut))}
 if(pb){pb.hidden=!mode||!nearClassPc()}
 if(mode)$('help').textContent=flying?'W/S 前后飞行　·　A/D 转向　·　空格上升 / Shift 下降　·　F 降落'+('　·　G 引爆跳机'):riding?(rideType===1?'Q 响铃　·　':'')+'W 前进　·　S 刹车 / 倒车　·　A D 转向　·　E 下车　·　F 直升机':'WASD 移动　·　P 切换步速　·　空格跳跃'+(inside?(nearClassPc()?'　·　R 使用多媒体':'')+(abs(actor.position.x)<10?'　·　O 开关门':''):'　·　V 切换车型　·　E 上下车　·　F 直升机')+'　·　M 地图'
}
if($('pcBtn'))$('pcBtn').onclick=e=>{e.currentTarget.blur();if(nearClassPc()&&window.__openClassPc)window.__openClassPc()}
function mount(){
 if(window.rideSeat?.active)return window.rideSeat.exit()
 if(proneTime>0)return
 if(vault||inside||flying||air||vy||basketball.busy)return
 if(!mode)switchMode(1)
 if(riding)park(true)
 else{
  if(!nearby()){summon();return}
  const b=personal
  b.visible=false
  const {x,z}=b.position
  if(!rideClear(x,z,b.rotation.y)){b.visible=true;return}
  currentBike=b;actor.position.copy(b.position);actor.rotation.copy(b.rotation)
  yaw=b.rotation.y;pitch=.235;riding=vehicleModels[rideType].visible=true
 }
 stop();actions();dirty=true
}
let vault=null
function startVault(){
 if(inside||!mode)return false
 const p=actor.position
 for(const {x,z,dx,dz,n} of climbRails){
  const along=((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz)
  if(along<.16||along>n-.16)continue
  const edge=V(x+along*dx,4.02,z+along*dz)
  const dir=V(edge.x-p.x,0,edge.z-p.z),gap=dir.length()
  if(gap>1.35||gap<.1)continue
  dir.normalize()
  if(-dir.x*sin(yaw)-dir.z*cos(yaw)<.48)continue
  const end=edge.clone()
  const reach=[1.12,.84,.58,1.42].find(r=>{
   end.copy(edge).addScaledVector(dir,r)
   return !hit(end.x,end.z)
  })
  if(!reach)continue
  end.y=walkY(end.x,end.z)
  vault={from:p.clone(),edge,dir,end,reach,t:0}
  actor.rotation.y=atan2(-dir.x,-dir.z)
  moving=0;dirty=true
  return true
 }
 return false
}
function vaultEase(a,b,t){
 const f=clamp((t-a)/(b-a),0,1)
 return f*f*(3-2*f)
}
function advanceVault(dt){
 const {edge,dir,end,from}=vault
 const p=actor.position,t=vault.t=min(1,vault.t+dt/3.4)
 const lift=vaultEase(.05,.21,t),over=vaultEase(.59,.81,t)
 const pull=[.2,.31,.42,.53].reduce((v,a)=>v+.25*vaultEase(a,a+.095,t),0)
 p.copy(from).lerp(edge, lift).addScaledVector(dir,-.39*lift+(.39+vault.reach)*over)
 const drop=clamp((t-.74)/.215,0,1)
 p.y=from.y+(1.05-from.y)*lift+2.27*pull+.94*vaultEase(.56,.705,t)-(4.26-end.y)*drop*drop
 dirty=true
 if(t>=1){p.copy(end);vault=null;stepSound(0,true)}
}
function jump(){
 if(window.rideSeat?.active)return
 if(proneTime>0)return
 if(vault)return
 unlockCampusAudio()
 if(flying||basketball.busy||window.__classroomActivities?.busy)return
 if(!mode)switchMode(1)
 if(!riding&&!air&&!vy){if(startVault())return;const {x,z}=actor.position
 const pool=!inside&&((abs(x)<6.85&&plazaPools.some(c=>abs(z-c)<13))||max(abs(x-pondX),abs(z-pondZ))<7.9)
 vy=pool?7.6:4.55;dirty=true}
}
$('jump').onclick=e=>{e.currentTarget.blur();jump()}
$('ride').onclick=e=>{e.currentTarget.blur();mount()}
function drive(dt,dx,dz){
 let steer=clamp(dx+(keys.ArrowRight||0)-(keys.ArrowLeft||0),-1,1)
 steeringWheel.rotation.z+=(-steer*.94-steeringWheel.rotation.z)*min(1,dt*10)
 const a=yaw-steer*dt*(2.15-.041*abs(speed)),p=actor.position
 if(rideClear(p.x,p.z,a))yaw=a
 actor.rotation.y=yaw
 let throttle=clamp(-dz,-1,1),goal=throttle*(throttle>0?rideMax[rideType]:rideType===1?1.4:3)
 let dv=dt*(speed*throttle<0?42:throttle>0?rideAccel[rideType]:throttle<0?6:rideType===2?20:6)
 speed+=clamp(goal-speed,-dv,dv)
 const n=Math.ceil(abs(speed*dt)/.09)
 for(let i=0;i<n;i++){
  let ds=speed*dt/n,x=p.x-ds*sin(yaw),z=p.z-ds*cos(yaw)
  if(!rideClear(x,z,yaw)||abs(walkY(x,z)-p.y)>.27){speed=0;break}
  p.set(x,walkY(x,z),z);for(let wheel of wheelSets[rideType])wheel.rotation.x-=ds/[.266,.315,.311][rideType]
 }
 if(!inside&&p.distanceTo(sun.target.position)>34)light()
 const wheelY=r=>walkY(p.x+r*sin(yaw),p.z+r*cos(yaw))
 actor.rotation.order='YXZ'
 actor.rotation.x=Math.atan2(wheelY(-.568)-wheelY(.568),1.136)
 if(n||steer)dirty=true
}
const buttons=['航拍','第三人称','第一人称'].map((v,i)=>{let b=document.createElement('button');b.innerHTML=ico(paths[i])+' '+v;b.onclick=()=>{b.blur();switchMode(i)};$('modes').append(b);return b})
function aerialAllowed(){return window.__campusAerialAllowed !== false}
const aerialNavButtons=[['overview','全校鸟瞰（F）'],['north','北区鸟瞰（N）'],['home','回到校门（H）']];
window.__campusApplyAerialAccess=function(flag){
 let ok=flag===undefined?aerialAllowed():flag===true;
 for(const [id,orig] of aerialNavButtons){const el=$(id);if(!el)continue;el.disabled=!ok;if(ok){el.title=orig;}else el.title='航拍视角暂未开放 · 管理员后台可开启';}
 if(buttons[0]){buttons[0].disabled=!ok;buttons[0].title=ok?'航拍视角 · 自由环绕校园':'航拍视角暂未开放 · 管理员后台可开启';}
 if(!ok&&mode===0&&!touring&&typeof rtState!=='undefined'&&rtState.started){
  switchMode(1);
  if(typeof rtToast==='function')rtToast('管理员已关闭航拍视角，已切回第三人称');
 }
};
let timePhase=1 // 0:清晨 1:晴午 2:晚霞 3:夜景
const timeLabels=['清晨','晴午','晚霞','夜景']
function light(){
 let ph=inside?1:timePhase
 let isDawn=ph===0,isDusk=ph===2,isNight=ph===3
 dusk.value=isDusk?1:isDawn?.55:0
 uNight.value=isNight?1:0
 brickWalk.emissiveIntensity=isNight?.04:isDusk||isDawn?.35:1
 const sunVec=isNight?V(-240,180,190):isDusk?V(-360,92,212):isDawn?V(320,120,180):V(-325,401,212)
 uSunDir.value.copy(sunVec).normalize()
 sun.color.set(isNight?0x7aa2ff:isDusk?0xff9d52:isDawn?0xffd2a1:0xfff1dc)
 sun.intensity=inside?.96:isNight?.55:isDusk?2.1:isDawn?1.85:2.35
 hem.color.set(isNight?0x2b3e6e:isDusk?0xb4b2ff:isDawn?0xffe4c8:0xe3efff)
 hem.groundColor.set(isNight?0x161d2b:isDusk?0x5c463d:0xdec6b1)
 hem.intensity=inside?2.67:isNight?.88:isDusk?1.77:isDawn?1.94:2.38
 render.toneMappingExposure=inside?1.02:isNight?.88:isDusk?1.08:1.10
 scene.fog=new T.FogExp2(isNight?0x0d1526:isDusk?0xe5a28c:isDawn?0xf0d6be:0xdee8ec,inside?.013:isNight?.0028:.0021)
 let r=mode===0?334:flying?145:72,p=mode===0?V(-60,0,-215):actor.position
 sun.target.position.copy(p);sun.position.copy(p).add(sunVec)
 Object.assign(sun.shadow.camera,{left:-r*siteScale,right:r*siteScale,top:r*siteScale,bottom:-r*siteScale,near:1,far:1150*siteScale});sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=mode===0?.13:.037;render.shadowMap.needsUpdate=true;dirty=true
 if(!window.__rtActive){$('time').style.display=inside?'none':'inline-flex';$('time').innerHTML=ico(paths[isNight||isDusk?6:5])+'<span>'+timeLabels[ph]+'</span>'}}
$('time').onclick=()=>{if(inside)return;timePhase=(timePhase+1)%4;light()}
const paces=[['正常',1,1],['漫步',.66,.81],['慢步',.4,.63]]
let pace=0,lookX=0,lookY=0
const paceButton=document.createElement('button')
paceButton.id='pace';paceButton.title='P 切换步速 · 正常 / 漫步 / 慢步'
$('modes').append(paceButton)
function setPace(i){
 pace=i%paces.length
 paceButton.textContent='P · 步速 '+paces[pace][0]
 paceButton.setAttribute('aria-label','当前步速'+paces[pace][0]+'，点击切换')
}
setPace(0)
paceButton.onclick=()=>{setPace(pace+1);paceButton.blur()}
function easeLook(dt){
 const fraction=1-Math.exp(-dt/.048)
 const dx=lookX*fraction,dy=lookY*fraction
 yaw+=dx/cam.zoom;pitch=clamp(pitch+dy/cam.zoom,-1.14,1.22)
 lookX-=dx;lookY-=dy
 if(Math.abs(lookX)<.00001)lookX=0
 if(Math.abs(lookY)<.00001||pitch===1.22||pitch===-1.14)lookY=0
}
function switchMode(i,reset=true,force=false){
 if(i===0&&!force&&!aerialAllowed()){
  if(typeof rtToast==='function')rtToast('航拍视角暂未开放 · 管理员后台可开启');
  return false;
 }
 lookX=lookY=0
 if(!i)resetMotion()
 if(i===0&&inside){inside=false;room.visible=false;land.visible=world.visible=true;actor.position.set(-12,.09,-19);yaw=0}
 if(reset&&mode!==i){if(i===0){target.set(actor.position.x,3,actor.position.z);pitch=.58;dist=100}
 else if(!mode&&abs(target.x)<.1&&target.z===-54){actor.position.set(0,.1,14);pitch=-.05;yaw=0}else if(!mode){let x=target.x+sin(yaw)*12,z=target.z+cos(yaw)*12;for(let r=12;r<115;r+=1.6){x=target.x+sin(yaw)*r;z=target.z+cos(yaw)*r;if(!hit(x,z))break}if(hit(x,z)){x=9;z=-45}actor.position.set(x,walkY(x,z),z);pitch=.13}}
 mode=i;if(!i&&document.pointerLockElement)document.exitPointerLock?.();if(i===2&&riding)pitch=.235;if(i===2&&flying)pitch=.16;actor.visible=mode===1;buttons.forEach((b,j)=>b.classList.toggle('selected',i===j))
 $('help').textContent=!i?'拖动环绕　·　滚轮缩放　·　右键或 WASD 平移　·　M 地图　·　T 昼夜':'点击画面锁定视角（ESC 退出）　·　WASD 移动　·　P 切换步速　·　Shift 奔跑　·　空格跳跃　·　V 切换车型　·　E 上下车　·　T 昼夜'
 actions();dirty=true;light();return true}
function go(i){
 if(window.__closeClassPc&&window.__isClassPcOpen&&window.__isClassPcOpen())window.__closeClassPc()
 resetMotion()
 dormReturn=null
 stop()
 let [name,x,z,a,tilt]=spots[i];inside=i>=outdoor.length;roomName=inside?name:''
 land.visible=world.visible=!inside;room.visible=inside
 ;[x,z]=safePoint(x,z)
 actor.position.set(x,walkY(x,z),z);actor.rotation.y=yaw=a;pitch=tilt
 window.__classroomActivities?.reset()
 window.__campusCharacterActions?.reset()
 moving=steps=0;switchMode(inside||[13,14,15,17,18,19,20,25,30,34,36,37,38,39].includes(i)?2:1,false);$('dlg').close()
}


function home(force){if(window.__closeClassPc&&window.__isClassPcOpen&&window.__isClassPcOpen())window.__closeClassPc();if(!force&&!aerialAllowed()){if(typeof rtToast==='function')rtToast('航拍视角暂未开放 · 管理员后台可开启');return false}resetMotion();dormReturn=null;inside=room.visible=false;land.visible=world.visible=true;target.set(0,5.4,-54);actor.position.set(0,.1,14);yaw=0;pitch=.214;dist=innerWidth<innerHeight?123:107;switchMode(0,false,true);return true}
$('home').onclick=()=>home()
// 分块碰撞，水平面用圆与朝向盒相交。显式墙、自动道具和室内各自判定。
const buckets=new Map()
function cellKey(x,z){return Math.floor(x/8)*1024+Math.floor(z/8)}
function registerObstacle(o){
 let a=abs(o.c)*o.w+abs(o.s)*o.d+.66,b=abs(o.s)*o.w+abs(o.c)*o.d+.66
 for(let i=Math.floor((o.x-a)/8);i<=Math.floor((o.x+a)/8);i++)
 for(let j=Math.floor((o.z-b)/8);j<=Math.floor((o.z+b)/8);j++){
 let k=1024*i+j;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(o)
 }}
blocks.forEach(registerObstacle)
for(let {area,base,g,m,inst} of batches.values()){
 if(area==="棚内车辆"||base!==land||g===plane||area.startsWith('田径场')||m===ao||m===leafMat||g===roofPanel)continue
 if(g!==cube&&g!==cylinder&&g!==ball&&g!==trunk&&!g.userData.holly)continue
 for(let [mat] of inst){
 if(teachingFloorMeshes.has(mat))continue
 let e=mat.elements,x=e[12],y=e[13],z=e[14],sphere=g===ball
 let half=sphere?1:.5,hh=(abs(e[1])+abs(e[5])+abs(e[9]))*half
 const teaching=area.startsWith(teachingPrefix)||area.startsWith(teachingExterior)
 if(area.startsWith(teachingExterior)&&y+hh<.54)continue
 const vestibule=area==='允升堂餐厅'&&x>76.6&&x<82.2&&z>=-238.6&&z<=-227
 const level=teaching||vestibule?0:walkY(x,z)
 if(!teaching&&!vestibule&&(y+hh<level+.23||y-hh>level+1.79*humanScale))continue
 if((teaching||vestibule)&&y+hh<.02)continue
 if(area==='篮球场 · 西侧台阶')continue
 if(area.endsWith('公寓门厅')&&y+hh<.5)continue
  if(area==='知辛阁 · 旧食堂'&&abs(z+318)<dining.half&&x>dining.foot&&x<92.85&&y+hh<=dining.height+.04)continue
 if(area==='小绵山 · 石径'||(area==='小绵山 · 亭子'&&y+hh<=level+.34))continue
 let w=Math.hypot(e[0],e[2]),d=Math.hypot(e[8],e[10])
 if((w<.025||d<.025)&&m!==teachingGlass)continue
 const f=(g===cube||g.userData.holly) ? .5 : 1
 if(g!==cube&&abs(e[5])<Math.hypot(e[4],e[6]))continue
 let o={x,z,w:w*f,d:d*f,c:e[0]/w,s:-e[2]/w,top:y+hh,bottom:y-hh,round:g!==cube&&!g.userData.holly,teaching,vestibule}
 if(teachingFurniture.has(mat))o.furniture=teachingFurniture.get(mat)
 if(half===1&&o.w>2.5)continue
 registerObstacle(o)
 }
}
// Use the actual seat mesh in the current spatial cell, including its storey.
function teachingSeat(x,z,reference){
 const cell=buckets.get(cellKey(x,z))
 if(cell)for(const o of cell){
  if(o.furniture!=='seat'||abs(reference-o.top)>.5)continue
  if(max(0,abs(x-o.x)-o.w)**2+max(0,abs(z-o.z)-o.d)**2<stoolPad**2)return o
 }
}
function walkY(x,z,reference=actor.position.y){
 if(inside){
  const seat=stoolAt(x,z,stoolPad)
  return seat&&!seat.occupied?stoolTop:classroomFloor(x,z)
 }
 const teachingY=teachingWalkHeight(x,z,reference)
 if(teachingY!==null)return teachingSeat(x,z,teachingY)?.top??teachingY
 // Feet rest on the submerged floor, keeping the coping jumpable in both directions.
 if(abs(x)<=5.65)for(const centre of plazaPools){
  const dz=abs(z-centre)
  if(dz>12.5)continue
  if(abs(x)<2.75&&dz<8.55)return .512
  if(abs(x)<=3.03&&dz<=8.84)return .728
  if(abs(abs(x)-4.65)<=.6&&dz<=11.5)return 1.012
  if(abs(x)<=4.8&&abs(dz-11)<=.5)return 1.002
  return abs(x)<=5.4&&dz<=12.3?.412:.342
 }
 const pondEdge=max(abs(x-pondX),abs(z-pondZ))
 if(pondEdge<=6.58)return pondEdge>=6.08?.398:.04
 const sports=sportsStepY(x,z)
 if(sports!==null)return sports
 const west=westSteps.edge-x
 if(west>=0&&west<westSteps.tread*westSteps.count){
  const tier=Math.floor(west/westSteps.tread)
  for(const [start,end] of westSteps.runs)if(z>=start+tier*.4&&z<=end-tier*.4)return .062+(tier+1)*westSteps.rise
 }
 const stair=statueFront-z
 if(abs(x)<5.9&&stair>=0&&stair<5.6)return .012+.095*min(11,1+Math.floor(stair/.295))
 if(x>72.41&&x<76.56&&z>=-255.5&&z<-238.3){
  const u=z+255.5,k=u>=9.5?1:0
  return .057+1.8665*(k+min(14,1+Math.floor((u-k*9.5)*2))/14)
 }
 if(x>72.41&&x<81.7&&z>=-238.3&&z<-227.3){
  // The upper stair landing spans a walk-through vestibule.
  if(x>77&&x<81.11&&reference<3.3)return .061
  return 3.79
 }
 if(abs(z+378.5)<2.7){const d=x<0?-116-x:x-42;if(d>=0&&d<2.24)return d<1.48?.36:d<1.86?.24:.12}
 if(x>=-38.32&&x<=-20.68)for(let center of [-43,-92,-141]){
  const v=z-center
  if(x< -36.25)continue
  const r=porchRamp
  if(v>16.66&&v<=18.96&&x>=-23.3&&x<=-20.68)return .083
  if(x>r.top&&x<=r.toe&&v>=9.42&&v<=sideStairs.split)return porchRampHeight(x)+.005
  if(x>=-27.065&&v>sideStairs.split&&v<=12){
   if(v>=sideStairs.front||x>=sideStairs.east)return .083
   const t=(x-sideStairs.start)/r.step
   return t<1?.499:t<2?.344:.189
  }
  if(x>=-36.65&&x<=-20.85&&v>=12&&v<=16.66&&(x> -27.06||v>13.42))return .083
  if(v>=8.88&&v<=8.94&&x<=-24.25)return .499
  if(x<=-24.25&&v>=8.9-doorInset&&v<=13.42)return v<12.51?.499:v<12.965?.344:.189
 }
 if(isFieldGround(x,z)){
 for(const surface of sportsFloors){
  const h=surface(x,z)
  if(h!=null)return h
 }
 const dx=fx-46.62-x,side=abs(z-fz)
 if(side<=9.2&&dx>=0&&dx<4.79)return fieldBed+.044+stageRise
 if(abs(side-8.27)<.79&&dx<0&&dx>=-1.1)return fieldBed+.044+stageRise*(stageSteps-Math.ceil(-dx/stageTread))/stageSteps
 if(x<=fx-36.06&&x>=fx-46.7&&z>=fz+sprintStart-4&&z<=fz-42.18)return fieldBed+.072
 let r=Math.hypot(x-fx,max(0,abs(z-fz)-42.18))
 return fieldLevel(x,z)+(r<=36.5?.073:r<46.7?.065:.044)
 }
 if(abs(x-diningFlight.x)<diningFlight.width/2&&abs(z+318)>=dining.half&&abs(z+318)<diningFlight.end){
  const {start,end,steps,rise}=diningFlight
  const f=clamp((abs(z+318)-start)/(end-start),0,1)
  return dining.height+.012+Math.ceil(f*steps)*rise/steps
 }
 if(abs(abs(z+318)-18.6)<9.5&&x>=77.265&&x<=88)return .146+.137*min(6,Math.floor((x-77.265)/.42))
 if(abs(x)<=5.95&&abs(z-heartZ)<=6.5)return heartTerraceY(x,z-heartZ)
 const dist=Math.hypot((x-lectureX)*lectureRadius/lectureDepth,z+116.5)
 if(dist<lectureRadius+.95)return dist<lectureRadius+.5?.404:.284
 if(z< -155&&z> -255&&abs(x)<56)for(const {local,bay} of wingDoors){
  const [radius,d]=local(x,z)
  if(d>=1.4&&d<=3.95&&abs(radius-bay)<=2.425)return d<3.49?.324:.168
 }
 const r=(x-arcCenter)*sin(.59)-(z-tz)*cos(.59)
 if(r>=55.8&&r<=57.5&&abs((x-arcCenter)*cos(.59)+(z-tz)*sin(.59))<6.5)return .124+.12*min(3,Math.floor((57.5-r)/.2))
 if(abs(z+318)<dining.half&&x>=dining.foot&&x<92.85){
  const k=min(dining.count,1+Math.floor((x-dining.foot)/dining.tread))
  return .012+k*dining.height/dining.count
 }
 if(abs(x-garageX)<garageHalf&&((z<=-19&&z>=-54)||(z>=-168&&z<=-133)))return garageLevel(x,z)+.036
 if(abs(x-underpassX)<underpassHalf&&z<=underpassZ0&&z>=underpassZ1)return underpassLevel(x,z)+.036
 if(x>=-118&&x<=55&&z>=-330&&z<=-270)return max(.043,pavilionStepY(x,z)+.004)
 if(onRoad(x,z))return .111
 if(Math.hypot(x-cx,z-cz)<23)return .085
 if(abs(x)<23&&z>-175&&z<0)return .052
 if(x>-268&&x<-140&&z>=-179&&z<-17)return .061
 return .036
}
function hit(x,z,camera=false,eyeY=null,skip=null,floorY=null){
 if(inside)return interiorHit(x,z,camera,eyeY,actor.position.y+air*humanScale)
 if(!camera&&bikeHit(x,z,skip))return true
 if(x< -280||x>(abs(z+277)<6?146:abs(z+269)<16?140.5:136.4)||z< -433||z>27)return true
 if(window.campusDamageAt?.(x,eyeY??walkY(x,z)+1,z))return false
 for(const door of lobbyDoors){
  if(abs(z-door.z)<.29&&abs(x-door.x)<door.hinge+.035&&abs(x-door.x)+.2>door.hinge*(1-cos(door.open*pi/2))&&(eyeY??floorY??actor.position.y)<2.9)return true
 }
 const list=buckets.get(cellKey(x,z));if(!list)return false
 const bodyRadius=(camera?.19:.36)*(riding?1:humanScale)
 for(let o of list){
 const rad=!camera&&o.furniture&&!riding?(o.furniture==='desk'?.134:stoolPad):bodyRadius

 if((o.teaching||o.vestibule)&&!camera){
  const foot=floorY??walkY(x,z)
  if(o.top<=foot+.105||o.bottom>=foot+1.24*humanScale)continue
 }
 if(camera&&eyeY!=null&&o.top!=null&&(eyeY>o.top+.16||eyeY<o.bottom-.16))continue
 let dx=x-o.x,dz=z-o.z,u=abs(dx*o.c-dz*o.s),v=abs(dx*o.s+dz*o.c)
 if(u>o.w+rad||v>o.d+rad)continue
 if(o.round){if((u/(o.w+rad))**2+(v/(o.d+rad))**2<1)return true}
 else if(max(0,u-o.w)**2+max(0,v-o.d)**2<rad*rad)return true
 }
 return false
}
function safePoint(x,z){
 if(!hit(x,z))return [x,z]
 for(let i=1;i<95;i++)for(let j=0;j<24;j++){
 let a=j*tau/24,X=x+i*.26*cos(a),Z=z+i*.26*sin(a)
 if(!hit(X,Z))return [X,Z]
 }
 return inside?[1.36,4.68+extra647]:[0,14]
}
let dormReturn=null
function move(dx,dz){
 let x=dx*cos(yaw)+dz*sin(yaw),z=dz*cos(yaw)-dx*sin(yaw)
 if(!mode){target.x=clamp(target.x+x,-280,146);target.z=clamp(target.z+z,-433,19)}
 else{
 let p=actor.position,ox=p.x,oz=p.z,n=max(1,Math.ceil(Math.hypot(x,z)/.105))
 function tryAdvance(a,b){
 const y=walkY(a,b,p.y),rise=y-p.y
 // Keep feet on the active flight at the open side of a stairwell.
 if(rise<-.33&&p.y>1.5&&!teachingSeat(p.x,p.z,p.y)&&underTeachingRoof(p.x,p.z)&&underTeachingRoof(a,b))return
 if(hit(a,b,false,null,null,y))return
 if(riding?abs(rise)>.28:rise>max(.325,air*humanScale+.018))return
 // Preserve absolute foot height when jumping onto a ledge or leaving it.
 if(!riding&&(air>0||rise<-.325)){
  air=max(0,air-rise/humanScale)
  if(!air&&vy<0){if(vy< -1.4)stepSound(0,true);vy=0}
 }
 p.set(a,y,b)
 }
 for(let i=0;i<n;i++){tryAdvance(p.x+x/n,p.z);tryAdvance(p.x,p.z+z/n)}
 if(!inside){
  for(let side of [-1,1])for(let doorZ of [-378.5]){
   let wall=side>0?42:-116
   if(abs(p.z-doorZ)<.92&&(p.x-wall)*side>.25&&(p.x-wall)*side<1.26&&x*side<0){
    go(outdoor.length+2);dormReturn=[wall+side*3,doorZ,-side*pi/2];return true
   }
  }
 }else if(dormReturn&&p.x>15&&abs(p.x-28)<1.18&&p.z>3.77&&z>0){
  let [xx,zz,a]=dormReturn;dormReturn=null;home(true);p.set(xx,walkY(xx,zz),zz);yaw=a;pitch=0;switchMode(2,false);return true
 }
 if(!inside&&p.distanceTo(sun.target.position)>34)light()
 if(mode!==2){let a=atan2(-x,-z)-actor.rotation.y;actor.rotation.y+=atan2(sin(a),cos(a))*.34}
 if(Math.hypot(p.x-ox,p.z-oz)<.00001){dirty=true;return false}
 }
 dirty=true;return true
}


let pointers=new Map(),gap=0,lockAt=0,lastMoveAt=0,moveAvg=0
function requestLockSafe(el){
 if(!el?.requestPointerLock)return
 try{
  const p=el.requestPointerLock({unadjustedMovement:true})
  if(p&&p.catch)p.catch(()=>{try{const q=el.requestPointerLock();if(q&&q.catch)q.catch(()=>{})}catch{}})
 }catch{
  try{const q=el.requestPointerLock();if(q&&q.catch)q.catch(()=>{})}catch{}
 }
}
document.addEventListener('pointerlockchange',()=>{
 pointers.clear();gap=0;lookX=lookY=0;moveAvg=0;lastMoveAt=0
 const locked=document.pointerLockElement===screen3
 if(locked)lockAt=performance.now()
 document.body.classList.toggle('locked',locked)
})
document.addEventListener('mousemove',e=>{
 if(document.pointerLockElement!==screen3||!mode)return
 const now=performance.now()
 if(now-lockAt<60)return
 let dx=e.movementX||0,dy=e.movementY||0
 const mag=Math.hypot(dx,dy)
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>220||Math.abs(dy)>220||mag>260)return
 if(now-lastMoveAt<50&&mag>120&&moveAvg<22)return
 moveAvg=now-lastMoveAt>80?Math.min(80,mag):moveAvg*.7+Math.min(80,mag)*.3
 lastMoveAt=now
 if(mode===2&&!riding&&!flying){lookX-=dx*.0028;lookY+=dy*.0024;return}
 if(!riding||rideClear(actor.position.x,actor.position.z,yaw-dx*.0028))yaw-=dx*.0028
 pitch=clamp(pitch+dy*.0024,-1.14,1.22);dirty=true
})
function capture(el,e){
 if(document.pointerLockElement||!el.isConnected)return false
 try{el.setPointerCapture(e.pointerId);return true}catch{return false}
}
screen3.onclick=e=>{
 if(window.__classroomActivities?.click(e))return
 if(mode&&e.button===0&&e.pointerType!=='touch'&&!document.pointerLockElement){
  requestLockSafe(screen3)
 }
}
let downX=0,downY=0
const pitchGateBox=new T.Box3(V(-241.2,0,-22.8).multiplyScalar(siteScale),V(-238.2,2.3,-19.8).multiplyScalar(siteScale))
const gateRay=new T.Raycaster()
screen3.onpointerdown=e=>{
 if(document.pointerLockElement)return
 if(mode&&e.pointerType==='touch'&&joyPointer===null&&joy.getClientRects().length&&
    e.clientX<innerWidth*.44&&e.clientY>innerHeight*.42&&e.clientY<innerHeight*.96){
  beginJoy(e,true);return
 }
 downX=e.clientX;downY=e.clientY
 capture(screen3,e);pointers.set(e.pointerId,e);gap=0
}
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{
 if(type==='pointerup'&&e.target===screen3&&!inside&&!document.pointerLockElement&&Math.hypot(e.clientX-downX,e.clientY-downY)<6){
  const r=screen3.getBoundingClientRect()
  gateRay.setFromCamera({x:((e.clientX-r.left)/r.width)*2-1,y:-((e.clientY-r.top)/r.height)*2+1},cam)
  if(gateRay.ray.intersectsBox(pitchGateBox)){pitchDoorManual=pitchDoorManual?0:1;dirty=true}
 }
 pointers.delete(e.pointerId)
})
window.addEventListener('blur',()=>pointers.clear())
screen3.onpointermove=e=>{
 if(document.pointerLockElement)return
 let last=pointers.get(e.pointerId);if(!last)return;pointers.set(e.pointerId,e)
 let dx=e.clientX-last.clientX,dy=e.clientY-last.clientY
 if(Math.abs(dx)>240||Math.abs(dy)>240)return
 if(!mode&&pointers.size===2){let [a,b]=[...pointers.values()],l=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
 if(gap&&l)dist=clamp(dist*gap/l,10,1100);gap=l;move(-dx*dist*.0017,-dy*dist*.0017)}
 else if(!mode&&(e.buttons===2||e.shiftKey))move(-dx*dist/innerHeight,-dy*dist/innerHeight)
 else if(mode===2&&!riding&&!flying){lookX-=dx*.005;lookY+=dy*.004}
 else{if(!riding||rideClear(actor.position.x,actor.position.z,yaw-dx*.005))yaw-=dx*.005;pitch=clamp(pitch+dy*(mode?.004:-.004),mode?-1.14:.08,mode?1.22:1.55)}
 dirty=true}
screen3.oncontextmenu=e=>e.preventDefault()
screen3.onlostpointercapture=e=>pointers.delete(e.pointerId)
let followZoom=1
screen3.onwheel=e=>{
 e.preventDefault()
 const factor=Math.exp(clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?600:1)*.0012,-.4,.4))
 if(!mode)dist=clamp(dist*factor,10,1100)
 else if(mode===1)followZoom=clamp(followZoom*factor,inside?.84:.6,2.6)
 else if(e.deltaY>0)switchMode(1,false)
 dirty=true
}
let joy=$('joy')
let joyPointer=null,joyOrigin=null
function beginJoy(e,floating=false){
 if(joyPointer!==null||!capture(joy,e))return
 e.preventDefault()
 joyPointer=e.pointerId
 if(floating){
  joyOrigin={x:e.clientX,y:e.clientY}
  const half=joy.offsetWidth/2
  joy.style.left=clamp(e.clientX-half,0,innerWidth-2*half)+'px'
  joy.style.top=clamp(e.clientY-half,0,innerHeight-2*half)+'px'
  joy.style.bottom='auto'
 }
 joy.classList.add('engaged')
 moveJoy(e)
}
function moveJoy(e){
 if(e.pointerId!==joyPointer)return
 const r=joy.getBoundingClientRect(),x=e.clientX-(joyOrigin?.x??(r.left+r.width/2)),y=e.clientY-(joyOrigin?.y??(r.top+r.height/2))
 const reach=r.width*.365,d=Math.hypot(x,y),scale=clamp((d-4)/(reach-4),0,1)/Math.max(1,d)
 joyX=x*scale;joyY=y*scale
 $('stick').style.transform='translate('+reach*joyX+'px,'+reach*joyY+'px)'
}
function resetJoy(){
 joyPointer=joyOrigin=null;joyX=joyY=0
 joy.classList.remove('engaged')
 joy.style.left=joy.style.top=joy.style.bottom=$('stick').style.transform=''
}
joy.onpointerdown=e=>beginJoy(e)
joy.onpointermove=moveJoy
for(const type of ['pointerup','pointercancel','lostpointercapture'])
 joy.addEventListener(type,e=>{if(e.pointerId===joyPointer)resetJoy()})
function stop(){speed=0;keys={};resetJoy()}
window.addEventListener('blur',stop)
window.addEventListener('resize',resetJoy)
// Secondary touches do not reliably generate click while another finger steers.
const heldButtons=new Map(),activatedTouches=new WeakMap()
document.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||e.isPrimary||joyPointer===null)return
 const button=e.target.closest('button')
 if(!button||button.disabled||!capture(button,e))return
 e.preventDefault();heldButtons.set(e.pointerId,button)
 button.classList.add('touch-held')
},true)
for(const type of ['pointerup','pointercancel','lostpointercapture']){
 document.addEventListener(type,e=>{
  const b=heldButtons.get(e.pointerId)
  if(!b)return
  heldButtons.delete(e.pointerId);b.classList.remove('touch-held')
  if(type!=='pointerup'||!b.contains(document.elementFromPoint(e.clientX,e.clientY)))return
  e.preventDefault();activatedTouches.set(b,performance.now());b.click()
 },true)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(e.pointerType==='touch'&&performance.now()-activatedTouches.get(b)<400)e.stopImmediatePropagation()
},true)
function cycleClassDoor(){
 const {x,z}=actor.position
 const d=classroomDoors.find(d=>Math.hypot(x-4.01,z-d.z-d.s*(-.633))<2.35)
 if(!d)return
 d.step=(d.step+1)%4
 d.target=-d.s*[0,pi/4,pi/2,pi/4][d.step]
}
function advanceClassDoors(dt){
 const {x,z}=actor.position
 for(const d of classroomDoors){
  const a=d.pivot.rotation.y
  if(a===d.target)continue
  const next=a+clamp(d.target-a,-dt*2.15,dt*2.15)
  if(!doorHit(d,x,z,.306*humanScale,next))d.pivot.rotation.y=next
 }
}
onkeydown=e=>{if(window.__rtKeyFilter&&window.__rtKeyFilter(e))return;if(window.__rtBlockGameplay)return;if(e.code==='KeyM'&&!e.repeat){if(document.pointerLockElement)document.exitPointerLock?.();showMap();return}if($('dlg').open)return;
 if(window.__campusCharacterActions?.key(e)||window.__classroomActivities?.key(e))return
 if(e.code==='KeyO'&&inside&&mode){if(!e.repeat)cycleClassDoor();return}
 if(e.code==='KeyR'&&nearClassPc()&&window.__openClassPc){if(!e.repeat){e.preventDefault();window.__openClassPc();}return}
 if(e.code==='KeyP'&&mode&&!riding&&!flying){if(!e.repeat)setPace(pace+1);return}
 if(e.code==='KeyQ'&&riding&&rideType===1){if(!e.repeat)ringBell();return}
 if(e.code==='KeyV'){if(!e.repeat)chooseVehicle();return}
 const skill=basketball.keys[e.code]
 if(skill){e.preventDefault();if(!e.repeat)skill();return}
 if(e.code==='KeyT'&&!e.repeat&&!inside){timePhase=(timePhase+1)%4;light();return}
 if(e.code==='KeyF'){e.preventDefault();if(!e.repeat&&window.heliToggle)heliToggle();return}
 if(e.code==='KeyG'){e.preventDefault();if(!e.repeat&&window.heliExplode)heliExplode();return}
 if(e.code==='Space'||e.code==='KeyE'){e.preventDefault();keys[e.code]=1;if(!e.repeat){if(e.code==='Space'){if(!flying)jump()}else mount()}return}
 keys[e.code]=1;if(e.code==='KeyN')north();if(e.code==='KeyH')home();if(/^Digit[123]$/.test(e.code))switchMode(+e.key-1)}
onkeyup=e=>keys[e.code]=0
let atlas=document.createElement('canvas');atlas.width=920;atlas.height=960
let ctx=atlas.getContext('2d');ctx.scale(2,2);ctx.translate(295,448)
function draw(x,z,w,h,c){ctx.fillStyle=c;ctx.fillRect(x-w/2,z-h/2,w,h)}
draw(-65,-208,460,480,'#dbe5cc')
for(let [x,z,w,d] of [[-65,15,460,10],[-145,-205,252,8],[-39,-332,181,7],[-39,-378,181,6],[-37,-384,7,80],[50,-378.5,16,68],[94,-378.5,58,36]])draw(x,z,w,d,'#fff9e9')
for(let k=0;k<21;k++){let u=k/21;draw(119+9*u*u*(3-2*u),-182-k,8-u,1.2,"#fff9e9")}
draw(119,-123,8,118,"#fff9e9");draw(128,-313,7,220,"#fff9e9")
for(let poly of forestPlots){
 ctx.beginPath();for(let [x,z] of poly)ctx.lineTo(x,z);ctx.closePath()
 ctx.fillStyle='#729e68';ctx.fill()
}
ctx.beginPath();for(const [x,z] of libraryApron)ctx.lineTo(x,z);ctx.closePath();ctx.fillStyle="#ffefd5";ctx.fill()
for(const x of links)draw(x,(groveWalk-191)/2,1.15,groveWalk+191,'#fff6d9')
ctx.beginPath();ctx.strokeStyle='#c48b6e';ctx.lineWidth=2.4
ctx.moveTo(-30,grovePathZ(-30));ctx.lineTo(-109,-164);ctx.stroke()
for(let z=-329;z<-270;z+=1)for(let x=-117;x<55;x++){
 let y=hill(x,z)
 if(y>.05)draw(x,z,1,1,'hsl(83 33% '+(72-y*3)+'%)')
}
draw(0,-88,43,175,'#ffefd5')
for(let [w,p] of gardenPaths){
 ctx.beginPath();ctx.strokeStyle='#fff6d9';ctx.lineWidth=w
 for(let [x,z] of p)ctx.lineTo(x,z)
 ctx.stroke()
}
for(let road of roads9){
 ctx.beginPath();ctx.strokeStyle='#858b88';ctx.lineWidth=carriageWidth
 for(let [x,z] of road.frames)ctx.lineTo(x,z)
 ctx.stroke()
}
draw(70,-276,4.2,84,'#f9efe0')
for(let i=0;i<8;i++){let a=1.04+.125*i;draw(arcCenter+56.53*sin(a),tz-56.53*cos(a),1,5,'#ad4839')}
draw(px,pz,7,7,'#a54128')
for(let [x,z,h,t,inForest] of trees){ctx.fillStyle=inForest?'#568658':'#96b487';ctx.beginPath();ctx.arc(x,z,2.4,0,tau);ctx.fill()}
draw(-204,-98,126,161,'#70b6ac');draw(-204,-34.95,126,34.9,'#da9183');draw(-229.5,-67.9,75,31,'#da9183')
for(let [x,z] of hoops)draw(x,z,15,28,'#529992')
for(const [x,z] of westVolleyball){
 draw(x,z,17,29,'#2766a1')
 draw(x,z,9,18,'#4594bd')
 draw(x,z,10,.8,'#ffffff')
}
draw(-193,-11,27,10,'#7592a4');draw(garageX,-150.5,2*garageHalf,35,'#778184')
draw(fx,fz,122,188,'#cec5ab')
ctx.beginPath();ctx.roundRect(fx-47,fz-89,94,178,46);ctx.fillStyle='#c77961';ctx.fill();draw(fx,fz,68,105,'#95ba76')
ctx.strokeStyle='#eff6df';ctx.lineWidth=.65;ctx.strokeRect(fx-34,fz-52.5,68,105)
ctx.beginPath();ctx.arc(fx,fz,9.15,0,tau);ctx.stroke();draw(fx,fz,68,.65,'#eff6df')
draw(fx-41.38,fz+sprintStart/2,10.64,-sprintStart,'#c77961')
for(const r of fieldExits)draw(r.x,r.z0+(r.t<0?7.25:-.5),r.width,r.t<0?14.5:28,'#fff9e9')
for(let o of blocks){
 if(o.w*o.d<3)continue
 if(o.round){ctx.beginPath();ctx.ellipse(o.x,o.z,o.w,o.d,0,0,tau);ctx.fillStyle='#819497';ctx.fill();continue}
 ctx.save();ctx.translate(o.x,o.z);ctx.rotate(-atan2(o.s,o.c));draw(0,0,2*o.w,2*o.d,o.x===0?'#7b9f70':'#819497');ctx.restore()
}
// Plan view of the actual floor decks, including the rear wings and links.
for(const {x1,x2,z1,z2} of teachingWalkingSurfaces){
 draw((x1+x2)/2,(z1+z2)/2,x2-x1,z2-z1,'#718999')
}
for(const {name,z} of teachingBlocks){
 draw(-22.48,z+7.13,3.14,4.58,'#427a98')
 draw(-30.25,z+10.21,12,3.58,'#aabcc5')
 ctx.fillStyle='#fff';ctx.font='bold 5px Microsoft YaHei';ctx.textAlign='center';ctx.fillText(name,-68,z+.5)
}
ctx.beginPath();for(const [x,z] of bedRoadOutline)ctx.lineTo(x,z)
ctx.closePath();ctx.fillStyle='#858b88';ctx.fill()
for(let x of timeBeds)draw(x,-205,17.5,10,'#739356')
for(let r of fieldExits){
 ctx.beginPath();ctx.strokeStyle='#fff7d6';ctx.lineWidth=6
 for(let [u,v] of [[44,94],[44,92],[gateCentre,gateZ+2],[gateCentre,72],[stairFoot,72]])ctx.lineTo(...r.point(u,v))
 ctx.stroke()
}
for(let j=0;j<2;j++)for(let i=2;i<(j?5:9);i++)draw(-259+i*13.72,-35-j*31,11.25,21,'#346697')
for(const z of [-355,-402])draw(-37,z,14,1,'#767875')
draw(-37,-378.5,1,65,'#767875')
draw(-139.3,-330,10.8,162,'#858b88')
for(const z of plazaPools)draw(0,z,5.54,17.1,'#52b4c5')
draw(pondX,pondZ,13,13,'#4d9ca9');draw(garageX,-36.5,2*garageHalf,35,'#778184');draw(shedX,shedZ,shedW,shedD,'#f8f9f4')
for(let [x,z,r,c] of [[cx,cz,23,'#f6ebce'],[0,tz,hallRadius,'#689cc3'],[cx,cz,10.5,'#709464']]){ctx.beginPath();ctx.arc(x,z,r,0,tau);ctx.fillStyle=c;ctx.fill()}
draw(cx,cz,3,22,'#f6ebce');draw(cx,cz,22,3,'#f6ebce')
ctx.textAlign='center';ctx.fillStyle='#354e45';ctx.font='bold 11px Microsoft YaHei';ctx.fillText('↑ 北',132,-421)
let marks=outdoor.map((s,i)=>({x:(s[1]+295)*2,y:(s[2]+448)*2,i}))
for(let i=0;i<marks.length;i++){
 let m=marks[i],orig=m.y
 for(let n=0;n<10;n++){if(marks.slice(0,i).every(v=>Math.hypot(v.x-m.x,v.y-m.y)>37))break
 m.y=orig+(n%2?-1:1)*Math.ceil((n+1)/2)*16}
}


function chart(){
 let p=mode?actor.position:target,x=(p.x+295)*2,y=(p.z+448)*2,mc=$('map').getContext('2d')
 mc.drawImage(atlas,0,0);mc.textAlign='center';mc.textBaseline='middle';mc.font='bold 21px Arial'
 for(let m of marks){mc.beginPath();mc.arc(m.x,m.y,17,0,tau);mc.fillStyle='#22493e';mc.strokeStyle='white';mc.lineWidth=2;mc.fill();mc.stroke();mc.fillStyle='white';mc.fillText(m.i+1,m.x,m.y+1)}
 let rc=$('radar').getContext('2d');rc.fillStyle='#ebeadc';rc.fillRect(0,0,256,256);rc.drawImage(atlas,128-x,128-y);rc.fillStyle='#163953';rc.font='bold 16px sans-serif';rc.fillText('北',120,24)
 for(let c of [mc,rc]){c.save();c.translate(c===mc?x:128,c===mc?y:128);c.rotate(-yaw);c.fillStyle='#d64b27';c.lineWidth=3;c.strokeStyle='white';c.beginPath();c.moveTo(0,-19);c.lineTo(12,12);c.lineTo(0,7);c.lineTo(-12,12);c.closePath();c.fill();c.stroke();c.restore()}}
spots.forEach(([name],i)=>{let b=document.createElement('button');b.innerHTML='<b>'+(i+1)+'</b>'+(name==='教室'?'647教室':name);b.onclick=()=>go(i);$('places').append(b)})
$('map').onclick=e=>{let r=$('map').getBoundingClientRect(),x=e.offsetX*920/r.width,y=e.offsetY*960/r.height;let k=marks.find(m=>Math.hypot(x-m.x,y-m.y)<22);if(k)go(k.i)}
function overview(){if(!home())return;dist=max(cam.aspect<.8?443:578, (cam.aspect<.8?397:530)/cam.aspect);pitch=1.49;target.set(-65,0,-207);yaw=0;dirty=true}
function north(){if(!home())return;dist=max(308,(cam.aspect<.8?295:388)/cam.aspect);pitch=1.12;target.set(-24,0,-310);yaw=0;dirty=true}
$('north').onclick=north
$('overview').onclick=overview
function showMap(){stop();if($('dlg').open)$('dlg').close();else{chart();$('dlg').showModal()}}
$('closeMap').onclick=$('mini').onclick=$('mapOpen').onclick=showMap

let cap=safeMode?960:1600,slow=0,resizeTimer,failed=false
const staticParts=[]
for(const o of land.children)if(o.isInstancedMesh){
 o.computeBoundingSphere()
 const {center,radius}=o.boundingSphere
 if(radius<65)staticParts.push({o,center,limit:radius+Math.min(safeMode?108:180,35+radius*32)})
}
function recover(){
 if(failed)return
 failed=true;window.ready=false
 const msg=$('load');msg.style.display='grid'
 msg.textContent=safeMode?'显卡连接中断。请关闭其他高负载程序后点击此处重试。':'显卡连接中断，正在切换到低负载模式…'
 msg.onclick=()=>location.reload()
 if(!safeMode){location.hash='safe';setTimeout(()=>location.reload(),850)}
}
screen3.addEventListener('webglcontextlost',e=>{e.preventDefault();recover()})
document.addEventListener('visibilitychange',()=>{stop();last=performance.now();fpsLast=last;fpsFrames=0})
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();render.setPixelRatio(min(1.25,devicePixelRatio,cap/innerWidth,cap*.625/innerHeight));render.setSize(innerWidth,innerHeight);dirty=true}
onresize=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,180)};resize()
$('fps').title='点击切换标准或低负载模式（重新进入校门）'
$('fps').style.cursor='pointer'
$('fps').onclick=()=>{location.hash=safeMode?'normal':'safe';location.reload()}
let touring=0
function tourBtn(){ $('tour').innerHTML=ico(touring?'M6 5h4v14H6zM14 5h4v14h-4z':'M6 4l14 8-14 8Z')+'<span>'+(touring?'停止':'导览')+'</span>' }
tourBtn()
function cancelTour(){if(!touring)return;touring=0;tourBtn();dirty=true;if(!aerialAllowed()&&mode===0)switchMode(1)}
$('tour').onclick=()=>{if(touring){cancelTour();return}home(true);touring=performance.now();tourBtn()}
for(let event of ['pointerdown','keydown','wheel'])window.addEventListener(event,e=>{if(!e.target.closest?.('#tour'))cancelTour()},{capture:true})
const route=[
 [0,6,-54,0,.212,107],[0,6,-68,0,.31,110],[0,5,-108,-.23,.38,101],[-15,4,-182,-.56,.49,146],[-92,5,-211,-.52,.68,212],[-183,4,-293,-.9,.63,180],[-198,3,-330,-1.62,.38,124],[-137,8,-216,-2.34,.33,142],[-68,0,-213,-2.98,.95,413],[-64,0,-205,-4.62,1.25,476],[-31,3,-302,-5.83,.61,53],[28,6,-330,-6.78,.64,134],[54,6,-265,-6.98,.61,123],[-24,0,-127,-5.83,.74,289],[0,6,-54,-tau,.212,107]]
function fly(t){let n=route.length-1,k=Math.min(n-1,Math.floor(t*n)),u=t*n-k
 let q=route[k].map((v,j)=>{let prev=route[max(0,k-1)][j],next=route[k+1][j],end=route[min(n,k+2)][j];return v+u*.5*(next-prev+u*(2*prev-5*v+4*next-end+u*(3*v-prev-3*next+end)))})
 target.set(...q.slice(0,3));yaw=q[3];pitch=q[4];dist=q[5];dirty=true}
let last=performance.now(),lastMap=-1000,fpsFrames=0,fpsLast=performance.now()
;(()=>{try{let gl=render.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');let r=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);$('gpu').textContent=r.replace(/^ANGLE \((?:[^,]+,\s*)?/,'').replace(/\s*Direct3D.*$/,'').slice(0,42);window.__gpuRenderer=r}catch(e){$('gpu').textContent='WebGL GPU'}})()
// Curved, tapered blades with fixed roots and a shared travelling gust.
const grassRange=$('grassRange')
try{
 const saved=localStorage.getItem('grassRange')
 if(['16','32','56','80'].includes(saved))grassRange.value=saved
}catch{}
if(safeMode){grassRange.disabled=true;grassRange.options[grassRange.selectedIndex].text='低负载关闭'}
const grassRadius={value:+grassRange.value}
grassRange.onchange=()=>{
 grassRadius.value=+grassRange.value;dirty=true
 try{localStorage.setItem('grassRange',grassRange.value)}catch{}
}
let fillGrass=()=>{},fillDistantGrass=()=>{}
const meadowTiles=[]
if(!safeMode){
 const blades=new T.BufferGeometry(),vertices=[],colors=[],indices=[]
 for(let j=0;j<8;j++){
  const a=j*2.4,x=.082*sin(a),z=.082*cos(a),w=.023*cos(a),d=.023*sin(a)
  const h=.17+.17*scatter(),i=vertices.length/3
  vertices.push(x-w,0,z+d,x+w,0,z-d,
   1.22*x-.69*w,h*.56,1.22*z+.69*d,1.22*x+.69*w,h*.56,1.22*z-.69*d,
   2.14*x,h,2.14*z)
  indices.push(i,i+1,i+2,i+2,i+1,i+3,i+2,i+3,i+4)
  colors.push(.025,.064,.012,.033,.083,.017,.061,.142,.028,.074,.161,.032,.141,.238,.06)
 }
 blades.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 blades.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 blades.setIndex(indices);blades.computeVertexNormals()
 const material=mat({side:T.DoubleSide,vertexColors:true})
 material.onBeforeCompile=s=>{
  s.uniforms.grassWind=uTime;s.uniforms.grassRadius=grassRadius
  s.vertexShader='uniform float grassWind,grassRadius;\n'+s.vertexShader.replace('#include <project_vertex>',`
   #ifdef USE_INSTANCING
   vec2 stem=instanceMatrix[3].xz;
   float viewRange=distance(instanceMatrix[3].xyz,cameraPosition/1.953125);
   transformed*=1.-smoothstep(grassRadius*.82,grassRadius,viewRange);
   float wave=sin(dot(stem,vec2(.87,.31))-grassWind*2.2)+.45*sin(stem.y*2.2-grassWind*3.6);
   transformed.xz+=vec2(dot(instanceMatrix[0].xz,vec2(.8,.3)),dot(instanceMatrix[2].xz,vec2(.8,.3)))*position.y*position.y*wave;
   #endif
   #include <project_vertex>`)
 }
 function tile(x0,z0,w,d,poly){
  const count=Math.ceil(w*d*22),turf=new T.InstancedMesh(blades,material,count),o=new T.Object3D()
  let n=0
  for(let i=0;i<count;i++){
   let x=x0+w*scatter(),z=z0+d*scatter()
   if(!enclosed(x,z,poly)||abs(z-grovePathZ(x))<1.4||links.some(u=>abs(x-u)<.78))continue
   if(poly!==forestPlots[0]&&(wingApproach(x,z)||onRoad(x,z,.25)||Math.hypot(x,z-tz)<hallPlaza+.3))continue
   o.position.set(x,0,z);o.rotation.y=scatter()*tau
   o.scale.setScalar(.67+.47*scatter()+.14*sin(x*1.8+z*.68))
   o.updateMatrix();turf.setMatrixAt(n++,o.matrix)
  }
  turf.count=n;turf.receiveShadow=true;land.add(turf)
  meadowTiles.push({o:turf,center:V(x0+w/2,0,z0+d/2),limit:32})
 }
 window.__buildMeadowTiles=()=>{if(meadowTiles.length)return;for(let k=0;k<9;k++)tile(-111+k*10,-187,10,28,forestPlots[0])}
 // Recycle a bounded set of nearby patches, filling the nearest missing ones first.
 const patches=new Map(),pool=[],blade=new T.Object3D()
 fillGrass=p=>{
  if(!window.__pavedReady)return
  const u=Math.floor(p.x/4),v=Math.floor(p.z/4)
  const enabled=!inside&&!snowy&&p.y<17
  for(const [key,o] of patches)if(!enabled||abs(o.userData.u-u)>3||abs(o.userData.v-v)>3){
   o.visible=false;patches.delete(key);pool.push(o)
  }
  if(!enabled)return
  let quota=2
  for(let r=0;r<=3;r++)for(let i=u-r;i<=u+r;i++)for(let j=v-r;j<=v+r;j++){
   const key=i+','+j
   if(patches.has(key))continue
   let o=pool.pop()
   if(!o){o=new T.InstancedMesh(blades,material,256);o.receiveShadow=true;land.add(o)}
   patches.set(key,o);o.userData={u:i,v:j}
   let n=0,seed=(i*73856093)^(j*19349663)
   const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
   for(let a=0;a<8;a++)for(let b=0;b<8;b++){
    const x=i*4+a*.5+.25,z=j*4+b*.5+.25
    if(x< -284||x>154||z< -437||z>-.5||isFieldGround(x,z)||underTeachingRoof(x,z,.22)||!supportsGrass(x,z)||surfaceAt(x,z)!=='grass')continue
    for(let k=0;k<4;k++){
     const X=x+.45*(rand()-.5),Z=z+.45*(rand()-.5)
     if(teachingPavement(X,Z)||pavedFootprint(X,Z)||onNewPath(X,Z)||hill(X,Z)>.01&&surfaceAt(X,Z)!=='grass')continue
     blade.position.set(X,hill(X,Z)-.012,Z)
     blade.rotation.y=rand()*tau
     blade.scale.setScalar(.43+.49*rand()+.1*sin(X*1.2+Z))
     blade.updateMatrix();o.setMatrixAt(n++,blade.matrix)
    }
   }
   o.count=n;o.visible=n>0;o.instanceMatrix.needsUpdate=true;o.boundingSphere=null
   if(!--quota)return
  }
 }
 // Coarse tufts stay in place as the high-density patches move around the player.
 const farTiles=new Map(),spares=[]
 const sparse=blades.clone()
 sparse.setDrawRange(0,4*9)
 fillDistantGrass=p=>{
  if(!window.__pavedReady)return
  const range=grassRadius.value,extent=Math.ceil(range/10)+1
  const u=Math.floor(p.x/10),v=Math.floor(p.z/10)
  const active=!inside&&!snowy&&p.y<range+8
  const within=(i,j)=>(i*10+5-p.x)**2+(j*10+5-p.z)**2<(range+8)**2
  for(const [key,o] of farTiles)if(!active||!within(o.userData.i,o.userData.j)){
   o.visible=false;farTiles.delete(key);spares.push(o)
  }
  if(!active)return
  const start=performance.now()
  for(let r=0;r<=extent;r++)for(let i=u-r;i<=u+r;i++)for(let j=v-r;j<=v+r;j++){
   if(max(abs(i-u),abs(j-v))!==r||!within(i,j))continue
   const id=i*1024+j
   if(farTiles.has(id))continue
   const o=spares.pop()||new T.InstancedMesh(sparse,material,400)
   if(!o.parent){o.name='grass-distance';land.add(o)}
   o.userData={i,j};farTiles.set(id,o)
   let n=0,seed=(i*83492791)^(j*29712151)
   const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
   for(let k=0;k<100;k++){
    const x=i*10+k%10+.5,z=j*10+Math.floor(k/10)+.5
    if(x< -284||x>154||z< -437||z>-.5||isFieldGround(x,z)||underTeachingRoof(x,z,.22)||!supportsGrass(x,z)||surfaceAt(x,z)!=='grass')continue
    for(let b=0;b<4;b++){
     const X=x+.55*(rand()-.5),Z=z+.55*(rand()-.5)
     if(teachingPavement(X,Z)||pavedFootprint(X,Z)||onNewPath(X,Z)||hill(X,Z)>.01&&surfaceAt(X,Z)!=='grass')continue
     blade.position.set(X,hill(X,Z)-.015,Z)
     blade.rotation.y=rand()*tau
     blade.scale.set(1.48,.62+.55*rand(),1.48)
     blade.updateMatrix();o.setMatrixAt(n++,blade.matrix)
    }
   }
   o.count=n;o.visible=n>0;o.instanceMatrix.needsUpdate=true;o.boundingSphere=null
   if(performance.now()-start>3)return
  }
 }
}
// One wind-driven batch, only within the local canopy.
// Persistent loose leaves. A moving gust supplies force, never a texture offset.
function looseLitter(shape){
 const count=safeMode?96:520
 const mesh=new T.InstancedMesh(shape,new T.MeshLambertMaterial({side:T.DoubleSide}),count)
 mesh.name='loose-ginkgo';mesh.frustumCulled=false;mesh.receiveShadow=true
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.visible=false;land.add(mesh)
 const pose=new T.Object3D(),leaves=[],grid=new Map()
 const key=(x,z)=>Math.floor(x/8)*1024+Math.floor(z/8)
 function ground(x,z){
  const id=key(x,z)
  let cell=grid.get(id)
  if(!cell){
   const X=Math.floor(x/8)*8,Z=Math.floor(z/8)*8
   const planes=flatSurfaces.filter(({box:b})=>b.max.x>=X&&b.min.x<X+8&&b.max.z>=Z&&b.min.z<Z+8)
   const roads=[]
   for(const {frames,y} of roads9)for(const [a,b] of frames)
    if(abs(a-X-4)<roadRadius+7&&abs(b-Z-4)<roadRadius+7)roads.push([a,b,y])
   cell={planes,roads};grid.set(id,cell)
  }
  let y=hill(x,z)
  for(const {box:b,inv,bounds} of cell.planes){
   if(b.max.y<=y)break
   if(x<b.min.x||x>b.max.x||z<b.min.z||z>b.max.z)continue
   if(inv){
    const q=V(x,b.max.y,z).applyMatrix4(inv)
    if(q.x<bounds.min.x||q.x>bounds.max.x||q.y<bounds.min.y||q.y>bounds.max.y)continue
   }
   y=b.max.y;break
  }
  for(const [a,b,h] of cell.roads){
   const d=(a-x)**2+(b-z)**2
   if(d<(roadRadius+2.3)**2)y=max(y,d<roadRadius**2?h:.094-h*.08)
  }
  return y
 }
 const rand=Math.random
 let anchors=[],cx=Infinity,cz=Infinity,time=0,next=.6,wind=null
 for(let i=0;i<count;i++){
  leaves.push({x:Infinity,z:Infinity,size:.041+.049*rand(),seed:6.28*rand(),weight:.35+rand()})
  mesh.setColorAt(i,new T.Color([0xc47a21,0xe9a821,0xf5c543,0xa95c18,0xf3d866][i%5]))
 }
 return (p,dt)=>{
  mesh.visible=foliageEnabled.value&&!snowy&&!inside&&p.y<19&&!underTeachingRoof(p.x,p.z)
  if(!mesh.visible)return
  if(Math.hypot(p.x-cx,p.z-cz)>3){
   cx=p.x;cz=p.z
   anchors=leafSources.filter(([x,z])=>Math.hypot(x-cx,z-cz)<17)
   if(grid.size>180)grid.clear()
  }
  if(!anchors.length){mesh.visible=false;return}
  time+=dt
  if(time>=next){
   const angle=.55*sin(time*.81)+.38*rand()-.19
   wind={x:p.x+sin(yaw)*-3,z:p.z-cos(yaw)*3,u:cos(angle),v:sin(angle),start:time}
   next=time+4+rand()*3
  }
  let index=0
  for(const l of leaves){
   if((l.x-p.x)**2+(l.z-p.z)**2>21**2){
    const [x,z]=anchors[Math.floor(rand()*anchors.length)]
    const a=rand()*tau,r=1+rand()*5
    l.x=x+r*cos(a);l.z=z+r*sin(a)
    if(onCourtDeck(l.x,l.z)||hit(l.x,l.z,true)||isFieldGround(l.x,l.z)){
     l.x=Infinity;pose.scale.setScalar(0);pose.position.set(0,-1,0);pose.updateMatrix()
     mesh.setMatrixAt(index++,pose.matrix);continue
    }
    l.floor=ground(l.x,l.z);l.y=l.floor;l.vx=l.vz=l.vy=l.roll=0;l.angle=rand()*tau;l.last=-1
   }
   if(wind&&l.last!==wind.start){
    const x=l.x-wind.x,z=l.z-wind.z
    const front=(time-wind.start)*7-11
    const cross=-x*wind.v+z*wind.u
    const power=1-abs(cross)/10+.22*sin(x+z*.6)
    if(front>x*wind.u+z*wind.v+.7*sin(l.seed)){
     l.last=wind.start
     if(power>.12&&rand()<.68){
      const kick=min(3.6,(.55+rand()*1.6)*power/l.weight)
      const side=rand()-.5
      l.vx=kick*(wind.u-side*wind.v);l.vz=kick*(wind.v+side*wind.u)
      l.vy=kick*rand()*1.17;l.spin=(rand()-.5)*15
     }
    }
   }
   if(l.vx||l.vz||l.vy||l.y>l.floor){
    const n=Math.ceil(dt/.022)
    for(let j=0;j<n;j++){
     const h=dt/n,x=l.x+h*l.vx,z=l.z+h*l.vz,y=ground(x,z)
     if(y>l.y+.055||onCourtDeck(x,z)||hit(x,z,true)){l.vx*=-.25;l.vz*=-.25}
     else{l.x=x;l.z=z;l.floor=y}
     l.vy-=h*(6.1+1.4*sin(l.seed+time*12))
     l.y+=h*l.vy
     const contact=l.y<=l.floor
     if(contact){l.y=l.floor;l.vy=l.vy<-.74?-l.vy*.27:0}
     const drag=Math.exp(-h*(contact?4.6*l.weight:.83))
     l.vx*=drag;l.vz*=drag
     const speed=Math.hypot(l.vx,l.vz)
     l.angle+=h*l.spin*min(1,speed)
     l.roll=contact?l.roll*Math.exp(-h*17):l.roll+h*(l.spin+3*sin(time*9+l.seed))
     if(contact&&speed<.055&&!l.vy){l.vx=l.vz=l.roll=0;break}
    }
   }
   const tilt=l.roll+.08*sin(l.seed)
   pose.rotation.set(-pi/2+tilt,l.angle,0,'YXZ')
   pose.position.set(l.x,l.y+.004+l.size*(.22+abs(sin(tilt))),l.z)
   pose.scale.setScalar(l.size);pose.updateMatrix()
   mesh.setMatrixAt(index++,pose.matrix)
  }
  mesh.count=index;mesh.instanceMatrix.needsUpdate=true
 }
}
let blowLeaves
const drift=(()=>{
 const c=litterMask.image.getContext('2d')
 c.fillStyle='black';c.fillRect(0,0,512,512)
 for(let [x,z] of leafSources){
  let a=x+320,b=z+452,r=4.5+scatter()*2.6
  const falloff=c.createRadialGradient(a,b,0,a,b,r)
  falloff.addColorStop(0,'white');falloff.addColorStop(.57,'#fffffff5');falloff.addColorStop(1,'#ffffff00')
  c.fillStyle=falloff;c.fillRect(a-r,b-r,2*r,2*r)
 }
 litterMask.needsUpdate=true
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.94,.58,0,-.63,.98,.12,-.1,1,.23,0,.64,.25,.18,1,.22,.69,.93,.11,.94,.52,0,-.04,-.65,0,.04,-.65,0],3))
 g.setIndex([0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,7,8,9,4]);g.computeVertexNormals()
 blowLeaves=looseLitter(g)
 const m=mat({side:T.DoubleSide})
 m.onBeforeCompile=s=>{
  s.uniforms.clockWind=leafClock
  s.vertexShader='uniform float clockWind;\n'+s.vertexShader.replace('#include <project_vertex>',`
   float phase=instanceMatrix[3].x*19.+instanceMatrix[3].z*31.;
   float t=clockWind*(.8+.24*sin(phase))+phase;
   float age=fract(t*.138);
   float f=sin(t*3.)*1.65;
   transformed.yz=mat2(cos(f),sin(f),-sin(f),cos(f))*transformed.yz;
   transformed.xy=mat2(cos(t),sin(t),-sin(t),cos(t))*transformed.xy;
   transformed*=smoothstep(0.,.07,age)*(1.-smoothstep(.95,1.,age));
   #include <project_vertex>
   vec3 offset=vec3(2.7*age+sin(t*2.)*.48,-instanceMatrix[3].y*age+.15,.54*cos(t*1.7)+sin(clockWind*.85));
   mvPosition+=modelViewMatrix*vec4(offset,0.);
   gl_Position=projectionMatrix*mvPosition;`)
 }
 const mesh=new T.InstancedMesh(g,m,safeMode?384:1920),obj=new T.Object3D()
 mesh.frustumCulled=false;mesh.visible=false;land.add(mesh)
 let px=Infinity,pz=Infinity,capacity=0
 return p=>{
  mesh.visible=foliageEnabled.value&&!snowy&&!inside&&p.y<24&&!(p.y<18.75&&underTeachingRoof(p.x,p.z))
  if(!mesh.visible)return
  if(Math.hypot(p.x-px,p.z-pz)>4){
   px=p.x;pz=p.z
   let n=0
   for(let i=0;i<34&&n<mesh.instanceMatrix.count;i++)for(let [x,z,h,foot] of leafSources){
    if(Math.hypot(x-px,z-pz)>30)continue
    if(n>=mesh.instanceMatrix.count)break
    {
     obj.position.set(x+6*scatter()-3,foot+h*(.42+.33*scatter()),z+6*scatter()-3)
     obj.scale.setScalar(.047+.044*scatter());obj.updateMatrix()
     mesh.setMatrixAt(n,obj.matrix);mesh.setColorAt(n++,new T.Color((n+i)%3?0xffce21:0xffe36a))
    }
   }
   capacity=n;mesh.instanceMatrix.needsUpdate=true
   if(n)mesh.instanceColor.needsUpdate=true
  }
  mesh.count=Math.round(capacity*leafAmount.value/200)
  mesh.visible=mesh.count>0
 }
})()
const leavesButton=$('leaves')
function setLeaves(on){
 foliageEnabled.value=on
 leavesButton.setAttribute('aria-pressed',String(on))
 leavesButton.textContent='草地·落叶'
 dirty=true
}
try{const pref=localStorage.getItem('campusLeaves');if(pref!==null&&!safeMode)foliageEnabled.value=pref==='true'}catch{}
setLeaves(foliageEnabled.value)
const leafAmount=$('leafAmount'),leafSpeed=$('leafSpeed')
$('leafOn').checked=foliageEnabled.value
$('leafOn').onchange=e=>{
 setLeaves(e.target.checked)
 try{localStorage.setItem('campusLeaves',String(foliageEnabled.value))}catch{}
}
for(const [slider,label] of [[leafAmount,'amountText'],[leafSpeed,'speedText']]){
 try{slider.value=localStorage.getItem(slider.id)??100}catch{}
 slider.oninput=()=>{
  $(label).textContent=slider.value+'%'
  dirty=true
  try{localStorage.setItem(slider.id,slider.value)}catch{}
 }
 slider.oninput()
}
const firstPersonView={stride:0,sprint:0,glance:0,crouch:0,landing:0}
const hiddenFirstPersonParts=[]
function hideCameraSide(parts){
 for(const part of parts){
  if(part.visible&&(part.isMesh||part.userData.jxOwned)){
   hiddenFirstPersonParts.push(part)
   part.visible=false
  }
 }
}
function renderCampusView(onFootView){
 if(!onFootView){render.render(scene,cam);return}
 // Crop camera-side shoulders and collar while keeping forearms and the lower body.
 hideCameraSide(studentChest.children)
 for(const {arm} of legs)if(arm.visible)hideCameraSide(arm.children)
 try{render.render(scene,cam)}
 finally{
  for(const part of hiddenFirstPersonParts)part.visible=true
  hiddenFirstPersonParts.length=0
 }
}
function firstPersonStep(dt,run,lateral,landed,back,position){
 const walking=!air&&!vy&&!basketball.busy
 const motion=firstPersonView
 motion.stride+=(moving*Number(walking)-motion.stride)*(1-Math.exp(-dt*15))
 motion.sprint+=(Number(!!run&&walking&&!inside)-motion.sprint)*(1-Math.exp(-dt*9))
 motion.landing=Math.max(motion.landing*Math.exp(-dt*15),min(.045,landed*.008))
 const stride=steps*(inside?.97:1)
 const roll=motion.stride*(.005*sin(stride)-.010*lateral)
 const sway=motion.stride*(.014+.009*motion.sprint)*sin(stride)
 const dribbling=basketball.dribbling&&!air&&!vy
 const glance=dribbling?(.148-.045*motion.sprint)*(1-clamp(abs(pitch-.16)/.72,0,1)):0
 motion.glance+=(glance-motion.glance)*(1-Math.exp(-dt*8))
 const dip=dribbling?min(.105,.59*basketball.bend())*humanScale:0
 motion.crouch+=(dip-motion.crouch)*(1-Math.exp(-dt*13))
 const headPitch=clamp(pitch+motion.glance+.036*motion.sprint*motion.stride+
   .006*motion.stride*sin(2*stride),-1.14,1.29)
 back.set(sin(yaw)*cos(headPitch),sin(headPitch),cos(yaw)*cos(headPitch))
 position.y-=motion.landing+motion.crouch+motion.stride*((.020+.018*motion.sprint)*cos(2*stride)+.004*cos(4*stride))
 position.x+=cos(yaw)*sway
 position.z-=sin(yaw)*sway
 return roll
}
 function updateLobbyDoors(dt){
 if(!inside)for(const door of lobbyDoors){
  const p=actor.position
  const target=mode&&!flying&&abs(p.x-door.x)<door.hinge+1.1&&abs(p.z-door.z)<3.8?1:0
  if(door.open===target)continue
  door.open+=clamp(target-door.open,-dt*1.65,dt*1.65)
  for(const leaf of door.leaves)leaf.rotation.y=leaf.userData.side*door.open*pi/2
  dirty=true
 }
 }
function frame(now){
 if(failed)return
 if(document.hidden||$('dlg').open){last=now;fpsFrames=0;fpsLast=now;requestAnimationFrame(frame);return}
 uTime.value=now*.001
 if(room.visible&&abs(actor.position.x)<9){
  for(const {rotor,axis,speed} of roomFans)rotor.rotation[axis]=speed*uTime.value
  dirty=true
 }
 updateCourtDoors(actor.position)
 fpsFrames++
 if(now-fpsLast>=500){let fps=Math.round(fpsFrames*1000/(now-fpsLast));let ms=((now-fpsLast)/fpsFrames).toFixed(1);$('fps').textContent=fps+' FPS ('+ms+' ms)';window.__fps=fps;
 if(fps<26&&fpsFrames>1)slow++;else slow=0
 if(!window.__rtActive&&slow>=4&&cap>960){cap=Math.max(960,cap-320);slow=0;resize()}
 if(safeMode)$('fps').textContent+=' · 低负载';fpsFrames=0;fpsLast=now}
 dirty=true
 if(touring){let t=(now-touring)/55000;fly(clamp(t,0,1));if(t>=1)cancelTour()}
 let dt=min(.085,(now-last)/1000);last=now;let dx=(keys.KeyD||0)-(keys.KeyA||0)+joyX,dz=(keys.KeyS||0)-(keys.KeyW||0)+(mode?((keys.ArrowDown||0)-(keys.ArrowUp||0)):0)+joyY,len=Math.hypot(dx,dz),run=keys.ShiftLeft||keys.ShiftRight||Math.hypot(joyX,joyY)>.86
 if(window.__rtFrameHook)window.__rtFrameHook(now,dt)
 leafClock.value+=dt*leafSpeed.value/100
 if(inside)advanceClassDoors(dt)
 const characterActions=window.__campusCharacterActions
 characterActions?.prepare(dx,dz)
 const classActivities=window.__classroomActivities
 classActivities?.advance(dt)
 const walking=mode&&!riding&&!flying&&!window.rideSeat?.active
 paceButton.hidden=!walking
 if(walking&&mode===2){
  lookX+=dt*((keys.ArrowLeft||0)-(keys.ArrowRight||0))*1.9
  easeLook(dt)
 }else lookX=lookY=0
 const gait=paces[walking&&!run?pace:0]
 let spd=gait[1]*(mode?humanScale*(inside?(run?3.65:2.5):run?8:3.5):max(14,dist*.48)*(run?2:1))*dt/max(1,len)
 if(rainy&&!inside)dirty=true
 if(window.heliTick)heliTick(dt)
 updateLobbyDoors(dt)
 let landed=0
 if(window.campusDamageAt&&campusFX.active)dirty=true
 if(!flying&&(vy||air)){
  air+=vy*dt-6.5*dt*dt;vy=max(-38,vy-13*dt)
  if(air>0&&hit(actor.position.x,actor.position.z)){
   const [sx,sz]=safePoint(actor.position.x,actor.position.z)
   actor.position.x+=(sx-actor.position.x)*min(1,dt*8)
   actor.position.z+=(sz-actor.position.z)*min(1,dt*8)
  }
  if(air<=0){landed=max(0,-vy);if(vy< -2.4&&!riding)stepSound(0,true);air=vy=0;if(typeof heliFall!=='undefined'&&heliFall){heliFall=false;proneTime=recoveryDuration;moving=0};if(!inside)actor.position.y=walkY(actor.position.x,actor.position.z);actions()}
  dirty=true
 }
 const passenger=window.rideSeat?.step(dt)
 if(passenger){moving=0;dirty=true}
 else if(vault)advanceVault(dt)
 else if(flying)flyHeli(dt,dx,dz)
 else if(riding)drive(dt,dx,dz)
 else if(!proneTime&&!basketball.busy&&!classActivities?.busy&&len>.05&&move(dx*spd,dz*spd)){steps+=dt*(run?9.7:8*gait[2]);moving+=(gait[1]/gait[2]-moving)*(1-Math.exp(-dt*13))}
 else if(moving){moving=max(0,moving-dt*7);dirty=true}
 if(mode!==2&&!riding&&!flying&&(keys.ArrowLeft||keys.ArrowRight)){yaw+=dt*((keys.ArrowLeft||0)-(keys.ArrowRight||0))*1.9;dirty=true}
 if(!mode&&(keys.ArrowUp||keys.ArrowDown)){if(mode)move(0,spd*((keys.ArrowDown||0)-(keys.ArrowUp||0)));else dist=clamp(dist*Math.exp(dt*((keys.ArrowDown||0)-(keys.ArrowUp||0))),10,1100);dirty=true}
 if(!inside&&cam.position.x/siteScale< -135&&cam.position.z/siteScale> -184&&cam.position.y/siteScale<35)dirty=true
 if(!inside&&meadowTiles.some(t=>(t.center.x-cam.position.x/siteScale)**2+(t.center.z-cam.position.z/siteScale)**2+(cam.position.y/siteScale)**2<625))dirty=true
 if(foliageEnabled.value&&!inside&&cam.position.y/siteScale<24&&leafSources.some(([x,z])=>Math.hypot(x-cam.position.x/siteScale,z-cam.position.z/siteScale)<34))dirty=true
 if(proneTime>0||window.__fireworksActive||window.campusFireworksDue?.())dirty=true
 if(dirty){
 if(mode&&inside&&$('pcBtn')){const showPc=nearClassPc();if($('pcBtn').hidden===showPc){$('pcBtn').hidden=!showPc;actions()}}
 if(mode&&!inside&&!riding&&!flying){let label=passenger?'离座 · E':nearby()?'上车 · E':'召车 · E';if($('ride').textContent!==label)$('ride').textContent=label;if($('heliBtn')&&typeof heliNear==='function'){let hl=heliNear()?'登机 · F':'直升机 · F';if($('heliBtn').textContent!==hl)$('heliBtn').textContent=hl}}
 basketball.advance(dt,run)
 const onFootView=mode===2&&walking
 const steerView=onFootView&&!basketball.busy&&!classActivities?.busy&&!vault&&!proneTime
 const lateral=steerView&&len>.05?dx/len:0,forward=steerView&&len>.05?-dz/len:1
 if(steerView){
  const difference=yaw-.16*lateral*moving-actor.rotation.y
  actor.rotation.y+=atan2(sin(difference),cos(difference))*(1-Math.exp(-dt*17))
 }
 animateStudent(dt,basketball.busy||run,lateral,forward)
 if(studentVariants.profile==='girl'&&!riding&&!flying)body.position.y-=.04*humanScale
 basketball.pose(dt)
 classActivities?.pose()
 characterActions?.pose(dt)
 if(riding||flying||air>0)proneTime=0
 if(proneTime>0){proneTime=max(0,proneTime-dt);if(proneTime)recoverStudent(recoveryDuration-proneTime)}
 window.rideSeat?.pose()
 updateStudentCloth()
 let back=V(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)),viewRoll=0
 if(!onFootView||basketball.busy||classActivities?.busy){
  firstPersonView.stride=firstPersonView.sprint=firstPersonView.glance=firstPersonView.crouch=firstPersonView.landing=0
 }
 const hideFpArms=basketball.showingHands||(typeof campusFX!=='undefined'&&campusFX.showingView)
 if(!mode){cam.position.copy(target).addScaledVector(back,dist);cam.position.y=max(2.1,cam.position.y);cam.lookAt(target)}
 else{let p=actor.position.clone();if(studentVariants.profile==='girl'&&!riding&&!flying)p.y-=.07*humanScale;p.y+=humanScale*(air+(mode===2?1.63:1.36))+(riding?.17:flying?.28:0)+(characterActions?.eyeOffset??0)+(mode===2?(classActivities?.eyeRise??0):0);let d=0
 if(passenger)p.y=actor.position.y+(mode===2?.54:.4)
 basketball.camera(p,back)
 cockpit.visible=riding&&mode===2&&rideType!==2
 // First-person equipment and the ball are siblings of the avatar.
 actor.visible=true
 studentHead.visible=mode!==2
 body.visible=(mode!==2||onFootView)&&!(riding&&rideType===2)
 for(const {arm} of legs)arm.visible=!onFootView||!hideFpArms
 for(const panel of cockpitTrim)panel.visible=!(flying&&mode===2)
 if(flying&&mode===2){
  p.copy(actor.position).add(V(0,1.365,-.06).multiplyScalar(humanScale).applyQuaternion(actor.quaternion))
  back.set(0,sin(clamp(pitch,-.27,.47)),cos(clamp(pitch,-.27,.47))).applyQuaternion(actor.quaternion)
 }
 if(riding&&mode===2){
  actor.visible=true
  const offset=rideType===2?V(-.27,1.086,.088):V(0,1.438,.055)
  p.copy(actor.position).add(offset.applyQuaternion(actor.quaternion))
 }
 if(mode===1&&!inside&&!flying&&Math.hypot(p.x-cx,p.z-cz)<13&&pitch<-.45){
   // Keep steep views of the dial clear of the student and the low hedge.
   p.y+=.27;actor.visible=false
 }else if(mode===1){let lim=(passenger?6:flying?8.6:riding?5.05:humanScale*(inside?2.35:5.45))*max(inside?.84:.6,followZoom);for(let r=.2;r<lim;r+=.19){let v=p.clone().addScaledVector(back,r);if(flying&&v.y<hallFlightFloor(v.x,v.z))break;if(!flying&&!vault&&(hit(v.x,v.z,true,v.y)||(!inside&&abs(v.x-cx)<2.98&&abs(v.z-cz)<2.98)))break;d=r}
 actor.visible=flying||d>humanScale*(inside?1.65:2.85);if(!actor.visible)d=0}
 cam.position.copy(p).addScaledVector(back,d);cam.position.y=clamp(cam.position.y,inside?.56:walkY(cam.position.x,cam.position.z)+.63,inside?(p.x<-10?8:3.36):flying?240:200)
 if(onFootView&&!basketball.busy&&!classActivities?.busy&&!characterActions?.posing&&!vault&&!proneTime){
  viewRoll=firstPersonStep(dt,run,lateral,landed,back,cam.position)
  p.copy(cam.position)
 }
 if(window.heliCamShake)heliCamShake(cam.position)
 if(flying&&mode===2)cam.position.copy(p)
 cam.lookAt(d?p.add(V(0,max(0,-pitch-.12)*3.1,0)):p.sub(back))
 if(viewRoll)cam.rotateZ(viewRoll)}
 cam.far=max(2050,dist+1280)
 cam.near=mode===2&&hideFpArms?.035*humanScale:onFootView?.060*humanScale:mode?.16*humanScale:clamp(cam.position.y*.12,.23,32)
 const onFootFov=clamp(2*atan2(.40,cam.aspect)*180/pi,71,86)
 cam.fov=onFootView?onFootFov+3*firstPersonView.sprint*firstPersonView.stride+2*firstPersonView.glance/.148:mode?69:(cam.aspect<.8?63:50)
 characterActions?.updateZoom(dt)
 cam.near*=siteScale;cam.far*=siteScale;cam.updateProjectionMatrix();sky.position.copy(cam.position).multiplyScalar(siteScale)
 world.visible=!inside&&(mode!==0||cam.position.y>76||(cam.position.z<111&&cam.position.z>-376&&cam.position.x>-286))
 if(now-lastMap>120){chart();lastMap=now;let p=mode?actor.position:target,best=1e6,name='';for(let s of outdoor){let l=Math.hypot(s[1]-p.x,s[2]-p.z);if(l<best){name=s[0];best=l}}
 $('mini').style.display=inside?'none':'block';$('loc').textContent=inside?roomName:!mode&&dist>176?(p.z<-220?'北区鸟瞰':'校园全景'):!mode&&abs(p.x)<11&&p.z>-142?'银杏广场':name}
 scene.fog.density=inside?.013:mode?.00155:clamp(.19/dist,.00034,.00155)
 scene.fog.density/=siteScale;if(!inside)for(const part of staticParts)part.o.visible=!mode||flying||part.center.distanceToSquared(cam.position)<part.limit*part.limit
 for(const tile of meadowTiles)tile.o.visible=!inside&&!snowy&&tile.center.distanceToSquared(cam.position)<max(tile.limit,grassRadius.value+16)**2
 fillGrass(cam.position);fillDistantGrass(cam.position);drift(cam.position);blowLeaves(cam.position,dt);cam.position.multiplyScalar(siteScale);winterFrame(dt);updateDriveAudio();captureClassroom();window.updateCampusFX?.(dt);window.updateFireworks?.(dt);window.visitFrame?.(dt);renderCampusView(onFootView);window.visitPhoto?.();renderedWinterFrames++;dirty=false}
 requestAnimationFrame(frame)}
window.__startCampus=async()=>{
 home(true);actor.position.set(0,walkY(0,14),14);yaw=0;pitch=.08;switchMode(1,false)
 cam.position.set(0,2.2,18.5).multiplyScalar(siteScale)
 cam.lookAt(V(0,1.8,6).multiplyScalar(siteScale))
 cam.updateMatrixWorld(true)
 world.visible=true;land.visible=true
 if(window.__rtActive&&typeof rtBuildTargets==='function'){
  rtBuildTargets()
  if(typeof rtTick==='function')rtTick(performance.now())
  if(typeof render.compileAsync==='function'&&rtTargets&&rtTargets.scene){
   const hadRoom=room.parent===project
   if(hadRoom)project.remove(room)
   render.setRenderTarget(rtTargets.scene)
   try{await render.compileAsync(scene,cam)}catch(e){console.warn('compileAsync',e)}
   finally{render.setRenderTarget(null);if(hadRoom)project.add(room)}
  }
 }
 last=fpsLast=performance.now();frame(last)
 $('load').style.display='none';window.ready=true
 if(typeof window.__onCampusReady==='function')window.__onCampusReady()
 setTimeout(()=>{if(typeof runJxDeferred==='function')runJxDeferred()},1200)
}
