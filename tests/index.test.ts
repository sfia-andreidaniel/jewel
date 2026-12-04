import {describe, expect, it} from "vitest";
import * as api from "../src";

describe("package entry point", () => {
    it("exposes the component, its option enums and the compatibility rules", () => {
        expect(Object.keys(api).sort()).toEqual([
            "ConfigurationResolver",
            "DiamondCarats",
            "DiamondColors",
            "DiamondCompatibility",
            "DiamondCuts",
            "DiamondShapes",
            "JewelConfigurator",
            "JewelrySlot",
            "JewelryType",
            "MetalTypes",
            "SlotCompatibility",
        ]);
        expect(typeof api.JewelConfigurator).toBe("function");
    });
});
