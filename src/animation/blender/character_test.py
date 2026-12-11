# 3D test clip (2026-12-10/11): Bối, Cleo-like proportions, walking into a living room, waving, saying one line.
# Skeleton + motions: Quaternius UAL (CC0, vendor/quaternius). Body, face, clothes, room: built here in code.
# Physics: skirt and shirt are cloth (baked), hair locks are damped spring-pendulums, feet solved onto the floor.
# blender -b --factory-startup --python character_test.py -- <work>/boi.blend [still_frame ...]
# <work> must hold mouth.json (Rhubarb cues: [[seconds, "m|i|e|a|o|u"], ...]).
import bpy, bmesh, json, math, sys, os
from mathutils import Vector, Matrix, Quaternion

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT = ARGS[0]
STILLS = [int(a) for a in ARGS[1:]]
HERE = os.path.dirname(os.path.abspath(__file__))
VENDOR = "/home/huynguyen/WataCreateVideo/vendor/quaternius"
UAL1 = VENDOR + "/UAL1/Unreal-Godot/UAL1_Standard.glb"
UAL2 = VENDOR + "/UAL2/Unreal-Godot/UAL2_Standard.glb"
FPS = 30
WORK = os.path.dirname(os.path.abspath(OUT))  # holds mouth.json (Rhubarb cues of the line)
MOUTH = json.load(open(os.path.join(WORK, "mouth.json")))
VOICE_LEN = 3.18

def hexc(h, a=1.0):
    h = h.lstrip("#"); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (a,)

def mat(name, color, rough=0.55, sss=0.0, spec=0.35, emit=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexc(color)
    b.inputs["Roughness"].default_value = rough
    if "Specular IOR Level" in b.inputs: b.inputs["Specular IOR Level"].default_value = spec
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.9, 0.35, 0.2)
        b.inputs["Subsurface Scale"].default_value = 0.03
    if emit:
        b.inputs["Emission Color"].default_value = hexc(color); b.inputs["Emission Strength"].default_value = emit
    if coat: b.inputs["Coat Weight"].default_value = coat
    return m

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = FPS
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
sc.view_settings.exposure = 0.0
sc.render.engine = "BLENDER_EEVEE"
sc.render.resolution_x, sc.render.resolution_y = 1280, 720
try: sc.eevee.taa_render_samples = 6
except Exception: pass
for k, v in (("use_shadows", True), ("shadow_ray_count", 2), ("shadow_step_count", 8), ("use_raytracing", False), ("fast_gi_method", "GLOBAL_ILLUMINATION")):
    try: setattr(sc.eevee, k, v)
    except Exception: pass
world = bpy.data.worlds.new("W"); sc.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = hexc("#fff3e2")
world.node_tree.nodes["Background"].inputs[1].default_value = 0.35

# ---------------------------------------------------------------- skeleton + motions
bpy.ops.import_scene.gltf(filepath=UAL1)
arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
arm.name = "Boi"
for o in list(bpy.data.objects):
    if o.type == "MESH": bpy.data.objects.remove(o)
# The second pack shares the skeleton: take its actions, drop its objects.
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=UAL2)
for o in set(bpy.data.objects) - before: bpy.data.objects.remove(o)
arm.animation_data_clear()
arm.location = (0, 0, 0); arm.rotation_mode = "XYZ"

def fcurves(action):
    try:
        out = []
        for layer in action.layers:
            for strip in layer.strips:
                for cb in strip.channelbags: out += list(cb.fcurves)
        return out
    except AttributeError:
        return list(action.fcurves)

# Child proportions: scale each bone (and the offset to its children) per body part; directions kept,
# so every motion (bone rotations) still fits.
K = {"root": 0.42, "pelvis": 0.5, "spine": 0.52, "neck": 0.35, "Head": 0.6, "clavicle": 0.42,
     "upperarm": 0.6, "lowerarm": 0.6, "hand": 0.85, "finger": 0.85, "thigh": 0.42, "calf": 0.42, "foot": 0.55, "ball": 0.55}
def kof(name):
    for key in ("upperarm", "lowerarm", "clavicle", "thigh", "calf", "foot", "ball", "spine", "neck", "pelvis", "root", "Head", "hand"):
        if name.startswith(key): return K[key]
    return K["finger"]
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones
old = {b.name: (b.head.copy(), b.tail.copy(), b.matrix.copy(), b.length) for b in eb}
for b in eb: b.use_connect = False
def depth(b):
    d = 0
    while b.parent: b = b.parent; d += 1
    return d
newhead = {}
for b in sorted(eb, key=depth):
    h0, t0, m0, l0 = old[b.name]
    if b.parent is None: nh = h0.copy()
    else:
        p = b.parent.name
        nh = newhead[p] + (h0 - old[p][0]) * kof(p)
    if b.name in ("thigh_l", "thigh_r"): nh.x = 0.072 if b.name.endswith("_l") else -0.072
    newhead[b.name] = nh
    m = m0.copy(); m.translation = nh
    b.matrix = m; b.length = l0 * kof(b.name)
bpy.ops.object.mode_set(mode="OBJECT")
KLEG = K["root"]
for a in bpy.data.actions:
    for fc in fcurves(a):
        if fc.data_path.endswith(".location"):
            bone = fc.data_path.split('"')[1]
            k = KLEG if bone in ("pelvis", "root") else kof(bone)
            for kp in fc.keyframe_points:
                kp.co.y *= k; kp.handle_left.y *= k; kp.handle_right.y *= k

R = {b.name: (arm.matrix_world @ b.head_local, arm.matrix_world @ b.tail_local) for b in arm.data.bones}
def H(n): return R[n][0].copy()
print("HEIGHTS head", round(H("Head").z, 3), "hip", round(H("thigh_l").z, 3), "shoulder", round(H("upperarm_l").z, 3))

# ---------------------------------------------------------------- body (skin modifier over the skeleton)
def skin_mesh(name, nodes, edges, material, levels=2):
    me = bpy.data.meshes.new(name)
    me.from_pydata([p for p, r in nodes], edges, [])
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    sk = ob.modifiers.new("skin", "SKIN"); sk.use_smooth_shade = True
    for i, (p, r) in enumerate(nodes):
        ob.data.skin_vertices[0].data[i].radius = r if isinstance(r, tuple) else (r, r)
    ob.data.skin_vertices[0].data[0].use_root = True
    ss = ob.modifiers.new("sub", "SUBSURF"); ss.levels = levels; ss.render_levels = levels
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    ob.data.materials.append(material)
    for poly in ob.data.polygons: poly.use_smooth = True
    return ob

