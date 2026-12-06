# Headless Blender: blender --background --python scripts/make-handheld.py
# Original egg-shaped handheld: shell, bezel, recessed LCD, 3 buttons (separate meshes), keychain loop + bead chain.
# Front faces -Y in Blender (= +Z in glTF). Object names are used by the Three.js app.
import bpy, bmesh, math, os
bpy.ops.wm.read_factory_settings(use_empty=True)
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public/models/handheld.glb')

def mat(name, rgb, rough=0.45, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m
M_SHELL = mat('Shell', (1.0, 0.82, 0.25), 0.35)
M_BEZEL = mat('Bezel', (0.06, 0.06, 0.09), 0.5)
M_BTN = mat('Button', (0.95, 0.95, 0.93), 0.3)
M_LCD = mat('LCD', (0.6, 0.7, 0.55), 0.2)
M_METAL = mat('Metal', (0.8, 0.8, 0.85), 0.25, 1.0)

def finish(o, m, smooth=True):
    o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o

# --- shell: egg, tapered toward the top, flat front plateau so the screen sits flush
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=28, radius=1.0)
FRONT = -0.34
for v in bm.verts:
    zn = v.co.z; f = 1 - 0.18 * zn
    v.co.x *= 0.70 * f; v.co.y *= 0.45 * f; v.co.z *= 0.95
    if v.co.y < FRONT: v.co.y = FRONT
    if v.co.y > 0: v.co.y *= 0.8
me = bpy.data.meshes.new('ShellMesh'); bm.to_mesh(me); bm.free()
shell = bpy.data.objects.new('Shell', me); bpy.context.collection.objects.link(shell); finish(shell, M_SHELL)

def box(name, loc, size, m):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); o.location = loc; bpy.context.collection.objects.link(o)
    return finish(o, m, False)

# --- bezel frame around a 0.72 x 0.48 LCD centred at z=0.22
SZ, SW, SH, T, D = 0.22, 0.72, 0.48, 0.05, 0.05
yf = FRONT - D / 2 + 0.005
box('Bezel_T', (0, yf, SZ + SH / 2 + T / 2), (SW + 2 * T, D, T), M_BEZEL)
box('Bezel_B', (0, yf, SZ - SH / 2 - T / 2), (SW + 2 * T, D, T), M_BEZEL)
box('Bezel_L', (-(SW / 2 + T / 2), yf, SZ), (T, D, SH), M_BEZEL)
box('Bezel_R', ((SW / 2 + T / 2), yf, SZ), (T, D, SH), M_BEZEL)
box('Bezel_Back', (0, FRONT - 0.002, SZ), (SW, 0.004, SH), M_BEZEL)

# --- LCD plane (recessed ~0.03 behind the frame face), UV 0..1, faces -Y
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, FRONT - 0.016, SZ), rotation=(math.radians(90), 0, 0))
lcd = bpy.context.active_object; lcd.name = 'LCD'; lcd.scale = (SW, SH, 1)
bpy.context.view_layer.objects.active = lcd; bpy.ops.object.transform_apply(scale=True, rotation=True, location=False)
lcd.data.materials.append(M_LCD)

# --- three buttons, own pivots, labelled A B C
for name, x, z in (('Button_A', -0.27, -0.40), ('Button_B', 0.0, -0.45), ('Button_C', 0.27, -0.40)):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.105, radius2=0.095, depth=0.11)
    for v in bm.verts: v.co = (v.co.x, v.co.z, v.co.y)  # axis along Y
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); o.location = (x, FRONT - 0.035, z); bpy.context.collection.objects.link(o); finish(o, M_BTN)
    box(name + '_Ring', (x, FRONT - 0.004, z), (0.25, 0.012, 0.25), M_BEZEL)

# --- keychain loop on top + bead chain (pivot empty so the app can swing it)
topz = 0.95 * 1.0
bpy.ops.mesh.primitive_torus_add(major_radius=0.11, minor_radius=0.032, major_segments=24, minor_segments=10, location=(0, 0, topz + 0.085), rotation=(math.radians(90), 0, 0))
loop = bpy.context.active_object; loop.name = 'KeyLoop'; finish(loop, M_METAL)
pivot = bpy.data.objects.new('ChainPivot', None); pivot.location = (0, 0, topz + 0.17); bpy.context.collection.objects.link(pivot)
for i in range(9):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03, segments=10, ring_count=6, location=(0, 0, topz + 0.17 + 0.065 * (i + 1)))
    b = bpy.context.active_object; b.name = f'Bead_{i}'; finish(b, M_METAL); b.parent = pivot
    b.matrix_parent_inverse = pivot.matrix_world.inverted()
bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.018, major_segments=28, minor_segments=8, location=(0, 0, topz + 0.17 + 0.065 * 10 + 0.12), rotation=(math.radians(90), 0, math.radians(0)))
ring = bpy.context.active_object; ring.name = 'KeyRing'; finish(ring, M_METAL); ring.parent = pivot; ring.matrix_parent_inverse = pivot.matrix_world.inverted()

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True)
print('WROTE', OUT, os.path.getsize(OUT))

if os.environ.get('NIGPET_PREVIEW'):
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'MATERIAL'
    sc.render.resolution_x, sc.render.resolution_y = 420, 620
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); sc.camera = co
    co.location = (0.9, -4.2, 0.9); co.rotation_euler = (math.radians(88), 0, math.radians(12)); cam.lens = 55
    sc.render.filepath = '/tmp/nig-pet-preview.png'; bpy.ops.render.render(write_still=True)
