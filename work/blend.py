from pathlib import Path
import bpy,math
from mathutils import Vector
out=Path(__file__).resolve().parent.parent/'outputs'
bpy.ops.wm.read_factory_settings(use_empty=True)
def camera(sc,name,eye,aim,lens=41):
    c=bpy.data.cameras.new(name)
    c.lens=lens
    c.clip_end=2600
    c.clip_start=.07
    o=bpy.data.objects.new(name,c)
    sc.collection.objects.link(o)
    o.location=Vector(eye)
    o.rotation_euler=(Vector(aim)-o.location).to_track_quat('-Z','Y').to_euler()
    o.hide_set(True)
    return o
def setup(sc,kind):
    sc.name=kind
    sc.world=bpy.data.worlds.new('天光'+kind)
    sc.world.use_nodes=True
    bg=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND')
    bg.inputs[0].default_value=(.59,.76,1.0,1.)
    bg.inputs[1].default_value=.73
    sc.render.engine='CYCLES'
    sc.cycles.samples=24
    sc.cycles.use_denoising=True
    sc.cycles.max_bounces=4
    sc.cycles.transparent_max_bounces=12
    sc.render.resolution_x,sc.render.resolution_y=2560,1440
    sc.render.resolution_percentage=100
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
    sc.unit_settings.system='METRIC'
    sc.render.filepath='//'+kind+'.png'
    bpy.ops.import_scene.gltf(filepath=str(out/('介休一中·'+kind+'.glb')),import_pack_images=True)
    groups={}
    for ob in list(sc.objects):
        if ob.type!='MESH':continue
        parent=ob
        while parent.parent and parent.parent.name not in ['Scene','Scene_0','Group','AuxScene']:
            parent=parent.parent
        key=ob.parent.name if ob.parent else parent.name
        if key not in groups:
            col=bpy.data.collections.new(key)
            sc.collection.children.link(col)
            groups[key]=col
        for coll in list(ob.users_collection):coll.objects.unlink(ob)
        groups[key].objects.link(ob)
    for ob in list(sc.objects):
        if ob.type=='EMPTY':
            ob.empty_display_size=.025
            ob.hide_set(True)
    print(kind,len(sc.objects),list(groups),flush=True)
    lamp=bpy.data.lights.new('下午阳光',type='SUN')
    lamp.energy=3.2
    lamp.angle=.066
    lamp.color=(1,.856,.68)
    sun=bpy.data.objects.new('日光',lamp)
    sc.collection.objects.link(sun)
    sun.rotation_euler=Vector((.63,.42,-1)).to_track_quat('-Z','Y').to_euler()
    sun.hide_set(True)
    if kind=='校园':
        sc.camera=camera(sc,'01 · 校园鸟瞰',(-250,-434,408),(-70,204,5),34)
        camera(sc,'02 · 北区',(-57,35,237),(-13,309,2),34)
        camera(sc,'03 · 南门',(0,-48,30),(0,57,5),43)
        camera(sc,'04 · 知辛阁',(32,343,36),(74,333,5),30)
        camera(sc,'05 · 综合楼①',(-15,94,31),(0,213,6),33)
        camera(sc,'06 · 正北向总平面',(-65,211,720),(-65,211,0),29)
        camera(sc,'07 · 田径场',(-288,166,180),(-204,326,0),29)
        camera(sc,'08 · 东南车棚',(90,-6,30),(99,36,0),32)
        camera(sc,'09 · 旗台',(-170,330,1),(-144,330,4.6),32)
        camera(sc,'10 · 心声',(13,35,4),(0,64,6),41)
    else:
        camera(sc,'宿舍',(28,-3.3,1.55),(28,3.8,1.5),22)
        camera(sc,'礼堂',(-34,-8,1.95),(-34,7,2.8),24)
        camera(sc,'教学走廊',(5.96,-5.3,1.57),(5.6,3.7,1.45),22)
        sc.camera=camera(sc,'课间',(1.9,-4.3,1.67),(0,3.7,1.4),24)
        light=bpy.data.lights.new('顶灯','AREA')
        light.shape='RECTANGLE'
        light.energy=380
        light.size=5
        light.size_y=6
        lamp=bpy.data.objects.new('顶灯',light)
        sc.collection.objects.link(lamp)
        lamp.location=(0,0,3.38)
        lamp.hide_set(True)
    if kind=='室内':
        for x,y,z,energy,size in [(28,0,3.15,450,5),(-34,3,7.8,1800,12),(-34,-8,6,1200,7),(5.7,0,3.38,195,3)]:
            ld=bpy.data.lights.new('室内柔光','AREA')
            ld.energy,ld.size=energy,size
            obj=bpy.data.objects.new('室内柔光',ld)
            sc.collection.objects.link(obj)
            obj.location=(x,y,z)
            obj.hide_set(True)
    bpy.ops.object.select_all(action='DESELECT')
