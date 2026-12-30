const assert=require('node:assert/strict')
;(async()=>{
 const live=process.argv[2],map=new Map()
 globalThis.__TEST_BLOB_STORE={get:k=>map.get(k),setJSON:(k,v)=>map.set(k,v),delete:k=>map.delete(k),list:({prefix})=>({blobs:[...map.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))})}
 const {onRequest}=await import('../platform/edgeone/site/cloud-functions/api/[[default]].js')
 const room=crypto.randomUUID().slice(0,8),ids=[0,1,2].map(()=>crypto.randomUUID().replaceAll('-','').slice(0,16))
 async function send(i,x,leave=false,extra={}){
  const request=new Request((live||'http://localhost')+'/api/visit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:ids[i],room:i===2?room+'B':room,pos:[x,0,2,1],leave,...extra})})
  const t=performance.now(),res=live?await fetch(request):await onRequest({request})
  console.log(i,res.status,Math.round(performance.now()-t),'ms')
  assert.equal(res.status,200)
  return (await res.json()).peers
 }
 try{
  assert.deepEqual(await send(0,3),[])
  assert.deepEqual(await send(1,5),[{id:ids[0],pos:[3,0,2,1]}])
  assert.deepEqual(await send(0,7),[{id:ids[1],pos:[5,0,2,1]}])
  assert.deepEqual(await send(1,9),[{id:ids[0],pos:[7,0,2,1]}])
  assert.deepEqual(await send(2,0),[])
  if(!live){
   await send(0,8,false,{tick:101,signals:{[ids[1]]:'to-1',[ids[2]]:'private'}})
   assert.deepEqual(await send(1,9),[{id:ids[0],pos:[8,0,2,1],tick:101,signal:'to-1'}])
   assert.deepEqual(await send(2,1),[])
   await send(0,8,false,{tick:102,signals:{[ids[1]]:'x'.repeat(12001)}})
   assert.deepEqual(await send(1,10),[{id:ids[0],pos:[8,0,2,1],tick:102,signal:'to-1'}])
   for(const act of [[0,-91],[0,-92],[0,-88,3,4,251,21,13,1]]){
    await send(0,8,false,{tick:103,act})
    assert.deepEqual((await send(1,10))[0].act,act)
   }
   await send(0,0,true)
   assert.deepEqual(await send(1,11),[])
  }
  console.log('sync and isolation passed')
 }finally{await Promise.all(ids.map((_,i)=>send(i,0,true)))}
})().catch(e=>{console.error(e);process.exitCode=1})
