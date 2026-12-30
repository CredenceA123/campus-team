// Inserted inside the 647 room builder, where deskTransform applies to every part.
// Rows start at the lectern. Columns run from exterior windows to corridor.
const memoryAtlas=jxPhoto('ATLAS_desk647memories')
memoryAtlas.roughness=.72
memoryAtlas.color.setRGB(1.34,1.36,1.38)
function memorySeat(i,j){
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
  put(g,memoryAtlas,white,x,y,z,1,1,1)
 }
 // Atlas islands use source pixel coordinates, measured from top left.
 function uv(g,sample){
  const a=g.attributes.uv
  for(let k=0;k<a.count;k++){
   const [s,t]=sample(a.getX(k),1-a.getY(k))
   a.setXY(k,(id===1?1344+s:id===2?s:s*.75)/3072,1-(id===3?1320+t*.75:t)/2304)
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
