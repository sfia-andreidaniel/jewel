import {BoxGeometry, Group, Mesh, MeshBasicMaterial} from "three";
import {
    CaratsDefinition,
    CutDefinition,
    DiamondMaterialDefinition,
    MetalMaterialDefinition,
} from "../src/assets/AssetDefinitions";

export const cut: CutDefinition = {name: "Ideal", optics: {brilliance: 1, fire: 1}};

export const twoCarats: CaratsDefinition = {name: "2 ct", carats: 2, linearScale: 1.25};

export const colorless: DiamondMaterialDefinition = {
    name: "Colorless",
    color: "#ffffff",
    transmission: 1,
    ior: 2.417,
    dispersion: 6,
    roughness: 0,
    metalness: 0,
    attenuationColor: "#ffffff",
    attenuationDistance: 100,
    envMapIntensity: 1.5,
    facetColor: "#f4f8ff",
    facetIntensity: 1.6,
};

export const black: DiamondMaterialDefinition = {...colorless, name: "Black", color: "#08080a", transmission: 0, facetIntensity: 0};

export const gold: MetalMaterialDefinition = {name: "Gold", color: "#f2c063", metalness: 1, roughness: 0.14, envMapIntensity: 1.25};

function mesh(materialName: string, width = 1, height = 1): Mesh {
    return new Mesh(new BoxGeometry(width, height, width), new MeshBasicMaterial({name: materialName}));
}

/** A one-unit-wide stand-in for a diamond shape model. */
export function diamondModel(): Group {
    const model = new Group();
    model.userData = {widthMmPerCarat: 6};
    const node = new Group();
    node.add(mesh("diamond", 1, 0.6));
    model.add(node);
    return model;
}

/** A stand-in for a mounting slot model: metal plus accent stones. */
export function slotModel(): Group {
    const model = new Group();
    model.userData = {baseY: -0.5};
    model.add(mesh("metal", 1.2, 0.2), mesh("accent", 0.1, 0.1));
    return model;
}

/** A stand-in for a jewelry model, in millimetres. */
export function jewelryModel(): Group {
    const model = new Group();
    model.userData = {mount: [0, 10, 0], displayRotation: [0.5, 0, 0]};
    model.add(mesh("metal", 20, 20));
    return model;
}