SKIN = mat("skin", "#f0c08e", rough=0.6)
SHIRT = mat("shirt", "#f4a62a", rough=0.75)
SKIRT = mat("skirt", "#d9435a", rough=0.7)
SHOE = mat("shoe", "#e05a6e", rough=0.4, coat=0.4)
HAIR = mat("hair", "#1a1410", rough=0.35, spec=0.6)
WHITE = mat("eyewhite", "#fbfbf8", rough=0.25)
IRIS = mat("iris", "#2b1a0e", rough=0.15, coat=1.0)
PUPIL = mat("pupil", "#08060a", rough=0.1)
SHINE = mat("shine", "#ffffff", rough=0.1, emit=2.0)
MOUTHM = mat("mouth", "#6e1f2a", rough=0.5)
TONGUE = mat("tongue", "#e86b78", rough=0.5)
LINE = mat("line", "#4a2418", rough=0.6)
BLUSH = mat("blush", "#f59a8e", rough=0.8)
BOW = mat("bow", "#e05a6e", rough=0.45, coat=0.3)

def mid(a, b, t=0.5): return a.lerp(b, t)
pel, sp1, sp2, sp3, nk, hd = H("pelvis"), H("spine_01"), H("spine_02"), H("spine_03"), H("neck_01"), H("Head")
body_nodes, body_edges = [], []
def add(p, r):
    body_nodes.append((p, r)); return len(body_nodes) - 1
i_pel = add(pel + Vector((0, 0, -0.02)), (0.1, 0.08))
i_s1 = add(sp1, (0.084, 0.069)); body_edges.append((i_pel, i_s1))
i_s2 = add(sp2, (0.1, 0.079)); body_edges.append((i_s1, i_s2))
i_s3 = add(sp3 + Vector((0, 0, 0.03)), (0.1, 0.08)); body_edges.append((i_s2, i_s3))
i_nk = add(nk + Vector((0, 0, 0.02)), 0.045); body_edges.append((i_s3, i_nk))
i_hd = add(hd + Vector((0, 0, 0.04)), 0.045); body_edges.append((i_nk, i_hd))
for s in "lr":
    sh, el, wr = H("upperarm_" + s), H("lowerarm_" + s), H("hand_" + s)
    hand_dir = (R["hand_" + s][1] - wr).normalized()
    a = add(mid(sp3, sh, 0.55), 0.05); body_edges.append((i_s3, a))
    b = add(sh, 0.044); body_edges.append((a, b))
    c = add(el, 0.035); body_edges.append((b, c))
    d = add(wr, 0.031); body_edges.append((c, d))
    e = add(wr + hand_dir * 0.045, (0.046, 0.032)); body_edges.append((d, e))
    f = add(wr + hand_dir * 0.075, (0.04, 0.03)); body_edges.append((e, f))
    th = add(H("thumb_02_" + s) + (H("thumb_02_" + s) - wr) * 0.15, 0.017); body_edges.append((d, th))
    hp, kn, an = H("thigh_" + s), H("calf_" + s), H("foot_" + s)
    g = add(hp + Vector((0, 0, -0.02)), 0.058); body_edges.append((i_pel, g))
    h = add(kn, 0.045); body_edges.append((g, h))
    i = add(mid(kn, an, 0.5), 0.044); body_edges.append((h, i))
    j = add(an + Vector((0, 0, 0.01)), 0.036); body_edges.append((i, j))
body = skin_mesh("body", body_nodes, body_edges, SKIN)

def cut_under_shirt(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data)
    lo, hi = pel.z + 0.02, nk.z + 0.005
    gone = []
    for v in bm.verts:
        p = v.co
        if not (lo < p.z < hi): continue
        # Upper arm, out to the middle of the sleeve.
        side = "l" if p.x > 0 else "r"
        sh, el = H("upperarm_" + side), H("lowerarm_" + side)
        ab = el - sh; t = (p - sh).dot(ab) / ab.length_squared
        if t > 0.22: continue
        gone.append(v)
    bmesh.ops.delete(bm, geom=gone, context="VERTS")
    bm.to_mesh(ob.data); bm.free()
# Shirt: torso + short sleeves, a little bigger than the body.
shirt_nodes, shirt_edges = [], []
def adds(p, r):
    shirt_nodes.append((p, r)); return len(shirt_nodes) - 1
t0 = adds(pel + Vector((0, 0, -0.035)), (0.096, 0.08))  # tucked: runs on under the skirt, so it is full width at the band
t1 = adds(sp1, (0.094, 0.078)); shirt_edges.append((t0, t1))
t2 = adds(sp2, (0.111, 0.09)); shirt_edges.append((t1, t2))
t3 = adds(sp3 + Vector((0, 0, 0.03)), (0.11, 0.09)); shirt_edges.append((t2, t3))
t4 = adds(nk + Vector((0, 0, 0.005)), 0.049); shirt_edges.append((t3, t4))
for s in "lr":
    sh, el = H("upperarm_" + s), H("lowerarm_" + s)
    a = adds(mid(sp3, sh, 0.55), 0.06); shirt_edges.append((t3, a))
    b = adds(sh, 0.055); shirt_edges.append((a, b))
    c = adds(mid(sh, el, 0.5), 0.043); shirt_edges.append((b, c))
shirt = skin_mesh("shirt", shirt_nodes, shirt_edges, SHIRT, levels=1)

# Skirt: real cloth. A grid from the waist to the knees, A-line; the waistband rides the hips, the rest
# hangs and swings, pushed away by the legs (cloth simulation, baked after the motion is set).
waist_z = sp1.z; knee_z = H("calf_l").z + 0.0
def girth(ob, z, tol=0.008):
    """Half-widths (x, y) and centre y of a mesh at height z, measured on the real geometry."""
    ps = [ob.matrix_world @ v.co for v in ob.data.vertices]
    ps = [p for p in ps if abs(p.z - z) < tol and abs(p.x) < 0.25]
    ys = [p.y for p in ps]
    return max(abs(p.x) for p in ps), (max(ys) - min(ys)) / 2, (max(ys) + min(ys)) / 2
