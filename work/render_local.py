from pathlib import Path
import bpy,sys,datetime
def choose_device(scene):
    p=bpy.context.preferences.addons['cycles'].preferences
    for backend in ('OPTIX','CUDA','HIP','METAL','ONEAPI'):
        try:
            p.compute_device_type=backend
            p.refresh_devices()
            usable=[d for d in p.devices if d.type==backend]
            if not usable: continue
            for d in p.devices:d.use=(d.type==backend)
            scene.cycles.device='GPU'
            print('RENDER DEVICE',backend,[d.name for d in usable],flush=True)
            return
        except (AttributeError,RuntimeError,TypeError):pass
    scene.cycles.device='CPU'
    print('RENDER DEVICE CPU',flush=True)

def render():
    root=Path(bpy.data.filepath).parent
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    sc=bpy.context.scene
    if args and args[0].isdigit():
        sc=bpy.data.scenes['校园']
        bpy.context.window.scene=sc
        sc.camera=next(o for o in sc.objects if o.type=='CAMERA' and o.name.startswith(args[0].zfill(2)+' ·'))
    if sc.render.engine=='CYCLES':choose_device(sc)
    if 'draft' in args:
        sc.render.resolution_percentage=40
        sc.cycles.samples=4
    sc.render.image_settings.file_format='PNG'
    sc.render.filepath=str(root/(sc.camera.name.split(' ·')[0]+'_'+datetime.datetime.now().strftime('%Y%m%d_%H%M%S')+'.png'))
    print('RENDER START',sc.camera.name,sc.render.filepath,flush=True)
    try:bpy.ops.render.render(write_still=True,scene=sc.name)
    except RuntimeError:
        if sc.render.engine!='CYCLES' or sc.cycles.device!='GPU':raise
        print('GPU unavailable, retrying on CPU',flush=True)
        sc.cycles.device='CPU'
        bpy.ops.render.render(write_still=True,scene=sc.name)
    assert Path(sc.render.filepath).is_file()
    print('RENDER DONE',sc.cycles.device,sc.render.filepath,flush=True)
if __name__=='__main__':render()
