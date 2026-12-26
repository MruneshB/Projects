"""Builds the Keyline K60 keyboard model and exports it as a GLB file.

Run with Blender (no window needed):
    blender --background --python blender/build_keyboard.py -- public/keyboard.glb

Everything is generated from the layout table below, so the model can be rebuilt at any time.
Units: 1 = one key pitch (19.05 mm). Each part is a separate named object, so the website
can move the parts apart for the exploded view:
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


def add_box(bm, cx, cy, z0, sx, sy, height, top_inset=0.0):
    """Adds a box (or a tapered box when top_inset > 0) standing on z0."""
    hx, hy = sx / 2, sy / 2
    tx, ty = hx - top_inset, hy - top_inset
    bottom = [bm.verts.new((cx + x, cy + y, z0)) for x, y in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy))]
    top = [bm.verts.new((cx + x, cy + y, z0 + height)) for x, y in ((-tx, -ty), (tx, -ty), (tx, ty), (-tx, ty))]
    bm.faces.new(bottom[::-1])
    bm.faces.new(top)
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((bottom[i], bottom[j], top[j], top[i]))


def key_positions():
    """Yields (row, column, centre x, centre y, width) for every key."""
    for row, widths in enumerate(LAYOUT):
        x = -WIDTH / 2
        y = DEPTH / 2 - row - 0.5
        for col, w in enumerate(widths):
            yield row, col, x + w / 2, y, w
            x += w


def make_material(name, colour, roughness, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*colour, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def make_object(name, bm, material):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # Case: a tray with a floor and four walls.
    bm = bmesh.new()
    wall, lip = 0.22, 0.9
    add_box(bm, 0, 0, 0.0, WIDTH + 2 * wall, DEPTH + 2 * wall, 0.18)
    add_box(bm, 0, (DEPTH + wall) / 2, 0.18, WIDTH + 2 * wall, wall, lip)
    add_box(bm, 0, -(DEPTH + wall) / 2, 0.18, WIDTH + 2 * wall, wall, lip)
    add_box(bm, (WIDTH + wall) / 2, 0, 0.18, wall, DEPTH, lip)
    add_box(bm, -(WIDTH + wall) / 2, 0, 0.18, wall, DEPTH, lip)
    make_object("Case", bm, make_material("CaseMat", (0.10, 0.11, 0.13), 0.35, 0.8))

    # Circuit board, with a small raised controller chip so it reads as electronics.
    bm = bmesh.new()
    add_box(bm, 0, 0, 0.30, WIDTH - 0.1, DEPTH - 0.1, 0.06)
    add_box(bm, -5.5, 2.0, 0.36, 0.9, 0.5, 0.05)
    make_object("PCB", bm, make_material("PCBMat", (0.02, 0.22, 0.12), 0.6))

    # Mounting plate.
    bm = bmesh.new()
    add_box(bm, 0, 0, 0.55, WIDTH - 0.04, DEPTH - 0.04, 0.07)
    make_object("Plate", bm, make_material("PlateMat", (0.75, 0.62, 0.35), 0.3, 1.0))

    # Switches: a housing and a stem under every key.
    bm = bmesh.new()
    for _, _, x, y, _ in key_positions():
        add_box(bm, x, y, 0.62, 0.74, 0.74, 0.30, top_inset=0.06)
        add_box(bm, x, y, 0.92, 0.26, 0.26, 0.16)
    make_object("Switches", bm, make_material("SwitchMat", (0.75, 0.16, 0.12), 0.5))

    # Keycaps, with Esc and Enter kept separate so they can take an accent colour.
    caps, accents = bmesh.new(), bmesh.new()
    for row, col, x, y, w in key_positions():
        target = accents if (row, col) in ACCENT_KEYS else caps
        add_box(target, x, y, 1.00, w - 0.08, 0.92, 0.42, top_inset=0.13)
    make_object("Keycaps", caps, make_material("KeycapMat", (0.90, 0.89, 0.85), 0.7))
    make_object("KeycapsAccent", accents, make_material("AccentMat", (0.95, 0.45, 0.15), 0.7))


def main():
    out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "keyboard.glb"
    build()
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True)
    print(f"Exported {out}")


if __name__ == "__main__":
    main()
