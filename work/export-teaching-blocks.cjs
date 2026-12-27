const {chromium}=require('playwright'),fs=require('fs');(async()=>{const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-unsafe-swiftshader'],timeout:18000}); const p=await b.newPage({viewport:{width:720,height:480}});p.on('pageerror',e=>console.error(e));p.on('console',e=>console.log(e.text().slice(0,300)));const gate=await require('./gate-test-helper.cjs').startTestGate()
try{
await p.goto(gate.gameUrl,{timeout:90000})
await p.waitForFunction(()=>typeof teachingPrefix==='string'&&batches.size>0,null,{timeout:90000});
await p.addScriptTag({content:fs.readFileSync('work/export.js','utf8').replace('import {','const {').replace("} from 'three';","} = THREE;").replace(/import .*decompress.*;/,'').replace('export { GLTFExporter };','window.Export=GLTFExporter;')})
for(let indoor of [false]){

await p.evaluate(async indoor=>{
let group=new T.Group(),sections={},cache={}
for(let {area,base,g,m,inst} of batches.values()){
 if(!indoor&&[...courtDoors,...pitchDoors].some(d=>d.leaf===base)){
  base.updateMatrix()
  inst=inst.map(([matrix,color])=>[matrix.clone().premultiply(base.matrix),color])
  base=land
 }
 if(base!==(indoor?room:land)||m===ao)continue
 if(!area.startsWith(teachingPrefix)&&!area.startsWith(teachingExterior))continue
 const [,floor,name]=area.split('/')
 let building=sections[name]
 if(!building){building=sections[name]=new T.Group();building.name=name;group.add(building)}
 let parent=sections[area]
 const levels=['','一层','二层','三层','四层','五层']
 if(!parent){parent=sections[area]=new T.Group();parent.name=levels[Number(floor)]??(floor==='roof'?'主楼屋顶':floor==='skin'?'原版外立面':'阶梯教室屋顶');building.add(parent)}
 if(m===leafMat){let a=g.attributes.color.array;for(let k=0;k<a.length;k++)a[k]=clamp(a[k],0,1);
 for(let [matrix,color] of inst){let key=g.id+'/'+color.getHexString()
 let material=cache[key]??(cache[key]=new T.MeshStandardMaterial({map:m.map,side:2,color,vertexColors:true,alphaTest:.42}))
 let mesh=new T.Mesh(g,material);matrix.decompose(mesh.position,mesh.quaternion,mesh.scale);mesh.name='树冠';parent.add(mesh)}
 continue}
 if(!indoor&&area==='地面'&&g===plane&&m===grass)inst=inst.filter(([v])=>v.elements[13]>=0);if(!inst.length)continue;let geo=new T.BufferGeometry(),count=g.attributes.position.count,total=count*inst.length
 let pos=new Float32Array(total*3),normal=new Float32Array(total*3),col=new Float32Array(total*3),uv=new Float32Array(total*2),n=g.index?.count||count,idx=new Uint32Array(n*inst.length)
 const point=V(),mat3=new T.Matrix3()
 inst.forEach(([matrix,color],i)=>{
 mat3.getNormalMatrix(matrix)
 for(let j=0;j<count;j++){
 let k=i*count+j
 point.fromBufferAttribute(g.attributes.position,j).applyMatrix4(matrix).toArray(pos,k*3)
 point.fromBufferAttribute(g.attributes.normal,j).applyNormalMatrix(mat3).toArray(normal,k*3)
 color.toArray(col,k*3)
 if(m===dippedRoad)for(let c=0;c<3;c++)col[k*3+c]*=g.attributes.color.array[j*3+c]
 if(m.userData.period){
  const e=matrix.elements,dim=n=>Math.hypot(e[n],e[n+1],e[n+2]),N=g.attributes.normal,U=g.attributes.uv
  const horizontal=Math.abs(N.getY(j))>.99,side=Math.abs(N.getX(j))>.99
  uv[k*2]=(U.getX(j)*Math.max(.12,!horizontal&&side?dim(8):dim(0))+e[12]+e[14]*.73)/m.userData.period
  uv[k*2+1]=(U.getY(j)*Math.max(.12,horizontal?dim(8):dim(4))+e[13]+e[14]*.31)/m.userData.period
 }else if(m.map)uv.set([g.attributes.uv.getX(j),g.attributes.uv.getY(j)],k*2)}
 for(let j=0;j<n;j++)idx[i*n+j]=i*count+(g.index?g.index.getX(j):j)
 })
 for(let [name,arr] of [['position',pos],['normal',normal],['color',col]])geo.setAttribute(name,new T.BufferAttribute(arr,3))
 if(m.map)geo.setAttribute('uv',new T.BufferAttribute(uv,2))
 let countIdx=0
 const edgeA=V(),edgeB=V(),a0=V()
 for(let t=0;t<idx.length;t+=3){
 a0.fromArray(pos,idx[t]*3)
 edgeA.fromArray(pos,idx[t+1]*3).sub(a0);edgeB.fromArray(pos,idx[t+2]*3).sub(a0)
 if(edgeA.cross(edgeB).lengthSq()>1e-20){idx[countIdx++]=idx[t];idx[countIdx++]=idx[t+1];idx[countIdx++]=idx[t+2]}
 }
 if(!countIdx)continue
 geo.setIndex(new T.BufferAttribute(idx.slice(0,countIdx),1))
 let mt=new T.MeshStandardMaterial({vertexColors:true,side:m.side,map:m.map||null,alphaTest:m.alphaTest,metalness:m===oldSteel?.42:m===silver?.72:m.isMeshPhongMaterial?.19:m===pane?.22:0,roughness:m.isMeshPhongMaterial?.26:m===pane?.21:.84,transparent:m.transparent,opacity:m.opacity})
 let mesh=new T.Mesh(geo,mt);mesh.name=area+' · '+(m===oldSteel?'旧金属':m===oldWall?'旧墙面':m===stoneTrim?'倒角石材':m===brickWalk?'红砖步道':m===pane?'玻璃':m.map?'题字':g===plane?'铺装':'结构');parent.add(mesh)
}
for(const section of group.children)section.position.set(69,0,92)
group.scale.setScalar(siteScale);group.updateMatrixWorld(true)
let bytes=await new window.Export().parseAsync(group,{binary:true,onlyVisible:false})
console.log('GLB',bytes.byteLength)
window.bin=new Uint8Array(bytes)
},indoor)
let parts=[];for(let i=0;i<await p.evaluate(()=>bin.length);i+=1048576)parts.push(Buffer.from(await p.evaluate(i=>{let s='';for(let j=i;j<Math.min(i+1048576,bin.length);j+=32768)s+=String.fromCharCode(...bin.subarray(j,j+32768));return btoa(s)},i),'base64'));fs.writeFileSync('outputs/三栋教学楼.glb',Buffer.concat(parts))
}
}finally{await b.close();await gate.stop()}})().catch(e=>{console.log(e);process.exit(1)})


