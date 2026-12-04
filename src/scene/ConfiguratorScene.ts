import {
    Box3,
    Color,
    Group,
    Material,
    MathUtils,
    NeutralToneMapping,
    PerspectiveCamera,
    PMREMGenerator,
    Scene,
    Sphere,
    SRGBColorSpace,
    Texture,
    Vector3,
    WebGLRenderer,
} from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {
    CaratsDefinition,
    CutDefinition,
    DiamondMaterialDefinition,
    MetalMaterialDefinition,
} from "../assets/AssetDefinitions";
import {AssetLoader} from "../assets/AssetLoader";
import {AssetPaths} from "../assets/AssetPaths";
import {DiamondColors} from "../types/DiamondColors";
import {JewelConfiguration} from "../types/JewelConfiguration";
import {JewelrySlot} from "../types/JewelrySlot";
import {MetalTypes} from "../types/MetalTypes";
import {LightPosition} from "./LightPosition";
import {AssembledModel, ModelAssembler, ModelAssets, SettingAssets} from "./ModelAssembler";
import {createStudioEnvironment, disposeStudioEnvironment} from "./StudioEnvironment";

export interface ConfiguratorSceneOptions {
    /** Folder all assets are fetched from. */
    assetsStaticFolderPrefix: string;
    backgroundColor: string;
    /** Called with `true` when assets start loading and `false` once the model is on screen (or failed). */
    onLoadingChange: (loading: boolean) => void;
    onError: (error: Error) => void;
}

/** Camera distance, as a multiple of the closest allowed distance, a new scene starts at. */
const INITIAL_ZOOM = 1.2;
/** How far the camera may back away, as a multiple of the closest allowed distance. */
const MAX_ZOOM_OUT = 3;
const INITIAL_VIEW = new Vector3(0.55, 0.62, 1).normalize();
/** How much of the way to where it is going the jewel moves in a frame, when what covers the canvas changes. */
const INSET_EASING = 0.25;
const UP = new Vector3(0, 1, 0);
/** Where the light sits for each position: [degrees to the viewer's right, degrees above the jewel]. */
const LIGHT_ANGLES: Record<LightPosition, [number, number]> = {
    [LightPosition.TOP_LEFT]: [-50, 40],
    [LightPosition.TOP_RIGHT]: [50, 40],
    [LightPosition.BOTTOM_LEFT]: [-50, -25],
    [LightPosition.BOTTOM_RIGHT]: [50, -25],
};

/**
 * The three.js side of the configurator: owns the canvas, the camera and its orbit controls,
 * and shows the model for a configuration. Knows nothing about React.
 */
export class ConfiguratorScene {

    private readonly renderer: WebGLRenderer;
    private readonly scene = new Scene();
    private readonly camera = new PerspectiveCamera(30, 1, 0.1, 1000);
    private readonly controls: OrbitControls;
    private environment: Texture | null = null;
    private ambientLight: boolean | null = null;
    private readonly background: Color;
    private readonly paths: AssetPaths;

    private model: Group | null = null;
    private materials: Material[] = [];
    /** Radius of the sphere around the model that must always stay inside the canvas. */
    private radius = 1;
    /** Closest camera distance at which that sphere still fits the canvas. */
    private fitDistance = 1;
    /** The size of the canvas, in CSS pixels. */
    private width = 1;
    private height = 1;
    /** How much of the bottom of the canvas is covered, in CSS pixels: what was asked for, and where the view is on its way there. */
    private bottomInset = 0;
    private shownInset = 0;
    /** Direction of the light, in radians: to the viewer's right, and above the jewel. */
    private lightAzimuth = 0;
    private lightElevation = 0;
    private request = 0;
    private disposed = false;

    public constructor(private readonly container: HTMLElement, private readonly options: ConfiguratorSceneOptions) {
        this.paths = new AssetPaths(options.assetsStaticFolderPrefix);

        const renderer = new WebGLRenderer({antialias: true});
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.outputColorSpace = SRGBColorSpace;
        renderer.toneMapping = NeutralToneMapping;
        renderer.domElement.style.display = "block";
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        container.appendChild(renderer.domElement);
        this.renderer = renderer;

        this.background = new Color(options.backgroundColor);
        this.scene.background = this.background;
        this.setAmbientLight(false);
        this.setLightPosition(LightPosition.TOP_LEFT);

        this.camera.position.copy(INITIAL_VIEW).multiplyScalar(INITIAL_ZOOM * this.fitDistance);
        const controls = new OrbitControls(this.camera, renderer.domElement);
        controls.enablePan = false;
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.autoRotateSpeed = 2.5;
        this.controls = controls;

        this.resize();
        renderer.setAnimationLoop(this.render);
    }