campus=bpy.context.scene
setup(campus,'校园')
# Keep the trim editable. Weld split glTF normals only on the selected hard surfaces.
import bmesh
for ob in campus.objects:
    if ob.type != 'MESH' or not ('倒角石材' in ob.name or '门厅金属构件' in ob.name):
        continue
    bm=bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    for poly in ob.data.polygons:
        poly.use_smooth=True
    bevel=ob.modifiers.new('边缘倒角','BEVEL')
    bevel.width=.009 if '金属' in ob.name else .003
    bevel.segments=2
    bevel.limit_method='ANGLE'
    bevel.angle_limit=.4
    bevel.harden_normals=True
    normals=ob.modifiers.new('加权法线','WEIGHTED_NORMAL')
    normals.keep_sharp=True
bpy.ops.scene.new(type='EMPTY')
setup(bpy.context.scene,'室内')
bpy.context.window.scene=campus
import sys
sys.path.insert(0,str(Path(__file__).parent))

from render_local import choose_device
px,py=-29.68620485357144,303.5090054392857
hill_lift=4.48/1.25-2.39
campus.camera=camera(campus,'11 · 1区小绵山 · 石阶与亭子',(px+19,py-3,7.45),(px,py,4.53+hill_lift),41)
over=camera(campus,'12 · 小绵山 · 正射俯视',(-36,267,390),(-36,267,0))
over.data.type='ORTHO'
over.data.ortho_scale=251
camera(campus,'13 · 1区 · 北侧园路',(px+17,py+19,20),(px-6,py+5,2.8),32)
plan=bpy.data.objects['06 · 正北向总平面']
plan.data.type='ORTHO'
plan.data.ortho_scale=831
campus.render.filepath='//Pavilion.png'
campus.cycles.samples=40
campus.view_settings.exposure=.21
fill=bpy.data.lights.new('天光反射','AREA')
fill.energy=415
fill.shape='DISK'
fill.size=12
light=bpy.data.objects.new('檐下柔光',fill)
campus.collection.objects.link(light)
light.location=(px+7,py-2,6+hill_lift)
light.rotation_euler=Vector((-7,2,-1.6)).to_track_quat('-Z','Y').to_euler()
light.hide_set(True)
bg=next(n for n in campus.world.node_tree.nodes if n.type=='BACKGROUND')
bg.inputs[1].default_value=.98
nt=campus.world.node_tree
sky=nt.nodes.new('ShaderNodeBackground')
sky.inputs[0].default_value=(.32,.61,.95,1)
sky.inputs[1].default_value=1.16
sky.location=(-150,-300)
lp=nt.nodes.new('ShaderNodeLightPath')
lp.location=(-420,270)
mixsky=nt.nodes.new('ShaderNodeMixShader')
mixsky.location=(90,50)
nt.links.new(lp.outputs['Is Camera Ray'],mixsky.inputs[0])
nt.links.new(bg.outputs[0],mixsky.inputs[1])
nt.links.new(sky.outputs[0],mixsky.inputs[2])
wo=next(n for n in nt.nodes if n.type=='OUTPUT_WORLD')
wo.location=(350,0)
nt.links.new(mixsky.outputs[0],wo.inputs['Surface'])
for mat0 in bpy.data.materials:
    if not mat0.node_tree:continue
    nodes=mat0.node_tree.nodes
    bs=next((n for n in nodes if n.type=='BSDF_PRINCIPLED'),None)
    if bs and bs.inputs['Alpha'].is_linked and bs.inputs['Base Color'].is_linked:
        bs.inputs['Emission Strength'].default_value=.23
        mat0.node_tree.links.new(bs.inputs['Base Color'].links[0].from_socket,bs.inputs['Emission Color'])
