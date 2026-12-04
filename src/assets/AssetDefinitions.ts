/** `assets/objects/diamond/cut/<cut>.json` */
export interface CutDefinition {
    name: string;
    optics: {
        /** Multiplier on how strongly the stone reflects its surroundings. */
        brilliance: number;
        /** Multiplier on the rainbow dispersion of the stone. */
        fire: number;
    };
}

/** `assets/objects/diamond/carats/<carats>.json` */
export interface CaratsDefinition {
    name: string;
    carats: number;
    /** Size of the stone relative to a 1 ct stone of the same shape (cube root of the weight). */
    linearScale: number;
}

/** `assets/textures/diamonds/<color>.json` */
export interface DiamondMaterialDefinition {
    name: string;
    color: string;
    transmission: number;
    ior: number;
    dispersion: number;
    roughness: number;
    metalness: number;
    attenuationColor: string;
    /** Millimetres of stone after which light has taken on `attenuationColor`. */
    attenuationDistance: number;
    envMapIntensity: number;
    /** Colour and strength of the light bouncing back from the pavilion facets (0 = none). */
    facetColor: string;
    facetIntensity: number;
}

/** `assets/textures/metals/<metal>.json` */
export interface MetalMaterialDefinition {
    name: string;
    color: string;
    metalness: number;
    roughness: number;
    envMapIntensity: number;
}

/** `extras` of a diamond shape model: the model is one unit wide, this gives its real size. */
export interface DiamondModelData {
    widthMmPerCarat: number;
}

/** `extras` of a mounting slot model (same unit as the diamond it was fitted to). */
export interface SlotModelData {
    /** Height, relative to the girdle plane, at which the slot meets the jewelry piece. */
    baseY: number;
}

/** `extras` of a jewelry model (millimetres). */
export interface JewelryModelData {
    /** Where the base of the mounting slot is seated. */
    mount: [number, number, number];
    /** Euler rotation (radians) that presents the finished piece nicely. */
    displayRotation: [number, number, number];
}