WX, WY, WCY = girth(shirt, waist_z)
HX, HY, HCY = girth(body, pel.z - 0.03)
print("MEASURE waist %.3f x %.3f, hips %.3f x %.3f" % (WX, WY, HX, HY))
RINGS, SEGS = 14, 56
verts, faces = [], []
for i in range(RINGS):
    t = i / (RINGS - 1)
    def lerp(a_, b_, u): return a_ + (b_ - a_) * max(0.0, min(1.0, u))
    w0x, w0y = WX + 0.004, WY + 0.004            # band: snug on the shirt
    h0x = HX + 0.03; h0y = max(HY + 0.035, h0x * 0.92)   # over the hips: round, room for a leg to step forward
    f0x, f0y = h0x + 0.06, h0y + 0.07                     # A-line hem
    if t <= 0.08: rx, ry = w0x, w0y
    elif t <= 0.3: u = (t - 0.08) / 0.22; rx, ry = lerp(w0x, h0x, u ** 0.7), lerp(w0y, h0y, u ** 0.7)
    else: u = (t - 0.3) / 0.7; rx, ry = lerp(h0x, f0x, u), lerp(h0y, f0y, u)
    z = waist_z - t * (waist_z - knee_z)
    for j in range(SEGS):
        a_ = 2 * math.pi * j / SEGS
        verts.append((rx * math.cos(a_), WCY + ry * math.sin(a_), z))
for i in range(RINGS - 1):
    for j in range(SEGS):
        faces.append((i * SEGS + j, i * SEGS + (j + 1) % SEGS, (i + 1) * SEGS + (j + 1) % SEGS, (i + 1) * SEGS + j))
me = bpy.data.meshes.new("skirt"); me.from_pydata(verts, [], faces)
skirt = bpy.data.objects.new("skirt", me); sc.collection.objects.link(skirt)
skirt.data.materials.append(SKIRT)
for poly in skirt.data.polygons: poly.use_smooth = True

# Shoes.
def blob(name, center, scale, material, parent_bone=None, segs=32):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=1.0)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    for poly in me.polygons: poly.use_smooth = True
    me.materials.append(material)
    ob.scale = scale; ob.location = center
    if parent_bone: bone_parent(ob, parent_bone)
    return ob
def bone_parent(ob, bone):
    bpy.context.view_layer.update()
    mw = ob.matrix_world.copy()
    ob.parent = arm; ob.parent_type = "BONE"; ob.parent_bone = bone
    bpy.context.view_layer.update()
    ob.matrix_world = mw
shoes = []
for s in "lr":
    an, ball = H("foot_" + s), H("ball_" + s)
    c = Vector((an.x, (an.y + ball.y) / 2 - 0.012, 0.032))
    shoes.append(blob("shoe_" + s, c, (0.05, 0.085, 0.036), SHOE))

