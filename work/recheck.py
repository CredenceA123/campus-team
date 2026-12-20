import bpy, numpy as np, json
info={}
for s in bpy.data.scenes:
 o=[ob for ob in s.objects if ob.type=='MESH']
 m=[ob for ob in s.objects if ob.type=='CAMERA']
 info[s.name]=dict(objects=len(o),cameras=len(m),collections=[c.name for c in s.collection.children],tris=sum(len(ob.data.loop_triangles) for ob in o))
 assert s.camera and len(o)>20
errors=[]
for g in bpy.data.meshes:
 v=np.empty(len(g.vertices)*3,np.float32);g.vertices.foreach_get('co',v);v=v.reshape(-1,3)
 q=np.empty(len(g.loop_triangles)*3,np.int32);g.loop_triangles.foreach_get('vertices',q);q=q.reshape(-1,3)
 assert np.isfinite(v).all() and len(q)>0
 a,b,c=(v[i] for i in q.T)
 bad=int((np.linalg.norm(np.cross(b-a,c-a),axis=1)<1e-10).sum())
 if bad:errors.append([g.name,bad])
imgs=[i for i in bpy.data.images if i.source=='FILE']
print('CHECK',[(k,v['objects'],v['cameras'], v['tris']) for k,v in info.items()],len(imgs),'external',[i.name for i in imgs if not i.packed_file], 'zeroArea',errors[:7])
assert all(i.packed_file for i in imgs)
json.dump(info,open('blendcheck.json','w',encoding='utf8'),ensure_ascii=False,indent=2)
