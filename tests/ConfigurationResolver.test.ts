import {describe, expect, it} from "vitest";
import {ALL_OPTIONS, ConfigurationResolver} from "../src/configuration/ConfigurationResolver";
import {DiamondCarats} from "../src/types/DiamondCarats";
import {DiamondColors} from "../src/types/DiamondColors";
import {DiamondCuts} from "../src/types/DiamondCuts";
import {DiamondShapes} from "../src/types/DiamondShapes";
import {JewelrySlot} from "../src/types/JewelrySlot";
import {JewelryType} from "../src/types/JewelryType";
import {MetalTypes} from "../src/types/MetalTypes";

describe("ConfigurationResolver.resolveOptions", () => {
    it("offers everything when nothing is specified", () => {
        expect(ConfigurationResolver.resolveOptions({})).toEqual(ALL_OPTIONS);
    });

    it("keeps the lists that are given and fills in the empty ones", () => {
        const options = ConfigurationResolver.resolveOptions({
            diamondShapes: [DiamondShapes.SHAPE_PEAR, DiamondShapes.SHAPE_OVAL],
            jewelryTypes: [],
        });
        expect(options.diamondShapes).toEqual([DiamondShapes.SHAPE_PEAR, DiamondShapes.SHAPE_OVAL]);
        expect(options.jewelryTypes).toEqual(ALL_OPTIONS.jewelryTypes);
        expect(options.diamondCarats).toEqual(ALL_OPTIONS.diamondCarats);
    });

    it("lists colourless first", () => {
        expect(ALL_OPTIONS.diamondColors[0]).toBe(DiamondColors.COLOR_COLORLESS);
        expect([...ALL_OPTIONS.diamondColors].sort()).toEqual(Object.values(DiamondColors).sort());
    });
});

describe("ConfigurationResolver compatibility", () => {
    it("only offers slots both the diamond and the jewelry support", () => {
        expect(ConfigurationResolver.getCompatibleSlots(DiamondShapes.SHAPE_EMERALD, JewelryType.EARRING)).toEqual([
            JewelrySlot.SLOT_4_PRONG,
            JewelrySlot.SLOT_BEZEL,
            JewelrySlot.SLOT_HALF_BEZEL,
            JewelrySlot.SLOT_HALO,
        ]);
        expect(ConfigurationResolver.getCompatibleSlots(DiamondShapes.SHAPE_EMERALD, JewelryType.RING)).toContain(JewelrySlot.SLOT_TENSION);
    });

    it("lists the jewelry types a shape can be mounted on", () => {
        expect(ConfigurationResolver.getCompatibleJewelryTypes(DiamondShapes.SHAPE_HEART, [JewelryType.RING, JewelryType.EARRING]))
            .toEqual([JewelryType.RING, JewelryType.EARRING]);
        expect(ConfigurationResolver.getCompatibleJewelryTypes("hexagon" as DiamondShapes, [JewelryType.RING])).toEqual([]);
    });
});

describe("ConfigurationResolver.resolve", () => {
    it("starts with the first option of every list and no jewelry", () => {
        expect(ConfigurationResolver.resolve({}, ALL_OPTIONS)).toEqual({
            diamondCut: DiamondCuts.CUT_IDEAL,
            diamondCarats: DiamondCarats.CARATS_0_5,
            diamondShape: DiamondShapes.SHAPE_ASSCHER,
            diamondColor: DiamondColors.COLOR_COLORLESS,
            jewelryType: null,
            jewelrySlot: null,
            metalType: null,
        });
    });

    it("picks a slot and a metal as soon as a jewelry type is chosen", () => {
        const configuration = ConfigurationResolver.resolve(
            {diamondShape: DiamondShapes.SHAPE_PEAR, jewelryType: JewelryType.RING},
            ALL_OPTIONS,
        );
        expect(configuration.jewelrySlot).toBe(JewelrySlot.SLOT_6_PRONG);
        expect(configuration.metalType).toBe(MetalTypes.METAL_GOLD);
    });

    it("keeps valid choices", () => {
        const selection = {
            diamondCut: DiamondCuts.CUT_IDEAL,
            diamondCarats: DiamondCarats.CARATS_3,
            diamondShape: DiamondShapes.SHAPE_PRINCESS,
            diamondColor: DiamondColors.COLOR_BLUE,
            jewelryType: JewelryType.RING,
            jewelrySlot: JewelrySlot.SLOT_CHANNEL,
            metalType: MetalTypes.METAL_PLATINUM,
        };
        expect(ConfigurationResolver.resolve(selection, ALL_OPTIONS)).toEqual(selection);
    });

    it("replaces a slot the new shape or jewelry does not support", () => {
        const onPear = ConfigurationResolver.resolve(
            {diamondShape: DiamondShapes.SHAPE_PEAR, jewelryType: JewelryType.RING, jewelrySlot: JewelrySlot.SLOT_CHANNEL},
            ALL_OPTIONS,
        );
        expect(onPear.jewelrySlot).toBe(JewelrySlot.SLOT_6_PRONG);

        const onEarring = ConfigurationResolver.resolve(
            {diamondShape: DiamondShapes.SHAPE_PRINCESS, jewelryType: JewelryType.EARRING, jewelrySlot: JewelrySlot.SLOT_TENSION},
            ALL_OPTIONS,
        );
        expect(onEarring.jewelrySlot).toBe(JewelrySlot.SLOT_4_PRONG);
    });

    it("drops values that are not on offer", () => {
        const options = ConfigurationResolver.resolveOptions({
            diamondShapes: [DiamondShapes.SHAPE_OVAL],
            jewelryTypes: [JewelryType.RING],
            metalTypes: [MetalTypes.METAL_SILVER],
        });
        const configuration = ConfigurationResolver.resolve({
            diamondShape: DiamondShapes.SHAPE_HEART,
            jewelryType: JewelryType.EARRING,
            metalType: MetalTypes.METAL_GOLD,
        }, options);
        expect(configuration.diamondShape).toBe(DiamondShapes.SHAPE_OVAL);
        expect(configuration.jewelryType).toBeNull();
        expect(configuration.jewelrySlot).toBeNull();
        expect(configuration.metalType).toBeNull();

        const ring = ConfigurationResolver.resolve({jewelryType: JewelryType.RING, metalType: MetalTypes.METAL_GOLD}, options);
        expect(ring.metalType).toBe(MetalTypes.METAL_SILVER);
    });
});