# ---------------------------------------------------------------- weights (nearest bones, smooth blend)
DEFORM = ["pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "Head"] + [f"{b}_{s}" for s in "lr" for b in ("clavicle", "upperarm", "lowerarm", "hand", "thigh", "calf", "foot", "ball")]
def seg_dist(p, a, b):
    ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
    return (a + ab * t - p).length
def skin_to(ob, allowed=None, power=5, top=3, bias=None):
    mod = ob.modifiers.new("arm", "ARMATURE"); mod.object = arm
    groups = {n: ob.vertex_groups.new(name=n) for n in DEFORM}
    mw = ob.matrix_world
    for v in ob.data.vertices:
        p = mw @ v.co
        cands = []
        for n in (allowed or DEFORM):
            if n.endswith("_l") and p.x < -0.015: continue
            if n.endswith("_r") and p.x > 0.015: continue
            a, b = R[n]
            d = seg_dist(p, a, b) + 1e-4
            if bias: d *= bias.get(n, 1.0)
            cands.append((d, n))
        cands.sort()
        ws = [(1 / d ** power, n) for d, n in cands[:top]]
        tot = sum(w for w, n in ws)
        for w, n in ws: groups[n].add([v.index], w / tot, "REPLACE")
    ob.parent = arm
skin_to(body, bias={"Head": 2.5})
bpy.context.view_layer.objects.active = body
for o in bpy.context.selected_objects: o.select_set(False)
body.select_set(True)
bpy.ops.object.mode_set(mode="WEIGHT_PAINT")
bpy.ops.object.vertex_group_smooth(group_select_mode="ALL", factor=0.6, repeat=6)
bpy.ops.object.mode_set(mode="OBJECT")
# The shirt takes the body's weights from the nearest point of its surface, so both bend alike.
for n in DEFORM: shirt.vertex_groups.new(name=n)
dt = shirt.modifiers.new("dt", "DATA_TRANSFER"); dt.object = body
dt.use_vert_data = True; dt.data_types_verts = {"VGROUP_WEIGHTS"}; dt.vert_mapping = "POLYINTERP_NEAREST"
dt.layers_vgroup_select_src = "ALL"; dt.layers_vgroup_select_dst = "NAME"
bpy.context.view_layer.objects.active = shirt
bpy.ops.object.modifier_apply(modifier="dt")
mod = shirt.modifiers.new("arm", "ARMATURE"); mod.object = arm
shirt.parent = arm
cut_under_shirt(body)
col_nodes, col_edges = [], []
def addc(p, r):
    col_nodes.append((p, r)); return len(col_nodes) - 1
c0 = addc(pel + Vector((0, 0, -0.02)), (0.097, 0.077))
c1 = addc(sp1, (0.08, 0.066)); col_edges.append((c0, c1))
for s_ in "lr":
    hp_, kn_, an_ = H("thigh_" + s_), H("calf_" + s_), H("foot_" + s_)
    g_ = addc(hp_ + Vector((0, 0, -0.02)), 0.055); col_edges.append((c0, g_))
    h_ = addc(kn_, 0.043); col_edges.append((g_, h_))
    j_ = addc(an_, 0.035); col_edges.append((h_, j_))
collider = skin_mesh("collider", col_nodes, col_edges, SKIN, levels=1)
skin_to(collider, allowed=["pelvis", "spine_01", "thigh_l", "calf_l", "foot_l", "thigh_r", "calf_r", "foot_r"])
collider.hide_render = True; collider.display_type = "WIRE"
# Skirt: the whole thing rides the hips; the cloth solver lets all but the waistband go.
mod = skirt.modifiers.new("arm", "ARMATURE"); mod.object = arm
gp = skirt.vertex_groups.new(name="pelvis"); gsp = skirt.vertex_groups.new(name="spine_01"); pin = skirt.vertex_groups.new(name="pin")
for v in skirt.data.vertices:
    ring = v.index // SEGS
    gp.add([v.index], 0.6 if ring <= 1 else 1.0, "REPLACE")
    if ring <= 1: gsp.add([v.index], 0.4, "REPLACE")
    pin.add([v.index], 1.0 if ring <= 1 else {2: 0.6, 3: 0.25}.get(ring, 0.0), "REPLACE")
skirt.parent = arm
for s, sh in zip("lr", shoes): bone_parent(sh, "foot_" + s)
# Waistband: an elastic band around the top of the skirt, a shade darker.
bm = bmesh.new()
bmesh.ops.create_circle(bm, cap_ends=False, segments=64, radius=1.0)
me = bpy.data.meshes.new("band"); bm.to_mesh(me); bm.free()
band = bpy.data.objects.new("band", me); sc.collection.objects.link(band)
for v in me.vertices: v.co = Vector((v.co.x * (WX + 0.013), WCY + v.co.y * (WY + 0.013), waist_z - 0.004))
band.data.materials.append(mat("band", "#c23a50", rough=0.6))
sk_ = band.modifiers.new("skin", "SKIN")
for d_ in band.data.skin_vertices[0].data: d_.radius = (0.0065, 0.0065)
band.modifiers.new("sub", "SUBSURF").levels = 1
bpy.context.view_layer.objects.active = band
for m_ in list(band.modifiers): bpy.ops.object.modifier_apply(modifier=m_.name)
for poly in band.data.polygons: poly.use_smooth = True
bmod = band.modifiers.new("arm", "ARMATURE"); bmod.object = arm
g1 = band.vertex_groups.new(name="pelvis"); g2 = band.vertex_groups.new(name="spine_01")
for v in band.data.vertices: g1.add([v.index], 0.6, "REPLACE"); g2.add([v.index], 0.4, "REPLACE")
band.parent = arm

# ---------------------------------------------------------------- head and face (rigid on the Head bone)
HEAD_R = 0.182
hc = hd + Vector((0, -0.005, 0.16))
head = blob("head", hc, (HEAD_R * 1.06, HEAD_R * 0.98, HEAD_R * 0.97), SKIN, segs=64)
def on_head(direction, out=0.0):
    d = Vector(direction).normalized()
    sx, sy, sz = HEAD_R * 1.06, HEAD_R * 0.98, HEAD_R * 0.97
    t = 1 / math.sqrt((d.x / sx) ** 2 + (d.y / sy) ** 2 + (d.z / sz) ** 2)
    return hc + d * (t + out)
def face_rot(p):
    n = (p - hc).normalized()
    return n.to_track_quat("-Y", "Z").to_euler()
face_parts = []
def part(name, direction, scale, material, out=0.0, segs=32):
    p = on_head(direction, out)
    ob = blob(name, p, scale, material, segs=segs)
    ob.rotation_euler = face_rot(p)
    face_parts.append(ob); return ob
# Eyes: big, Cleo-like; each eye's parts hang on an empty that blinks (scale z).
eyes = []
for s, sx in (("l", 1), ("r", -1)):
    dirv = (0.36 * sx, -1, 0.06)
    p = on_head(dirv, -0.006)
    e = bpy.data.objects.new("eye_" + s, None); sc.collection.objects.link(e)
    e.location = p; e.rotation_euler = face_rot(p)
    eyes.append(e)
    def ep(name, off, scale, m):
        ob = blob(name, (0, 0, 0), scale, m); ob.parent = e; ob.location = off; return ob
    ep("white_" + s, (0, 0, 0), (0.044, 0.016, 0.054), WHITE)
    ep("iris_" + s, (0.004 * -sx, -0.011, -0.004), (0.033, 0.01, 0.041), IRIS)
    ep("pupil_" + s, (0.004 * -sx, -0.018, -0.004), (0.018, 0.006, 0.022), PUPIL)
    ep("shine_" + s, (0.012 * -sx, -0.024, 0.014), (0.01, 0.004, 0.011), SHINE)
    ep("shine2_" + s, (-0.01 * -sx, -0.023, -0.016), (0.005, 0.003, 0.005), SHINE)
    face_parts.append(e)
for s, sx in (("l", 1), ("r", -1)):
    part("blush_" + s, (0.52 * sx, -1, -0.3), (0.03, 0.006, 0.018), BLUSH, out=-0.002)
part("nose", (0, -1, -0.12), (0.016, 0.012, 0.012), SKIN, out=-0.004)
for s, sx in (("l", 1), ("r", -1)):
    part("ear_" + s, (1 * sx, 0.05, -0.1), (0.02, 0.035, 0.045), SKIN, out=-0.012)

def curve_arc(name, points, depth, material):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = depth; cu.bevel_resolution = 4
    sp = cu.splines.new("NURBS"); sp.points.add(len(points) - 1)
    for i, p in enumerate(points): sp.points[i].co = (p.x, p.y, p.z, 1)
    sp.use_endpoint_u = True; sp.order_u = 3
    ob = bpy.data.objects.new(name, cu); sc.collection.objects.link(ob); cu.materials.append(material)
    face_parts.append(ob); return ob
for s, sx in (("l", 1), ("r", -1)):
    pts = [on_head((sx * (0.2 + 0.2 * t), -1, 0.4 + 0.06 * math.sin(math.pi * t)), 0.004) for t in (0, 0.5, 1)]
    curve_arc("brow_" + s, pts, 0.0045, LINE)

# Mouth shapes (Rhubarb letters m i e a o u): one object each, shown one at a time.
mouths = {}
def mouth_open(key, w, h, tongue=True):
    p = on_head((0, -1, -0.36), -0.004)
    ob = blob("mouth_" + key, p, (w, 0.012, h), MOUTHM); ob.rotation_euler = face_rot(p)
    if tongue and h > 0.012:
        t = blob("tongue_" + key, (0, 0.3, -0.45), (0.65, 0.5, 0.45), TONGUE); t.parent = ob
        mouths.setdefault(key, []).append(t)
    face_parts.append(ob); mouths.setdefault(key, []).append(ob)
smile = curve_arc("mouth_m", [on_head((x, -1, -0.33 - 0.09 * math.cos(x * 4.5)), 0.003) for x in (-0.16, -0.08, 0, 0.08, 0.16)], 0.0042, LINE)
mouths["m"] = [smile]
mouth_open("i", 0.034, 0.01, tongue=False)
mouth_open("e", 0.03, 0.019)
mouth_open("a", 0.031, 0.03)
mouth_open("o", 0.021, 0.026)
mouth_open("u", 0.014, 0.015, tongue=False)

# Hair: a cap with straight bangs, long hair down the back, two side locks, a pink clip.
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=32, radius=1.0)
cut = [v for v in bm.verts if v.co.y < -0.15 and v.co.z < 0.36]
bmesh.ops.delete(bm, geom=cut, context="VERTS")
me = bpy.data.meshes.new("hair_cap"); bm.to_mesh(me); bm.free()
cap = bpy.data.objects.new("hair_cap", me); sc.collection.objects.link(cap)
cap.location = hc + Vector((0, 0.004, 0.012)); cap.scale = (HEAD_R * 1.12, HEAD_R * 1.05, HEAD_R * 1.04)
me.materials.append(HAIR)
sol = cap.modifiers.new("solid", "SOLIDIFY"); sol.thickness = 0.06; sol.offset = -1
cap.modifiers.new("sub", "SUBSURF").levels = 1
for poly in me.polygons: poly.use_smooth = True
face_parts.append(cap)
hair_soft = []
hb = blob("hair_back", hc + Vector((0, 0.09, -0.12)), (0.19, 0.1, 0.2), HAIR); face_parts.append(hb); hair_soft.append(hb)
for s, sx in (("l", 1), ("r", -1)):
    lk = blob("lock_" + s, hc + Vector((0.182 * sx, 0.01, -0.085)), (0.048, 0.06, 0.12), HAIR); face_parts.append(lk); hair_soft.append(lk)
