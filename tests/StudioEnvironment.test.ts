import {Mesh, MeshBasicMaterial} from "three";
import {describe, expect, it, vi} from "vitest";
import {createStudioEnvironment, disposeStudioEnvironment} from "../src/scene/StudioEnvironment";

describe("StudioEnvironment", () => {
    const brightness = (mesh: Mesh) => (mesh.material as MeshBasicMaterial).color.r;

    it("is a dark room", () => {
        const [room, ...lamp] = createStudioEnvironment(false).children as Mesh[];

        expect(brightness(room)).toBeLessThan(0.05);
        for (const panel of lamp) {
            expect(room.scale.x / 2).toBeGreaterThan(panel.position.length());
        }
    });

    it("has a single lamp, on the +Z axis, far brighter than white", () => {
        const [, ...lamp] = createStudioEnvironment(false).children as Mesh[];
        const brightest = lamp.reduce((a, b) => (brightness(a) > brightness(b) ? a : b));

        expect(brightness(brightest)).toBeGreaterThan(10);
        expect(lamp.filter((panel) => brightness(panel) > 10).length).toBeGreaterThan(4);
        for (const panel of lamp) {
            // every part of the lamp hangs on the same wall, facing the jewel at the origin
            expect(panel.position.z).toBeGreaterThan(8.5);
            expect(panel.scale.z).toBeLessThan(0.1);
        }
        // the soft box is centred on the axis and fades out from its core
        const softBox = lamp.filter((panel) => panel.position.x === 0 && panel.position.y === 0);
        expect(softBox.length).toBeGreaterThan(3);
        for (let i = 1; i < softBox.length; i++) {
            expect(softBox[i].scale.x).toBeLessThan(softBox[i - 1].scale.x);
            expect(brightness(softBox[i])).toBeGreaterThan(brightness(softBox[i - 1]));
            expect(softBox[i].position.z).toBeLessThan(softBox[i - 1].position.z);
        }
    });

    it("glows evenly from all around when the ambient light is on, with the same lamp", () => {
        const [darkRoom, ...darkLamp] = createStudioEnvironment(false).children as Mesh[];
        const [room, ...lamp] = createStudioEnvironment(true).children as Mesh[];

        expect(brightness(room)).toBeGreaterThan(brightness(darkRoom) * 4);
        // a fill, not a second light: the lamp still stands out
        expect(brightness(room)).toBeLessThan(0.5);
        expect(lamp.map((panel) => [panel.position.toArray(), panel.scale.toArray(), brightness(panel)]))
            .toEqual(darkLamp.map((panel) => [panel.position.toArray(), panel.scale.toArray(), brightness(panel)]));
    });

    it("releases its materials and geometry", () => {
        const scene = createStudioEnvironment(true);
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
