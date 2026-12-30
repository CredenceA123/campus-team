// Inserted inside the 647 room builder, where deskTransform applies to every part.
// Rows start at the lectern. Columns run from exterior windows to corridor.
const memoryAtlas=jxPhoto('ATLAS_desk647memories',true)
memoryAtlas.roughness=.72
memoryAtlas.color.setRGB(1.34,1.36,1.38)
const cardAtlas=jxPhoto('ATLAS_desk647cards')
cardAtlas.roughness=.58
cardAtlas.color.copy(memoryAtlas.color)
const sixAtlas=jxPhoto('ATLAS_desk647six')
sixAtlas.roughness=.68
sixAtlas.color.copy(memoryAtlas.color)
const detailAtlas=jxPhoto('ATLAS_desk647details')
detailAtlas.roughness=.53
detailAtlas.color.copy(memoryAtlas.color)
function memorySeat(i,j){
 if(i===6&&j===classRows[2]-2)return 12
 if(i===5&&j===5)return 11
 if(i===4&&j===3)return 5
 if(i===6&&j===1)return 6
 if(i===3&&j===1)return 7
 if(i===4&&j===2)return 8
 if(i===6&&j===0)return 9
 if(i===0&&j===2)return 10
 if(i===3&&j===0)return 4
 if(i===3&&j===2)return 1
 if(i===8&&j===classRows[2]-1)return 2
 if(i===0&&j===3)return 3
 return 0
}
function memoryDesk(id,x,z){
 const y=.784,ivory=0xeae1c8
 const box=(u,h,v,w,t,d,c,a=0)=>B(x+u,y+h,z+v,w,t,d,c,a)
 const cyl=(u,h,v,r,t,c)=>Y(x+u,y+h,z+v,r,t,c)
 const dot=(u,h,v,w,t,d,c)=>E(x+u,y+h,z+v,w,t,d,c)
 // Batch the printed surfaces into one indexed mesh per desk.
 const pos=[],normals=[],texcoords=[],indices=[]
 function printMesh(g,u,h,v,flat=false){
  if(flat)g.rotateX(-pi/2)
  g.translate(u,h,v)
  const offset=pos.length/3
  for(const i of g.index.array)indices.push(i+offset)
  pos.push(...g.attributes.position.array)
  normals.push(...g.attributes.normal.array)
  texcoords.push(...g.attributes.uv.array)
 }
 function finish(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2))
  g.setIndex(indices)
  put(g,id===12?detailAtlas:id>=5?sixAtlas:id===4?cardAtlas:memoryAtlas,white,x,y,z,1,1,1)
 }
 // Atlas islands use source pixel coordinates, measured from top left.
 // Tile 6 is the second toy on desk 10.
 function uv(g,sample,tile=id===11?7:id-5){
  const size=[[1279,1706],[3669,2752],[1616,1080],[1440,1118],[1937,1280],[1706,1280],[1216,2640],[1870,1197]][tile]
  const a=g.attributes.uv
  for(let k=0;k<a.count;k++){
   const [s,t]=sample(a.getX(k),1-a.getY(k))
   if(id===12)a.setXY(k,s/2394,1-t/2130)
   else if(id>=5)a.setXY(k,(tile%4+s/size[0])/4,1-(Math.floor(tile/4)+t/size[1])/2)
   else if(id===4)a.setXY(k,s/1280,1-t/553)
   else a.setXY(k,(id===1?1344+s:id===2?s:s*.75)/3072,1-(id===3?1320+t*.75:t)/2304)
  }
  return g
 }
 function patch(u,h,v,w,d,coords,flat=false){
  if(Array.isArray(coords)){
   const [l,top,r,bottom]=coords
   printMesh(uv(new T.PlaneGeometry(w,d),(a,b)=>[l+a*(r-l),top+b*(bottom-top)]),u,h,v,flat)
  }else printMesh(uv(new T.PlaneGeometry(w,d,24,24),coords),u,h,v,flat)
 }
 function card(u,v,w,h,coords,c,base=0){
  box(u,base+h/2,v,w,h,.004,c)
  patch(u,base+h/2,v+.0024,w,h,coords)
 }
 function label(u,h,v,r,t,coords){
  const [l,top,right,bottom]=coords
  const g=new T.CylinderGeometry(r,r,t,24,1,true,-1.31,2.62)
  uv(g,(a,b)=>[l+(right-l)*(.5+.5*sin((a-.5)*2.62)),top+b*(bottom-top)])
  printMesh(g,u,h,v)
 }
 // Photograph coordinates, clockwise from upper left.
 function quad(l,t,r,q,R,Q,L,T){
  return (a,b)=>[(l+(r-l)*a)*(1-b)+(L+(R-L)*a)*b,(t+(q-t)*a)*(1-b)+(T+(Q-T)*a)*b]
 }
 if(id===11||id===12){
  const notebook=mat({map:texture(896,1152,g=>{
   g.fillStyle='#faf5df';g.fillRect(0,0,896,1152)
   g.fillStyle='#b6c8ce'
   for(let h=128;h<1130;h+=64)g.fillRect(42,h,812,2)
   g.fillStyle='#c89b90';g.fillRect(93,42,2,1050)
   const notes=id===11?['遗传系谱图 · 错题整理','Ⅰ. 先看亲子关系，再判断显隐性。','双亲正常，女儿患病 → 常染色体隐性','患病个体 aa，正常个体 A_','Ⅱ. 由子代反推亲本','P          Aa    ×    Aa','配子      A、a       A、a','子代      AA   Aa   Aa   aa','表现型    正常  ∶  患病  =  3 ∶ 1','Ⅲ. 注意题目中的条件！','已知正常  →  排除 aa','P（携带者 | 正常） = 2 / 3','易错点：不要直接写成 1 / 2。']:
   ['三角函数 · 公式整理','sin(α ± β) = sin α cos β ± cos α sin β','cos(α ± β) = cos α cos β ∓ sin α sin β','sin 2α = 2 sin α cos α','cos 2α = 1 − 2 sin² α','例 1   求 sin 75° 的值。','解：sin(45° + 30°)','    = (√6 + √2) / 4','例 2   求 f(x) = sin x + √3 cos x 的值域。','f(x) = 2 sin(x + π/3)','所以  −2 ≤ f(x) ≤ 2','复习：辅助角、周期与对称轴。']
   notes.forEach((s,i)=>{
    g.fillStyle=i===0||s.startsWith('例')||s.includes('注意')?'#ac4137':'#254573'
    g.font=i?'32px KaiTi, serif':'bold 43px KaiTi, serif'
    g.fillText(s,113,116+64*i+sin(i*3)*3,718)
   })
   g.fillStyle='#c74b38';g.fillRect(116,126,400,3)
  })})
  const u=id===11?-.143:0
  if(id===12)box(0,.004,.032,.233,.008,.302,ivory)
  put(plane,notebook,white,x+u,y+(id===11?.0322:.0085),z+(id===11?.08:.032),id===11?.178:.231,id===11?.229:.298,1,0,-pi/2)
 }
 if(id===12){
  // Three upright portraits, spaced inside a single 15 x 5 cm strip.
  box(0,.024,-.217,.15,.052,.002,ivory)
  const portraits=[
   [950,193,949,763,78,745,111,177],
   [961,801,939,1352,78,1354,108,779],
   [936,1448,889,1996,64,1941,99,1394]
  ]
  portraits.forEach((corners,i)=>{
   const u=(i-1)*.049
   box(u,.025,-.215,.037,.05,.001,white)
   patch(u,.025,-.2143,.034,.048,quad(...corners))
  })
  return finish()
 }
 if(id===11){
  // The source was taken from the lectern. The photo faces the aisle.
  const paper=0xe3ded2
  box(.139,.003,.035,.252,.006,.327,paper)
  // Reconstruct a legible practice sheet; the source photograph is oblique.
  const genetics=mat({map:texture(1024,1408,g=>{
   g.fillStyle='#f8f5ea';g.fillRect(0,0,1024,1408)
   const ink='#252c30'
   function line(x,y,r,b){g.beginPath();g.moveTo(x,y);g.lineTo(r,b);g.stroke()}
   function txt(s,x,y,n=26,bold=false){
    g.fillStyle=ink;g.font=(bold?'bold ':'')+n+'px "Microsoft YaHei",sans-serif';g.fillText(s,x,y)
   }
   g.strokeStyle=ink;g.lineWidth=2
   txt('高中生物学     /     遗传与进化',57,69,24)
   txt('班级 _______    姓名 __________',634,69,22)
   line(55,89,969,89)
   txt('遗传系谱图的分析与概率计算',222,158,42,true)
   txt('19.（14 分）下图为某家族中一种单基因遗传病的系谱图。已知该病',57,228)
   txt('不伴随新的基因突变，相关基因用 A、a 表示，性状完全外显。',93,272)
   g.lineWidth=3
   function symbol(x,y,female,affected,index){
    g.beginPath()
    if(female)g.arc(x,y,17,0,Math.PI*2);else g.rect(x-17,y-17,34,34)
    g.fillStyle=affected?ink:'#f8f5ea';g.fill();g.stroke()
    if(index)txt(index,x+24,y+9,22)
   }
   for(let i=0;i<3;i++)txt(['Ⅰ','Ⅱ','Ⅲ'][i],108,360+123*i,29)
   line(287,350,469,350);line(378,350,378,410);line(266,410,490,410)
   line(266,410,266,473);line(490,410,490,473);line(490,473,662,473)
   line(576,473,576,534);line(482,534,670,534)
   line(482,534,482,596);line(670,534,670,596)
   symbol(287,350,false,false,1);symbol(469,350,true,false,2)
   symbol(266,473,true,true,1);symbol(490,473,false,false,2);symbol(662,473,true,false,3)
   symbol(482,596,false,true,1);symbol(670,596,true,false,2)
   ;['正常男性','正常女性','患病男性','患病女性'].forEach((s,i)=>{
    symbol(786,365+i*63,i%2,i>1);txt(s,822,374+i*63,24)
   })
   g.lineWidth=1.6
   const questions=['（1）该病的遗传方式为 ____________。请写出判断依据。（4 分）',
    '（2）写出 Ⅱ-2 和 Ⅱ-3 的基因型，并用遗传图解说明。（6 分）',
    '（3）Ⅲ-2 携带致病基因的概率是多少？请写出计算过程。（4 分）']
   questions.forEach((s,i)=>{
    const y=[719,895,1168][i]
    txt(s,54,y,26,true)
    for(let j=1;j<=(i===1?4:2);j++)line(77,y+54*j,946,y+54*j)
   })
   txt('生物学专项练习     ·     第  6  页',355,1362,21)
  })})
  put(plane,genetics,white,x+.14,y+.007,z+.035,.235,.323,1,0,-pi/2)
  // Red panda on the left notebook, facing the seated student.
  const fur=0xc95b2e, paws=0x402521, cream=0xffebcb
  function panda(a,h,b,w,t,d,c){dot(-.174+a,.032+h,.155+b,w,t,d,c)}
  for(let k=0;k<8;k++)panda(.012+.007*k,.01+.002*k,-.005+.0007*k*k,.009,.009,.009,k%2?0xe99753:0x874130)
  panda(0,.019,0,.019,.019,.016,paws)
  panda(0,.024,0,.020,.016,.017,fur)
  panda(0,.048,.003,.026,.021,.021,fur)
  for(const s of [-1,1]){
   panda(s*.019,.064,.003,.009,.011,.007,cream)
   panda(s*.019,.064,.007,.006,.008,.005,paws)
   panda(s*.014,.043,.016,.011,.009,.006,cream)
   panda(s*.01,.048,.021,.004,.005,.003,paws)
   panda(s*.01,.050,.024,.0013,.0013,.001,white)
   panda(s*.01,.056,.021,.005,.002,.002,cream)
   panda(s*.012,.007,.012,.009,.007,.010,paws)
   panda(s*.015,.021,.012,.006,.009,.006,paws)
  }
  panda(0,.041,.023,.01,.007,.005,cream)
  panda(0,.044,.028,.0035,.0025,.002,paws)
  box(-.143,.012,.081,.242,.024,.241,0xb3a79b)
  for(let n=0;n<4;n++)box(-.143,.024+n*.002,.081,.239,.0018,.24,paper,.012*n)
  patch(-.143,.0316,.081,.232,.235,quad(1256,569,906,400,1128,310,1280,375),true)
  // Translucent pink organiser, notebooks, tape, metal tubes and pens.
  box(-.151,.036,-.137,.236,.072,.126,0xc18985)
  patch(-.151,.037,-.0736,.234,.068,quad(1302,491,1448,553,1441,626,1303,607))
  box(-.151,.073,-.137,.232,.002,.121,0x82685b)
  card(-.211,-.187,.101,.158,quad(1606,222,1750,253,1743,301,1600,272),0x36465e)
  card(-.098,-.142,.076,.126,quad(1385,345,1486,365,1484,477,1385,442),ivory)
  for(const u of [-.242,-.202]){
   cyl(u,.103,-.116,.018,.072,0xaaa6a2)
   label(u,.104,-.116,.0183,.068,[1649,344,1691,440])
   cyl(u,.141,-.116,.018,.005,0xd2c9b9)
   cyl(u,.144,-.116,.013,.002,0x6a6765)
  }
  cyl(-.156,.088,-.106,.026,.03,0xe1d7bc)
  cyl(-.156,.103,-.106,.019,.001,0x988665)
  for(let k=0;k<5;k++){
   const h=.052+.015*(k%3),u=-.05-.012*k
   cyl(u,.073+h/2,-.099,.004,h,[0x9a9dbe,ivory,0x343443,0xafd372,0x738caa][k])
   cyl(u,.074+h,-.099,.004,.004,0xeeeeeb)
  }
  function rear(u,w,src){
   box(u,.044,-.217,w,.094,.002,0xe6dbc6)
   const panel=uv(new T.PlaneGeometry(w,.091,16,12),src)
   panel.rotateY(pi)
   printMesh(panel,u,.0455,-.2183)
  }
  rear(.097,.185,quad(1057,811,1352,681,1336,838,986,992))
  rear(-.153,.169,quad(1517,604,1753,518,1685,661,1446,772))
  return finish()
 }
 if(id===5){
  patch(0,.001,0,.578,.436,quad(918,278,947,1473,132,1657,115,147),true)
  // Rounded pencil pouch and April desk calendar.
  dot(-.165,.031,-.147,.107,.031,.058,0xf3ddd5)
  const pouch=new T.PlaneGeometry(.197,.097,32,16),p=pouch.attributes.position
  for(let i=0;i<p.count;i++){
   const a=p.getX(i)/.099,b=p.getY(i)/.049
   p.setXYZ(i,p.getX(i)*(1-.16*b*b),p.getY(i)*(1-.25*a*a),.036-.019*(a*a+b*b))
  }
  pouch.computeVertexNormals()
  printMesh(uv(pouch,(a,b)=>[987-225*b,300+337*a]),-.165,.034,-.147,true)
  card(.034,-.199,.117,.117,quad(1228,859,1228,1087,953,1044,948,859),ivory)
  box(.034,.004,-.19,.122,.008,.037,0xd6b89a)
  return finish()
 }
 if(id===6){
  const sample=quad(319,1090,2227,57,3461,682,1427,2688)
  patch(0,.001,0,.578,.436,(a,b)=>sample(a/(1.42-.42*a),b/(1.15-.15*b)),true)
  return finish()
 }
 if(id===7){
  // A 10 cm tray with two separate sketch slips and a hinged cat mirror.
  box(-.177,.002,-.168,.1,.004,.076,ivory)
  card(-.177,-.203,.099,.096,quad(308,190,984,197,966,585,351,575),ivory,.004)
  patch(-.194,.0044,-.154,.061,.04,quad(352,589,649,596,650,775,332,741),true)
  card(-.147,-.157,.034,.064,quad(664,411,875,413,889,803,667,779),0xf6cabb,.004)
  box(-.177,.008,-.131,.1,.012,.002,ivory)
  card(-.089,-.16,.067,.068,quad(1019,399,1498,520,1332,932,932,765),0xbab3ba)
  box(-.089,.068,-.16,.065,.002,.004,0x837f85)
  return finish()
 }
 if(id===8){
  // Slip the bottom 12 mm between the wood and enamel rim.
  box(.055,.0365,-.2204,.12,.097,.0016,0xe57a50)
  patch(.055,.0425,-.2194,.12,.085,quad(182,297,1382,315,1329,759,217,759))
  box(.092,.0445,-.2186,.031,.089,.0009,0xa48230)
  patch(.092,.0445,-.218,.031,.089,quad(1018,278,1323,273,1301,751,1005,751))
  return finish()
 }
 if(id===9){
  patch(0,.001,0,.578,.436,quad(211,124,1767,124,1895,1220,71,1218),true)
  return finish()
 }
 if(id===10){
  box(-.089,.003,.039,.233,.006,.30,ivory,-.035)
  patch(-.09,.0065,.039,.23,.30,quad(5,728,882,637,1112,1266,6,1266),true)
  // 23 cm flask. The original print wraps around the front of the shell.
  const cx=.025,cz=-.161,pink=0xf4c9d4,black=0x252631
  cyl(cx,.079,cz,.032,.146,pink)
  dot(cx,.007,cz,.032,.007,.032,pink)
  const wrap=new T.CylinderGeometry(.03225,.03225,.145,48,1,true,-1.47,2.94)
  const tex=wrap.attributes.uv
  for(let i=0;i<tex.count;i++){
   const a=tex.getX(i),b=tex.getY(i)
   tex.setXY(i,.5+(578+305*sin((a-.5)*2.94))/2432,1-(2444-1408*b)/2640)
  }
  put(wrap,detailAtlas,white,x+cx,y+.079,z+cz,1,1,1)
  for(const h of [.152,.172])cyl(cx,h,cz,.0307,.0016,0x975e6d)
  cyl(cx,.162,cz,.031,.018,pink)
  cyl(cx,.179,cz,.031,.013,pink)
  cyl(cx,.187,cz,.028,.009,0xffdce3)
  dot(cx,.191,cz,.028,.006,.028,0xffdce3)
  for(const [r,d,c] of [[.017,.030,white],[.014,.033,0xc38492],[.012,.034,pink]])
   put(new T.CylinderGeometry(r,r,.004,32),basic,c,x+cx,y+.172,z+cz+d,1,1,1,0,pi/2)
  box(cx,.172,cz+.0361,.024,.0007,.0006,0x9c6977)
  dot(cx,.208,cz,.015,.012,.014,black)
  dot(cx+.015,.201,cz,.006,.005,.006,black)
  for(const s of [-1,1]){
   dot(cx+s*.007,.219,cz,.005,.009,.005,black)
   dot(cx+s*.005,.207,cz+.012,.005,.005,.002,white)
   dot(cx+s*.005,.207,cz+.014,.0026,.003,.001,black)
   dot(cx+s*.005,.198,cz+.009,.004,.003,.005,black)
  }
  const strap=new T.CatmullRomCurve3([[.029,.166],[.037,.16],[.047,.081],[.048,.06],[.04,.056],[.035,.08],[.033,.15]].map(([u,h])=>V(u,h,0)))
  put(new T.TubeGeometry(strap,32,.003,8,false),basic,0xd994ac,x+cx,y,z+cz,1,1,1.85)
  put(new T.TorusGeometry(.006,.001,8,20),basic,0x888994,x+cx+.031,y+.16,z+cz,1,1,1)
  cyl(-.198,.072,-.165,.033,.144,0x8ab4cf)
  label(-.198,.072,-.165,.0334,.142,[107,8,356,616])
  cyl(-.198,.145,-.165,.033,.003,0xb2b6ba)
  cyl(-.198,.147,-.165,.011,.001,0x777a79)
  const red=0xd74a62,blue=0x53afe4
  // Raised toys with the supplied facial artwork on curved fronts.
  function face(u,h,v,w,d,rect,tile){
   const g=new T.PlaneGeometry(w,d,16,10),p=g.attributes.position
   for(let k=0;k<p.count;k++)p.setZ(k,.003*(1-(2*p.getX(k)/w)**2))
   g.computeVertexNormals()
   const [l,t,r,b]=rect
   printMesh(uv(g,(s,t0)=>[l+s*(r-l),t+t0*(b-t)],tile),u,h,v)
  }
  dot(.213,.015,-.156,.021,.015,.018,ivory)
  dot(.213,.023,-.156,.018,.017,.016,red)
  dot(.213,.043,-.156,.023,.017,.019,red)
  face(.213,.039,-.138,.033,.027,[1011,308,1170,455],5)
  dot(.234,.02,-.158,.01,.013,.01,ivory)
  dot(.235,.022,-.149,.004,.005,.002,0x758552)
  for(const s of [-1,1]){
   dot(.213+s*.01,.009,-.14,.007,.007,.008,red)
   dot(.213+s*.004,.059,-.156,.003,.005,.003,ivory)
  }
  const u=.14,v=-.154
  dot(u,.01,v,.022,.007,.021,0xe9b93d)
  dot(u,.017,v,.023,.014,.022,blue)
  dot(u,.041,v,.02,.018,.018,0xfffbf1)
  for(const s of [-1,1]){
   for(const z0 of [-.012,.012])dot(u+s*.021,.006,v+z0,.004,.006,.006,0x505763)
   dot(u+s*.007,.056,v+.007,.007,.004,.006,blue)
   dot(u+s*.007,.057,v+.011,.005,.003,.004,0x394652)
  }
  face(u,.042,v+.016,.028,.022,[459,915,666,1080],6)
  face(u,.017,v+.020,.019,.018,[451,1102,594,1250],6)
  return finish()
 }

 if(id===4){
  // Project the card grid back onto the desktop, widening toward the viewer.
  patch(0,.001,0,.578,.436,(a,b)=>{
   const t=b/(1.59-.59*b)
   return [285-427*t+a*(607+763*t),144+388*t]
  },true)
  card(-.089,-.205,.112,.086,[444,26,528,136],ivory)
  card(.062,-.205,.186,.091,[545,23,865,137],0x967153)
  card(.198,-.205,.066,.098,[870,3,891,126],ivory)
  const sign=uv(new T.PlaneGeometry(.247,.112,24,12),(a,b)=>[911+259*a-42*b,24+151*a+b*(113+37*a)])
  sign.rotateY(-pi/2)
  box(.283,.056,-.085,.005,.112,.247,0xbd8a32)
  printMesh(sign,.2801,.056,-.085)
  box(-.216,.025,-.143,.12,.05,.129,0x302328)
  patch(-.216,.025,-.078,.119,.049,[222,185,300,231])
  cyl(-.212,.07,-.147,.021,.06,ivory)
  cyl(-.212,.087,-.147,.022,.013,0x5aa1c0)
  cyl(-.125,.033,-.155,.032,.064,ivory)
  label(-.125,.033,-.155,.0325,.059,[376,94,445,160])
  cyl(-.125,.067,-.155,.035,.009,0xf5ce25)
  dot(-.125,.086,-.155,.021,.017,.018,0x398dc7)
  dot(-.125,.108,-.155,.024,.022,.021,0xffcd97)
  for(const s of [-1,1])dot(-.125+s*.009,.112,-.136,.003,.004,.003,0x301d22)
  box(-.114,.005,-.087,.122,.007,.008,0x5e8174,-.24)
  return finish()
 }
 if(id===2){
  // Correct the receding right edge of the sticker board in the photograph.
  patch(0,.0007,0,.578,.436,(a,b)=>{
   const f=a/(.754+.246*a)
   return [74+1164*f-6*b,6+129*f+b*(912-231*f)]
  },true)
  for(const s of [-1,1]){
   box(s*.289,.001,0,.004,.003,.436,0x787268)
   box(0,.001,s*.218,.581,.003,.004,0x787268)
  }
  return finish()
 }
 if(id===1){
  // Lavender card stand, clipped notes, timetable and formula slip.
  card(-.133,-.205,.264,.177,(a,b)=>[326+649*a+(46-67*a)*b,99+39*a+b*(413-46*a)],0xa082ac)
  card(-.183,-.200,.080,.139,[442,114,624,415],ivory,.035)
  card(-.046,-.200,.066,.104,[786,135,925,352],0x795330,.072)
  box(-.029,.168,-.196,.002,.026,.002,0x5c892f)
  box(-.116,.100,-.198,.006,.129,.006,0x91dbc5)
  cyl(-.116,.17,-.198,.003,.017,0xd7b672)
  card(-.015,-.18,.091,.054,[734,442,943,530],ivory)
  card(.094,-.185,.132,.047,[970,503,1243,546],ivory)
  // Reused blue tin, loose pens and a small desk mascot.
  cyl(-.239,.061,-.144,.032,.122,0x1a397f)
  label(-.239,.061,-.144,.0325,.119,[334,297,420,603])
  cyl(-.239,.122,-.144,.033,.003,0xc2c6c8)
  cyl(-.239,.124,-.144,.03,.001,0x292435)
  for(let k=-2;k<=2;k++){
   const a=x-.239+k*.009,b=z-.144+.011*cos(k*4)
   line([a,y+.105,b],[a+k*.005,y+.153+.024*sin(k*4),b-.006],.004,[0x97d3e9,0x443238,0xfff5d8,0xe1b737,0x332323][k+2])
  }
  cyl(-.185,.018,-.138,.016,.036,0x292633)
  cyl(-.152,.025,-.14,.017,.05,0x2455ab)
  cyl(-.152,.014,-.14,.018,.01,0xf0ae3e)
  dot(-.108,.015,-.135,.017,.014,.012,0x3498b3)
  dot(-.108,.036,-.135,.019,.017,.015,0xe8ae76)
  label(-.108,.036,-.135,.018,.032,[588,519,664,581])
  label(-.108,.013,-.135,.015,.015,[603,585,650,612])
  box(-.037,.009,-.127,.072,.018,.074,0x95221b)
  patch(-.037,.0185,-.127,.069,.07,[727,539,871,616],true)
  box(.089,.008,-.114,.16,.016,.09,0x222124)
  patch(.089,.0166,-.114,.157,.088,[909,567,1243,650],true)
  cyl(.242,.083,-.145,.039,.166,0x194337)
  label(.242,.067,-.145,.0394,.122,[1560,501,1702,636])
  cyl(.242,.135,-.145,.040,.035,0x394043)
  cyl(.242,.17,-.145,.031,.02,0x171b1c)
  box(-.151,.005,.076,.265,.01,.277,0xeae7de,-.026)
  patch(-.179,.0106,.076,.202,.275,[114,651,323,1270],true)
  box(.028,.012,.081,.423,.018,.268,ivory)
  patch(-.081,.0215,.081,.203,.267,[409,707,826,1270],true)
  box(.024,.022,.081,.004,.003,.266,0xc6b69b)
  box(.139,.023,.072,.219,.003,.288,0xf3ede3,-.023)
  patch(.139,.025,.072,.216,.285,(a,b)=>[865+522*a+(178+113*a)*b,703+b*569],true)
  return finish()
 }
 // Extrapolate only plain wood where the near left corner is outside the frame.
 patch(0,.0007,0,.578,.436,(a,b)=>{
  const f=b/(1.49-.49*b)
  let s=247-580*f+a*(1878+1152*f),t=347+8*a+916*f
  if(s<20)s=40+(20-s)
  if(s<438&&t<471)s=805+s*.4
  return [s,t]
 },true)
 card(-.135,-.205,.127,.072,[560,105,969,317],0xa25258)
 card(-.032,-.207,.078,.098,[989,7,1230,325],0x974923)
 card(.092,-.204,.078,.103,[1395,5,1615,325],0xb69367)
 card(.178,-.205,.09,.108,[1718,6,1944,336],0x625042)
 card(-.035,-.197,.090,.021,[994,281,1220,329],ivory)
 box(.07,.062,-.196,.044,.04,.006,0x48291b)
 cyl(.07,.092,-.197,.0014,.029,0xa52a26)
 // Small wide-brim figurine. Keep the painted face on the front of the head.
 const u=-.227,v=-.148
 dot(u,.021,v,.023,.024,.019,0x486779)
 dot(u,.054,v,.032,.029,.027,0x272222)
 for(const s of [-1,1]){
  dot(u+s*.022,.026,v+.006,.009,.012,.009,0x607980)
  dot(u+s*.010,.005,v+.004,.009,.005,.012,0x262125)
 }
 label(u,.048,v,.031,.032,[270,275,414,369])
 cyl(u,.078,v,.048,.004,0xceaa78)
 put(new T.CylinderGeometry(.014,.047,.016,24),basic,0x544c42,x+u,y+.088,z+v,1,1,1)
 dot(u,.101,v,.012,.012,.012,0x27282b)
 cyl(u,.096,v,.014,.004,0xa97951)
 for(let k=0;k<24;k++)box(u+.045*cos(k*pi/12),.078,v+.045*sin(k*pi/12),.009,.005,.007,0xcba677,-k*pi/12)
 finish()
}
