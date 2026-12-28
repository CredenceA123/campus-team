;(()=>{
 const el=id=>document.getElementById(id)
 const about=el('aboutCampus'),support=el('supportBtn')
 el('aboutOpen').onclick=()=>about.showModal()
 if(support)support.style.setProperty('display','none','important')
 el('supportInside').onclick=()=>{about.close();support.click()}
 function button(text,click){
  const b=document.createElement('button')
  b.className='extra';b.textContent=text;b.onclick=click
  el('topCenterBar').append(b);return b
 }
 let snap=false
 const shoot=()=>{snap=true;dirty=true}
 button('拍照 · K',shoot)
 addEventListener('keydown',e=>{
  if(e.code==='KeyK'&&!e.repeat&&rtState.started&&!document.querySelector('dialog[open]')&&!e.target.matches?.('input,textarea'))shoot()
 })
 window.visitPhoto=()=>{
  if(!snap)return
  snap=false
  render.domElement.toBlob(blob=>{
   if(!blob)return
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob);a.download='校园漫游-'+Date.now()+'.png';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  })
 }
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,5,4),new T.MeshBasicMaterial({color:0xc6f5ff,transparent:true,opacity:.8}),36)
 const drop=new T.Object3D()
 drops.frustumCulled=false;drops.visible=false;project.add(drops)
 let wet=false,life=1
 const id=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('')
 const peers=new Map()
 let roomCode='',pending=false,failures=0,latency=0
 const join=button('多人联机',()=>{
  if(roomCode){leave();return}
  document.exitPointerLock?.()
  const code=prompt('输入同一个房间号加入漫游（4–24 位数字或字母，每房最多 12 人）。仅同步室外位置与朝向。')
  if(!code)return
  if(!/^[a-zA-Z0-9]{4,24}$/.test(code))return alert('房间号格式不正确')
  roomCode=code;failures=latency=0;join.textContent='连接中 · 退出'
  sync()
 })
 const cloudVisit=!['localhost','127.0.0.1','[::1]'].includes(location.hostname)
 function detach(){
  if(cloudVisit&&roomCode)navigator.sendBeacon('/api/visit',JSON.stringify({room:roomCode,id,leave:true}))
 }
 window.addEventListener('pagehide',detach)
 function leave(){
  detach()
  roomCode='';join.textContent='多人联机';join.title=''
  for(const peer of peers.values())project.remove(peer)
  peers.clear();dirty=true
 }
 async function sync(){
  if(!roomCode||pending||!mode||inside)return
  pending=true
  const code=roomCode,p=actor.position,start=performance.now()
  try{
   const res=await fetch('/api/visit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:code,id,pos:[p.x,p.y+air*humanScale,p.z,actor.rotation.y]}),signal:AbortSignal.timeout(3000)})
   if(code!==roomCode)return
   if(res.status===409){leave();alert('房间已满');return}
   const data=await res.json()
   if(code!==roomCode)return
   if(!res.ok||!Array.isArray(data.peers)||data.peers.some(p=>!Array.isArray(p.pos)))throw Error()
   failures=0
   const elapsed=performance.now()-start
   latency=latency ? .8*latency+.2*elapsed:elapsed
   join.title='房间 '+code+' · 点击退出 · 平均往返延迟'
   join.textContent=(1+data.peers.length)+'人 · '+Math.round(latency)+'ms · 退出'
   for(const [key,peer] of peers)if(!data.peers.some(p=>p.id===key)){project.remove(peer);peers.delete(key)}
   for(const {id:key,pos} of data.peers){
    let peer=peers.get(key)
    if(!peer){
     peer=new T.Group();peer.name="campusVisitor";const model=body.clone()
     model.visible=true;model.getObjectByName(studentHead.name).visible=true
     model.position.set(0,.9*humanScale,0);model.rotation.set(0,0,0)
     peer.add(model);project.add(peer);peer.position.set(...pos.slice(0,3));peers.set(key,peer)
    }
    peer.userData.destination=pos
   }
   dirty=true
  }catch{
   if(code===roomCode&&++failures>=3){leave();alert('联机服务不可用，请检查服务器版本和网络。')}
  }finally{pending=false}
 }
 setInterval(sync,cloudVisit?450:100)
 window.visitFrame=dt=>{
  if(snap&&mode===2)window.hidePhotoWeapon?.()
  for(const peer of peers.values()){
   peer.visible=!inside
   const [x,y,z,a]=peer.userData.destination
   peer.position.lerp(V(x,y,z),1-Math.exp(-dt*18));peer.rotation.y=a
  }
  const {x,z,y}=actor.position
  const level=abs(x)<2.75&&plazaPools.some(c=>abs(z-c)<8.55)?.62:max(abs(x-pondX),abs(z-pondZ))<6.08?.21:0
  const submerged=!!(mode&&!inside&&!riding&&!flying&&level&&y+air*humanScale<=level)
  if(submerged&&!wet){life=0;drops.position.set(x,level,z)}
  wet=submerged
  drops.visible=life<.62
  if(!drops.visible)return
  life+=dt
  for(let i=0;i<drops.count;i++){
   const a=i*2.4,r=.14+life*(.56+i%6*.17),h=life*(1.45+i%7*.24-5*life)
   drop.position.set(r*cos(a),h,r*sin(a));drop.scale.setScalar(h>0?.018+.006*(i%4):0);drop.scale.y*=1.6
   drop.updateMatrix();drops.setMatrixAt(i,drop.matrix)
  }
  drops.instanceMatrix.needsUpdate=true
 }
})()
