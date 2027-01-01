"""Key a looping cartoon blink on existing shape keys (Blender 5.x).

Run from the Text Editor with the character file open.
Touches only the blink curves. No render, material or scene settings change,
and the .blend file is not saved.
"""
import bpy
from bpy_extras import anim_utils

MATCH = "blink"                      # shape keys whose name contains this
LOOP_SECONDS = 8.0
BLINK_STARTS = [1.4, 4.3, 4.68, 6.9]  # irregular; 4.3 + 4.68 is a double blink

# (seconds after blink start, shape key value)
SHAPE = [
    (0.000, 0.0),
    (0.100, 1.0),   # quick close
    (0.135, 1.0),   # brief hold
    (0.300, 0.0),   # slower, softer open
]


def channelbag(key_data):
    ad = key_data.animation_data
    if not ad or not ad.action or not ad.action_slot:
        return None
    return anim_utils.action_get_channelbag_for_slot(ad.action, ad.action_slot)


def find_curve(key_data, path):
    bag = channelbag(key_data)
    curve = bag.fcurves.find(path) if bag else None
    return bag, curve


def add_blink(key_data, block):
    scene = bpy.context.scene
    fps = scene.render.fps / scene.render.fps_base
    first = scene.frame_start
    path = block.path_from_id("value")

    bag, old = find_curve(key_data, path)
    if old:
        bag.fcurves.remove(old)

    keys = {first: 0.0, first + round(LOOP_SECONDS * fps): 0.0}
    for start in BLINK_STARTS:
        for offset, value in SHAPE:
            keys[first + round((start + offset) * fps)] = value

    for frame, value in sorted(keys.items()):
        block.value = value
        block.keyframe_insert("value", frame=frame)

    _, curve = find_curve(key_data, path)
    for point in curve.keyframe_points:
        point.interpolation = "BEZIER"
        point.handle_left_type = "AUTO_CLAMPED"   # no overshoot past 0 or 1
        point.handle_right_type = "AUTO_CLAMPED"
    curve.update()
    block.value = 0.0


found = []
for obj in bpy.data.objects:
    if obj.type != "MESH" or not obj.data.shape_keys:
        continue
    key_data = obj.data.shape_keys
    for block in key_data.key_blocks[1:]:          # skip Basis
        if MATCH in block.name.lower():
            add_blink(key_data, block)
            found.append(f"{obj.name}: {block.name}")

bpy.context.scene.frame_set(bpy.context.scene.frame_start)

if found:
    print("Blink keyed on:", *found, sep="\n  ")
else:
    print(f"No shape key containing '{MATCH}'. Available shape keys:")
    for obj in bpy.data.objects:
        if obj.type == "MESH" and obj.data.shape_keys:
            print(" ", obj.name, [k.name for k in obj.data.shape_keys.key_blocks])
