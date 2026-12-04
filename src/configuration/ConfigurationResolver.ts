import {DiamondCompatibility} from "../compatibilities/DiamondCompatibility";
import {SlotCompatibility} from "../compatibilities/SlotCompatibility";
import {DiamondCarats} from "../types/DiamondCarats";
import {DiamondColors} from "../types/DiamondColors";
import {DiamondCuts} from "../types/DiamondCuts";
import {DiamondShapes} from "../types/DiamondShapes";
import {JewelConfiguration, JewelConfigurationOptions} from "../types/JewelConfiguration";
import {JewelrySlot} from "../types/JewelrySlot";
import {JewelryType} from "../types/JewelryType";
import {MetalTypes} from "../types/MetalTypes";

/** Every option the configurator knows about, in the order they are offered by default. */
export const ALL_OPTIONS: JewelConfigurationOptions = {
    diamondCuts: Object.values(DiamondCuts),
    diamondCarats: Object.values(DiamondCarats),
    diamondShapes: Object.values(DiamondShapes),
    diamondColors: [
        DiamondColors.COLOR_COLORLESS,
        DiamondColors.COLOR_YELLOW,
        DiamondColors.COLOR_BLUE,
        DiamondColors.COLOR_GREEN,
        DiamondColors.COLOR_BROWN,
        DiamondColors.COLOR_BLACK,
        DiamondColors.COLOR_LABORATORY_GROWN,
    ],
    jewelryTypes: Object.values(JewelryType),
    metalTypes: Object.values(MetalTypes),
};

function pick<T>(value: T | null | undefined, allowed: T[]): T {
    return allowed.includes(value as T) ? (value as T) : allowed[0];
}

/**
 * Turns what the user picked into a configuration that is always valid according to
 * the compatibility classes: a diamond only goes on a jewelry piece through a mounting
 * slot both of them support.
 */
export class ConfigurationResolver {

    /** Fills in every list that was left out (or left empty) with all known values. */
    public static resolveOptions(options: Partial<JewelConfigurationOptions>): JewelConfigurationOptions {
        const resolved = {...ALL_OPTIONS};
        for (const key of Object.keys(ALL_OPTIONS) as (keyof JewelConfigurationOptions)[]) {
            const list = options[key];
            if (list && list.length > 0) {
                (resolved[key] as unknown[]) = [...list];
            }
        }
        return resolved;
    }

    /** Mounting slots that can connect this diamond shape to this jewelry type. */
    public static getCompatibleSlots(diamondShape: DiamondShapes, jewelryType: JewelryType): JewelrySlot[] {
        return DiamondCompatibility.getCompatibleSlotsByDiamondShape(diamondShape).filter(
            (slot) => SlotCompatibility.getCompatibleJewelryTypesBySlotType(slot).includes(jewelryType),
        );
    }

    /** The jewelry types (out of the offered ones) this diamond shape can be mounted on. */
    public static getCompatibleJewelryTypes(diamondShape: DiamondShapes, jewelryTypes: JewelryType[]): JewelryType[] {
        return jewelryTypes.filter(
            (jewelryType) => ConfigurationResolver.getCompatibleSlots(diamondShape, jewelryType).length > 0,
        );
    }

    /**
     * Completes and corrects a (possibly partial or outdated) selection. Anything missing or
     * not allowed falls back to the first allowed value; a jewelry type the diamond cannot be
     * mounted on is dropped, leaving the bare diamond.
     */
    public static resolve(selection: Partial<JewelConfiguration>, options: JewelConfigurationOptions): JewelConfiguration {
        const diamondShape = pick<DiamondShapes>(selection.diamondShape, options.diamondShapes);
        const diamond = {
            diamondCut: pick<DiamondCuts>(selection.diamondCut, options.diamondCuts),
            diamondCarats: pick<DiamondCarats>(selection.diamondCarats, options.diamondCarats),
            diamondShape,
            diamondColor: pick<DiamondColors>(selection.diamondColor, options.diamondColors),
        };
        const jewelryType = selection.jewelryType;
        const mountable = ConfigurationResolver.getCompatibleJewelryTypes(diamondShape, options.jewelryTypes);

        if (jewelryType == null || !mountable.includes(jewelryType)) {
            return {...diamond, jewelryType: null, jewelrySlot: null, metalType: null};
        }

        return {
            ...diamond,
            jewelryType,
            jewelrySlot: pick<JewelrySlot>(selection.jewelrySlot, ConfigurationResolver.getCompatibleSlots(diamondShape, jewelryType)),
            metalType: pick<MetalTypes>(selection.metalType, options.metalTypes),
        };
    }

}