    /** Loads whatever the configuration needs and swaps the model once everything is there. */
    public async setConfiguration(configuration: JewelConfiguration): Promise<void> {
        const request = ++this.request;
        this.options.onLoadingChange(true);
        let assembled: AssembledModel;
        try {
            assembled = ModelAssembler.assemble(await this.load(configuration));
        } catch (error) {
            if (this.isCurrent(request)) {
                this.options.onLoadingChange(false);
                this.options.onError(error as Error);
            }
            return;
        }
        if (!this.isCurrent(request)) {
            // a newer configuration (or dispose) won the race: this model is never shown
            ConfiguratorScene.disposeMaterials(assembled.materials);
            return;
        }
        this.show(assembled);
        this.options.onLoadingChange(false);
    }

    /** Turns the turntable (continuous 360° rotation of the view around the model) on or off. */
    public setAutoRotate(enabled: boolean): void {
        this.controls.autoRotate = enabled;
    }

    public setBackgroundColor(color: string): void {
        this.background.set(color);
    }

    /**
     * Switches the ambient light on or off. Off, the lamp is the only light there is and
     * whatever it does not reach stays dark.
     */
    public setAmbientLight(enabled: boolean): void {
        if (enabled === this.ambientLight) {
            return;
        }
        this.ambientLight = enabled;
        // image based lighting: metal and diamond are all about what they reflect, so the
        // lights are things to reflect (a lamp, a glowing room) rather than three.js lights
        const pmrem = new PMREMGenerator(this.renderer);
        const studio = createStudioEnvironment(enabled);
        const environment = pmrem.fromScene(studio, 0.02).texture;
        disposeStudioEnvironment(studio);
        pmrem.dispose();
        this.environment?.dispose();
        this.environment = environment;
        this.scene.environment = environment;
    }

    /** Moves the light. Positions are as the viewer sees them, wherever the camera is. */
    public setLightPosition(position: LightPosition): void {
        const [azimuth, elevation] = LIGHT_ANGLES[position];
        this.lightAzimuth = MathUtils.degToRad(azimuth);
        this.lightElevation = MathUtils.degToRad(elevation);
    }

    /** Moves the camera closer (factor < 1) or further away (factor > 1), within the allowed range. */
    public zoomBy(factor: number): void {
        this.camera.position.multiplyScalar(factor).clampLength(this.controls.minDistance, this.controls.maxDistance);
        this.controls.update();
    }

    /** Orbits the camera around the model by `angle` radians. */
    public rotateBy(angle: number): void {
        this.camera.position.applyAxisAngle(UP, angle);
        this.controls.update();
    }

    /**
     * Tells the scene that something covers the bottom of the canvas, `pixels` high (0: nothing
     * does). The jewel moves to the middle of what is left, and is kept inside it; it gets there
     * over a few frames. When more than half of the canvas is covered, the jewel takes the half
     * at the top: it is not made to fit in next to nothing.
     */
    public setBottomInset(pixels: number): void {
        this.bottomInset = Math.max(0, pixels);
    }

    /** Fits the canvas to the container; call whenever the container changes size. */
    public resize(): void {
        this.width = Math.max(1, this.container.clientWidth);
        this.height = Math.max(1, this.container.clientHeight);
        this.renderer.setSize(this.width, this.height, false);
        this.frame();
    }

    public dispose(): void {
        this.disposed = true;
        this.renderer.setAnimationLoop(null);
        this.controls.dispose();
        this.clearModel();
        (this.environment as Texture).dispose();
        this.renderer.dispose();
        this.renderer.domElement.remove();
    }

