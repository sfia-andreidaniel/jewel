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
const UP = new Vector3(0, 1, 0);

/**
 * The three.js side of the configurator: owns the canvas, the camera and its orbit controls,
 * and shows the model for a configuration. Knows nothing about React.
 */
export class ConfiguratorScene {

    private readonly renderer: WebGLRenderer;
    private readonly scene = new Scene();
    private readonly camera = new PerspectiveCamera(30, 1, 0.1, 1000);
    private readonly controls: OrbitControls;
    private readonly environment: Texture;
    private readonly background: Color;
    private readonly paths: AssetPaths;

    private model: Group | null = null;
    private materials: Material[] = [];
    /** Radius of the sphere around the model that must always stay inside the canvas. */
    private radius = 1;
    /** Closest camera distance at which that sphere still fits the canvas. */
    private fitDistance = 1;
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

        // image based lighting: metal and diamond are all about what they reflect
        const pmrem = new PMREMGenerator(renderer);
        const studio = createStudioEnvironment();
        this.environment = pmrem.fromScene(studio, 0.02).texture;
        disposeStudioEnvironment(studio);
        pmrem.dispose();
        this.background = new Color(options.backgroundColor);
        this.scene.environment = this.environment;
        this.scene.background = this.background;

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

    /** Fits the canvas to the container; call whenever the container changes size. */
    public resize(): void {
        const width = Math.max(1, this.container.clientWidth);
        const height = Math.max(1, this.container.clientHeight);
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.frame();
    }

    public dispose(): void {
        this.disposed = true;
        this.renderer.setAnimationLoop(null);
        this.controls.dispose();
        this.clearModel();
        this.environment.dispose();
        this.renderer.dispose();
        this.renderer.domElement.remove();
    }

    private readonly render = (): void => {
        this.controls.update();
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
     */
    private frame(): void {
        const {camera, controls} = this;
        const zoom = camera.position.length() / this.fitDistance;
        const vertical = MathUtils.degToRad(camera.fov) / 2;
        const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
        this.fitDistance = this.radius / Math.sin(Math.min(vertical, horizontal));

        controls.minDistance = this.fitDistance;
        controls.maxDistance = this.fitDistance * MAX_ZOOM_OUT;
        camera.position.setLength(this.fitDistance * zoom);
        camera.near = this.fitDistance / 100;
        camera.far = this.fitDistance * 100;
        camera.updateProjectionMatrix();
        controls.update();
    }

}