campus.cycles.adaptive_threshold=.035
campus.cycles.transparent_max_bounces=24
campus.cycles.use_adaptive_sampling=True
campus.cycles.use_denoising=True
campus.render.image_settings.file_format='PNG'
choose_device(campus)
campus['平面定位']='底图 3740 × 4012 / 亭心 (2302,1203) / 钟楼 (1427,2014) / 原比例乘 1.953125'
campus['高程']='③ 两条山脊按红色区域拟合，西侧约 9.375，东侧约 12.5'
# Break up the uniform colours in sunlight. Shaders remain editable and need no external assets.
for ob in campus.objects:
    if ob.type!='MESH' or not ob.name.startswith(('小绵山','地面','林荫与银杏','①','②','③')):continue
    for slot in ob.material_slots:
        m=slot.material
        if not m or m.get('garden_detail') or not m.node_tree:continue
        nt=m.node_tree
        bs=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'),None)
        if not bs or not bs.inputs['Base Color'].links:continue
        original=bs.inputs['Base Color'].links[0].from_socket
        m['garden_detail']=1
        n=nt.nodes.new
        w=nt.links.new
        coord=n('ShaderNodeNewGeometry');coord.location=(-1100,-500)
        noise=n('ShaderNodeTexNoise');noise.location=(-810,-460)
        noise.inputs['Scale'].default_value=18 if '沥青' in ob.name else (4.8 if '灌木' in ob.name else 2.6)
        noise.inputs['Detail'].default_value=4
        noise.inputs['Roughness'].default_value=.68
        w(coord.outputs['Position'],noise.inputs['Vector'])
        ramp=n('ShaderNodeValToRGB');ramp.location=(-550,-360)
        ramp.color_ramp.elements[0].position=.24
        ramp.color_ramp.elements[0].color=(.36,.38,.28,1)
        ramp.color_ramp.elements[1].position=.75
        ramp.color_ramp.elements[1].color=(1.32,1.24,1.14,1)
        w(noise.outputs['Fac'],ramp.inputs[0])
        mix=n('ShaderNodeMixRGB');mix.location=(-210,-195);mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=.84 if '灌木' in ob.name else .5
        w(original,mix.inputs[1]);w(ramp.outputs[0],mix.inputs[2]);w(mix.outputs[0],bs.inputs['Base Color'])
        bump=n('ShaderNodeBump');bump.location=(-280,-510)
        bump.inputs['Strength'].default_value=.38
        bump.inputs['Distance'].default_value=.11 if '灌木' in ob.name else .024
        w(noise.outputs['Fac'],bump.inputs['Height']);w(bump.outputs[0],bs.inputs['Normal'])

camera(campus,'14 · 校门题字',(0,15,2.45),(0,22,2.1),22)
camera(campus,'15 · 介子楼',(-15,12,3),(-29,34,9.2),23)
camera(campus,'16 · 林荫道',(-130,35,1.6),(-130,110,6),26)
camera(campus,'17 · 花坛',(-104,192,9),(-73,205,0),32)
camera(campus,'18 · 东南坡',(-164,223,9),(-154,247,-1),29)
# Mesh transforms are inherited from the GLBs once. Align all cameras and emitters.
for sc in bpy.data.scenes:
    sc['整体比例']=1.953125
    for ob in sc.objects:
        if ob.type not in {'CAMERA','LIGHT'}:continue
        ob.location*=1.953125
        if ob.type=='CAMERA':
            if ob.data.type=='ORTHO':ob.data.ortho_scale*=1.953125
            ob.data.clip_end*=1.953125
        elif ob.data.type=='AREA':
            ob.data.energy*=1.953125**2
            ob.data.size*=1.953125
            if ob.data.shape in ('RECTANGLE','ELLIPSE'):ob.data.size_y*=1.953125
campus['② 路面净宽（米）']=14.0625
campus['学生世界倍率']=1.5625
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            sp=area.spaces.active
            sp.clip_end=2500
            sp.clip_start=.08
            sp.overlay.show_overlays=False
            sp.shading.type='MATERIAL'

            sp.shading.use_scene_world=False
            sp.shading.use_scene_lights=False
            sp.shading.studiolight_intensity=1.12
            sp.region_3d.view_location=(-76.25,260,6.25)
            sp.region_3d.view_distance=718.75
            sp.region_3d.view_rotation=Vector((.24,1,-.94)).to_track_quat('-Z','Y')
            sp.region_3d.view_perspective='CAMERA'
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Campus.blend'),compress=True)