clip = blob("clip", hc + Vector((0.14, -0.1, 0.15)), (0.035, 0.014, 0.022), BOW); face_parts.append(clip)
clip.rotation_euler = (0.3, 0.4, -0.5)
head_parts = [head] + face_parts
for ob in head_parts:
    if ob.parent is None: bone_parent(ob, "Head")
hair_pivots = []
for hobj in hair_soft:
    bpy.context.view_layer.update()
    mw = hobj.matrix_world.copy()
    top = mw.translation + Vector((0, 0, hobj.scale.z * 0.8))
    pv = bpy.data.objects.new("pivot_" + hobj.name, None); sc.collection.objects.link(pv); pv.location = top
    bone_parent(pv, "Head")
    pv.rotation_mode = "QUATERNION"
    hobj.parent = pv; hobj.parent_type = "OBJECT"; hobj.matrix_parent_inverse = Matrix.Identity(4)
    bpy.context.view_layer.update()
    hobj.matrix_world = mw
    back = hobj.name == "hair_back"
    hair_pivots.append(dict(pv=pv, ob=hobj, L=hobj.scale.z * 1.8, f0=2.2 if back else 1.7, zeta=0.3 if back else 0.2,
                            most=0.18 if back else 0.38, rest=None))

# ---------------------------------------------------------------- room
def box(name, size, loc, material, bevel=0.02, rot=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object; ob.name = name; ob.scale = size; ob.rotation_euler.z = rot
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        bv = ob.modifiers.new("bevel", "BEVEL"); bv.width = bevel; bv.segments = 4
    ob.data.materials.append(material)
    for poly in ob.data.polygons: poly.use_smooth = True
    return ob
FLOOR = mat("floor", "#d9a878", rough=0.45)
WALL = mat("wall", "#f7e6c8", rough=0.9)
WALL2 = mat("wall2", "#cfe6d8", rough=0.9)
SOFA = mat("sofa", "#5aa7c9", rough=0.8)
CUSH = mat("cushion", "#ffd36e", rough=0.85)
RUG = mat("rug", "#f19a8a", rough=0.95)
WOOD = mat("wood", "#a8683e", rough=0.5)
POT = mat("pot", "#e9e3d6", rough=0.4)
LEAF = mat("leaf", "#4caf62", rough=0.6)
SKY = mat("sky", "#bfe3ff", rough=1.0, emit=1.0)
FRAME = mat("frame", "#ffffff", rough=0.4)
BOOKS = [mat("b%d" % i, c, rough=0.6) for i, c in enumerate(["#e85d75", "#4f8fd6", "#f2c14e", "#6cc08b", "#a07cd6"])]
box("floor", (7, 6, 0.1), (0, 0.2, -0.05), FLOOR, bevel=0)
box("wall_back", (7, 0.1, 3), (0, 2.0, 1.5), WALL, bevel=0)
box("wall_left", (0.1, 6, 3), (-2.6, 0.2, 1.5), WALL2, bevel=0)
box("skirting", (7, 0.04, 0.1), (0, 1.94, 0.05), FRAME, bevel=0.005)
# Window with sky light.
box("window_sky", (1.3, 0.02, 1.0), (1.25, 1.95, 1.45), SKY, bevel=0)
for loc, size in (((1.25, 1.92, 1.97), (1.42, 0.06, 0.07)), ((1.25, 1.92, 0.93), (1.42, 0.06, 0.07)), ((0.57, 1.92, 1.45), (0.07, 0.06, 1.1)), ((1.93, 1.92, 1.45), (0.07, 0.06, 1.1)), ((1.25, 1.92, 1.45), (0.04, 0.05, 1.0))):
    box("wframe", size, loc, FRAME, bevel=0.01)
box("sill", (1.55, 0.18, 0.05), (1.25, 1.86, 0.89), FRAME, bevel=0.01)
# Sofa.
box("sofa_base", (1.7, 0.75, 0.38), (-1.0, 1.5, 0.22), SOFA, bevel=0.07)
box("sofa_back", (1.7, 0.22, 0.5), (-1.0, 1.82, 0.62), SOFA, bevel=0.08)
box("sofa_arm_l", (0.2, 0.75, 0.32), (-1.85, 1.5, 0.5), SOFA, bevel=0.08)
box("sofa_arm_r", (0.2, 0.75, 0.32), (-0.15, 1.5, 0.5), SOFA, bevel=0.08)
box("cushion1", (0.38, 0.14, 0.32), (-1.45, 1.66, 0.6), CUSH, bevel=0.06, rot=0.15)
box("cushion2", (0.38, 0.14, 0.32), (-0.6, 1.66, 0.6), mat("cush2", "#f19a8a", rough=0.85), bevel=0.06, rot=-0.2)
# Rug.
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1.0, depth=0.015, location=(-0.1, 0.35, 0.008))
rug = bpy.context.object; rug.scale = (1.35, 0.95, 1); rug.data.materials.append(RUG)
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.8, depth=0.017, location=(-0.1, 0.35, 0.009))
rug2 = bpy.context.object; rug2.scale = (1.35, 0.95, 1); rug2.data.materials.append(mat("rug2", "#ffd9a0", rough=0.95))
# Plant.
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.17, depth=0.34, location=(2.3, 1.55, 0.17)); bpy.context.object.data.materials.append(POT)
for i, (dx, dy, dz, r) in enumerate([(0, 0, 0.62, 0.26), (0.14, -0.05, 0.85, 0.2), (-0.13, 0.04, 0.8, 0.2), (0.02, 0.06, 1.05, 0.17)]):
    blob("leaf%d" % i, (2.3 + dx, 1.55 + dy, dz), (r, r, r * 1.05), LEAF, segs=24)
