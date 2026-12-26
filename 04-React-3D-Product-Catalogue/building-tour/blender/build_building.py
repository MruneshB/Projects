"""Builds Lumen House, a four-floor building with furnished rooms, and exports it as a GLB file.

Run with Blender (no window needed):
    blender --background --python blender/build_building.py -- public/building.glb

Everything is made from boxes placed by this script, so the model can be rebuilt at any time.
Units are metres. Blender's Y axis points to the back of the building and Z points up; the
GLB exporter turns that into Y up, with the front of the building facing +Z.

Layout, front to back: a full-height glass atrium (4 m deep) that the camera rises through,
then the rooms (7 m deep), one per floor, open to the atrium.
"""
import sys

import bmesh
import bpy

W = 12.0  # width of the building
FH = 3.2  # floor-to-floor height
SLAB = 0.25
Y_FRONT, Y_SPLIT, Y_BACK = -5.5, -1.5, 5.5  # facade, atrium/room line, back wall
ROOM_Y = (Y_SPLIT + Y_BACK) / 2
ATRIUM_Y = (Y_FRONT + Y_SPLIT) / 2
FLOORS = 4
TOP = FLOORS * FH
DOOR_W, DOOR_H = 2.6, 2.7

# name: (colour as seen on screen, roughness, metallic)
PALETTE = {
    "ConcreteMat": ((0.80, 0.78, 0.74), 0.9, 0.0),
    "WallMat": ((0.93, 0.92, 0.89), 0.9, 0.0),
    "StoneMat": ((0.72, 0.70, 0.67), 0.6, 0.0),
    "WoodMat": ((0.62, 0.44, 0.28), 0.7, 0.0),
    "OakMat": ((0.82, 0.68, 0.50), 0.7, 0.0),
    "CarpetMat": ((0.42, 0.48, 0.56), 1.0, 0.0),
    "MetalMat": ((0.16, 0.17, 0.19), 0.45, 0.6),
    "WhiteMat": ((0.96, 0.95, 0.93), 0.6, 0.0),
    "TealMat": ((0.16, 0.44, 0.46), 0.85, 0.0),
    "TerracottaMat": ((0.78, 0.42, 0.28), 0.85, 0.0),
    "MustardMat": ((0.86, 0.66, 0.24), 0.85, 0.0),
    "SageMat": ((0.60, 0.68, 0.56), 0.9, 0.0),
    "PlantMat": ((0.24, 0.50, 0.28), 0.9, 0.0),
    "ScreenMat": ((0.07, 0.09, 0.13), 0.2, 0.0),
    "GrassMat": ((0.44, 0.60, 0.38), 1.0, 0.0),
    "PavingMat": ((0.70, 0.69, 0.66), 0.9, 0.0),
    "GlassMat": ((0.70, 0.84, 0.90), 0.08, 0.0),  # made see-through by the website
    "WindowMat": ((0.42, 0.56, 0.66), 0.15, 0.0),  # glows at night on the website
    "LampMat": ((1.00, 0.90, 0.72), 0.5, 0.0),  # glows on the website
}
NAMES = list(PALETTE)
M = {name: index for index, name in enumerate(NAMES)}
MATERIALS = []


def box(bm, cx, cy, z0, sx, sy, height, mat, top_inset=0.0):
    """Adds a box (tapered when top_inset > 0) standing on z0, centred on cx, cy."""
    hx, hy = sx / 2, sy / 2
    tx, ty = hx - top_inset, hy - top_inset
    bottom = [bm.verts.new((cx + x, cy + y, z0)) for x, y in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy))]
    top = [bm.verts.new((cx + x, cy + y, z0 + height)) for x, y in ((-tx, -ty), (tx, -ty), (tx, ty), (-tx, ty))]
    faces = [bm.faces.new(bottom[::-1]), bm.faces.new(top)]
    for i in range(4):
        j = (i + 1) % 4
        faces.append(bm.faces.new((bottom[i], bottom[j], top[j], top[i])))
    for face in faces:
        face.material_index = M[mat]


