"""Run from Blender in background, then run again in Unreal's Python commandlet."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'outputs'
try:
    import bpy
except ImportError:
    bpy=None
if bpy:
    import bmesh, random
    rng=random.Random(432)
    for i in range(6):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bm=bmesh.new()
        for j in range(24 if i<4 else 6):
            bm.verts.new(tuple(rng.uniform(-.5,.5) for _ in range(3)))
        bmesh.ops.convex_hull(bm,input=list(bm.verts))
        for axis in range(3):
            vs=list(bm.verts)
            lo=min(v.co[axis] for v in vs)
            hi=max(v.co[axis] for v in vs)
            for v in vs:v.co[axis]=(v.co[axis]-lo)/(hi-lo)-.5
        mesh=bpy.data.meshes.new('Chunk')
        bm.to_mesh(mesh)
        bm.free()
        ob=bpy.data.objects.new('Chunk'+str(i),mesh)
        bpy.context.collection.objects.link(ob)
        bpy.ops.export_scene.fbx(filepath=str(root/(ob.name+'.fbx')),object_types={'MESH'},use_mesh_modifiers=True)
else:
    import unreal as u
    tools=u.AssetToolsHelpers.get_asset_tools()
    for i in range(6):
        t=u.AssetImportTask()
        t.filename=str(root/('Chunk%d.fbx'%i))
        t.destination_path='/Game/Rubble'
        t.automated=True
        t.replace_existing=True
        t.save=True
        tools.import_asset_tasks([t])
        u.log('ROCK '+str(t.imported_object_paths))
    m=u.EditorAssetLibrary.load_asset('/Game/M_Dust') if u.EditorAssetLibrary.does_asset_exist('/Game/M_Dust') else tools.create_asset('M_Dust','/Game',u.Material,u.MaterialFactoryNew())
    m.set_editor_property('blend_mode',u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property('shading_model',u.MaterialShadingModel.MSM_UNLIT)
    lib=u.MaterialEditingLibrary
    lib.delete_all_material_expressions(m)
    def node(c,**params):
        e=lib.create_material_expression(m,c,-400,0)
        for k,v in params.items():e.set_editor_property(k,v)
        return e
    def pin(k):
        x=u.CustomInput()
        x.set_editor_property('input_name',k)
        return x
    opacity=node(u.MaterialExpressionCustom,inputs=[pin('UV'),pin('Density'),pin('Clock')],output_type=u.CustomMaterialOutputType.CMOT_FLOAT1,code="""float2 p=UV*2-1;
float2 q=p*4+Clock*.37;
float f=0;
float amp=.55;
for(int i=0;i<5;i++){
float2 b=floor(q), t=frac(q);
t=t*t*(3.-2.*t);
float4 h=frac(sin(dot(b,float2(13.4,57.9))+float4(0.,13.4,57.9,71.3))*4512.);
f+=amp*lerp(lerp(h.x,h.y,t.x),lerp(h.z,h.w,t.x),t.y);
q=mul(float2x2(1.7,-1.2,1.2,1.7),q);
amp*=.55;
}
return saturate((1.-length(p)*1.45+f*.9-.45)*1.8)*Density;""")
    for k,e in [('UV',node(u.MaterialExpressionTextureCoordinate)),('Density',node(u.MaterialExpressionScalarParameter,parameter_name='Alpha',default_value=.4)),('Clock',node(u.MaterialExpressionTime))]:
        assert lib.connect_material_expressions(e,'',opacity,k)
    tint=node(u.MaterialExpressionVectorParameter,parameter_name='Tint',default_value=u.LinearColor(.15,.13,.12,1))
    assert lib.connect_material_property(tint,'',u.MaterialProperty.MP_EMISSIVE_COLOR)
    assert lib.connect_material_property(opacity,'',u.MaterialProperty.MP_OPACITY)
    lib.recompile_material(m)
    assert u.EditorAssetLibrary.save_loaded_asset(m,False)