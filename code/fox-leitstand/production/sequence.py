# SPDX-License-Identifier: AGPL-3.0-or-later
# Original FOX Meridian animated 3D sequence; trusted fixed script, JSON inputs only.
import bpy, sys, json, math
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index('--')+1])
spec=json.loads((out/'scene-input.json').read_text())
lev,trace=spec['level'],spec['trace']
samples=spec['samples']
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,c,metal=0,rough=.4,em=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=em
    return m
slate=mat('Slate',(.075,.13,.16),.45);edge=mat('Alloy',(.26,.35,.38),.65);dark=mat('Basalt',(.035,.06,.075),.25);signal=mat('Signal',(.04,.77,.52),.2,.3,1.3);amber=mat('Gate',(.98,.44,.08),.3,.25,.6);actor_mat=mat('Scout',(.025,.55,.42),.5,.24,.25)
def cube(name,loc,dimensions,m,bevel=.04):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=dimensions
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
    if bevel:
        b=o.modifiers.new('Edges','BEVEL');b.width=bevel;b.segments=2
        o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return o
w,h=lev['width'],lev['height'];center=Vector((w-1,h-1,0))
cube('Foundation',(w-1,h-1,-.28),(w*2+.18,h*2+.18,.5),dark,.1)
walls={(p['x'],p['y']) for p in lev['blocked']}
for y in range(h):
    for x in range(w):
        cube(f'Tile_{x}_{y}',(x*2,y*2,.04),(1.94,1.94,.18),slate)
        if (x,y) in walls:
            cube(f'Wall_{x}_{y}',(x*2,y*2,.65),(1.38,1.38,1.12),dark,.08)
            cube(f'WallCap_{x}_{y}',(x*2,y*2,1.28),(1.54,1.54,.15),edge)
        elif (x+y)%2==0:
            cube(f'Inlay_{x}_{y}',(x*2,y*2-.82,.13),(.65,.04,.025),edge,.01)
for i,p in enumerate(lev['beacons']):
    b=cube(f'Signal_{i}',(p['x']*2,p['y']*2,.45),(.40,.40,.65),signal,.08);b.rotation_euler.z=math.pi/4
    first=next((j for j,t in enumerate(trace) if t['mask']&(1<<i)),None)
    if first is not None:
        frame=13+round(first*25/max(1,len(trace)-1))
        b.scale=(1,1,1);b.keyframe_insert(data_path='scale',frame=max(1,frame-1));b.scale=(.001,.001,.001);b.keyframe_insert(data_path='scale',frame=frame+1)
g=lev['goal'];cube('Gate',(g['x']*2,g['y']*2,.20),(1.2,1.2,.2),amber,.10)
s=lev['start'];bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=.37,location=(s['x']*2,s['y']*2,.6));actor=bpy.context.object;actor.name='Scout';actor.data.materials.append(actor_mat)
for poly in actor.data.polygons:poly.use_smooth=True
for j,p in enumerate(trace):
    actor.location=(p['x']*2,p['y']*2,.6);actor.keyframe_insert(data_path='location',frame=13+j*25/max(1,len(trace)-1))
if actor.animation_data and actor.animation_data.action:
    for fc in actor.animation_data.action.fcurves:
        for kp in fc.keyframe_points:kp.interpolation='LINEAR'
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def camera(name,offset,target,scale):
    bpy.ops.object.camera_add(location=center+Vector(offset));o=bpy.context.object;o.name=name;aim(o,target);o.data.type='ORTHO';o.data.ortho_scale=scale;return o
size=max(w,h)
a=camera('01_Establish',(size*2.15,-size*2.8,size*2.6),center,size*3.65)
b=camera('02_Traversal',(-size*2.8,-size*2.5,size*2.8),center,size*3.8)
c=camera('03_Arrival',(size*2.3,-size*2.9,size*2.2),Vector((g['x']*2,g['y']*2,.25)),size*2.7)
scene=bpy.context.scene
for frame,cam in [(1,a),(13,b),(39,c)]:
    marker=scene.timeline_markers.new(cam.name,frame=frame);marker.camera=cam
scene.camera=a
for name,offset,power,color,sz in [('Key',(2,-5,9),2200,(1,.84,.68),7),('Fill',(-5,3,7),1700,(.59,.78,1),6),('Rim',(4,7,5),2000,(.42,1,.88),5)]:
    bpy.ops.object.light_add(type='AREA',location=center+Vector(offset));o=bpy.context.object;o.name=name;o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=sz;aim(o,center)
scene.world.color=(.11,.11,.11);scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=samples;scene.cycles.use_denoising=False;scene.render.use_persistent_data=True
scene.render.resolution_x=480;scene.render.resolution_y=270;scene.render.resolution_percentage=100;scene.render.fps=24
scene.render.threads_mode='FIXED';scene.render.threads=2;scene.frame_start=1;scene.frame_end=48
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(out/'frames'/'frame-');scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'sequence.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in scene.objects:
    if o.type=='MESH':o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'sequence.glb'),export_format='GLB',use_selection=True,export_apply=True,export_animations=True)
bpy.ops.render.render(animation=True)
