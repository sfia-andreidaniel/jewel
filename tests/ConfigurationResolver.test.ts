import {describe, expect, it, vi} from "vitest";
import {DiamondCompatibility} from "../src/compatibilities/DiamondCompatibility";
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

    it("lists the shapes that can be mounted on a jewelry type", () => {
        const shapes = [DiamondShapes.SHAPE_HEART, "hexagon" as DiamondShapes, DiamondShapes.SHAPE_ROUND];
        expect(ConfigurationResolver.getCompatibleDiamondShapes(JewelryType.EARRING, shapes))
            .toEqual([DiamondShapes.SHAPE_HEART, DiamondShapes.SHAPE_ROUND]);
    });

    it("lists the jewelry types at least one of the shapes can be mounted on", () => {
        const types = [JewelryType.EARRING, JewelryType.RING];
        expect(ConfigurationResolver.getMountableJewelryTypes(types, [DiamondShapes.SHAPE_HEART])).toEqual(types);
        expect(ConfigurationResolver.getMountableJewelryTypes(types, ["hexagon" as DiamondShapes])).toEqual([]);
        expect(ConfigurationResolver.getMountableJewelryTypes(types, [])).toEqual([]);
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
        expect(configuration.metalType).toBe(MetalTypes.METAL_GOLD_14K);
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
            metalTypes: [MetalTypes.METAL_PLATINUM],
        });
        const configuration = ConfigurationResolver.resolve({
            diamondShape: DiamondShapes.SHAPE_HEART,
            jewelryType: JewelryType.EARRING,
            metalType: MetalTypes.METAL_GOLD_14K,
        }, options);
        expect(configuration.diamondShape).toBe(DiamondShapes.SHAPE_OVAL);
        expect(configuration.jewelryType).toBeNull();
        expect(configuration.jewelrySlot).toBeNull();
        expect(configuration.metalType).toBeNull();

        const ring = ConfigurationResolver.resolve({jewelryType: JewelryType.RING, metalType: MetalTypes.METAL_GOLD_14K}, options);
        expect(ring.metalType).toBe(MetalTypes.METAL_PLATINUM);
    });
});

describe("ConfigurationResolver.resolve, for a jewelry product", () => {
    it("always has a jewelry: the first one on offer to start with", () => {
        expect(ConfigurationResolver.resolve({}, ALL_OPTIONS, true)).toEqual({
            diamondCut: DiamondCuts.CUT_IDEAL,
            diamondCarats: DiamondCarats.CARATS_0_5,
            diamondShape: DiamondShapes.SHAPE_ASSCHER,
            diamondColor: DiamondColors.COLOR_COLORLESS,
            jewelryType: JewelryType.EARRING,
            jewelrySlot: JewelrySlot.SLOT_4_PRONG,
            metalType: MetalTypes.METAL_GOLD_14K,
        });
    });

    it("keeps the jewelry that was picked, and puts back one that was taken off", () => {
        expect(ConfigurationResolver.resolve({jewelryType: JewelryType.RING}, ALL_OPTIONS, true).jewelryType).toBe(JewelryType.RING);
        expect(ConfigurationResolver.resolve({jewelryType: null}, ALL_OPTIONS, true).jewelryType).toBe(JewelryType.EARRING);
    });

    it("replaces a diamond shape that does not fit the jewelry, instead of dropping the jewelry", () => {
        vi.spyOn(DiamondCompatibility, "getCompatibleSlotsByDiamondShape").mockImplementation(
            (shape) => (shape === DiamondShapes.SHAPE_PRINCESS ? [JewelrySlot.SLOT_TENSION] : [JewelrySlot.SLOT_FLUSH]),
        );
        // a tension setting only exists on rings: here, a princess cut cannot go on an earring
        const selection = {diamondShape: DiamondShapes.SHAPE_PRINCESS, jewelryType: JewelryType.EARRING};

        expect(ConfigurationResolver.resolve(selection, ALL_OPTIONS, true))
            .toMatchObject({diamondShape: DiamondShapes.SHAPE_ASSCHER, jewelryType: JewelryType.EARRING, jewelrySlot: JewelrySlot.SLOT_FLUSH});
        // a shape that fits stays
        expect(ConfigurationResolver.resolve({...selection, diamondShape: DiamondShapes.SHAPE_HEART}, ALL_OPTIONS, true))
            .toMatchObject({diamondShape: DiamondShapes.SHAPE_HEART, jewelryType: JewelryType.EARRING});
        // the same selection on a diamond product gives up the jewelry
        expect(ConfigurationResolver.resolve(selection, ALL_OPTIONS))
            .toMatchObject({diamondShape: DiamondShapes.SHAPE_PRINCESS, jewelryType: null});
    });

    it("skips the jewelry no diamond on offer fits", () => {
        const options = ConfigurationResolver.resolveOptions({diamondShapes: [DiamondShapes.SHAPE_PRINCESS]});
        vi.spyOn(DiamondCompatibility, "getCompatibleSlotsByDiamondShape").mockReturnValue([JewelrySlot.SLOT_TENSION]);

        expect(ConfigurationResolver.resolve({jewelryType: JewelryType.EARRING}, options, true)).toMatchObject({
            jewelryType: JewelryType.RING,
            jewelrySlot: JewelrySlot.SLOT_TENSION,
        });
    });

    it("shows the bare diamond when no diamond on offer fits any jewelry on offer", () => {
        vi.spyOn(DiamondCompatibility, "getCompatibleSlotsByDiamondShape").mockReturnValue([]);

        expect(ConfigurationResolver.resolve({jewelryType: JewelryType.RING}, ALL_OPTIONS, true)).toMatchObject({
            diamondShape: DiamondShapes.SHAPE_ASSCHER,
            jewelryType: null,
            jewelrySlot: null,
            metalType: null,
        });
    });
});
