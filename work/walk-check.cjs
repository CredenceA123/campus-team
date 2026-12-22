const { startTestGate } = require('./gate-test-helper.cjs')
const fs=require('fs'),path=require('path'),{chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const __gate = await startTestGate();
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1100,height:750}}),errs=[]
 p.on('pageerror',e=>{console.log(e.message);errs.push(e.message)});p.on('console',e=>{if(e.type()==='error')errs.push(e.text())})
 await p.goto(__gate.gameUrl,{timeout:180000})
 await p.waitForFunction(()=>window.ready,null,{timeout:90000})
 await p.waitForFunction(()=>{if(typeof rtEnterGame==='function'){if(window.__campusGateLocked||typeof rtState==='undefined'||!rtState.introShown)return false;rtEnterGame('walk');document.exitPointerLock?.();}return true},null,{timeout:15000});await p.waitForTimeout(120)
 const report=await p.evaluate(()=>{
 let errors=[],stats={points:0,ramps:0,checks:0,errors}
 function test(truth,what){stats.checks++;if(!truth)errors.push(what)}
 function travel(x,z,dx,dz,count){
   yaw=0;actor.position.set(x,walkY(x,z),z)
   let maxStep=0
   for(let i=0;i<count;i++){let y=actor.position.y;move(dx,dz);maxStep=max(maxStep,abs(y-actor.position.y))}
   return [...actor.position.toArray(),maxStep]
 }
 for(const [start,end] of westSteps.runs){
  const z=(start+end)/2
  const up=travel(-264,z,-.05,0,50),down=travel(-266.5,z,.05,0,50)
  test(up[1]>.76&&up[3]<.23&&down[0]>-264.1&&down[3]<.23,['西侧台阶',z,up,down])
 }
 for(const z of [-131.8,-83.8])test(travel(-265,z,-.05,0,60)[0]<-267.9,['篮球场西门',z])
 test(garageX===119&&shedX===99,'车库间距')
 go(30)
 for(let z of [-43,-92,-141]){
  for(const v of [7.96,9.49]){
   const up=travel(-42,z+v,.05,0,224)
   const down=travel(-30.8,z+v,-.05,0,224)
   test(up[0]>-31&&up[1]>.48&&up[3]<.22,['西门入厅',z,v,up])
   test(down[0]<-41.9&&down[3]<.22,['西门出厅',z,v,down])
  }
  const exit=travel(-30,z+7.96,.05,0,205)
  test(exit[0]>-20,['光荣榜右侧出口',z,exit])
  const entry=travel(-19.75,z+7.96,-.05,0,205)
  test(entry[0]<-29,['光荣榜右侧入口',z,entry])
 }
 for(const x of [-3,3]){
  const stair=travel(x,statueFront+.5,0,-.05,85)
  test(stair[1]>1&&stair[3]<.18,['孔子像登台',stair])
 }
 test(!trees.some(t=>clearEntrance(...t)),'图书馆与综合楼门前净空')
 test(travel(29,-116.5,.05,0,48)[1]>.39,'报告厅踏步')
 for(const x of links)for(const t of [-1,1]){
  const start=t>0?-189:groveWalk, end=t>0?groveWalk:-189
  const result=travel(x,start,0,t*.1,Math.round(abs(end-start)*10))
  test(abs(result[2]-end)<.1,['花园支路',x,t,result])
 }
 test(travel(-26,-178,-.083,.014,1000)[0]<-108.9,'花园主路')
 for(const t of [-1,1]){
  const climb=travel(diningFlight.x,-318,0,t*.04,211)
  const back=travel(climb[0],climb[2],0,-t*.04,211)
  test(climb[1]>6&&climb[3]<.19&&back[3]<.19&&abs(back[2]+318)<.08,['餐厅南北侧梯',t,climb,back])
  const b=t<0?arcMin:arcMax
  const front=travel(arcCenter+47.45*sin(b)+t*9*cos(b),tz-47.45*cos(b)+t*9*sin(b),-t*.04*cos(b),-t*.04*sin(b),155)
  test(front[1]>.31&&front[3]<.22,['两翼门前',t,front])
 }
 const lx=arcCenter+48.65*sin(arcMin),lz=tz-48.65*cos(arcMin)
 const library=travel(lx-4*cos(arcMin),lz-4*sin(arcMin),.04*cos(arcMin),.04*sin(arcMin),28)
 test(library[1]>.31,['图书馆入口',library])
 for(let t of [-1,1]){
  let a=arcEnd/3
  const bend=travel(fx+47*sin(a),fz+t*(42.18+47*cos(a)),.05*sin(a),t*.05*cos(a),88)
  test(bend[1]>=0&&bend[3]<.325,['弯道看台',t,bend])
 }
 const judge=travel(fx-26.15,fz+58,.05,0,155)
 test(!hit(fx+37.85,fz+22)&&judge[1]>2&&judge[3]<.325,['裁判台',judge])
 const down=travel(judge[0],judge[2],-.05,0,155)
 test(down[0]<fx-26&&down[3]<.325&&abs(down[1]-fieldBed)<.1,['裁判台下行',down])
 for(const z of [-67.5,-116.5]){
  const passage=travel(-38,z-14,0,.05,560)
  const entryZ=z+(z===-67.5?-9.6:9.6)
  const wall=travel(-43,z,.05,0,160)
  test(wall[0]<-40.3&&wall[0]>-41.1,['连廊西墙阻挡',z,wall])
  test(travel(-46,entryZ,.05,0,160)[0]>-38.1,['连廊西侧入口',entryZ])
  test(travel(-38,z,.05,0,80)[0]>-34.1,['连廊东侧通道',z])
  test(passage[2]>z+13.9,['教学楼连廊',passage])
 }
 const bath=travel(45,-378.5,.05,0,500),arch=travel(100,-358,0,-.05,450)
 test(bath[0]>69.9,['男生公寓至澡堂',bath])
 test(arch[2]<-380,['开水房拱门',arch])
 for(const side of [-1,1]){
  const aisle=travel(fx+side*47,fz+26.6,side*.05,0,88)
  test(aisle[1]>=0&&aisle[3]<.325,['看台过道',side,aisle])
  const wing=travel(76.8,-318+side*18.6+3,.05,0,75)
  test(wing[1]>.9,['旧食堂侧梯',side,wing])
 }
 const heart=travel(0,-55,0,-.05,40)
 test(heart[1]>.68,['心声台阶',heart])
 const corridor=travel(34.2,-53,0,-.05,560)
 test(corridor[2]<-80,['连廊',corridor])
 air=4.55**2/26;vy=0
 const jump=travel(fx+47.6,fz+16,.05,0,4)
 test(jump[1]>fieldBed+.6&&air<.06,['跳上首排',jump,air])
 air=vy=0
 test(stageRise*siteScale>1.4&&stageRise*siteScale<1.7,'台面高度')
 for(let z of [-231.5,-425.8])test(travel(-154,z,.1,0,233)[0]>-131,'操场接路 '+z)
 for(const t of [-1,1]){
  const z=fz+t*8.27
  const [x,y,,step]=travel(fx-45,z,-.06,0,94)
  test(x<fx-50.5&&abs(y-fieldBed-.044-stageRise)<.01&&step<.12,'登台'+t)
  const [,,end]=travel(fx-49,z,0,-.06*t,138)
  test(abs(end-fz)<.08,'台面'+t)
  const [exit]=travel(fx-49,z,.06,0,72)
  test(exit>fx-45,'下台'+t)
 }
 for(let i=0;i<spots.length;i++){
   go(i);let [name,x,z]=spots[i]
   test(!hit(x,z)&&actor.position.distanceTo(V(x,walkY(x,z),z))<.01,name+' 初始位置')
   let free=false
   for(let k=0;k<12;k++){let [a,b,c]=travel(x,z,sin(k*pi/6)*.105,cos(k*pi/6)*.105,12);if(Math.hypot(a-x,c-z)>1.07)free=true}
   test(free,name+' 离开落点');stats.points++
 }
 for(let i of [14,17,18,19]){
  go(i);let entry=actor.position.clone()
  for(let n=0;n<133&&!inside;n++)move(0,-.09)
  test(inside&&roomName==='宿舍内景','入宿舍 '+i)
  for(let n=0;n<14&&inside;n++)move(0,.085)
  test(!inside&&abs(actor.position.z-entry.z)<.1&&abs(actor.position.x-entry.x)<10,'出宿舍 '+i)
 }
 go(20)
 for(const offset of [-2.7,0,2.7]){
  const up=travel(66,-318+offset,.05,0,448),down=travel(88.4,-318+offset,-.05,0,448)
  test(up[0]>88.3&&up[1]>=dining.height&&up[3]<.2,['餐厅上楼',offset,up])
  test(down[0]<66.1&&down[3]<.2,['餐厅下楼',offset,down])
 }
 for(let [x,z,dx,dz,n] of [[70,-318,0,.2,815],[70,-155,-.2,0,255],[128,-277,.2,0,82]]){
   let [u,,v]=travel(x,z,dx,dz,n)
   test(Math.hypot(u-x-dx*n,v-z-dz*n)<.05,['通道',x,z,u,v])
 }
 go(11)
 test(abs((walkY(fx,fz)+2-.073)*siteScale+1)<1e-6,'草坪下降一米')
 test(abs((walkY(fx+42,fz)+2-.065)*siteScale+1)<1e-6,'跑道下降一米')
 for(let i=0;i<3;i++)test(abs((gateBarY(i)-(2.08+.235*i))*siteScale-4)<1e-6,'横杆上移四米 '+i)
 for(const r of fieldExits){
  const P=r.point
  // Check every tread, both landings and the surface outside the gate.
  const level=(x,z,k)=>test(abs(walkY(...P(x,z))-(fieldBed+.044+k*stepRise))<.001,[r.name,'台阶',k])
  for(let i=0;i<lowerSteps;i++)level(stairFoot+(gateInner-stairFoot)*(i+.5)/lowerSteps,72,i+1)
  level(gateCentre,72,lowerSteps)
  for(let i=0;i<upperSteps;i++)level(gateCentre,turnZ+(gateZ-turnZ)*(i+.5)/upperSteps,lowerSteps+i+1)
  level(gateCentre,gateZ+.5,lowerSteps+upperSteps)
  for(const lane of [-2.45,-1.9,0,1.9,2.45])for(const j of [-1,1]){
   const x=gateCentre+lane,z=72.78+lane*.8
   const path=[P(44+lane,99),P(44+lane,92),P(x,gateZ+2),P(x,gateZ),P(x,turnZ),P(x,z),P(stairFoot,z),P(35,z)]
   if(j>0)path.reverse()
   for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[c,e]=path[i],n=Math.ceil(Math.hypot(c-a,e-b)/.07)
    const [u,y,v,h]=travel(a,b,(c-a)/n,(e-b)/n,n)
    test(Math.hypot(u-c,v-e)<.05&&h<.09,[r.name,lane,j,i,u,v,h])
   }
   stats.ramps++
  }
  for(const side of [-1,1]){
   for(const d of [turnZ+.65,gateZ-2,gateZ]){
    const [xx]=travel(...P(gateCentre,d),r.s*side*.08,0,50)
    test(abs(xx-fx-r.s*gateCentre)>2.4&&abs(xx-fx-r.s*gateCentre)<2.98,[r.name,'门柱及扶手',d,side,xx])
   }
   const [xx]=travel(r.x,r.z0+1.1*r.t,.08*side,0,55)
   test(abs(xx-r.x)>4.3,[r.name,'门外横穿',xx])
   const [,,zz]=travel(...P(44,72),0,r.t*side*.08,65)
   test(abs(zz-fz)>straightEnd&&abs(zz-fz)<turnZ,[r.name,'下段侧墙',zz])
  }
  const [u]=travel(...P(44,62),-r.s*.2,0,30)
  test(abs(u-fx-38*r.s)<.01,[r.name,'通往跑道',u])
  test(hit(...P(50.35,straightEnd+1.28)),r.name+' 灯杆')
 }
 test(Math.abs((fx+41.35-stoneX)*siteScale-2.5)<1e-6,'校训石左移距离')
 test(hit(stoneX,stoneZ)&&!hit(-160.75,-234.9),'校训石新旧底座')
 test(travel(stoneX,stoneZ+3,0,-.08,60)[2]>stoneZ+.6,'校训石正面')
 test(travel(stoneX,stoneZ+2,.08,0,70)[0]>stoneX+5.4,'绕开校训石')
 test(travel(-136,-100,-.68,0,20)[0]>-141,'篮球场围网')
 updateCourtDoors({x:-141,z:-131.8})
 test(!gateTie.visible&&courtDoors.every(d=>abs(d.leaf.rotation.y-d.angle)>1.4),'北门开启')
 updateCourtDoors({x:-130,z:-131.8})
 test(gateTie.visible&&courtDoors.every(d=>abs(d.leaf.rotation.y-d.angle)<.24),'北门复位')
 test(travel(-136,-132,-.68,0,20)[0]<-146,'篮球场入口')
 test(travel(-221,-205,-.68,0,42)[0]>-228.5,'池壁')
 test(travel(px+5,pz,-.125,0,40)[1]>2.86,'亭台石阶')
 for(let id of [4,5,6,8])for(let descending of [false,true]){
  let route=gardenPaths[id][1].slice().reverse()
  if(id===4)route.push([px+3.8,pz],[px,pz])
  if(descending)route.reverse()
  let [u,v]=route[0];actor.position.set(u,walkY(u,v),v);yaw=0
  let bad=null
  for(let [x,z] of route){
   let dx=x-u,dz=z-v,n=Math.ceil(Math.hypot(dx,dz)/.075)
   for(let j=0;j<n;j++)move(dx/n,dz/n)
   if(Math.hypot(actor.position.x-x,actor.position.z-z)>.13){bad=[id,x,z,actor.position.toArray(),walkY(x,z),hit(x,z)];break}
   u=x;v=z
  }
  test(!bad,bad)
 }
 for(const t of [-1,1]){
  const end=shedZ+t*shedD/2
  test(t*(travel(shedX,end+2*t,0,-.25*t,Math.ceil((shedD+4)*4))[2]-shedZ)<-shedD/2,'车棚双向进出 '+t)
  test(hit(shedX+t*(shedW/2-.26),shedZ),'车棚侧墙 '+t)
  test(hit(shedX+2,end-.12*t)&&hit(shedX-2,end-.12*t),'车棚门两侧 '+t)
 }
 test(travel(fx-57.55,fz-10.7,0,.25,86)[2]>fz+10.5,'主席台实体平台')
 const northRamp=travel(garageX,-173,0,.5,76)
 test(northRamp[2]<-139.6&&northRamp[1]<-3.6,'北车库底端')
 test(travel(garageX,-141,0,-.5,64)[2]<-172.95,'北车库上坡')
 test(hit(-252,-50.5)&&hit(-252,-17.5)&&hit(-267,-35),'排球场围网')
 for(const z of [-35,-66]){
  test(!hoops.some(([x,v])=>abs(x+252)<8&&abs(v-z)<14),['排球场无篮球架',z])
  test(hit(-252,z)&&!hit(-245.6,z)&&!hit(-252,z+7)&&!hit(-252,z-7),['排球网及两侧通道',z])
 }
 test(travel(53,-130,0,.25,106)[2]>-104,'报告厅院落')
 test(!hit(-240,-53)&&hit(-240,-20)&&hit(-240,-35),'球场围网出入口')
 let ram=travel(garageX,-14,0,-.5,76)
 test(ram[2]>-47.4&&ram[1]<-3.6,'车库底端')
 test(travel(garageX,-46,0,.5,64)[2]>-14.05,'车库上坡')
 for(const z of [-35,-152]){
  const right=travel(garageX,z,.05,0,116)
  test(right[0]>garageX+3.8&&right[0]<garageX+garageHalf,['车库挡墙',z,right])
  test(hit(eastFence,z)&&!hit(eastFence-.85,z),['东侧栅栏',z])
 }
 test(travel(0,-13,0,-.68,36)[2]>-23,'绿化池')
 test(travel(-10,-27,.68,0,36)[0]<-5.6,'池侧防穿越')
 test(travel(-48,-28,0,-.68,33)[2]>-36,'楼身防穿越')
 go(outdoor.length)
 for(let s of [1,-1]){
 let x=travel(3.59,s>0?rearDoor:-3.45,.09,0,24)[0]
 test(x>5.55,'教室门 '+s)
 }
 test(travel(5.875,-5,0,.1,100)[2]>4.96,'走廊')
 test(travel(1.36,4.75,0,-.15,58)[2]<-3.61,'教室过道')
 test(travel(1.36,1,.26,0,6)[0]<2.19,'书桌')
 test(travel(28,3.3,0,-.2,35)[2]<-3.65,'宿舍过道')
 test(travel(-34,8,0,-.3,48)[2]<-4.4,'礼堂过道')
 go(13)
const result={forestCounts,px,pz,scale:project.scale.x}
let checkRoad=[]
for(let [n,r] of roads9.entries()){
 let bad=[],total=0
 for(let offset of [-3.22,-2.35,-1.3,0,1.3,2.35,3.22]){
  let prev=false
  for(let [x,z,u,v] of r.frames){
    let blocked=x+u*offset<=145.5 && hit(x+u*offset,z+v*offset)
    if(blocked&&!prev)bad.push([offset,+x.toFixed(2),+z.toFixed(2)])
    if(blocked)total++
    prev=blocked
  }
 }
 checkRoad.push({bad,total})
}
result.roads=checkRoad
let high=[0,0]
for(let x=-118;x<=55;x+=.25)for(let z=-330;z<=-270;z+=.25){
 let id=x>=-53?1:0;high[id]=max(high[id],hill(x,z)*siteScale)
}
result.high=high
result.pHeight=pavilionStepY(px,pz)*siteScale
stats.extra=result
test(forestCounts.length===4&&forestCounts.every(n=>n>0),'四个林区')
test(Math.abs(high[0]-14.375)<.1&&Math.abs(high[1]-12.5)<.1,'山坡峰值')
test(roads9.length===7&&abs(carriageWidth*siteScale-14.0625)<1e-5,'路宽 14.0625 m')
test(project.scale.x===1.953125&&body.getWorldScale(V()).distanceTo(V(1.5625,1.5625,1.5625))<.00001&&project.scale.z===project.scale.x&&project.scale.y===project.scale.z,'模型比例')
test(hill(-82,-255)===0,'④ 区未抬高')

test(checkRoad.every(r=>!r.total),'② 校内路面无障碍')
let contactTests=[]
for(let r of roads9) {
 let [x,z]=r.frames[0]
 actor.position.set(x,walkY(x,z),z);yaw=0
 let worst=0
 for(let [u,v] of r.frames.slice(1)){
  if(u>145.5)break
  move(u-x,v-z);x=u;z=v
  worst=max(worst,Math.hypot(actor.position.x-x,actor.position.z-z))
 }
 contactTests.push(worst)
 test(worst<.04,'沥青路中心通行')
}
result.movement=contactTests
for(let i of [4,5,6,8]){
 let maxDelta=0
 let pts=gardenPaths[i][1],last=0
 for(let j=1;j<pts.length;j++){
  let p=pts[j-1],q=pts[j]
  let h=walkY((p[0]+q[0])/2,(p[1]+q[1])/2)
  if(j>1)maxDelta=max(maxDelta,abs(last-h))
  last=h
 }
 test(maxDelta<=.28,'③ 石阶起伏可行走')
}

 go(0);animateStudent(0,false);project.updateMatrixWorld(true)
 const size=new T.Box3().setFromObject(body,true).getSize(V())
 stats.student=size.toArray()
 // Test all wind phases by expanding each triangle by the shader's maximum displacement.
 const flags=[],branches=[],eastRows=new Set()
 for(const {area,g,m,inst} of batches.values()){
  const flag=area==='田径场 · 东侧旗台'&&g===cloth
  const crown=m===leafMat
  const seat=area==='田径场 · 东看台'&&g.name==='stadium-seat'
  if(!flag&&!crown&&!seat&&g!==bough&&g!==trunk)continue
  for(const [matrix] of inst){
   const [x,y,z]=V().setFromMatrixPosition(matrix).toArray()
   if(seat){eastRows.add(y);continue}
   if(abs(x-fx-49.64)>23||abs(z-fz)>32)continue
   const pos=g.attributes.position,idx=g.index
   const points=Array.from({length:pos.count},(_,i)=>{
    const p=V().fromBufferAttribute(pos,i),bend=max(0,p.y+.45)*.065
    const d=flag?V(0,.018*p.x,.048*p.x):crown?V(1.45*bend,0,.75*bend):V()
    return new T.Box3(p.clone().sub(d),p.add(d)).applyMatrix4(matrix)
   })
   if(flag){flags.push(points.reduce((b,p)=>b.union(p),new T.Box3()));continue}
   for(let i=0;i<(idx?idx.count:pos.count);i+=3){
    const b=new T.Box3()
    for(let j=i;j<i+3;j++)b.union(points[idx?idx.getX(j):j])
    branches.push(b)
   }
  }
 }
 test(flags.length===3,'三面旗')
 test(flags.every(f=>!branches.some(b=>b.intersectsBox(f))),'旗面风动净空')
 stats.eastRows=eastRows.size
 stats.seatRatio=(Math.min(...eastRows)+.024-fieldBed-.061)*siteScale/size.y
 test(eastRows.size===5&&stats.seatRatio>.41&&stats.seatRatio<.49,'看台排数和座面相对高度')

 stats.bike=scooter.getWorldScale(V()).toArray()
 stats.trees=trees.length
 test(size.distanceTo(V(.9721077217658208,2.710309456689913,.5127751633797075))<.00001,"学生与接力版10同尺寸")
 test(stats.bike.every(v=>Math.abs(v-1.953125)<.0001),"骑行车与环境同步")
 for(let z of [-43,-92,-141]){
    test(hit(-25.65,z+11.65)&&!hit(-25.65,z+10.35),['门廊薄墙',z])
    test(hit(-114,z+12)&&!hit(-114,z),['西端低楼与凹院',z])
    let [x,y,v]=travel(-30.94,z+16,0,-.08,145)
    test(v<z+9.8-doorInset&&v>z+9.1-doorInset&&y>.48,['门廊台阶',x,y,v])
 }
 for(let side of [-1,1])for(let i=0;i<5;i++)test(!hit(side*(10.8+i*2.05),-23.91),'南门通道'+i)
 for(let x of timeBeds)test(hit(x,-205),'花坛碰撞 '+x)
 for(let x of [-81.7,-61])test(!hit(x,-205),'花坛间通道 '+x)
 test(arcRoad.at(-1)[1]>-164,'综合楼环路南段')
 test(trees.every(([x,z])=>!reserved21(x,z)),'树干与道路和建筑净距')
 test(hit(92,-318)&&hit(85,-226)&&!hit(75,-232)&&walkY(75,-232)>3.78,'食堂入口碰撞')
 for(let z of [-193,-192,-191])test(Array.from({length:153},(_,i)=>!hit(-110+i*.5,z)).every(Boolean),'时光路柏油路'+z)
 for(let road of roads9.filter(r=>r.link)){
  test(road.frames.every(([x,z,u,v])=>[-3.74,3.74].every(d=>!hit(x+u*d,z+v*d))),'弯道边缘通行')
  test(road.frames.every((p,i,a)=>!i||p[2]*a[i-1][2]+p[3]*a[i-1][3]>.985),'转弯平滑')
 }
 test(roads9[4].frames.every(([x,z])=>Math.hypot(x-cx,z-cz)>23+roadRadius+.34),'纪念塔圆环净距')
 test(roads9[1].frames.at(-1)[0]<=20&&roads9[5].frames.at(-1)[0]>=-21.45,'广场两侧接路')
 for(const z of [-212,-198])test(Array.from({length:149},(_,i)=>-107+i*.5).every(x=>enclosed(x,z,bedRoadOutline)&&!hit(x,z)), '花坛外侧通行 '+z)
 for(const x of [-81.7,-61,-105,-36])test(Array.from({length:29},(_,i)=>-212+i*.5).every(z=>enclosed(x,z,bedRoadOutline)&&!hit(x,z)), '花坛间通行 '+x)

 test(trees.filter(([x,z])=>x>-114&&x<-84&&z>-188&&z<-158).length===4&&trees.filter(t=>t[5]===4&&t[2]>=15).length===5,'教学楼前新增大树')
 test(Array.from({length:83},(_,i)=>!hit(-109,-182+.24*i)).every(Boolean),'教学楼小路')
 test(Array.from({length:117},(_,i)=>{let z=-256+.2*i;return !hit(74.6,z)&&abs(walkY(74.6,z)-walkY(74.6,z+.2))<.24}).every(Boolean),'允升堂上楼')
 test(gardenPaths[2][1].every(([x,z])=>walkY(x,z)>hill(x,z)&&!hit(x,z)),'小绵山西步道')
 test(gardenPaths[0][1].slice(0,10).every(([x,z])=>!hit(x,z)),'西入口')
 test(hit(sxGarden,szGarden)&&hit(eastX,eastZ),'两处石像')
 test(travel(44,-257,.125,0,244)[0]>74,'北面接路')
 test(travel(62,-218,.125,0,100)[0]>74,'南面接路')
 test(travel(70,-257,0,.125,312)[2]>-219,'食堂外墙人行道')
  home(true);return stats
 })
 console.log(JSON.stringify(report))
 fs.writeFileSync('positions.json',JSON.stringify(await p.evaluate(()=>({px,pz,sxGarden,szGarden,gardenPaths,blocks:blocks.filter(o=>o.w*o.d>2),trees,fx,fz}))))
 await p.evaluate(()=>go(13));await p.waitForFunction(()=>!dirty);await p.screenshot({path:'look.jpg'})
  await p.evaluate(()=>{window.__campusAerialAllowed=true;window.__campusApplyAerialAccess(true);north();pitch=1.38;dist=298;target.set(-5,1,-254);dirty=true});await p.waitForFunction(()=>!dirty);await p.screenshot({path:'north.jpg'})
 await p.click('#mapOpen');await p.locator('#places button').nth(26).click()
 await p.waitForFunction(()=>!dirty)
 await p.keyboard.down('w');await p.waitForTimeout(620);await p.keyboard.up('w')
 assert(await p.evaluate(()=>actor.position.z > -429.6 && mode===1))
 await p.keyboard.press('3');await p.keyboard.press('KeyF');await p.click('#tour');await p.waitForTimeout(300);await p.click('#tour')
 await p.setViewportSize({width:390,height:844});await p.click('#mapOpen');await p.locator('#places button').last().click()
 await p.waitForFunction(()=>!dirty);assert(await p.evaluate(()=>inside&&roomName==='礼堂内景'))
 console.log('browser errors',errs);assert.equal(errs.length,0);assert.equal(report.errors.length,0)
}finally{await browser.close();await __gate.stop()}
})().catch(e=>{console.log(e);process.exit(1)})
