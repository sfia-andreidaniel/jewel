import {describe, expect, it} from "vitest";
import {AssetPaths} from "../src/assets/AssetPaths";
import {DiamondCarats} from "../src/types/DiamondCarats";
import {DiamondColors} from "../src/types/DiamondColors";
import {DiamondCuts} from "../src/types/DiamondCuts";
import {DiamondShapes} from "../src/types/DiamondShapes";
import {JewelrySlot} from "../src/types/JewelrySlot";
import {JewelryType} from "../src/types/JewelryType";
import {MetalTypes} from "../src/types/MetalTypes";

describe("AssetPaths", () => {
    const paths = new AssetPaths("/static/jewel");

    it("locates every kind of asset below the prefix", () => {
        expect(paths.diamondShape(DiamondShapes.SHAPE_ROUND_BRILLIANT)).toBe("/static/jewel/objects/diamond/shape/round-brilliant/round-brilliant.gltf");
        expect(paths.diamondCut(DiamondCuts.CUT_IDEAL)).toBe("/static/jewel/objects/diamond/cut/ideal.json");
        expect(paths.diamondColor(DiamondColors.COLOR_LABORATORY_GROWN)).toBe("/static/jewel/textures/diamonds/laboratory-grown.json");
        expect(paths.metal(MetalTypes.METAL_PLATINUM)).toBe("/static/jewel/textures/metals/platinum.json");
        expect(paths.jewelry(JewelryType.EARRING)).toBe("/static/jewel/objects/jewelry/earring/earring.gltf");
        expect(paths.jewelrySlot(JewelryType.RING, JewelrySlot.SLOT_V_PRONG_TIPS, DiamondShapes.SHAPE_PEAR))
            .toBe("/static/jewel/objects/jewelry/ring/slot/v-prong-tips/pear.gltf");
    });

    it("writes carat weights without a dot", () => {
        expect(paths.diamondCarats(DiamondCarats.CARATS_2)).toBe("/static/jewel/objects/diamond/carats/2.json");
        expect(paths.diamondCarats(DiamondCarats.CARATS_1_5)).toBe("/static/jewel/objects/diamond/carats/1_5.json");
    });

    it("accepts a prefix with trailing slashes, or none at all", () => {
        expect(new AssetPaths("https://cdn.example.com/assets//").metal(MetalTypes.METAL_GOLD_14K))
            .toBe("https://cdn.example.com/assets/textures/metals/gold-14k.json");
        expect(new AssetPaths("").metal(MetalTypes.METAL_GOLD_14K)).toBe("/textures/metals/gold-14k.json");
    });
});