def make_materials():
    for name, (colour, roughness, metallic) in PALETTE.items():
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        # Colours above are written as they should look on screen (sRGB); Blender wants linear.
        linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in colour]
        bsdf.inputs["Base Color"].default_value = (*linear, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        MATERIALS.append(mat)


def make_object(name, bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for material in MATERIALS:
        mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------- furniture pieces

def plant(bm, x, y, z, height=1.3):
    box(bm, x, y, z, 0.5, 0.5, 0.45, "WhiteMat", top_inset=-0.05)
    box(bm, x, y, z + 0.45, 0.12, 0.12, height * 0.35, "WoodMat")
    box(bm, x, y, z + 0.45 + height * 0.3, 0.9, 0.9, height * 0.45, "PlantMat", top_inset=0.2)
    box(bm, x, y, z + 0.45 + height * 0.7, 0.6, 0.6, height * 0.4, "PlantMat", top_inset=0.22)


def chair(bm, x, y, z, facing, mat="MetalMat"):
    """facing: +1 looks to the back of the room, -1 looks to the front."""
    box(bm, x, y, z, 0.08, 0.08, 0.42, "MetalMat")
    box(bm, x, y, z + 0.42, 0.46, 0.46, 0.07, mat)
    box(bm, x, y - facing * 0.2, z + 0.49, 0.46, 0.06, 0.42, mat)


def table(bm, x, y, z, sx, sy, height=0.74, top="OakMat"):
    box(bm, x, y, z, 0.1, 0.1, height - 0.05, "MetalMat")
    box(bm, x, y, z, min(sx, 0.6), min(sy, 0.6), 0.04, "MetalMat")
    box(bm, x, y, z + height - 0.05, sx, sy, 0.05, top)


def sofa(bm, x, y, z, length, mat, facing=-1):
    box(bm, x, y, z, length, 0.9, 0.42, mat)
    box(bm, x, y + facing * -0.34, z + 0.42, length, 0.22, 0.42, mat)
    for side in (-1, 1):
        box(bm, x + side * (length / 2 - 0.1), y, z + 0.42, 0.2, 0.9, 0.2, mat)


def pendant(bm, x, y, ceiling, drop=0.7):
    box(bm, x, y, ceiling - drop, 0.02, 0.02, drop, "MetalMat")
    box(bm, x, y, ceiling - drop - 0.28, 0.42, 0.42, 0.28, "LampMat", top_inset=0.13)


def desk(bm, x, y, z):
    box(bm, x, y, z + 0.7, 1.5, 0.7, 0.04, "OakMat")
    for side in (-1, 1):
        box(bm, x + side * 0.7, y, z, 0.05, 0.6, 0.7, "MetalMat")
    box(bm, x, y + 0.2, z + 0.74, 0.2, 0.14, 0.12, "MetalMat")  # monitor stand
    box(bm, x, y + 0.2, z + 0.86, 0.7, 0.04, 0.4, "ScreenMat")
    box(bm, x, y - 0.12, z + 0.74, 0.42, 0.14, 0.02, "WhiteMat")  # keyboard
    chair(bm, x, y - 0.65, z, 1, "TealMat")


def shelf_unit(bm, x, y, z, length, colours):
    """A wall shelf running along X, with small coloured items on it."""
    for level in range(3):
        box(bm, x, y, z + 0.5 + level * 0.55, length, 0.3, 0.04, "WoodMat")
        count = int(length / 0.45)
        for i in range(count):
            item_x = x - length / 2 + 0.25 + i * (length - 0.5) / max(count - 1, 1)
            mat = colours[(i + level) % len(colours)]
            box(bm, item_x, y, z + 0.54 + level * 0.55, 0.16, 0.16, 0.2 + 0.08 * ((i + level) % 3), mat)


# ---------------------------------------------------------------- the building

def build_site():
    bm = bmesh.new()
    box(bm, 0, 0, -0.4, 90, 90, 0.4, "GrassMat")
    box(bm, 0, -11.5, 0, 7, 12, 0.03, "PavingMat")  # path to the door
    box(bm, 0, 0, 0, W + 3, 14, 0.02, "PavingMat")  # apron around the building
    for x, y, scale in ((-9, -9, 1.0), (9.5, -7, 1.2), (-10.5, -2, 1.3), (11, 2, 1.0), (-8, -15, 1.1), (8, -14, 0.9)):
        box(bm, x, y, 0, 0.3 * scale, 0.3 * scale, 1.8 * scale, "WoodMat")
        box(bm, x, y, 1.4 * scale, 2.4 * scale, 2.4 * scale, 1.8 * scale, "PlantMat", top_inset=0.5 * scale)
        box(bm, x, y, 2.8 * scale, 1.7 * scale, 1.7 * scale, 1.6 * scale, "PlantMat", top_inset=0.6 * scale)
    for side in (-1, 1):  # benches and planters beside the path
        box(bm, side * 4.6, -9, 0, 0.5, 2.0, 0.45, "ConcreteMat")
        box(bm, side * 4.6, -9, 0.45, 0.6, 2.0, 0.06, "WoodMat")
        box(bm, side * 4.6, -13, 0, 1.2, 1.2, 0.6, "ConcreteMat")
        box(bm, side * 4.6, -13, 0.6, 1.0, 1.0, 0.7, "PlantMat", top_inset=0.2)
    make_object("Site", bm)


def build_shell():
    bm = bmesh.new()
    box(bm, 0, 0, 0.02, W, Y_BACK - Y_FRONT, 0.06, "StoneMat")  # ground floor
    for level in range(1, FLOORS + 1):  # floor slabs above the rooms, the top one is the roof
        box(bm, 0, ROOM_Y, level * FH - SLAB, W, Y_BACK - Y_SPLIT, SLAB, "ConcreteMat")
    box(bm, 0, Y_BACK - 0.1, 0, W, 0.2, TOP + 1.0, "WallMat")  # back wall, up to the parapet
    for side in (-1, 1):
        box(bm, side * (W / 2 - 0.1), ROOM_Y, 0, 0.2, Y_BACK - Y_SPLIT, TOP + 1.0, "WallMat")
        box(bm, side * (W / 2 - 0.2), Y_FRONT + 0.2, 0, 0.4, 0.4, TOP, "ConcreteMat")  # front columns
        box(bm, side * (W / 2 - 0.2), Y_SPLIT, 0, 0.4, 0.4, TOP, "ConcreteMat")
    # Dark frames of the glass front.
    for x in (-W / 2 + 0.4, -3.65, -DOOR_W / 2, DOOR_W / 2, 3.65, W / 2 - 0.4):
        box(bm, x, Y_FRONT, 0, 0.1, 0.14, TOP, "MetalMat")
    for level in range(1, FLOORS + 1):
        box(bm, 0, Y_FRONT, level * FH - 0.1, W, 0.14, 0.1, "MetalMat")
    box(bm, 0, Y_FRONT, DOOR_H, DOOR_W, 0.14, 0.1, "MetalMat")
    box(bm, 0, Y_FRONT - 0.7, DOOR_H + 0.1, DOOR_W + 1.0, 1.5, 0.1, "MetalMat")  # canopy over the door
    # Handrails of the balconies that look into the atrium.
    for level in range(1, FLOORS + 1):
        box(bm, 0, Y_SPLIT, level * FH + 1.0, W - 0.8, 0.05, 0.03, "MetalMat")
    # Windows on the outside of the side and back walls.
    for level in range(FLOORS):
        z = level * FH + 1.0
        for side in (-1, 1):
            for y in (0.4, 3.4):
                box(bm, side * (W / 2 + 0.01), y, z, 0.04, 1.9, 1.4, "WindowMat")
        for x in (-4.2, -1.4, 1.4, 4.2):
            box(bm, x, Y_BACK + 0.01, z, 1.9, 0.04, 1.4, "WindowMat")
    make_object("Shell", bm)


def build_glass():
    bm = bmesh.new()
    side_w = (W - DOOR_W) / 2
    for side in (-1, 1):
        box(bm, side * (DOOR_W / 2 + side_w / 2), Y_FRONT, 0, side_w, 0.04, TOP, "GlassMat")  # front
        box(bm, side * (W / 2 - 0.02), ATRIUM_Y, 0, 0.04, Y_SPLIT - Y_FRONT, TOP, "GlassMat")  # atrium sides
    box(bm, 0, Y_FRONT, DOOR_H, DOOR_W, 0.04, TOP - DOOR_H, "GlassMat")  # above the door
    box(bm, 0, ATRIUM_Y, TOP - 0.06, W, Y_SPLIT - Y_FRONT, 0.06, "GlassMat")  # atrium roof
    for level in range(1, FLOORS + 1):  # balcony glass
        box(bm, 0, Y_SPLIT, level * FH, W - 0.8, 0.03, 1.0, "GlassMat")
    make_object("Glass", bm)


def build_lobby():
    z = 0.08
    bm = bmesh.new()
    box(bm, 0, Y_BACK - 0.24, z + 0.2, 8.0, 0.08, 2.5, "TealMat")  # feature wall
    box(bm, 0, Y_BACK - 0.3, z + 1.7, 2.2, 0.05, 0.5, "LampMat")  # lit sign
    box(bm, 0, 3.4, z, 4.0, 0.9, 1.05, "WoodMat")  # reception desk
    box(bm, 0, 3.4, z + 1.05, 4.2, 1.0, 0.05, "WhiteMat")
    box(bm, -1.0, 3.5, z + 1.1, 0.5, 0.05, 0.34, "ScreenMat")
    chair(bm, -1.0, 4.3, z, -1, "MetalMat")
    sofa(bm, 3.9, 0.4, z, 2.4, "TerracottaMat", facing=-1)
    sofa(bm, -3.9, 0.4, z, 2.4, "MustardMat", facing=-1)
    for x in (-3.9, 3.9):
        box(bm, x, -0.6, z, 1.1, 0.6, 0.35, "OakMat")  # coffee tables
        box(bm, x, 1.1, z, 3.2, 3.0, 0.02, "SageMat")  # rugs
    plant(bm, 5.2, 4.7, z, 1.6)
    plant(bm, -5.2, 4.7, z, 1.6)
    for x in (-4.2, 4.2):  # tall trees in the atrium
        box(bm, x, ATRIUM_Y, z, 1.3, 1.3, 0.55, "ConcreteMat")
        box(bm, x, ATRIUM_Y, z + 0.55, 0.16, 0.16, 2.6, "WoodMat")
        box(bm, x, ATRIUM_Y, z + 2.6, 1.9, 1.9, 1.6, "PlantMat", top_inset=0.4)
        box(bm, x, ATRIUM_Y, z + 3.8, 1.3, 1.3, 1.4, "PlantMat", top_inset=0.45)
    for x in (-3, 0, 3):
        pendant(bm, x, 2.6, FH - SLAB)
    make_object("Lobby", bm)


def build_cafe():
    z = FH
    bm = bmesh.new()
    box(bm, 0, ROOM_Y, z, W - 0.4, Y_BACK - Y_SPLIT - 0.2, 0.03, "WoodMat")  # floor finish
    box(bm, 0, Y_BACK - 0.24, z + 0.2, 11.0, 0.08, 2.5, "TerracottaMat")
    box(bm, -2.4, 3.6, z, 5.2, 0.8, 1.05, "OakMat")  # counter
    box(bm, -2.4, 3.6, z + 1.05, 5.4, 0.9, 0.05, "WhiteMat")
    box(bm, -4.0, 3.6, z + 1.1, 0.7, 0.5, 0.5, "MetalMat")  # coffee machine
    box(bm, -1.2, 3.6, z + 1.1, 1.2, 0.5, 0.4, "GlassMat")  # cake display
    shelf_unit(bm, -2.4, Y_BACK - 0.45, z + 0.9, 5.0, ["WhiteMat", "MustardMat", "TealMat", "WoodMat"])
    for x, y in ((-4.0, 0.2), (-1.3, 0.2), (1.4, 0.2), (4.1, 0.2), (2.6, 2.6), (4.6, 3.8)):
        table(bm, x, y, z, 0.8, 0.8)
        chair(bm, x, y - 0.75, z, 1, "MustardMat")
        chair(bm, x, y + 0.75, z, -1, "TealMat")
    plant(bm, 5.2, -0.9, z, 1.2)
    for x in (-4, -1.3, 1.4, 4.1):
        pendant(bm, x, 0.2, 2 * FH - SLAB, drop=0.9)
    make_object("Cafe", bm)


def build_studio():
    z = 2 * FH
    bm = bmesh.new()
    box(bm, 0, ROOM_Y, z, W - 0.4, Y_BACK - Y_SPLIT - 0.2, 0.03, "CarpetMat")
    box(bm, 0, Y_BACK - 0.24, z + 0.2, 11.0, 0.08, 2.5, "WhiteMat")
    box(bm, 3.3, Y_BACK - 0.3, z + 0.9, 3.0, 0.05, 1.4, "ScreenMat")  # presentation screen
    for x in (-4.4, -2.6, -0.8):
        for y in (0.0, 2.6):
            desk(bm, x, y, z)
    table(bm, 3.3, 2.4, z, 2.6, 1.2)  # meeting table
    for x in (2.4, 3.3, 4.2):
        chair(bm, x, 1.4, z, 1, "TerracottaMat")
        chair(bm, x, 3.4, z, -1, "TerracottaMat")
    shelf_unit(bm, -2.6, Y_BACK - 0.45, z + 0.3, 4.6, ["TealMat", "WhiteMat", "TerracottaMat", "MustardMat"])
    plant(bm, 5.2, -0.9, z, 1.2)
    plant(bm, 0.6, 4.6, z, 1.4)
    for x in (-4.4, -2.6, -0.8):  # strip lights over the desks
        box(bm, x, 1.3, 3 * FH - SLAB - 0.12, 0.14, 3.6, 0.06, "LampMat")
    pendant(bm, 3.3, 2.4, 3 * FH - SLAB, drop=0.8)
    make_object("Studio", bm)


def build_apartment():
    z = 3 * FH
    bm = bmesh.new()
    box(bm, 0, ROOM_Y, z, W - 0.4, Y_BACK - Y_SPLIT - 0.2, 0.03, "OakMat")
    box(bm, 0, Y_BACK - 0.24, z + 0.2, 11.0, 0.08, 2.5, "SageMat")
    box(bm, 1.0, 2.6, z, 0.12, 5.4, 2.6, "WallMat")  # wall between living room and bedroom
    # Bedroom, on the right.
    box(bm, 3.6, 3.7, z, 2.2, 2.4, 0.35, "WoodMat")
    box(bm, 3.6, 3.7, z + 0.35, 2.1, 2.3, 0.22, "WhiteMat")
    box(bm, 3.6, 3.3, z + 0.57, 2.12, 1.5, 0.05, "TealMat")  # blanket
    for x in (3.1, 4.1):
        box(bm, x, 4.6, z + 0.57, 0.7, 0.4, 0.12, "WhiteMat")  # pillows
    box(bm, 3.6, 5.0, z, 2.4, 0.1, 1.2, "WoodMat")  # headboard
    box(bm, 5.2, 4.6, z, 0.5, 0.5, 0.5, "OakMat")  # bedside table
    box(bm, 5.2, 4.6, z + 0.5, 0.2, 0.2, 0.3, "LampMat", top_inset=0.04)
    box(bm, 3.6, 1.2, z, 2.6, 1.8, 0.02, "MustardMat")  # rug
    # Living room and kitchen, on the left.
    box(bm, -3.0, 4.8, z, 5.0, 0.65, 0.9, "WhiteMat")  # kitchen units
    box(bm, -3.0, 4.8, z + 0.9, 5.1, 0.7, 0.05, "MetalMat")
    box(bm, -3.0, 5.0, z + 1.6, 5.0, 0.35, 0.7, "OakMat")  # wall cupboards
    box(bm, -5.1, 4.7, z, 0.75, 0.7, 2.0, "MetalMat")  # fridge
    table(bm, -3.4, 2.9, z, 1.8, 0.9)
    for x in (-3.9, -2.9):
        chair(bm, x, 2.2, z, 1, "WoodMat")
        chair(bm, x, 3.6, z, -1, "WoodMat")
    sofa(bm, -2.6, 0.5, z, 2.6, "TealMat", facing=1)
    box(bm, -2.6, 0.2, z, 3.6, 2.6, 0.02, "WhiteMat")  # rug
    box(bm, -2.6, -0.5, z, 1.0, 0.6, 0.32, "OakMat")  # coffee table
    box(bm, 0.75, 0.6, z, 0.4, 1.8, 0.5, "OakMat")  # TV unit
    box(bm, 0.9, 0.6, z + 0.8, 0.05, 1.5, 0.85, "ScreenMat")
    plant(bm, -5.2, -0.9, z, 1.4)
    for x, y in ((-3.4, 2.9), (-2.6, 0.2), (3.6, 2.6)):
        pendant(bm, x, y, 4 * FH - SLAB, drop=0.7)
    make_object("Apartment", bm)


def build_roof():
    z = TOP
    bm = bmesh.new()
    box(bm, 0, ROOM_Y, z, W - 0.4, Y_BACK - Y_SPLIT - 0.2, 0.05, "WoodMat")  # decking
    for x in (-4.2, -2.6):  # sun loungers
        box(bm, x, 1.0, z + 0.05, 0.7, 1.9, 0.3, "WoodMat")
        box(bm, x, 1.0, z + 0.35, 0.66, 1.85, 0.08, "WhiteMat")
        box(bm, x, 1.8, z + 0.43, 0.66, 0.5, 0.3, "WhiteMat", top_inset=0.05)
    for x in (-5.2, -3.6, -2.0, 2.0, 3.6, 5.2):  # planters along the back
        box(bm, x, 4.8, z + 0.05, 1.3, 0.7, 0.6, "ConcreteMat")
        box(bm, x, 4.8, z + 0.65, 1.1, 0.5, 0.7, "PlantMat", top_inset=0.12)
    # Pergola with a dining table under it.
    for x in (1.6, 5.0):
        for y in (0.2, 3.4):
            box(bm, x, y, z + 0.05, 0.14, 0.14, 2.4, "MetalMat")
    for i in range(8):
        box(bm, 1.5 + i * 0.5, 1.8, z + 2.45, 0.1, 3.8, 0.08, "WoodMat")
    table(bm, 3.3, 1.8, z + 0.05, 2.2, 1.0)
    for x in (2.6, 3.3, 4.0):
        chair(bm, x, 0.9, z + 0.05, 1, "WhiteMat")
        chair(bm, x, 2.7, z + 0.05, -1, "WhiteMat")
    for x in (2.2, 3.3, 4.4):  # string of lights
        box(bm, x, 1.8, z + 2.2, 0.16, 0.16, 0.16, "LampMat")
    make_object("Roof", bm)


def main():
    out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "building.glb"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    make_materials()
    for build in (build_site, build_shell, build_glass, build_lobby, build_cafe, build_studio, build_apartment, build_roof):
        build()
    # Normals are left out: the site computes them on load, which keeps the file small.
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_normals=False)
    print(f"Exported {out}")


if __name__ == "__main__":
    main()
