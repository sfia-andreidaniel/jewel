import {DiamondCarats} from "./DiamondCarats";
import {DiamondColors} from "./DiamondColors";
import {DiamondCuts} from "./DiamondCuts";
import {DiamondShapes} from "./DiamondShapes";
import {JewelryType} from "./JewelryType";
import {MetalTypes} from "./MetalTypes";
import {IDENTITY} from "./ProductConfigurationChoices";

/** The attribute picked in a class which is not drawn: both are ids of the shop. */
export type ConfiguratorNonRenderableAttribute = {
    classId: IDENTITY;
    attributeId: IDENTITY;
};

/**
 * What the user configured, as reported by `onConfigurationChange`.
 *
 * There is always a diamond. `jewelry` is there when the diamond is mounted on one: always for a
 * jewelry product, and only if the user picked one for a diamond product.
 */
export type ProductConfigurationEmitEventType = {
    diamond: {
        carat: DiamondCarats;
        color: DiamondColors;
        cut: DiamondCuts;
        shape: DiamondShapes;
    },
    jewelry?: {
        type: JewelryType;
        metal: MetalTypes;
    },
    otherAttributes?: ConfiguratorNonRenderableAttribute[];
};
