import {Mesh, MeshBasicMaterial} from "three";
import {describe, expect, it, vi} from "vitest";
import {createStudioEnvironment, disposeStudioEnvironment} from "../src/scene/StudioEnvironment";

describe("StudioEnvironment", () => {
    it("is a dark room with lights that are brighter than white", () => {
        const scene = createStudioEnvironment();
        const [room, ...panels] = scene.children as Mesh[];
        const brightness = (mesh: Mesh) => (mesh.material as MeshBasicMaterial).color.r;

        expect(brightness(room)).toBeLessThan(0.5);
        expect(room.scale.x).toBeGreaterThan(Math.max(...panels.map((panel) => Math.abs(panel.position.y))));
        expect(panels.length).toBeGreaterThan(8);
        expect(panels.some((panel) => brightness(panel) > 10)).toBe(true);
    });

    it("releases its materials and geometry", () => {
        const scene = createStudioEnvironment();
        const meshes = scene.children as Mesh[];
        const materials = meshes.map((mesh) => vi.spyOn(mesh.material as MeshBasicMaterial, "dispose"));
        const geometry = vi.spyOn(meshes[0].geometry, "dispose");

        disposeStudioEnvironment(scene);

        for (const dispose of materials) {
            expect(dispose).toHaveBeenCalledTimes(1);
        }
        expect(geometry).toHaveBeenCalledTimes(1);
    });
});