    private readonly render = (): void => {
        const left = this.bottomInset - this.shownInset;
        if (left !== 0) {
            // most of the way in a few frames, and all of it once it is less than a pixel away
            this.shownInset = Math.abs(left) < 1 ? this.bottomInset : this.shownInset + left * INSET_EASING;
            this.frame();
        }
        this.controls.update();
        // the lamp of the environment hangs on +Z: swing it to its place beside the viewer, so
        // the light stays put on screen while the jewel turns under it
        const {x, z} = this.camera.position;
        this.scene.environmentRotation.set(-this.lightElevation, Math.atan2(x, z) + this.lightAzimuth, 0, "YXZ");
        this.renderer.render(this.scene, this.camera);
    };

    private isCurrent(request: number): boolean {
        return request === this.request && !this.disposed;
    }

    private async load(configuration: JewelConfiguration): Promise<ModelAssets> {
        const {paths} = this;
        const {diamondShape, jewelryType} = configuration;
        const diamond = Promise.all([
            AssetLoader.loadModel(paths.diamondShape(diamondShape)),
            AssetLoader.loadJson<CutDefinition>(paths.diamondCut(configuration.diamondCut)),
            AssetLoader.loadJson<CaratsDefinition>(paths.diamondCarats(configuration.diamondCarats)),
            AssetLoader.loadJson<DiamondMaterialDefinition>(paths.diamondColor(configuration.diamondColor)),
        ]);
        let setting: Promise<SettingAssets | null> = Promise.resolve(null);
        if (jewelryType !== null) {
            setting = Promise.all([
                AssetLoader.loadModel(paths.jewelry(jewelryType)),
                AssetLoader.loadModel(paths.jewelrySlot(jewelryType, configuration.jewelrySlot as JewelrySlot, diamondShape)),
                AssetLoader.loadJson<MetalMaterialDefinition>(paths.metal(configuration.metalType as MetalTypes)),
                // accent stones are always colourless, whatever the centre stone is
                AssetLoader.loadJson<DiamondMaterialDefinition>(paths.diamondColor(DiamondColors.COLOR_COLORLESS)),
            ]).then(([jewelry, slot, metal, accent]) => ({jewelry, slot, metal, accent}));
        }
        const [[model, cut, carats, color], mounted] = await Promise.all([diamond, setting]);
        return {diamond: model, cut, carats, color, setting: mounted};
    }

    private show(assembled: AssembledModel): void {
        this.clearModel();
        const {root} = assembled;
        // centre the model on the orbit target (the origin) and remember how much room it needs
        const sphere = new Box3().setFromObject(root).getBoundingSphere(new Sphere());
        root.position.sub(sphere.center);
        this.radius = sphere.radius;
        this.model = root;
        this.materials = assembled.materials;
        this.scene.add(root);
        this.frame();
    }

    private clearModel(): void {
        if (this.model) {
            this.scene.remove(this.model);
            this.model = null;
        }
        ConfiguratorScene.disposeMaterials(this.materials);
        this.materials = [];
    }

    private static disposeMaterials(materials: Material[]): void {
        for (const material of materials) {
            material.dispose();
        }
    }

    /**
     * Recomputes the zoom range for the current model and canvas: the camera can never get
     * closer than the distance at which the model's bounding sphere exactly fits the canvas,
     * so the model cannot outgrow it. The current zoom level is kept.
     *
     * When the bottom of the canvas is covered, the canvas is what is left of it: the picture is
     * moved up by half of what is covered, which puts the model in the middle of the rest, and
     * the model is kept inside that.
     */
    private frame(): void {
        const {camera, controls, width, height} = this;
        const zoom = camera.position.length() / this.fitDistance;
        const covered = Math.min(this.shownInset, height / 2);
        const whole = Math.tan(MathUtils.degToRad(camera.fov) / 2);
        const vertical = Math.atan(whole * (height - covered) / height);
        const horizontal = Math.atan(whole * width / height);
        this.fitDistance = this.radius / Math.sin(Math.min(vertical, horizontal));
        // the camera still looks at the model: only the window it is seen through moves down
        camera.setViewOffset(width, height, 0, covered / 2, width, height);

        controls.minDistance = this.fitDistance;
        controls.maxDistance = this.fitDistance * MAX_ZOOM_OUT;
        camera.position.setLength(this.fitDistance * zoom);
        camera.near = this.fitDistance / 100;
        camera.far = this.fitDistance * 100;
        camera.updateProjectionMatrix();
        controls.update();
    }

}
