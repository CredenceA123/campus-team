"""Generate a DCC working scene and glTF with stable part names and extras."""
import json
import struct
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[1]
out = root / "outputs"
out.mkdir(exist_ok=True)
parts = json.loads((root/"UE/Content/Data/Jiezi.json").read_text())["parts"]
bpy.ops.wm.read_factory_settings(use_empty=True)
cache = {}
def linear(c):
    x=c/255
    return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4

def mesh_for(kind, color):
    key = f"{kind}-{color:06x}"
    if key in cache:
        return cache[key]
    mesh = bpy.data.meshes.new(key)
    mesh.from_pydata([(x,y,z) for z in (-.5,.5) for y in (-.5,.5) for x in (-.5,.5)],
                     [], [(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)])
    mat = bpy.data.materials.new(key)
    rgb = [linear((color>>s)&255) for s in (16,8,0)]
    mat.diffuse_color = (*rgb,.65 if kind=="glass" else 1)
    mat.use_nodes = True
    pins = mat.node_tree.nodes['Principled BSDF'].inputs
    pins["Base Color"].default_value = (*rgb,1)
    pins["Roughness"].default_value = {"glass":.085,"metal":.32}.get(kind,.73)
    pins["Metallic"].default_value = .52 if kind=="metal" else 0.
    if kind=="glass":
        pins["Transmission Weight"].default_value = .44
        pins["IOR"].default_value = 1.48
    mesh.materials.append(mat)
    cache[key] = mesh
    return mesh

for part in parts:
    ob=bpy.data.objects.new(part["id"],mesh_for(part["kind"],part["c"]))
    ob["componentId"]=part["id"]
    ob["kind"]=part["kind"]
    x,y,z=part["p"]
    w,h,d=part["s"]
    ob.location=(x+30,-z-43,y)
    ob.rotation_euler.z=part["yaw"]
    ob.scale=(w,d,h)
    bpy.context.scene.collection.objects.link(ob)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"Jiezi.blend"))
glb=out/"Jiezi.glb"
bpy.ops.export_scene.gltf(filepath=str(glb), export_format="GLB", export_extras=True)
with glb.open("rb") as f:
    f.seek(12)
    n,tag=struct.unpack("<I4s",f.read(8))
    assert tag==b"JSON"
    nodes=json.loads(f.read(n))["nodes"]
    assert len(nodes)==len(parts)
    assert {a["extras"]["componentId"] for a in nodes}=={p["id"] for p in parts}
    assert sum(n["name"].startswith("south/") and n["extras"]["kind"]=="glass" for n in nodes)==64
    print("JIEZI GLB PASS",len(nodes),"nodes")
