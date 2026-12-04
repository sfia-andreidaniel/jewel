"""Generate every 3D asset of the jewel configurator.

Usage (see `make assets`):
    blender --background --python tools/blender/generate.py -- [--only diamonds|settings|jewelry|data]
                                                               [--shape <shape>] [--slot <slot>] [--preview <dir>]

Outputs, all JSON:
    assets/objects/diamond/shape/<shape>/<shape>.gltf      unit-width stone (glTF 2.0, embedded buffers)
    assets/objects/diamond/carats/<carats>.json            linear scale of a carat weight
    assets/objects/jewelry/<type>/<type>.gltf              ring band / earring post, in millimetres
    assets/objects/jewelry/<type>/slot/<slot>/<shape>.gltf mounting head fitted to one diamond shape
"""
import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import diamonds  # noqa: E402
import jewelry  # noqa: E402
import scene  # noqa: E402
import settings  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
ASSETS = os.path.join(ROOT, "assets")
CARATS = ["0.5", "1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5"]


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", choices=["diamonds", "settings", "jewelry", "data"])
    parser.add_argument("--shape")
    parser.add_argument("--slot")
    parser.add_argument("--preview")
    return parser.parse_args(argv)


def load_cut(name="ideal"):
    with open(os.path.join(ASSETS, "objects", "diamond", "cut", f"{name}.json"), encoding="utf-8") as handle:
        return json.load(handle)


def stone_object(stone):
    return scene.add_object("diamond", (stone.verts, stone.faces), scene.diamond_material())


def generate_diamond(shape, stone, preview):
    scene.reset()
    stone_object(stone)
    extras = {
        "kind": "diamond",
        "shape": shape,
        "widthMmPerCarat": round(stone.width_mm, 4),
        "lengthRatio": round(stone.outline.length, 4),
        "tableHeight": round(stone.table_z, 4),
        "culetDepth": round(stone.depth, 4),
    }
    path = os.path.join(ASSETS, "objects", "diamond", "shape", shape, f"{shape}.gltf")
    size = scene.export_gltf(path, extras)
    print(f"[diamond] {shape}: {len(stone.faces)} facets, {stone.width_mm:.2f} mm/ct, {size / 1024:.0f} KB")
    if preview:
        scene.render_preview(os.path.join(preview, "diamond", f"{shape}.png"), distance=3.4)
        scene.render_preview(os.path.join(preview, "diamond", f"{shape}-top.png"), distance=3.4, elevation=89.9, azimuth=0)


def generate_setting(jewelry_type, slot, shape, stone, preview):
    scene.reset()
    head = settings.build(slot, stone, jewelry_type, shape)
    scene.add_object("setting", head.metal, scene.metal_material(), smooth=True)
    if head.accents:
        scene.add_object("accents", head.accents, scene.accent_material())
    extras = {"kind": "setting", "slot": slot, "shape": shape, "jewelryType": jewelry_type, "baseY": round(head.base_z, 4)}
    path = os.path.join(ASSETS, "objects", "jewelry", jewelry_type, "slot", slot, f"{shape}.gltf")
    size = scene.export_gltf(path, extras)
    print(f"[setting] {jewelry_type}/{slot}/{shape}: {size / 1024:.0f} KB")
    if preview:
        stone_object(stone)
        scene.render_preview(os.path.join(preview, jewelry_type, f"{slot}--{shape}.png"), distance=4.6, target=(0, 0, -0.2))
    return size


def generate_jewelry(jewelry_type, preview):
    scene.reset()
    piece = jewelry.build(jewelry_type)
    scene.add_object(jewelry_type, piece.metal, scene.metal_material(), smooth=True)
    path = os.path.join(ASSETS, "objects", "jewelry", jewelry_type, f"{jewelry_type}.gltf")
    size = scene.export_gltf(path, piece.extras)
    print(f"[jewelry] {jewelry_type}: {size / 1024:.0f} KB")
    if preview:
        scene.render_preview(os.path.join(preview, f"{jewelry_type}.png"), distance=75, target=piece.preview_target)


def generate_carats():
    for carats in CARATS:
        value = float(carats)
        name = carats.replace(".", "_")
        scene.write_json(os.path.join(ASSETS, "objects", "diamond", "carats", f"{name}.json"), {
            "name": f"{carats} ct",
            "carats": value,
            "weightGrams": round(value * 0.2, 3),
            "linearScale": round(value ** (1.0 / 3.0), 5),
        })
    print(f"[data] {len(CARATS)} carat files")


def main():
    args = parse_args()
    cut = load_cut()
    todo = [args.only] if args.only else ["data", "diamonds", "jewelry", "settings"]
    shapes = [args.shape] if args.shape else diamonds.SHAPES
    stones = {}

    def stone_for(shape):
        if shape not in stones:
            stones[shape] = diamonds.build(shape, cut)
        return stones[shape]

    if "data" in todo:
        generate_carats()
    if "diamonds" in todo:
        for shape in shapes:
            generate_diamond(shape, stone_for(shape), args.preview)
    if "jewelry" in todo:
        for jewelry_type in jewelry.TYPES:
            generate_jewelry(jewelry_type, args.preview)
    if "settings" in todo:
        total = 0
        for jewelry_type, slots in settings.JEWELRY_SLOTS.items():
            for slot in slots:
                if args.slot and slot != args.slot:
                    continue
                for shape in shapes:
                    if slot in settings.SHAPE_SLOTS[shape]:
                        total += generate_setting(jewelry_type, slot, shape, stone_for(shape), args.preview)
        print(f"[setting] total {total / 1024 / 1024:.1f} MB")


main()
