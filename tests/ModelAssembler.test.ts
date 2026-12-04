import {Material, Mesh} from "three";
import {describe, expect, it} from "vitest";
import {ModelAssembler} from "../src/scene/ModelAssembler";
import {black, colorless, cut, diamondModel, gold, jewelryModel, slotModel, twoCarats} from "./fixtures";

function meshes(root: {traverse: (visit: (child: unknown) => void) => void}): Mesh[] {
    const found: Mesh[] = [];
    root.traverse((child) => {
        if (child instanceof Mesh) {
            found.push(child);
        }
    });
    return found;
}

const names = (list: Material[]) => list.map((material) => material.name);

describe("ModelAssembler", () => {
    it("shows a loose diamond at its real size", () => {
        const diamond = diamondModel();
        const {root, materials} = ModelAssembler.assemble({diamond, cut, carats: twoCarats, color: colorless, setting: null});

        const head = root.getObjectByName("head");
        expect(head?.scale.toArray()).toEqual([7.5, 7.5, 7.5]); // 6 mm at 1 ct, 1.25x for 2 ct
        expect(head?.position.toArray()).toEqual([0, 0, 0]);
        expect(root.rotation.x).toBe(0);
        expect(names(materials)).toEqual(["diamond", "diamond-facets"]);
    });

    it("gives the stone a refracting surface and mirrored facets inside", () => {
        const diamond = diamondModel();
        const {materials} = ModelAssembler.assemble({diamond, cut, carats: twoCarats, color: colorless, setting: null});

        const [surface, inside] = meshes(diamond);
        expect(surface.material).toBe(materials[0]);
        expect(inside.material).toBe(materials[1]);
        expect(inside.parent).toBe(surface);
        expect(inside.geometry).toBe(surface.geometry);
    });

    it("renders an opaque stone as a single layer", () => {
        const diamond = diamondModel();
        const {materials} = ModelAssembler.assemble({diamond, cut, carats: twoCarats, color: black, setting: null});
        expect(meshes(diamond)).toHaveLength(1);
        expect(names(materials)).toEqual(["diamond"]);
    });

    it("mounts the diamond on the jewelry through the slot", () => {
        const diamond = diamondModel();
        const slot = slotModel();
        const jewelry = jewelryModel();
        const {root, materials} = ModelAssembler.assemble({
            diamond, cut, carats: twoCarats, color: colorless,
            setting: {jewelry, slot, metal: gold, accent: colorless},
        });

        expect(names(materials)).toEqual(["diamond", "diamond-facets", "metal", "accent"]);
        const [metal, accent] = materials.slice(2);
        const [setting, stones] = meshes(slot);
        expect(setting.material).toBe(metal);
        expect(stones.material).toBe(accent);
        expect(meshes(jewelry)[0].material).toBe(metal);

        // the slot scales with the stone and its base (0.5 below the girdle) sits on the mount point
        const head = root.getObjectByName("head");
        expect(slot.parent).toBe(head);
        expect(diamond.parent).toBe(head);
        expect(head?.position.toArray()).toEqual([0, 10 + 0.5 * 7.5, 0]);
        expect(jewelry.parent).toBe(root);
        expect(jewelry.scale.toArray()).toEqual([1, 1, 1]);
        expect(root.rotation.x).toBe(0.5);
    });
});
