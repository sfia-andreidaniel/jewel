import {Group, Material, Mesh, Object3D} from "three";
import {
    CaratsDefinition,
    CutDefinition,
    DiamondMaterialDefinition,
    DiamondModelData,
    JewelryModelData,
    MetalMaterialDefinition,
    SlotModelData,
} from "../assets/AssetDefinitions";
import {MaterialFactory} from "./MaterialFactory";

/** Everything needed to mount the diamond on a jewelry piece. */
export interface SettingAssets {
    jewelry: Group;
    slot: Group;
    metal: MetalMaterialDefinition;
    accent: DiamondMaterialDefinition;
}

export interface ModelAssets {
    diamond: Group;
    cut: CutDefinition;
    carats: CaratsDefinition;
    color: DiamondMaterialDefinition;
    /** `null` renders the loose diamond. */
    setting: SettingAssets | null;
}

export interface AssembledModel {
    root: Group;
    /** Materials created for this model; dispose them when the model is discarded. */
    materials: Material[];
}

function meshesOf(object: Object3D): Mesh[] {
    const meshes: Mesh[] = [];
    object.traverse((child) => {
        if (child instanceof Mesh) {
            meshes.push(child);
        }
    });
    return meshes;
}

/**
 * Puts the loaded parts together. The scene is in millimetres: the diamond and its mounting
 * slot are modelled one unit wide and scaled to the stone's real width, the jewelry piece is
 * modelled at real size and the slot is seated on its mount point.
 */
export class ModelAssembler {

    public static assemble(assets: ModelAssets): AssembledModel {
        const {diamond, cut, carats, color, setting} = assets;
        const widthMm = (diamond.userData as DiamondModelData).widthMmPerCarat * carats.linearScale;
        const stone = MaterialFactory.createDiamond(color, cut);
        const materials: Material[] = [stone.surface];

        for (const mesh of meshesOf(diamond)) {
            mesh.material = stone.surface;
            if (stone.facets) {
                mesh.add(new Mesh(mesh.geometry, stone.facets));
            }
        }
        if (stone.facets) {
            materials.push(stone.facets);
        }

        const head = new Group();
        head.name = "head";
        head.scale.setScalar(widthMm);
        head.add(diamond);

        const root = new Group();
        root.name = "model";
        root.add(head);

        if (setting) {
            const metal = MaterialFactory.createMetal(setting.metal);
            const accent = MaterialFactory.createAccent(setting.accent);
            materials.push(metal, accent);

            for (const mesh of meshesOf(setting.slot)) {
                mesh.material = (mesh.material as Material).name === "accent" ? accent : metal;
            }
            for (const mesh of meshesOf(setting.jewelry)) {
                mesh.material = metal;
            }

            const {mount, displayRotation} = setting.jewelry.userData as JewelryModelData;
            const {baseY} = setting.slot.userData as SlotModelData;
            head.add(setting.slot);
            head.position.set(mount[0], mount[1] - baseY * widthMm, mount[2]);
            root.add(setting.jewelry);
            root.rotation.set(displayRotation[0], displayRotation[1], displayRotation[2]);
        }

        return {root, materials};
    }

}