# Shelf with books on the left wall.
box("shelf", (0.3, 1.2, 0.05), (-2.42, 0.6, 1.35), WOOD, bevel=0.01)
x = 0.12
for i in range(9):
    w = 0.05 + 0.02 * (i % 3); hgt = 0.2 + 0.05 * ((i * 7) % 3)
    box("book%d" % i, (0.2, w, hgt), (-2.42, 0.06 + x, 1.375 + hgt / 2), BOOKS[i % 5], bevel=0.006, rot=0.0)
    x += w + 0.012
# A picture on the back wall.
box("pic", (0.7, 0.03, 0.5), (-1.0, 1.94, 1.6), FRAME, bevel=0.01)
box("pic_in", (0.6, 0.02, 0.4), (-1.0, 1.925, 1.6), mat("pic_in", "#8fd0b0", rough=0.8), bevel=0)
blob("pic_sun", (-0.82, 1.91, 1.68), (0.07, 0.005, 0.07), mat("sun", "#ffcf4a", rough=0.8))
# Toy ball on the rug.
blob("ball", (0.75, 0.7, 0.1), (0.1, 0.1, 0.1), mat("ballm", "#4f8fd6", rough=0.35, coat=0.6))

# ---------------------------------------------------------------- lights
def light(name, kind, loc, energy, color="#ffffff", size=1.0, rot=(0, 0, 0)):
    ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = hexc(color)[:3]
    if kind == "AREA": ld.size = size
    if kind == "SUN": ld.angle = 0.12
    ob = bpy.data.objects.new(name, ld); sc.collection.objects.link(ob); ob.location = loc; ob.rotation_euler = rot
    return ob
def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()
k = light("key", "AREA", (-1.6, -2.4, 2.6), 220, "#fff1de", size=2.2); aim(k, (0, 0, 0.6))
f = light("fill", "AREA", (2.4, -1.8, 1.6), 70, "#e4efff", size=2.5); aim(f, (0, 0, 0.6))
r = light("rim", "AREA", (0.8, 1.6, 2.2), 110, "#ffe7c4", size=1.2); aim(r, (0, 0, 0.8))
sun = light("sun", "SUN", (0, 0, 5), 1.4, "#ffe2b0", rot=(math.radians(55), 0, math.radians(160)))

# ---------------------------------------------------------------- motion
WALK = bpy.data.actions["Walk_Loop"]
TALK = bpy.data.actions["Idle_Talking_Loop"]
IDLE = bpy.data.actions["Idle_Loop"]
def damp(action, keep):
    by = {}
    for fc in fcurves(action):
        if fc.data_path.endswith("rotation_quaternion"):
            bone = fc.data_path.split('"')[1]
            if bone in keep: by.setdefault(bone, {})[fc.array_index] = fc
    for bone, comps in by.items():
        if len(comps) < 4: continue
        n = min(len(c.keyframe_points) for c in comps.values())
        for i in range(n):
            q = Quaternion([comps[j].keyframe_points[i].co.y for j in range(4)])
            q2 = Quaternion((1, 0, 0, 0)).slerp(q, keep[bone])
            for j in range(4):
                kp = comps[j].keyframe_points[i]; kp.co.y = q2[j]; kp.handle_left.y = q2[j]; kp.handle_right.y = q2[j]
        for c in comps.values(): c.update()
def hemi(action):
    """Keep every quaternion key on the w >= 0 side, so blending two motions never swings the long way round."""
    by = {}
    for fc in fcurves(action):
        if fc.data_path.endswith("rotation_quaternion"):
            by.setdefault(fc.data_path, {})[fc.array_index] = fc
    flipped = 0
    for comps in by.values():
        if len(comps) < 4: continue
        n = min(len(c.keyframe_points) for c in comps.values())
        prev = None
        for i in range(n):
            q = Quaternion([comps[j].keyframe_points[i].co.y for j in range(4)])
            if q.w < 0:
                flipped += 1
                for j in range(4):
                    kp = comps[j].keyframe_points[i]; kp.co.y = -kp.co.y; kp.handle_left.y = -kp.handle_left.y; kp.handle_right.y = -kp.handle_right.y
        for c in comps.values(): c.update()
    return flipped
UPRIGHT = {"pelvis": 0.5, "spine_01": 0.3, "spine_02": 0.3, "spine_03": 0.3, "neck_01": 0.3, "Head": 0.4}
print("HEMI flipped keys: walk", hemi(WALK), "idle", hemi(IDLE))
damp(WALK, UPRIGHT); damp(IDLE, UPRIGHT)
# The adult idle stands feet apart; a small girl stands with her legs close and straight.
damp(IDLE, {"thigh_l": 0.35, "thigh_r": 0.35, "calf_l": 0.35, "calf_r": 0.35, "foot_l": 0.5, "foot_r": 0.5})
WALK_SLOW = 1.25   # the adult loop stepped too fast for short legs: slower steps
WALK_MIX = 0.8   # and smaller ones: the walk laid over standing still
def strip(track, action, start_frame, end_frame, scale=1.0, blend_in=0, blend_out=0, blend="REPLACE"):
    s = track.strips.new(action.name, int(start_frame), action)
    try: s.action_slot = action.slots[0]
    except Exception: pass
    s.scale = scale
    span = (s.action_frame_end - s.action_frame_start) * scale
    s.repeat = max(0.05, (end_frame - start_frame) / span)
    s.blend_in = blend_in; s.blend_out = blend_out; s.blend_type = blend
    s.extrapolation = "NOTHING"
    return s
ad = arm.animation_data_create()
t0 = ad.nla_tracks.new(); t0.name = "stand"
st0 = strip(t0, IDLE, 1, 2000); st0.extrapolation = "HOLD"
t1 = ad.nla_tracks.new(); t1.name = "walk"
ws = strip(t1, WALK, 1, 2000, scale=WALK_SLOW)
ws.use_animated_influence = True
ws.influence = WALK_MIX; ws.keyframe_insert("influence", frame=1)
# Speed of the planted foot in the mixed walk, so the feet don't slide.
cycle = int(round((WALK.frame_range[1] - WALK.frame_range[0]) * WALK_SLOW))
ys = []
for fr in range(1, cycle + 2):
    sc.frame_set(fr)
    pl = arm.pose.bones["foot_l"].head; pr = arm.pose.bones["foot_r"].head
    ys.append((pl.z, pl.y, pr.z, pr.y))
