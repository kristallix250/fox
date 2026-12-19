# SPDX-License-Identifier: AGPL-3.0-or-later
# FOX original modular level demonstrator. Only numeric design data is read.
import bpy, math, sys, json
from pathlib import Path
from mathutils import Vector

out = Path(sys.argv[sys.argv.index("--") + 1])
spec = json.loads((out / 'level.json').read_text())
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name, color, metallic=0, rough=.35):
    m = bpy.data.materials.new(name); m.diffuse_color = (*color, 1)
    m.use_nodes = True; p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Roughness'].default_value = rough
    return m
stone = mat('Basalt', (.055,.08,.11), .35)
trim = mat('Brushed alloy', (.25,.32,.37), .65)
gold = mat('Amber ceramic', (.9,.33,.06), .25)
cyan = mat('Teal ceramic', (.02,.65,.58), .2)
floor = mat('Slate', (.12,.17,.22), .18)
def cube(name, loc, scale, material, bevel=.05):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob=bpy.context.object; ob.name=name; ob.dimensions=scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.data.materials.append(material)
    if bevel:
        b=ob.modifiers.new('Edge bevel','BEVEL'); b.width=bevel; b.segments=2
        ob.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return ob
w,h=spec['width'],spec['height']
blocked={(p['x'],p['y']) for p in spec['blocked']}
start=(spec['start']['x'],spec['start']['y'])
goal=(spec['goal']['x'],spec['goal']['y'])
cube('Foundation',((w-1), (h-1),-.28), (w*2+.16,h*2+.16,.5),stone,.12)
for y in range(h):
    for x in range(w):
        p=(x,y); xx,yy=x*2,y*2
        cube(f'Tile_{x}_{y}',(xx,yy,.04),(1.92,1.92,.17),floor,.055)
        if p in blocked:
            cube(f'Obstacle_{x}_{y}',(xx,yy,.68),(1.28,1.28,1.18),stone,.09)
            cube(f'Obstacle_cap_{x}_{y}',(xx,yy,1.32),(1.45,1.45,.14),trim)
        if p==start or p==goal:
            m=cyan if p==start else gold
            cube('Spawn' if p==start else 'Goal',(xx,yy,.19),(1.15,1.15,.18),m,.12)
            for dx,dy in [(-.72,0),(.72,0),(0,-.72),(0,.72)]:
                cube(f'Marker_{x}_{y}_{dx}_{dy}',(xx+dx,yy+dy,.15),(.20,.20,.14),m)
        if (x+y)%2==0 and p not in blocked:
            cube(f'Inlay_{x}_{y}',(xx,yy-.82,.13),(.65,.05,.025),trim,.01)
# Camera and illumination are included in the editable Blender file; GLB is meshes only.
center=Vector((w-1,h-1,0))
def aim(ob, target): ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=center+Vector((w*2.15,-h*2.8,max(w,h)*2.6)))
cam=bpy.context.object; aim(cam,center); cam.data.type='ORTHO'; cam.data.ortho_scale=max(w,h)*3.65
scene=bpy.context.scene; scene.camera=cam
for name, offset, energy, color, size in [
    ('Key',(2,-5,9),2200,(1,.84,.68),7),
    ('Fill',(-5,3,7),1700,(.59,.78,1),6),
    ('Rim',(4,7,5),2000,(.42,1,.88),5)]:
    bpy.ops.object.light_add(type='AREA',location=center+Vector(offset))
    ob=bpy.context.object; ob.name=name; ob.data.energy=energy; ob.data.color=color; ob.data.shape='DISK'; ob.data.size=size; aim(ob,center)
scene.world.color=(.13,.13,.13)
scene.render.engine='CYCLES'; scene.cycles.device='CPU'; scene.cycles.samples=96; scene.cycles.use_denoising=False
scene.render.resolution_x=640;scene.render.resolution_y=360;scene.render.resolution_percentage=100
scene.render.threads_mode='FIXED';scene.render.threads=2
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(out/'level.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'level.blend'))
bpy.ops.object.select_all(action='DESELECT')
for ob in scene.objects:
    if ob.type=='MESH': ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'level.glb'),export_format='GLB',use_selection=True,export_apply=True)
bpy.ops.render.render(write_still=True)
