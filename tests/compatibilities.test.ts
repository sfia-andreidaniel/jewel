import {describe, expect, it} from "vitest";
import {DiamondCompatibility} from "../src/compatibilities/DiamondCompatibility";
import {SlotCompatibility} from "../src/compatibilities/SlotCompatibility";
import {DiamondShapes} from "../src/types/DiamondShapes";
import {JewelrySlot} from "../src/types/JewelrySlot";
import {JewelryType} from "../src/types/JewelryType";

describe("DiamondCompatibility", () => {
    it.each(Object.values(DiamondShapes))("offers at least one known slot for the %s shape", (shape) => {
        const slots = DiamondCompatibility.getCompatibleSlotsByDiamondShape(shape);
        expect(slots.length).toBeGreaterThan(0);
        expect(new Set(slots).size).toBe(slots.length);
        for (const slot of slots) {
            expect(Object.values(JewelrySlot)).toContain(slot);
        }
    });

    it("only sets pointed shapes in V-prong tips", () => {
        const pointed = Object.values(DiamondShapes).filter((shape) =>
            DiamondCompatibility.getCompatibleSlotsByDiamondShape(shape).includes(JewelrySlot.SLOT_V_PRONG_TIPS));
        expect(pointed.sort()).toEqual([
            DiamondShapes.SHAPE_HEART,
            DiamondShapes.SHAPE_MARQUISE,
            DiamondShapes.SHAPE_PEAR,
            DiamondShapes.SHAPE_PRINCESS,
            DiamondShapes.SHAPE_TRILLION,
        ]);
    });

    it("treats both round shapes the same", () => {
        expect(DiamondCompatibility.getCompatibleSlotsByDiamondShape(DiamondShapes.SHAPE_ROUND))
            .toEqual(DiamondCompatibility.getCompatibleSlotsByDiamondShape(DiamondShapes.SHAPE_ROUND_BRILLIANT));
    });

    it("has no slot for an unknown shape", () => {
        expect(DiamondCompatibility.getCompatibleSlotsByDiamondShape("hexagon" as DiamondShapes)).toEqual([]);
    });
});

describe("SlotCompatibility", () => {
    it.each(Object.values(JewelrySlot))("can put the %s slot on a ring", (slot) => {
        expect(SlotCompatibility.getCompatibleJewelryTypesBySlotType(slot)).toContain(JewelryType.RING);
    });

    it("keeps band-only settings off earrings", () => {
        const onEarrings = Object.values(JewelrySlot).filter((slot) =>
            SlotCompatibility.getCompatibleJewelryTypesBySlotType(slot).includes(JewelryType.EARRING));
        expect(onEarrings.sort()).toEqual([
            JewelrySlot.SLOT_4_PRONG,
            JewelrySlot.SLOT_6_PRONG,
            JewelrySlot.SLOT_BEZEL,
            JewelrySlot.SLOT_FLUSH,
            JewelrySlot.SLOT_HALF_BEZEL,
            JewelrySlot.SLOT_HALO,
            JewelrySlot.SLOT_V_PRONG_TIPS,
        ]);
    });

    it("has no jewelry for an unknown slot", () => {
        expect(SlotCompatibility.getCompatibleJewelryTypesBySlotType("glue" as JewelrySlot)).toEqual([]);
    });
});
