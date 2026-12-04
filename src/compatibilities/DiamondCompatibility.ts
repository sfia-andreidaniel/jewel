import {DiamondShapes} from "../types/DiamondShapes";
import {JewelrySlot} from "../types/JewelrySlot";

/**
 * Which mounting slots can hold which diamond shape.
 *
 * Every (slot, shape) pair listed here has a fitted 3D model in
 * `assets/objects/jewelry/<type>/slot/<slot>/<shape>.gltf`; keep this list in sync with
 * `SHAPE_SLOTS` in `tools/blender/settings.py` (tests/assets.test.ts checks it).
 */
export class DiamondCompatibility {

    public static getCompatibleSlotsByDiamondShape(diamondShape: DiamondShapes ): JewelrySlot[] {

        switch (diamondShape) {
            case DiamondShapes.SHAPE_ROUND_BRILLIANT:
            case DiamondShapes.SHAPE_ROUND:
                return [
                    JewelrySlot.SLOT_4_PRONG,
                    JewelrySlot.SLOT_6_PRONG,
                    JewelrySlot.SLOT_BAR,
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_CHANNEL,
                    JewelrySlot.SLOT_FLUSH,
                    JewelrySlot.SLOT_HALF_BEZEL,
                    JewelrySlot.SLOT_HALO,
                    JewelrySlot.SLOT_PAVE,
                    JewelrySlot.SLOT_TENSION,
                ];
            case DiamondShapes.SHAPE_OLD_EUROPEAN:
                return [
                    JewelrySlot.SLOT_4_PRONG,
                    JewelrySlot.SLOT_6_PRONG,
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_FLUSH,
                    JewelrySlot.SLOT_HALF_BEZEL,
                    JewelrySlot.SLOT_HALO,
                ];
            case DiamondShapes.SHAPE_OLD_MINE:
                return [
                    JewelrySlot.SLOT_4_PRONG,
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_HALF_BEZEL,
                    JewelrySlot.SLOT_HALO,
                ];
            case DiamondShapes.SHAPE_CUSHION:
                return [
                    JewelrySlot.SLOT_4_PRONG,
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_HALF_BEZEL,
                    JewelrySlot.SLOT_HALO,
                    JewelrySlot.SLOT_PAVE,
                ];
            case DiamondShapes.SHAPE_OVAL:
                return [
                    JewelrySlot.SLOT_4_PRONG,
                    JewelrySlot.SLOT_6_PRONG,
                    JewelrySlot.SLOT_BAR,
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_HALF_BEZEL,
                    JewelrySlot.SLOT_HALO,
                    JewelrySlot.SLOT_PAVE,
                ];
            case DiamondShapes.SHAPE_PRINCESS:
                return [
                    JewelrySlot.SLOT_4_PRONG,
                    JewelrySlot.SLOT_BAR,
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_CHANNEL,
                    JewelrySlot.SLOT_HALO,
                    JewelrySlot.SLOT_INVISIBLE,
                    JewelrySlot.SLOT_PAVE,
                    JewelrySlot.SLOT_TENSION,
                    JewelrySlot.SLOT_V_PRONG_TIPS,
                ];
            case DiamondShapes.SHAPE_EMERALD:
                return [
                    JewelrySlot.SLOT_4_PRONG,
                    JewelrySlot.SLOT_BAR,
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_CHANNEL,
                    JewelrySlot.SLOT_HALF_BEZEL,
                    JewelrySlot.SLOT_HALO,
                    JewelrySlot.SLOT_INVISIBLE,
                    JewelrySlot.SLOT_TENSION,
                ];
            case DiamondShapes.SHAPE_ASSCHER:
                return [
                    JewelrySlot.SLOT_4_PRONG,
                    JewelrySlot.SLOT_BAR,
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_CHANNEL,
                    JewelrySlot.SLOT_HALO,
                    JewelrySlot.SLOT_INVISIBLE,
                ];
            case DiamondShapes.SHAPE_RADIANT:
                return [
                    JewelrySlot.SLOT_4_PRONG,
                    JewelrySlot.SLOT_BAR,
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_CHANNEL,
                    JewelrySlot.SLOT_HALO,
                    JewelrySlot.SLOT_INVISIBLE,
                    JewelrySlot.SLOT_PAVE,
                ];
            case DiamondShapes.SHAPE_MARQUISE:
            case DiamondShapes.SHAPE_PEAR:
                return [
                    JewelrySlot.SLOT_6_PRONG,
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_HALO,
                    JewelrySlot.SLOT_V_PRONG_TIPS,
                ];
            case DiamondShapes.SHAPE_HEART:
            case DiamondShapes.SHAPE_TRILLION:
                return [
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_HALO,
                    JewelrySlot.SLOT_V_PRONG_TIPS,
                ];
            case DiamondShapes.SHAPE_ROSE:
                return [
                    JewelrySlot.SLOT_6_PRONG,
                    JewelrySlot.SLOT_BEZEL,
                    JewelrySlot.SLOT_FLUSH,
                    JewelrySlot.SLOT_HALO,
                ];
            default:
                return [];
        }

    }

}
