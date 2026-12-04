import {DiamondCarats} from "./DiamondCarats";
import {DiamondColors} from "./DiamondColors";
import {DiamondCuts} from "./DiamondCuts";
import {DiamondShapes} from "./DiamondShapes";
import {JewelryType} from "./JewelryType";
import {MetalTypes} from "./MetalTypes";

/** An id of the shop: of a product class, or of an attribute of a class. */
export type IDENTITY = number | string;

/** What an attribute costs, in the currency of the product. `0` is free. */
export type ProductConfigurationPrice<_CURRENCY> = 0 | {
    valueInCents: number;
} | {
    valueInCents: number,
    flag: "approx"
} | {
    flag: "on-demand"
}

/** An attribute of the shop the configurator can draw: `choice` says which of its own values it is. */
export type ProductConfigurationRenderableOnScreenValue<CHOICE_TYPE, PRICE_CURRENCY> = {
    classId: IDENTITY,
    choice: CHOICE_TYPE,
    label: string;
    price: ProductConfigurationPrice<PRICE_CURRENCY>;
}

export type NonRenderableConfiguratorChoice<CURRENCY> = {
    attributeId: IDENTITY;
    label: string;
    price: ProductConfigurationPrice<CURRENCY>;
};

/** A class of the product the user has to choose from, but which does not change how the product looks. */
export type NonRenderableProductAttribute<CURRENCY> = {
    label: string;
    classId: IDENTITY;
    choices: NonRenderableConfiguratorChoice<CURRENCY>[];
};

/**
 * What the shop sells of the product the configurator is embedded for.
 *
 * Every class is the list of its attributes on sale. A class that is left out (or empty) is not
 * restricted by the shop: the configurator offers every value of it that is compatible.
 */
export type ProductConfigurationChoices<CURRENCY> = {
        // IN WHICH CURRENCY ARE THE PRICES SHOWN
        currency: CURRENCY;
    }
    & (
    {
        type: "diamond",
        // DIAMOND PROPERTIES
        diamond: {
            carats?: ProductConfigurationRenderableOnScreenValue<DiamondCarats, CURRENCY>[],
            colors?: ProductConfigurationRenderableOnScreenValue<DiamondColors, CURRENCY>[],
            cuts?: ProductConfigurationRenderableOnScreenValue<DiamondCuts, CURRENCY>[],
            shapes?: ProductConfigurationRenderableOnScreenValue<DiamondShapes, CURRENCY>[],
        }

    }
    |
    {
        type: "jewelry",
        jewelry: {
            jewelryMetalType?: ProductConfigurationRenderableOnScreenValue<MetalTypes, CURRENCY>[],
            jewelryType?: ProductConfigurationRenderableOnScreenValue<JewelryType, CURRENCY>[],
        }
    })
    & {
    otherNonRenderingAttributes: NonRenderableProductAttribute<CURRENCY>[];
};
