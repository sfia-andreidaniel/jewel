import {BackSide, Material, MeshPhysicalMaterial, MeshStandardMaterial} from "three";
import {CutDefinition, DiamondMaterialDefinition, MetalMaterialDefinition} from "../assets/AssetDefinitions";

export interface DiamondMaterials {
    /** The polished outside of the stone: refracts what is behind it. */
    surface: MeshPhysicalMaterial;
    /** The inside of the far facets, mirroring the surroundings back at the viewer (the sparkle). */
    facets: MeshStandardMaterial | null;
}

/** Turns the JSON material definitions from `assets/textures` into three.js materials. */
export class MaterialFactory {

    public static createDiamond(definition: DiamondMaterialDefinition, cut: CutDefinition): DiamondMaterials {
        const surface = new MeshPhysicalMaterial({
            name: "diamond",
            color: definition.color,
            metalness: definition.metalness,
            roughness: definition.roughness,
            ior: definition.ior,
            transmission: definition.transmission,
            // local units (the stone is one unit wide); three scales it by the stone's world size
            thickness: 0.12,
            dispersion: definition.dispersion * cut.optics.fire,
            attenuationColor: definition.attenuationColor,
            attenuationDistance: definition.attenuationDistance,
            envMapIntensity: definition.envMapIntensity * cut.optics.brilliance,
            flatShading: true,
        });
        const facets = definition.facetIntensity > 0
            ? new MeshStandardMaterial({
                name: "diamond-facets",
                color: definition.facetColor,
                metalness: 1,
                roughness: 0,
                envMapIntensity: definition.facetIntensity * cut.optics.brilliance,
                side: BackSide,
                flatShading: true,
            })
            : null;
        return {surface, facets};
    }

    /** Small accent stones (halo, pavé): too small to see through, so they only reflect. */
    public static createAccent(definition: DiamondMaterialDefinition): Material {
        return new MeshStandardMaterial({
            name: "accent",
            color: definition.color,
            metalness: 1,
            roughness: 0.03,
            envMapIntensity: definition.envMapIntensity * 1.4,
            flatShading: true,
        });
    }

    public static createMetal(definition: MetalMaterialDefinition): Material {
        return new MeshStandardMaterial({
            name: "metal",
            color: definition.color,
            metalness: definition.metalness,
            roughness: definition.roughness,
            envMapIntensity: definition.envMapIntensity,
        });
    }

}
