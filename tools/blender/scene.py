"""Blender scene plumbing: build objects from mesh data, export glTF (JSON, embedded buffers), render previews."""
import base64
import json
import math
import os

import bmesh
import bpy


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color=(0.8, 0.8, 0.8, 1.0), metallic=0.0, roughness=0.2):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        mat.diffuse_color = color
    return mat


def diamond_material():
    return material("diamond", (0.85, 0.93, 1.0, 1.0), 0.0, 0.02)


def accent_material():
    return material("accent", (0.85, 0.93, 1.0, 1.0), 0.0, 0.02)


def metal_material():
    return material("metal", (0.9, 0.75, 0.4, 1.0), 1.0, 0.15)


def clean(part):
    """Weld duplicate vertices, drop degenerate faces and make normals consistent for one closed part."""
    verts, faces = part
    bm = bmesh.new()
    bverts = [bm.verts.new(v) for v in verts]
    for f in faces:
        if len(set(f)) >= 3:
            try:
                bm.faces.new([bverts[i] for i in f])
            except ValueError:
                pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-7, edges=bm.edges[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.verts.index_update()
    out = ([tuple(v.co) for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    return out


def add_object(name, part, mat, smooth=False, sharp_angle=35.0):
    verts, faces = part
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    if smooth:
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=math.radians(sharp_angle))
    else:
        mesh.shade_flat()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def export_gltf(path, extras):
    """Export the scene as a single self-contained .gltf JSON file (buffers embedded as base64)."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLTF_SEPARATE",
        export_texcoords=False,
        export_normals=True,
        export_materials="EXPORT",
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
    )
    with open(path, "r", encoding="utf-8") as handle:
        doc = json.load(handle)
    folder = os.path.dirname(path)
    for buffer in doc.get("buffers", []):
        uri = buffer.get("uri")
        if uri and not uri.startswith("data:"):
            bin_path = os.path.join(folder, uri)
            with open(bin_path, "rb") as handle:
                payload = handle.read()
            buffer["uri"] = "data:application/octet-stream;base64," + base64.b64encode(payload).decode("ascii")
            os.remove(bin_path)
    doc["scenes"][doc.get("scene", 0)]["extras"] = extras
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(doc, handle, separators=(",", ":"))
    return os.path.getsize(path)


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(data, handle, indent=2)
        handle.write("\n")


def render_preview(path, distance=3.2, elevation=32.0, azimuth=35.0, target=(0.0, 0.0, 0.0), size=420):
    """Quick workbench render of the current scene, used to eyeball generated geometry."""
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("preview")
    cam_data.lens = 85
    cam = bpy.data.objects.new("preview", cam_data)
    scene.collection.objects.link(cam)
    el, az = math.radians(elevation), math.radians(azimuth)
    cam.location = (
        target[0] + distance * math.cos(el) * math.sin(az),
        target[1] - distance * math.cos(el) * math.cos(az),
        target[2] + distance * math.sin(el),
    )
    aim = bpy.data.objects.new("aim", None)
    aim.location = target
    scene.collection.objects.link(aim)
    track = cam.constraints.new("TRACK_TO")
    track.target = aim
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"
    scene.camera = cam
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "MATCAP"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_cavity = True
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.film_transparent = False
    scene.render.filepath = path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)
    bpy.data.objects.remove(aim)