speeds = []
for a_, b_ in zip(ys, ys[1:]):
    if a_[0] < a_[2] and b_[0] < b_[2]: speeds.append(b_[1] - a_[1])
    elif a_[2] < a_[0] and b_[2] < b_[0]: speeds.append(b_[3] - a_[3])
v_frame = abs(sum(speeds) / len(speeds))
speed = v_frame * FPS
print("WALK cycle", cycle, "frames; planted foot speed", round(speed, 3), "m/s")

P0, P1, P2 = Vector((-0.8, 0.55, 0)), Vector((0.0, 0.55, 0)), Vector((0, 0, 0))
def bez(t): return P0 * (1 - t) ** 2 + P1 * 2 * t * (1 - t) + P2 * t * t
def bez_d(t): return (P1 - P0) * 2 * (1 - t) + (P2 - P1) * 2 * t
pts = [bez(i / 600) for i in range(601)]
cum = [0.0]
for a_, b_ in zip(pts, pts[1:]): cum.append(cum[-1] + (b_ - a_).length)
dist = cum[-1]
def at_len(L):
    L = max(0.0, min(dist, L))
    import bisect
    i = min(599, max(0, bisect.bisect_left(cum, L) - 1))
    t = (i + (L - cum[i]) / max(cum[i + 1] - cum[i], 1e-9)) / 600
    return bez(t), bez_d(t)
start, stop = P0, P2
walk_s = dist / speed
WALK_END = 1 + round(walk_s * FPS)
VOICE_AT = WALK_END + round(0.55 * FPS)
END = VOICE_AT + round((VOICE_LEN + 1.6) * FPS)
sc.frame_start, sc.frame_end = 1, END
print("TIMING walk", round(walk_s, 2), "s; voice at", round(VOICE_AT / FPS, 2), "s; end", round(END / FPS, 2), "s")
ws.keyframe_insert("influence", frame=WALK_END - 8)
ws.influence = 0.0; ws.keyframe_insert("influence", frame=WALK_END + 14)

# Root travel along the curve, facing where she goes.
yaw_prev = None
for fr in range(1, WALK_END + 1):
    p, tng = at_len(speed * (fr - 1) / FPS)
    yaw = math.atan2(tng.x, -tng.y)
    arm.location = p; arm.rotation_euler = (0, 0, yaw)
    arm.keyframe_insert("location", frame=fr); arm.keyframe_insert("rotation_euler", frame=fr)
ad.action_blend_type = "REPLACE"
obj_action = ad.action
ad.action = None
ot = ad.nla_tracks.new(); ot.name = "travel"
# Object transforms live in their own action; keep it as the active action instead of a strip.
ad.action = obj_action

# Wave: right arm up beside the face, forearm swinging, palm to the camera. Built from target directions
# in the armature's space on top of whatever the base layers do at each frame.
WAVE_FROM, WAVE_TO = VOICE_AT - 4, VOICE_AT + round(1.7 * FPS)
wave = bpy.data.actions.new("Wave")
def bone_basis_for(pb, dir_arm, palm_arm):
    rest = pb.bone.matrix_local.to_3x3()
    y = Vector(dir_arm).normalized()
    x = Vector(palm_arm).cross(y).normalized()
    z = x.cross(y).normalized()
    want = Matrix((x, y, z)).transposed()
    # Bone x/z in rest: keep the rest twist relation by matching the bone's own z to "palm".
    return want
keys = {}
frames = list(range(WAVE_FROM, WAVE_TO + 1, 2))
for fr in frames:
    sc.frame_set(fr)
    t = (fr - WAVE_FROM) / FPS
    swing = math.sin(t * 2 * math.pi * 2.2) * math.radians(24)
    up = Vector((-0.86, -0.42, 0.2)).normalized()
    fore = Vector((-math.sin(swing) - 0.25, -0.3, math.cos(swing))).normalized()
    out = {}
    for name, dirv in (("upperarm_r", up), ("lowerarm_r", fore), ("hand_r", fore)):
        pb = arm.pose.bones[name]
        rest = pb.bone.matrix_local.to_3x3()
        cur = pb.matrix.to_3x3()
        q = cur.to_quaternion()
        bone_y = (cur @ Vector((0, 1, 0))).normalized()
        q2 = bone_y.rotation_difference(dirv) @ q
        # Twist so the palm (bone z in this rig's hands) faces the camera (-Y).
        m = q2.to_matrix()
        target_palm = Vector((0, -1, 0))
        z_now = m @ Vector((0, 0, 1))
        proj = (target_palm - dirv * target_palm.dot(dirv)).normalized()
        zp = (z_now - dirv * z_now.dot(dirv)).normalized()
        ang = zp.angle(proj) if zp.length > 0 and proj.length > 0 else 0
        if zp.cross(proj).dot(dirv) < 0: ang = -ang
        if name != "upperarm_r": q2 = Quaternion(dirv, ang) @ q2
        mm = q2.to_matrix().to_4x4(); mm.translation = pb.matrix.translation
        pb.matrix = mm
        bpy.context.view_layer.update()
        out[name] = pb.rotation_quaternion.copy()
    keys[fr] = out
# Write the wave keys into its own action, placed on the top track.
ad.action = wave
for fr, out in keys.items():
    for name, q in out.items():
        pb = arm.pose.bones[name]; pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = q
        pb.keyframe_insert("rotation_quaternion", frame=fr, group=name)
ad.action = obj_action
tw = ad.nla_tracks.new(); tw.name = "wave"
sw = tw.strips.new("Wave", WAVE_FROM, wave)
try: sw.action_slot = wave.slots[0]
except Exception: pass
sw.blend_in = 7; sw.blend_out = 9; sw.blend_type = "REPLACE"; sw.extrapolation = "NOTHING"
for pb in arm.pose.bones:
    pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)

for fr in range(1, END + 1):
    sc.frame_set(fr)
    low = min((sh.matrix_world.translation.z - (sh.matrix_world.to_3x3()[2].length)) for sh in shoes)
    z = arm.location.z - low
    arm.location.z = z
    arm.keyframe_insert("location", index=2, frame=fr)
print("GROUND solved over", END, "frames")
# Hair: each lock is a damped spring–pendulum hanging from its pivot, driven by the head's real acceleration.
bpy.context.view_layer.update()
for h in hair_pivots:
    h["rest"] = h["pv"].rotation_quaternion.copy(); h["d"] = Vector(); h["v"] = Vector(); h["hist"] = []
