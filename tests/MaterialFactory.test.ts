import {BackSide, Color, MeshPhysicalMaterial, MeshStandardMaterial} from "three";
import {describe, expect, it} from "vitest";
import {CutDefinition, DiamondMaterialDefinition} from "../src/assets/AssetDefinitions";
import {MaterialFactory} from "../src/scene/MaterialFactory";

const cut: CutDefinition = {name: "Ideal", optics: {brilliance: 2, fire: 0.5}};

const blue: DiamondMaterialDefinition = {
    name: "Fancy blue",
    color: "#d6ecff",
    transmission: 1,
    ior: 2.417,
    dispersion: 4,
    roughness: 0,
    metalness: 0,
    attenuationColor: "#2f7fe0",
    attenuationDistance: 6,
    envMapIntensity: 1.5,
    facetColor: "#7db8ff",
    facetIntensity: 1.2,
};

describe("MaterialFactory", () => {
    it("builds a refracting diamond surface, scaled by the quality of the cut", () => {
        const {surface} = MaterialFactory.createDiamond(blue, cut);
        expect(surface).toBeInstanceOf(MeshPhysicalMaterial);
        expect(surface.transmission).toBe(1);
        expect(surface.ior).toBe(2.417);
        expect(surface.dispersion).toBe(2);
        expect(surface.envMapIntensity).toBe(3);
        expect(surface.attenuationColor.equals(new Color("#2f7fe0"))).toBe(true);
        expect(surface.attenuationDistance).toBe(6);
        expect(surface.flatShading).toBe(true);
    });

    it("adds the mirrored inside of the facets", () => {
        const {facets} = MaterialFactory.createDiamond(blue, cut);
        expect(facets).toBeInstanceOf(MeshStandardMaterial);
        expect(facets?.side).toBe(BackSide);
        expect(facets?.envMapIntensity).toBe(2.4);
        expect(facets?.color.equals(new Color("#7db8ff"))).toBe(true);
    });

    it("leaves the inside out for opaque stones", () => {
        const black = {...blue, transmission: 0, facetIntensity: 0};
        expect(MaterialFactory.createDiamond(black, cut).facets).toBeNull();
    });

    it("builds mirror-like accent stones", () => {
        const accent = MaterialFactory.createAccent(blue) as MeshStandardMaterial;
        expect(accent.name).toBe("accent");
        expect(accent.metalness).toBe(1);
        expect(accent.flatShading).toBe(true);
    });

    it("builds a metal from its definition", () => {
        const metal = MaterialFactory.createMetal({name: "Gold", color: "#f2c063", metalness: 1, roughness: 0.14, envMapIntensity: 1.25}) as MeshStandardMaterial;
        expect(metal.name).toBe("metal");
        expect(metal.color.equals(new Color("#f2c063"))).toBe(true);
        expect(metal.metalness).toBe(1);
        expect(metal.roughness).toBe(0.14);
        expect(metal.envMapIntensity).toBe(1.25);
    });
});
