"""Blender builds broken slab profiles, Unreal imports them and builds the aggregate shader."""
from pathlib import Path
import random
out=Path(__file__).resolve().parents[1]/'outputs'
try:
    import bpy
except ImportError:
    bpy=None
if bpy:
    for idx in range(3):
        r=random.Random(333+idx)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        points=[]
        faces=[]
        n=40
        count=4*n
        for j,z in enumerate([-.5,-.36,-.15,.12,.34,.5]):
            for side in range(4):
                for i in range(n):
                    x=i/n-.5
                    y=-.5+r.uniform(0,.023)+(.014 if j in (0,5) else 0)
                    if side==idx and 10<i<22:y+=.031*(1-abs(i-16)/6)
                    for _ in range(side):x,y=-y,x
                    points.append((x,y,z+(r.uniform(-.07,.07) if j not in (0,5) else 0)))
            if j:
                for i in range(count):
                    a=(j-1)*count+i
                    b=(j-1)*count+(i+1)%count
                    faces.extend([(a,b,b+count),(a,b+count,a+count)])
        # A regular face grid avoids long radial triangles and pinched highlights.
        for side,z in [(0,-.5),(5,.5)]:
            def vert(x,y):
                if y==0:return side*count+x
                if x==n:return side*count+n+y
                if y==n:return side*count+3*n-x
                if x==0:return side*count+4*n-y
                return first+(y-1)*(n-1)+x-1
            first=len(points)
            for y in range(1,n):
                for x in range(1,n):
                    points.append(((x/n-.5)*.84,(y/n-.5)*.84,z))
            for y in range(n):
                for x in range(n):
                    quad=(vert(x,y),vert(x+1,y),vert(x+1,y+1),vert(x,y+1))
                    faces.append(quad if side else quad[::-1])
        mesh=bpy.data.meshes.new('Slab')
        mesh.from_pydata(points,[],faces)
        uv=mesh.uv_layers.new()
        for loop in mesh.loops:
            i=loop.vertex_index
            x,y,z=points[i]
            uv.data[loop.index].uv=(x+.5,y+.5) if loop.index>=count*5*6 else ((i%count)/n,z*.065)
        obj=bpy.data.objects.new('Slab'+str(idx),mesh)
        bpy.context.collection.objects.link(obj)
        bpy.ops.export_scene.fbx(filepath=str(out/(obj.name+'.fbx')),object_types={'MESH'})
else:
    import unreal as u
    tools=u.AssetToolsHelpers.get_asset_tools()
    for i in range(3):
        t=u.AssetImportTask()
        t.filename=str(out/('Slab%d.fbx'%i))
        t.destination_path='/Game/Rubble'
        t.automated=True
        t.replace_existing=True
        t.save=True
        tools.import_asset_tasks([t])
        u.log('SLAB '+str(t.imported_object_paths))
    m=u.EditorAssetLibrary.load_asset('/Game/M_Fracture') if u.EditorAssetLibrary.does_asset_exist('/Game/M_Fracture') else tools.create_asset('M_Fracture','/Game',u.Material,u.MaterialFactoryNew())
    lib=u.MaterialEditingLibrary
    lib.delete_all_material_expressions(m)
    def node(c,**p):
        e=lib.create_material_expression(m,c,-400,0)
        for k,v in p.items():e.set_editor_property(k,v)
        return e
    pin=u.CustomInput()
    pin.set_editor_property('input_name','Coord')
    tex=node(u.MaterialExpressionTextureCoordinate)
    code="""float2 p=Coord*63.;
float2 a=floor(p);
float stone=1.;
float shade=0.;
for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
float2 b=a+float2(x,y);
float3 h=frac(sin(dot(b,float2(17.13,49.71))+float3(0.,51.,127.))*15731.);
float d=length(b+h.xy-p);
if(d<stone){stone=d;shade=h.z;}
}
float grit=frac(sin(dot(floor(p*8.),float2(51.71,18.2)))*3752.);
float w=max(fwidth(p.x),fwidth(p.y));
float f=lerp(.54,shade,1.-smoothstep(.16,.34,stone))+.28*(grit-.5);
return lerp(f,.5,smoothstep(.3,1.7,w));"""
    for prop,expr in [(u.MaterialProperty.MP_BASE_COLOR,'float3(.31,.30,.275)*(.17+f*1.08)'),(u.MaterialProperty.MP_NORMAL,'normalize(float3(ddx(f)*.42,ddy(f)*.42,1.))')]:
        e=node(u.MaterialExpressionCustom,inputs=[pin],code=code.split('return lerp')[0]+'f=lerp(f,.5,smoothstep(.3,1.7,w));return '+expr+';',output_type=u.CustomMaterialOutputType.CMOT_FLOAT3)
        assert lib.connect_material_expressions(tex,'',e,'Coord')
        assert lib.connect_material_property(e,'',prop)
    lib.connect_material_property(node(u.MaterialExpressionConstant,r=.94),'',u.MaterialProperty.MP_ROUGHNESS)
    lib.recompile_material(m)
    assert u.EditorAssetLibrary.save_loaded_asset(m,False)