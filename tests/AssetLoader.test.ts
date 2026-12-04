import {Group} from "three";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {AssetLoader} from "../src/assets/AssetLoader";

const parseAsync = vi.hoisted(() => vi.fn());

vi.mock("three/addons/loaders/GLTFLoader.js", () => ({
    GLTFLoader: class {
        public parseAsync = parseAsync;
    },
}));

function respond(body: string, ok = true, status = 200) {
    return {ok, status, text: () => Promise.resolve(body)};
}

describe("AssetLoader", () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        AssetLoader.clear();
        fetchMock.mockReset();
        parseAsync.mockReset();
        vi.stubGlobal("fetch", fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("fetches and parses a JSON definition", async () => {
        fetchMock.mockResolvedValue(respond('{"name":"Gold","roughness":0.1}'));
        await expect(AssetLoader.loadJson("/assets/textures/metals/gold-14k.json")).resolves.toEqual({name: "Gold", roughness: 0.1});
        expect(fetchMock).toHaveBeenCalledWith("/assets/textures/metals/gold-14k.json");
    });

    it("fetches every URL only once", async () => {
        fetchMock.mockResolvedValue(respond("{}"));
        await Promise.all([AssetLoader.loadJson("/a.json"), AssetLoader.loadJson("/a.json")]);
        await AssetLoader.loadJson("/a.json");
        await AssetLoader.loadJson("/b.json");
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("reports a failed download and retries it the next time", async () => {
        fetchMock.mockResolvedValueOnce(respond("nope", false, 404));
        await expect(AssetLoader.loadJson("/missing.json")).rejects.toThrow("Could not load /missing.json (HTTP 404)");

        fetchMock.mockResolvedValueOnce(respond('{"found":true}'));
        await expect(AssetLoader.loadJson("/missing.json")).resolves.toEqual({found: true});
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("parses a glTF model once and hands out independent copies", async () => {
        const scene = new Group();
        scene.userData = {widthMmPerCarat: 6.4};
        scene.add(new Group());
        fetchMock.mockResolvedValue(respond('{"asset":{"version":"2.0"}}'));
        parseAsync.mockResolvedValue({scene});

        const first = await AssetLoader.loadModel("/round.gltf");
        const second = await AssetLoader.loadModel("/round.gltf");

        expect(parseAsync).toHaveBeenCalledTimes(1);
        expect(parseAsync).toHaveBeenCalledWith('{"asset":{"version":"2.0"}}', "");
        expect(first).not.toBe(scene);
        expect(first).not.toBe(second);
        expect(first.children).toHaveLength(1);
        expect(first.userData).toEqual({widthMmPerCarat: 6.4});
    });

    it("retries a model that could not be parsed", async () => {
        fetchMock.mockResolvedValue(respond("{}"));
        parseAsync.mockRejectedValueOnce(new Error("not a glTF"));
        await expect(AssetLoader.loadModel("/broken.gltf")).rejects.toThrow("not a glTF");

        parseAsync.mockResolvedValueOnce({scene: new Group()});
        await expect(AssetLoader.loadModel("/broken.gltf")).resolves.toBeInstanceOf(Group);
    });

    it("forgets everything on clear()", async () => {
        fetchMock.mockResolvedValue(respond("{}"));
        await AssetLoader.loadJson("/a.json");
        AssetLoader.clear();
        await AssetLoader.loadJson("/a.json");
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });
});
