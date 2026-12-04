import {DiamondCarats} from "./DiamondCarats";
import {DiamondColors} from "./DiamondColors";
import {DiamondCuts} from "./DiamondCuts";
import {DiamondShapes} from "./DiamondShapes";
import {JewelrySlot} from "./JewelrySlot";
import {JewelryType} from "./JewelryType";
import {MetalTypes} from "./MetalTypes";

/**
 * A complete, valid configuration, as reported by `onConfigurationChange`.
 *
 * A diamond can be configured on its own, in which case the three jewelry fields are `null`.
 * When a jewelry type is selected, the mounting slot and the metal are always set.
 */
export interface JewelConfiguration {
    diamondCut: DiamondCuts;
    diamondCarats: DiamondCarats;
    diamondShape: DiamondShapes;
    diamondColor: DiamondColors;
    jewelryType: JewelryType | null;
    jewelrySlot: JewelrySlot | null;
    metalType: MetalTypes | null;
}

/** The option lists a configuration is picked from. */
export interface JewelConfigurationOptions {
    diamondCuts: DiamondCuts[];
    diamondCarats: DiamondCarats[];
    diamondShapes: DiamondShapes[];
    diamondColors: DiamondColors[];
    jewelryTypes: JewelryType[];
    metalTypes: MetalTypes[];
}
