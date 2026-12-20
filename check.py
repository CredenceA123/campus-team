import bpy,numpy as np
from pathlib import Path
exec(Path('work/recheck.py').read_text(encoding='utf-8-sig'))
widths=[]
walk_widths=[]
peak=[]
for s in bpy.data.scenes:
    top=[o for o in s.objects if not o.parent and o.type=='EMPTY']
    print(s.name,'ROOTS',[(o.name,tuple(o.scale)) for o in top][:4])
    for ob in s.objects:
        if ob.type!='MESH' or not ob.name.startswith(('②','③ · 小绵山双坡')):continue
        t=ob.matrix_world
        v=np.empty(len(ob.data.vertices)*3,dtype='f');ob.data.vertices.foreach_get('co',v)
        v=v.reshape((-1,3))@np.array(t.to_3x3()).T+np.array(t.translation)
        if ob.name.startswith('②'):
            w=np.linalg.norm(v[::2]-v[1::2],axis=1)
            if '红砖步道' in ob.name:
                walk_widths.extend(w)
            elif w.mean()>3: widths.extend(w)
        else:peak.append(float(v[:,2].max()))
print('Road n mean min max',len(widths),np.mean(widths),min(widths),max(widths),'peak',peak)
print('Sidewalk widths',len(walk_widths),min(walk_widths),max(walk_widths))
assert np.allclose(walk_widths,2.18*1.953125,atol=.001)
assert abs(min(widths)-14.0625)<.001 and abs(max(widths)-21.09375)<.001
assert len(peak)==2 and np.allclose(sorted(peak),[12.5,14.375],atol=.1)
assert not errors




