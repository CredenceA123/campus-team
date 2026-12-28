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
 let roomCode='',pending=false,peer=null,destination=null
 const join=button('双人联机',()=>{
  if(roomCode){leave();return}
  const code=prompt('同一局域网内打开同一台校园服务器，输入相同的 4–24 位字母数字房间码。仅同步室外位置。')
  if(!code)return
  if(!/^[a-zA-Z0-9]{4,24}$/.test(code))return alert('房间码格式不正确')
  roomCode=code;join.textContent='等待同伴 · 退出'
 })
 function leave(){
  roomCode='';destination=null;join.textContent='双人联机'
  if(peer)peer.visible=false
 }
 setInterval(async()=>{
  if(!roomCode||pending||!mode||inside)return
  pending=true
  const code=roomCode,p=actor.position
  try{
   const res=await fetch('/api/visit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:code,id,pos:[p.x,p.y+air*humanScale,p.z,actor.rotation.y]}),signal:AbortSignal.timeout(3000)})
   const data=await res.json()
   if(!res.ok||!Array.isArray(data.peers))throw Error()
   if(code!==roomCode)return
   destination=data.peers[0]
   join.textContent=destination?'已联机 · 退出':'等待同伴 · 退出'
   if(destination&&!peer){
    peer=new T.Group();const model=body.clone()
    model.visible=true;model.position.set(0,.9*humanScale,0);model.rotation.set(0,0,0)
    peer.add(model);project.add(peer);peer.position.set(...destination.slice(0,3))
   }
   dirty=true
  }catch{if(code===roomCode){leave();alert('当前服务器未提供联机服务或连接超时，请使用新版局域网服务器。')}}
  finally{pending=false}
 },200)
 window.visitFrame=dt=>{
  if(snap&&mode===2)window.hidePhotoWeapon?.()
  if(peer){
   peer.visible=!!destination&&!inside
   if(peer.visible){peer.position.lerp(V(...destination.slice(0,3)),1-Math.exp(-dt*14));peer.rotation.y=destination[3]}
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
