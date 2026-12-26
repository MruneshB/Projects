"""Builds the Keyline K60 keyboard model and exports it as a GLB file.

Run with Blender (no window needed):
    blender --background --python blender/build_keyboard.py -- public/keyboard.glb

Everything is generated from the layout table below, so the model can be rebuilt at any time.
Units: 1 = one key pitch (19.05 mm). Each layer is a separate named object, so the website
can move the layers apart for the exploded view:
    Case, PCB, Plate, Switches, Keycaps, KeycapsAccent
"""
import sys

import bmesh
import bpy

# Key widths per row, back row first. Every row adds up to 15 units.
LAYOUT = [
    [1] * 13 + [2],
    [1.5] + [1] * 12 + [1.5],
    [1.75] + [1] * 11 + [2.25],
    [2.25] + [1] * 10 + [2.75],
    [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25],
]
ACCENT_KEYS = {(0, 0), (2, 12)}  # Esc and Enter
WIDTH, DEPTH = 15.0, float(len(LAYOUT))
HOLE = 0.74  # the square cut-out a switch clips into

# Heights of the stack, bottom to top.
FLOOR_TOP = 0.18
PCB_Z, PCB_T = 0.30, 0.06
PLATE_Z, PLATE_T = 0.56, 0.07
CAP_Z = 1.02


def add_box(bm, cx, cy, z0, sx, sy, height, top_inset=0.0, mat=0):
    """Adds a box (or a tapered box when top_inset > 0) standing on z0."""
    hx, hy = sx / 2, sy / 2
    tx, ty = hx - top_inset, hy - top_inset
    bottom = [bm.verts.new((cx + x, cy + y, z0)) for x, y in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy))]
    top = [bm.verts.new((cx + x, cy + y, z0 + height)) for x, y in ((-tx, -ty), (tx, -ty), (tx, ty), (-tx, ty))]
    faces = [bm.faces.new(bottom[::-1]), bm.faces.new(top)]
    for i in range(4):
        j = (i + 1) % 4
        faces.append(bm.faces.new((bottom[i], bottom[j], top[j], top[i])))
    for face in faces:
        face.material_index = mat


def add_frame(bm, x0, x1, y0, y1, cx, cy, hole, z0, height):
    """Adds a rectangular slab with a square hole through it: one cell of the plate."""
    h = hole / 2
    outer = ((x0, y0), (x1, y0), (x1, y1), (x0, y1))
    inner = ((cx - h, cy - h), (cx + h, cy - h), (cx + h, cy + h), (cx - h, cy + h))
    ob = [bm.verts.new((x, y, z0)) for x, y in outer]
    ot = [bm.verts.new((x, y, z0 + height)) for x, y in outer]
    ib = [bm.verts.new((x, y, z0)) for x, y in inner]
    it = [bm.verts.new((x, y, z0 + height)) for x, y in inner]
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((ot[i], ot[j], it[j], it[i]))  # top
        bm.faces.new((ob[j], ob[i], ib[i], ib[j]))  # bottom
        bm.faces.new((ob[i], ob[j], ot[j], ot[i]))  # outer wall
        bm.faces.new((ib[j], ib[i], it[i], it[j]))  # wall of the hole


def key_cells():
    """Yields (row, column, left x, right x, centre x, centre y, width) for every key."""
    for row, widths in enumerate(LAYOUT):
        x = -WIDTH / 2
        y = DEPTH / 2 - row - 0.5
        for col, w in enumerate(widths):
            yield row, col, x, x + w, x + w / 2, y, w
            x += w


