import {DiamondCarats} from "../types/DiamondCarats";
import {DiamondColors} from "../types/DiamondColors";
import {DiamondCuts} from "../types/DiamondCuts";
import {DiamondShapes} from "../types/DiamondShapes";
import {JewelrySlot} from "../types/JewelrySlot";
import {JewelryType} from "../types/JewelryType";
import {MetalTypes} from "../types/MetalTypes";

/** Builds the URL of every asset below the static folder the host site serves `assets/` from. */
export class AssetPaths {

    private readonly prefix: string;

    public constructor(assetsStaticFolderPrefix: string) {
        this.prefix = assetsStaticFolderPrefix.replace(/\/+$/, "");
    }

    public diamondShape(shape: DiamondShapes): string {
        return `${this.prefix}/objects/diamond/shape/${shape}/${shape}.gltf`;
    }

    public diamondCut(cut: DiamondCuts): string {
        return `${this.prefix}/objects/diamond/cut/${cut}.json`;
    }

    public diamondCarats(carats: DiamondCarats): string {
        return `${this.prefix}/objects/diamond/carats/${carats.replace(".", "_")}.json`;
    }

    public diamondColor(color: DiamondColors): string {
        return `${this.prefix}/textures/diamonds/${color}.json`;
    }

    public metal(metal: MetalTypes): string {
        return `${this.prefix}/textures/metals/${metal}.json`;
    }

    public jewelry(type: JewelryType): string {
        return `${this.prefix}/objects/jewelry/${type}/${type}.gltf`;
    }

    public jewelrySlot(type: JewelryType, slot: JewelrySlot, shape: DiamondShapes): string {
        return `${this.prefix}/objects/jewelry/${type}/slot/${slot}/${shape}.gltf`;
    }

}
