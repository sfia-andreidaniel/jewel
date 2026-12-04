import {JewelrySlot} from "../types/JewelrySlot";
import {JewelryType} from "../types/JewelryType";

/**
 * Which jewelry types offer which mounting slot.
 *
 * Keep this list in sync with `JEWELRY_SLOTS` in `tools/blender/settings.py`
 * (tests/assets.test.ts checks it).
 */
export class SlotCompatibility {

    public static getCompatibleJewelryTypesBySlotType( slotType: JewelrySlot ): JewelryType[] {

        switch (slotType) {
            case JewelrySlot.SLOT_4_PRONG:
            case JewelrySlot.SLOT_6_PRONG:
            case JewelrySlot.SLOT_BEZEL:
            case JewelrySlot.SLOT_FLUSH:
            case JewelrySlot.SLOT_HALF_BEZEL:
            case JewelrySlot.SLOT_HALO:
            case JewelrySlot.SLOT_V_PRONG_TIPS:
                return [JewelryType.EARRING, JewelryType.RING];
            // these settings need the two shoulders of a band to hold the stone
            case JewelrySlot.SLOT_BAR:
            case JewelrySlot.SLOT_CHANNEL:
            case JewelrySlot.SLOT_INVISIBLE:
            case JewelrySlot.SLOT_PAVE:
            case JewelrySlot.SLOT_TENSION:
                return [JewelryType.RING];
            default:
                return [];
        }

    }

}