SUB = 6
for fr in range(1, END + 1):
    sc.frame_set(fr)
    for h in hair_pivots:
        pv = h["pv"]; pv.rotation_quaternion = h["rest"]
        bpy.context.view_layer.update()
        base = pv.matrix_world.copy(); P = base.translation.copy()
        h["hist"].append(P)
        if len(h["hist"]) >= 3:
            a = (h["hist"][-1] - 2 * h["hist"][-2] + h["hist"][-3]) * FPS * FPS
        else:
            a = Vector()
        K = (2 * math.pi * h["f0"]) ** 2; C = 2 * h["zeta"] * math.sqrt(K); dt = 1 / FPS / SUB
        for _ in range(SUB):
            acc = -K * h["d"] - C * h["v"] - a
            h["v"] += acc * dt; h["d"] += h["v"] * dt
        rdir = (h["ob"].matrix_world.translation - P).normalized()
        dp = h["d"] - rdir * h["d"].dot(rdir)
        axis = rdir.cross(dp)
        ang = min(dp.length / h["L"], h["most"])
        qw = Quaternion(axis.normalized(), ang) if axis.length > 1e-7 else Quaternion()
        rot = base.to_3x3().normalized().to_4x4(); sca = Matrix.Diagonal(base.to_scale().to_4d())
        pv.matrix_world = Matrix.Translation(P) @ qw.to_matrix().to_4x4() @ rot @ sca
        pv.keyframe_insert("rotation_quaternion", frame=fr)
print("HAIR springs simulated")

# Mouth: Rhubarb cues from the voice; closed smile otherwise.
def show(objs, fr, on):
    for o in objs:
        o.hide_render = not on; o.hide_viewport = not on
        o.keyframe_insert("hide_render", frame=fr); o.keyframe_insert("hide_viewport", frame=fr)
allm = [o for v in mouths.values() for o in v]
for o in allm: show([o], 1, o in mouths["m"])
for t, shape in MOUTH:
    fr = VOICE_AT + round(t * FPS)
    for key, objs in mouths.items(): show(objs, fr, key == shape)
fr = VOICE_AT + round(VOICE_LEN * FPS) + 1
for key, objs in mouths.items(): show(objs, fr, key == "m")
for o in allm:
    if o.animation_data and o.animation_data.action:
        for fc in fcurves(o.animation_data.action):
            for kp in fc.keyframe_points: kp.interpolation = "CONSTANT"

# Blinks.
for e in eyes:
    for b in (round(1.6 * FPS), VOICE_AT - 10, END - 20):
        for fr, sz in ((b - 3, 1), (b, 0.08), (b + 3, 1)):
            e.scale = (1, 1, sz); e.keyframe_insert("scale", frame=fr)

# ---------------------------------------------------------------- camera
cam_d = bpy.data.cameras.new("cam"); cam_d.lens = 38; cam_d.dof.use_dof = True; cam_d.dof.aperture_fstop = 2.8
cam = bpy.data.objects.new("cam", cam_d); sc.collection.objects.link(cam); sc.camera = cam
tgt = bpy.data.objects.new("look", None); sc.collection.objects.link(tgt)
con = cam.constraints.new("TRACK_TO"); con.target = tgt; con.track_axis = "TRACK_NEGATIVE_Z"; con.up_axis = "UP_Y"
cam_d.dof.focus_object = tgt
def camkey(fr, cpos, tpos):
    cam.location = cpos; tgt.location = tpos
    cam.keyframe_insert("location", frame=fr); tgt.keyframe_insert("location", frame=fr)
camkey(1, (0.9, -3.6, 1.25), (-0.9, 0.7, 0.55))
camkey(WALK_END - 6, (0.35, -2.7, 1.0), (-0.05, 0.05, 0.62))
camkey(VOICE_AT + 10, (0.12, -1.75, 0.82), (0, 0, 0.68))
camkey(END, (0.08, -1.55, 0.8), (0, 0, 0.7))

# Cloth: added last, after every motion is fixed, then baked (a little run-up before frame 1 to settle).
col = collider.modifiers.new("collide", "COLLISION")
collider.collision.thickness_outer = 0.014; collider.collision.cloth_friction = 2
cl = skirt.modifiers.new("cloth", "CLOTH")
cs = cl.settings
cs.quality = 12; cs.mass = 0.12; cs.air_damping = 1.5
cs.tension_stiffness = 20; cs.compression_stiffness = 20; cs.shear_stiffness = 8; cs.bending_stiffness = 2.0
cs.vertex_group_mass = "pin"; cs.pin_stiffness = 1.0
cc = cl.collision_settings
cc.distance_min = 0.012; cc.collision_quality = 8; cc.use_self_collision = False
cl.point_cache.frame_start = -20; cl.point_cache.frame_end = END
sol = skirt.modifiers.new("solid", "SOLIDIFY"); sol.thickness = 0.007; sol.offset = 1
sub = skirt.modifiers.new("sub", "SUBSURF"); sub.levels = 1; sub.render_levels = 1
sc.frame_set(1)
import time as _t
_t0 = _t.time()
# Shirt: cloth held to the body (strong at the shoulders, softer at the hem and the sleeve ends).
shp = shirt.vertex_groups.new(name="pin")
for v in shirt.data.vertices:
    p = v.co
    w = 1.0
    for side in "lr":
        sh_, el_ = H("upperarm_" + side), H("lowerarm_" + side)
        ab = el_ - sh_; t_ = (p - sh_).dot(ab) / ab.length_squared
        if t_ > 0.15 and ((side == "l") == (p.x > 0)): w = min(w, 1.0 - 0.3 * min(1.0, (t_ - 0.15) / 0.35))
    shp.add([v.index], w, "REPLACE")
scl = shirt.modifiers.new("cloth", "CLOTH"); scs = scl.settings
scs.quality = 6; scs.mass = 0.1; scs.air_damping = 2.0
scs.tension_stiffness = 25; scs.compression_stiffness = 25; scs.shear_stiffness = 10; scs.bending_stiffness = 1.0
scs.vertex_group_mass = "pin"; scs.pin_stiffness = 1.5
scl.collision_settings.use_collision = False
scl.point_cache.frame_start = -20; scl.point_cache.frame_end = END
shsub = shirt.modifiers.new("sub", "SUBSURF"); shsub.levels = 1; shsub.render_levels = 1
with bpy.context.temp_override(scene=sc):
    bpy.ops.ptcache.bake_all(bake=True)
print("CLOTH baked in", round(_t.time() - _t0, 1), "s")
bpy.ops.wm.save_as_mainfile(filepath=OUT)
for fr in STILLS:
    sc.frame_set(fr)
    sc.render.filepath = os.path.join(os.path.dirname(OUT), "still_%04d.png" % fr)
    bpy.ops.render.render(write_still=True)
print("DONE", OUT, "frames", sc.frame_end)
