import {Box3, Color, Group, MathUtils, Object3D, PerspectiveCamera, Scene, Sphere, Texture} from "three";
import {beforeEach, describe, expect, it, vi} from "vitest";
import {AssetLoader} from "../src/assets/AssetLoader";
import {ConfiguratorScene} from "../src/scene/ConfiguratorScene";
import {DiamondCarats} from "../src/types/DiamondCarats";
import {DiamondColors} from "../src/types/DiamondColors";
import {DiamondCuts} from "../src/types/DiamondCuts";
import {DiamondShapes} from "../src/types/DiamondShapes";
import {JewelConfiguration} from "../src/types/JewelConfiguration";
import {JewelrySlot} from "../src/types/JewelrySlot";
import {JewelryType} from "../src/types/JewelryType";
import {MetalTypes} from "../src/types/MetalTypes";
import {colorless, cut, diamondModel, gold, jewelryModel, slotModel, twoCarats} from "./fixtures";

interface FakeRenderer {
    domElement: HTMLCanvasElement;
    setSize: ReturnType<typeof vi.fn>;
    setAnimationLoop: ReturnType<typeof vi.fn>;
    render: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
}

const gl = vi.hoisted(() => ({renderers: [] as unknown[], environments: [] as unknown[]}));

// jsdom has no WebGL: swap the two classes that need a GL context, keep the rest of three.js real
vi.mock("three", async (importOriginal) => {
    const actual = await importOriginal<typeof import("three")>();

    class WebGLRenderer {
        public domElement = document.createElement("canvas");
        public setPixelRatio = vi.fn();
        public setSize = vi.fn();
        public setAnimationLoop = vi.fn();
        public render = vi.fn();
        public dispose = vi.fn();

        public constructor() {
            gl.renderers.push(this);
        }
    }

    class PMREMGenerator {
        public dispose = vi.fn();

        public fromScene() {
            const texture = new actual.Texture();
            gl.environments.push(texture);
            return {texture};
        }
    }

    return {...actual, WebGLRenderer, PMREMGenerator};
});

vi.mock("../src/assets/AssetLoader", () => ({
    AssetLoader: {loadModel: vi.fn(), loadJson: vi.fn()},
}));

const loadModel = vi.mocked(AssetLoader.loadModel);
const loadJson = vi.mocked(AssetLoader.loadJson);

const loose: JewelConfiguration = {
    diamondCut: DiamondCuts.CUT_IDEAL,
    diamondCarats: DiamondCarats.CARATS_2,
    diamondShape: DiamondShapes.SHAPE_OVAL,
    diamondColor: DiamondColors.COLOR_BLUE,
    jewelryType: null,
    jewelrySlot: null,
    metalType: null,
};

const ring: JewelConfiguration = {
    ...loose,
    jewelryType: JewelryType.RING,
    jewelrySlot: JewelrySlot.SLOT_HALO,
    metalType: MetalTypes.METAL_GOLD,
};

function makeContainer(width: number, height: number): HTMLElement {
    const element = document.createElement("div");
    setSize(element, width, height);
    document.body.appendChild(element);
    return element;
}

function setSize(element: HTMLElement, width: number, height: number): void {
    Object.defineProperty(element, "clientWidth", {value: width, configurable: true});
    Object.defineProperty(element, "clientHeight", {value: height, configurable: true});
}

function setup(width = 800, height = 600) {
    const container = makeContainer(width, height);
    const onLoadingChange = vi.fn();
    const onError = vi.fn();
    const scene = new ConfiguratorScene(container, {
        assetsStaticFolderPrefix: "/assets/",
        backgroundColor: "#ffffff",
        onLoadingChange,
        onError,
    });
    const renderer = gl.renderers.at(-1) as FakeRenderer;
    const frame = () => {
        renderer.setAnimationLoop.mock.calls[0][0]();
        const [world, camera] = renderer.render.mock.calls.at(-1) as [Scene, PerspectiveCamera];
        return {world, camera};
    };
    return {scene, container, renderer, onLoadingChange, onError, frame, ...frame()};
}

/** Radius of the sphere around the model, the way the scene measures it. */
function radiusOf(model: Object3D): number {
    return new Box3().setFromObject(model).getBoundingSphere(new Sphere()).radius;
}

function halfAngles(camera: PerspectiveCamera) {
    const vertical = MathUtils.degToRad(camera.fov) / 2;
    return {vertical, horizontal: Math.atan(Math.tan(vertical) * camera.aspect)};
}

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (reason: Error) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return {promise, resolve, reject};
}

