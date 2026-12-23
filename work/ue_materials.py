"""Run with UnrealEditor-Cmd -run=pythonscript, inside this project."""
import unreal as u
mel=u.MaterialEditingLibrary
tools=u.AssetToolsHelpers.get_asset_tools()
lib=u.EditorAssetLibrary
def build(name,glass=False):
    path='/Game/'+name
    m=lib.load_asset(path) if lib.does_asset_exist(path) else tools.create_asset(name,'/Game',u.Material,u.MaterialFactoryNew())
    mel.delete_all_material_expressions(m)
    mel.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    def node(cls,x,y,**opts):
        expr=mel.create_material_expression(m,cls,x,y)
        for k,v in opts.items():expr.set_editor_property(k,v)
        return expr
    def param(name,value,y,prop):
        e=node(u.MaterialExpressionScalarParameter,-400,y,parameter_name=name,default_value=value)
        assert mel.connect_material_property(e,'',prop)
    if glass:
        m.set_editor_property('blend_mode',u.BlendMode.BLEND_TRANSLUCENT)
        m.set_editor_property('translucency_lighting_mode',u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
        param('Alpha',.58,470,u.MaterialProperty.MP_OPACITY)
    tint=node(u.MaterialExpressionVectorParameter,-900,0,parameter_name='Tint',default_value=u.LinearColor(.65,.68,.7,1))
    if not glass:
        pos=node(u.MaterialExpressionWorldPosition,-1100,-270)
        normal=node(u.MaterialExpressionPixelNormalWS,-1100,-480)
        tile=node(u.MaterialExpressionScalarParameter,-1100,-660,parameter_name='Tile',default_value=0.)
        code="""float3 n=abs(N);
float2 uv=(n.z>.65?P.xy:float2(n.x>n.y?P.y:P.x,P.z));
float2 q=uv/(n.z>.65?float2(65.,65.):float2(32.,8.));
q.x+=n.z>.65?0.:frac(floor(q.y)*.5);
float2 edge=abs(frac(q)-.5);
float2 aa=max(fwidth(q),.001);
float2 seam=smoothstep(.485-aa,.5+aa,edge);
float joint=max(seam.x,seam.y)*(1.-smoothstep(.08,.55,max(aa.x,aa.y)));
float t=frac(sin(dot(floor(q),float2(13.17,73.72)))*3928.);
float grain=frac(sin(dot(floor(uv*1.5),float2(15.29,65.27)))*7842.);
return lerp(1.,.905+.085*t+.045*grain-.27*joint,Tile);"""
        ins=[]
        for key in ['P','N','Tile']:
            entry=u.CustomInput()
            entry.set_editor_property('input_name',key)
            ins.append(entry)
        custom=node(u.MaterialExpressionCustom,-680,-380,inputs=ins,code=code,output_type=u.CustomMaterialOutputType.CMOT_FLOAT1)
        for pin,src in [('P',pos),('N',normal),('Tile',tile)]:assert mel.connect_material_expressions(src,'',custom,pin)
        mult=node(u.MaterialExpressionMultiply,-320,-100)
        assert mel.connect_material_expressions(tint,'',mult,'A')
        assert mel.connect_material_expressions(custom,'',mult,'B')
        tint=mult
    assert mel.connect_material_property(tint,'',u.MaterialProperty.MP_BASE_COLOR)
    param('Rough',.12 if glass else .68,220,u.MaterialProperty.MP_ROUGHNESS)
    param('Metal',.13 if glass else 0.,355,u.MaterialProperty.MP_METALLIC)
    mel.recompile_material(m)
    assert lib.save_loaded_asset(m,False)
    u.log('JIEZI SAVED '+path)
build('M_Campus')
build('M_Glass',True)
