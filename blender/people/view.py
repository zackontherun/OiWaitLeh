"""Small Cycles helpers to look at things."""
import bpy, numpy as np, math
from mathutils import Vector
def B(v): v = np.asarray(v, float); return np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)      # three -> blender
def T(v): v = np.asarray(v, float); return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)
def reset(res=(500, 700), samples=24):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.use_denoising = True
    s.render.threads_mode = 'FIXED'; s.render.threads = 2; s.render.resolution_x, s.render.resolution_y = res; s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.32, .37, .38, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    return s
def mesh(name, v, f, mat=None, smooth=True):
    m = bpy.data.meshes.new(name); m.from_pydata(B(v).tolist(), [], [list(map(int, q)) for q in f]); m.update()
    if smooth: m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool))
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    if mat: m.materials.append(mat)
    return o
def mat(name, col, rough=.75, spec=.3):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = spec
    return m
def area(loc, target, power, size, col=(1, 1, 1)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.size = size; l.color = col; o = bpy.data.objects.new('a', l); bpy.context.scene.collection.objects.link(o)
    o.location = B(loc); d = Vector(B(target)) - o.location; o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return o
def cam(pos, look, fov=24):
    s = bpy.context.scene; c = bpy.data.cameras.new("c"); c.sensor_fit = "VERTICAL"; c.angle_y = math.radians(fov); o = bpy.data.objects.new('c', c); s.collection.objects.link(o); o.location = B(pos)
    o.rotation_euler = (Vector(B(look)) - o.location).to_track_quat('-Z', 'Y').to_euler(); s.camera = o; return o
def shoot(path): bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