beforeEach(() => {
    gl.renderers.length = 0;
    gl.environments.length = 0;
    document.body.innerHTML = "";
    loadModel.mockReset();
    loadJson.mockReset();
    loadModel.mockImplementation(async (url: string) => {
        if (url.includes("/slot/")) {
            return slotModel();
        }
        return url.includes("/jewelry/") ? jewelryModel() : diamondModel();
    });
    loadJson.mockImplementation(async (url: string) => {
        if (url.includes("/cut/")) {
            return cut;
        }
        if (url.includes("/carats/")) {
            return twoCarats;
        }
        return url.includes("/metals/") ? gold : colorless;
    });
});

describe("ConfiguratorScene", () => {
    it("puts a canvas in the container, sized to it, and starts rendering", () => {
        const {container, renderer, world, camera} = setup(800, 600);

        expect(container.firstElementChild).toBe(renderer.domElement);
        expect(renderer.domElement.style.width).toBe("100%");
        expect(renderer.setSize).toHaveBeenLastCalledWith(800, 600, false);
        expect(camera.aspect).toBeCloseTo(800 / 600);
        expect(world.environment).toBe(gl.environments[0]);
        expect((world.background as Color).getHexString()).toBe("ffffff");
        expect(renderer.render).toHaveBeenCalledTimes(1);
    });

    it("copes with a container that has no size yet", () => {
        const {renderer, camera} = setup(0, 0);
        expect(renderer.setSize).toHaveBeenLastCalledWith(1, 1, false);
        expect(camera.aspect).toBe(1);
    });

    it("loads the parts of a loose diamond and shows it centred", async () => {
        const {scene, world, onLoadingChange, onError} = setup();
        await scene.setConfiguration(loose);

        expect(loadModel.mock.calls.map(([url]) => url)).toEqual(["/assets/objects/diamond/shape/oval/oval.gltf"]);
        expect(loadJson.mock.calls.map(([url]) => url)).toEqual([
            "/assets/objects/diamond/cut/ideal.json",
            "/assets/objects/diamond/carats/2.json",
            "/assets/textures/diamonds/blue.json",
        ]);
        expect(world.children).toHaveLength(1);
        const centre = new Box3().setFromObject(world.children[0]).getBoundingSphere(new Sphere()).center;
        expect(centre.length()).toBeCloseTo(0);
        expect(onLoadingChange.mock.calls).toEqual([[true], [false]]);
        expect(onError).not.toHaveBeenCalled();
    });

    it("loads the jewelry, the slot fitted to the diamond, the metal and colourless accents", async () => {
        const {scene, world} = setup();
        await scene.setConfiguration(ring);

        expect(loadModel.mock.calls.map(([url]) => url)).toEqual([
            "/assets/objects/diamond/shape/oval/oval.gltf",
            "/assets/objects/jewelry/ring/ring.gltf",
            "/assets/objects/jewelry/ring/slot/halo/oval.gltf",
        ]);
        expect(loadJson.mock.calls.map(([url]) => url)).toContain("/assets/textures/metals/gold.json");
        expect(loadJson.mock.calls.map(([url]) => url)).toContain("/assets/textures/diamonds/colorless.json");
        expect(world.children[0].getObjectByName("head")?.children).toHaveLength(2);
    });

    it("replaces the previous model", async () => {
        const {scene, world} = setup();
        await scene.setConfiguration(loose);
        const first = world.children[0];
        await scene.setConfiguration(ring);

        expect(world.children).toHaveLength(1);
        expect(world.children[0]).not.toBe(first);
    });

    it.each([
        ["landscape", 800, 600],
        ["portrait", 300, 700],
    ])("never lets the model outgrow a %s canvas, however far you zoom in", async (_name, width, height) => {
        const {scene, world, camera} = setup(width, height);
        await scene.setConfiguration(ring);
        const radius = radiusOf(world.children[0]);

        scene.zoomBy(0.001);

        const {vertical, horizontal} = halfAngles(camera);
        const distance = camera.position.length();
        // the model's bounding sphere touches the nearest canvas edge, and is inside the other
        expect(distance * Math.sin(Math.min(vertical, horizontal))).toBeCloseTo(radius);
        expect(distance * Math.sin(Math.max(vertical, horizontal))).toBeGreaterThanOrEqual(radius);
    });

    it("limits zooming out and zooms in steps in between", async () => {
        const {scene, world, camera} = setup();
        await scene.setConfiguration(loose);
        const closest = radiusOf(world.children[0]) / Math.sin(halfAngles(camera).vertical);
        expect(camera.position.length()).toBeCloseTo(closest * 1.2);

        scene.zoomBy(1.5);
        expect(camera.position.length()).toBeCloseTo(closest * 1.8);
        scene.zoomBy(1000);
        expect(camera.position.length()).toBeCloseTo(closest * 3);
    });

    it("orbits the camera around the model", async () => {
        const {scene, camera} = setup();
        await scene.setConfiguration(loose);
        const before = camera.position.clone();

        scene.rotateBy(Math.PI / 2);

        expect(camera.position.length()).toBeCloseTo(before.length());
        expect(camera.position.y).toBeCloseTo(before.y);
        expect(camera.position.x).toBeCloseTo(before.z);
        expect(camera.position.z).toBeCloseTo(-before.x);
    });

    it("follows the container when it resizes, keeping the zoom level", async () => {
        const {scene, container, renderer, world, camera} = setup(800, 600);
        await scene.setConfiguration(loose);
        scene.zoomBy(2);
        const radius = radiusOf(world.children[0]);

        setSize(container, 200, 600);
        scene.resize();

        expect(renderer.setSize).toHaveBeenLastCalledWith(200, 600, false);
        expect(camera.aspect).toBeCloseTo(1 / 3);
        const closest = radius / Math.sin(halfAngles(camera).horizontal);
        expect(camera.position.length()).toBeCloseTo(closest * 2.4);
    });

    it("turns continuously only while auto-rotation is on", async () => {
        const {scene, camera, frame} = setup();
        await scene.setConfiguration(loose);

        scene.setAutoRotate(true);
        const start = camera.position.clone();
        frame();
        expect(camera.position.distanceTo(start)).toBeGreaterThan(0);

        scene.setAutoRotate(false);
        for (let i = 0; i < 300; i++) {
            frame(); // the turntable eases to a stop
        }
        const stopped = camera.position.clone();
        frame();
        expect(camera.position.distanceTo(stopped)).toBeCloseTo(0, 6);
    });

    it("changes the background colour", () => {
        const {scene, world} = setup();
        scene.setBackgroundColor("#102030");
        expect((world.background as Color).getHexString()).toBe("102030");
    });

    it("reports assets that cannot be loaded", async () => {
        const {scene, world, onLoadingChange, onError} = setup();
        const failure = new Error("Could not load /assets/textures/diamonds/blue.json (HTTP 404)");
        loadJson.mockRejectedValue(failure);

        await scene.setConfiguration(loose);

        expect(onError).toHaveBeenCalledWith(failure);
        expect(onLoadingChange.mock.calls).toEqual([[true], [false]]);
        expect(world.children).toHaveLength(0);
    });

    it("shows only the latest configuration when loads overlap", async () => {
        const {scene, world, onLoadingChange} = setup();
        const slow = deferred<Group>();
        loadModel.mockImplementationOnce(() => slow.promise);

        const first = scene.setConfiguration(loose);
        await scene.setConfiguration(ring);
        const shown = world.children[0];
        slow.resolve(diamondModel());
        await first;

        expect(world.children).toEqual([shown]);
        expect(shown.getObjectByName("head")?.children).toHaveLength(2);
        expect(onLoadingChange.mock.calls).toEqual([[true], [true], [false]]);
    });

    it("ignores the failure of a load that was superseded", async () => {
        const {scene, world, onError} = setup();
        const slow = deferred<Group>();
        loadModel.mockImplementationOnce(() => slow.promise);

        const first = scene.setConfiguration(loose);
        await scene.setConfiguration(ring);
        slow.reject(new Error("timeout"));
        await first;

        expect(onError).not.toHaveBeenCalled();
        expect(world.children).toHaveLength(1);
    });

    it("cleans up after itself", async () => {
        const {scene, container, renderer, world} = setup();
        await scene.setConfiguration(loose);
        const environment = vi.spyOn(gl.environments[0] as Texture, "dispose");

        scene.dispose();

        expect(renderer.setAnimationLoop).toHaveBeenLastCalledWith(null);
        expect(renderer.dispose).toHaveBeenCalledTimes(1);
        expect(environment).toHaveBeenCalledTimes(1);
        expect(world.children).toHaveLength(0);
        expect(container.childElementCount).toBe(0);
    });

    it("drops a model that arrives after it was disposed", async () => {
        const {scene, world, onLoadingChange, onError} = setup();
        const slow = deferred<Group>();
        loadModel.mockImplementationOnce(() => slow.promise);

        const pending = scene.setConfiguration(loose);
        scene.dispose();
        slow.resolve(diamondModel());
        await pending;

        expect(world.children).toHaveLength(0);
        expect(onLoadingChange.mock.calls).toEqual([[true]]);

        const failing = deferred<Group>();
        loadModel.mockImplementationOnce(() => failing.promise);
        const late = scene.setConfiguration(loose);
        failing.reject(new Error("too late"));
        await late;
        expect(onError).not.toHaveBeenCalled();
    });
});