def make_material(name, colour, roughness, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    # Colours in this file are written as they should look on screen (sRGB); Blender wants linear.
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in colour]
    bsdf.inputs["Base Color"].default_value = (*linear, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def make_object(name, bm, materials, bevel=0.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for material in materials:
        mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if bevel:
        # Softened edges catch the light; sharp CG edges are what make a model look fake.
        modifier = obj.modifiers.new("Bevel", "BEVEL")
        modifier.width = bevel
        modifier.segments = 1
    return obj


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    gold = make_material("GoldMat", (0.83, 0.62, 0.22), 0.3, 1.0)
    steel = make_material("SteelMat", (0.72, 0.74, 0.77), 0.3, 1.0)
    chip = make_material("ChipMat", (0.07, 0.07, 0.08), 0.5)

    # Case: a tray with a floor, four walls, mounting posts for the board and rubber feet.
    bm = bmesh.new()
    wall, lip = 0.22, 0.92
    add_box(bm, 0, 0, 0.0, WIDTH + 2 * wall, DEPTH + 2 * wall, FLOOR_TOP)
    add_box(bm, 0, (DEPTH + wall) / 2, FLOOR_TOP, WIDTH + 2 * wall, wall, lip)
    add_box(bm, 0, -(DEPTH + wall) / 2, FLOOR_TOP, WIDTH + 2 * wall, wall, lip)
    add_box(bm, (WIDTH + wall) / 2, 0, FLOOR_TOP, wall, DEPTH, lip)
    add_box(bm, -(WIDTH + wall) / 2, 0, FLOOR_TOP, wall, DEPTH, lip)
    for x in (-6.5, 0.0, 6.5):
        for y in (-1.5, 1.5):
            add_box(bm, x, y, FLOOR_TOP, 0.3, 0.3, PCB_Z - FLOOR_TOP, top_inset=0.04, mat=1)
    for x in (-6.4, 6.4):
        for y in (-1.9, 1.9):
            add_box(bm, x, y, -0.07, 1.4, 0.4, 0.07, mat=2)
    make_object("Case", bm, [make_material("CaseMat", (0.10, 0.11, 0.13), 0.35, 0.8), gold, chip], bevel=0.05)

    # Circuit board: the board itself, then the parts soldered to it.
    bm = bmesh.new()
    top = PCB_Z + PCB_T
    add_box(bm, 0, 0, PCB_Z, WIDTH - 0.1, DEPTH - 0.1, PCB_T)
    for _, _, _, _, x, y, _ in key_cells():
        add_box(bm, x - 0.2, y + 0.13, top, 0.13, 0.13, 0.006, mat=1)  # switch pads
        add_box(bm, x + 0.13, y + 0.27, top, 0.13, 0.13, 0.006, mat=1)
        add_box(bm, x, y, top, 0.2, 0.2, 0.004, mat=1)  # centre post ring
        add_box(bm, x + 0.02, y - 0.3, top, 0.3, 0.1, 0.035, mat=2)  # diode
        add_box(bm, x - 0.3, y - 0.3, top, 0.14, 0.12, 0.03, mat=4)  # LED
    for row in range(len(LAYOUT)):  # one copper trace along every row
        add_box(bm, 0, DEPTH / 2 - row - 0.93, top, WIDTH - 0.5, 0.03, 0.003, mat=3)
    add_box(bm, -5.5, 2.0, top, 0.55, 0.55, 0.05, mat=2)  # controller
    add_box(bm, -6.4, 2.25, top, 0.48, 0.38, 0.17, mat=5)  # USB-C socket
    make_object("PCB", bm, [
        make_material("PCBMat", (0.05, 0.36, 0.22), 0.55),
        gold,
        chip,
        make_material("TraceMat", (0.10, 0.50, 0.30), 0.4),
        make_material("LedMat", (0.92, 0.92, 0.86), 0.4),
        steel,
    ])

    # Mounting plate, with a real cut-out for every switch.
    bm = bmesh.new()
    for row, _, x0, x1, x, y, _ in key_cells():
        add_frame(bm, x0, x1, y - 0.5, y + 0.5, x, y, HOLE, PLATE_Z, PLATE_T)
    make_object("Plate", bm, [make_material("PlateMat", (0.78, 0.60, 0.28), 0.32, 1.0)])

    # Switches: lower housing and pins below the plate, upper housing and cross stem above it.
    bm = bmesh.new()
    plate_top = PLATE_Z + PLATE_T
    for _, _, _, _, x, y, _ in key_cells():
        add_box(bm, x, y, 0.38, HOLE - 0.02, HOLE - 0.02, plate_top - 0.38, mat=0)  # lower housing
        add_box(bm, x, y, plate_top, 0.82, 0.82, 0.05, mat=0)  # rim that rests on the plate
        add_box(bm, x, y, plate_top + 0.05, 0.76, 0.76, 0.22, top_inset=0.09, mat=1)  # upper housing
        add_box(bm, x, y, plate_top + 0.27, 0.24, 0.07, 0.16, mat=2)  # cross stem
        add_box(bm, x, y, plate_top + 0.27, 0.07, 0.24, 0.16, mat=2)
        add_box(bm, x, y, 0.22, 0.2, 0.2, 0.16, mat=0)  # centre post
        add_box(bm, x - 0.2, y + 0.13, 0.20, 0.05, 0.03, 0.18, mat=3)  # two metal pins
        add_box(bm, x + 0.13, y + 0.27, 0.20, 0.05, 0.03, 0.18, mat=3)
    make_object("Switches", bm, [
        make_material("SwitchBaseMat", (0.09, 0.09, 0.10), 0.45),
        make_material("SwitchTopMat", (0.20, 0.21, 0.24), 0.25),
        make_material("StemMat", (0.80, 0.14, 0.11), 0.4),
        gold,
    ])

    # Keycaps, with Esc and Enter kept separate so they can take an accent colour.
    caps, accents = bmesh.new(), bmesh.new()
    for row, col, _, _, x, y, w in key_cells():
        target = accents if (row, col) in ACCENT_KEYS else caps
        add_box(target, x, y, CAP_Z, w - 0.07, 0.93, 0.1)  # straight skirt
        add_box(target, x, y, CAP_Z + 0.1, w - 0.07, 0.93, 0.34, top_inset=0.14)  # tapered top
    make_object("Keycaps", caps, [make_material("KeycapMat", (0.90, 0.89, 0.85), 0.7)], bevel=0.035)
    make_object("KeycapsAccent", accents, [make_material("AccentMat", (0.95, 0.45, 0.15), 0.7)], bevel=0.035)


def main():
    out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "keyboard.glb"
    build()
    # Normals are left out: the site computes them on load, and the file is about a sixth of the size.
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_normals=False)
    print(f"Exported {out}")


if __name__ == "__main__":
    main()
