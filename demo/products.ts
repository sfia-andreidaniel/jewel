import {DiamondCarats, DiamondColors, DiamondShapes, JewelryType, MetalTypes, ProductConfigurationChoices} from "../src";

/*
 * Two products of a shop, the way the shop hands them to the configurator. The shop keeps its
 * products as classes of attributes (specs/003.md); here each attribute is already mapped to
 * what the configurator can draw (`choice`), or left as it is when it has nothing to do with
 * the drawing (`otherNonRenderingAttributes`).
 */

/** A diamond: the shop sells two shapes, two colours and three sizes of it. Cuts are not restricted. */
export const diamondProduct: ProductConfigurationChoices<"LEI"> = {
    currency: "LEI",
    type: "diamond",
    diamond: {
        shapes: [
            {classId: 1, choice: DiamondShapes.SHAPE_OVAL, label: "Oval", price: {valueInCents: 8450}},
            {classId: 1, choice: DiamondShapes.SHAPE_PEAR, label: "Pear", price: {valueInCents: 10000}},
        ],
        colors: [
            {classId: 2, choice: DiamondColors.COLOR_BROWN, label: "Brown", price: 0},
            {classId: 2, choice: DiamondColors.COLOR_COLORLESS, label: "VVS-SI", price: 0},
        ],
        carats: [
            {classId: 3, choice: DiamondCarats.CARATS_1, label: "1 carat", price: {valueInCents: 250000}},
            {classId: 3, choice: DiamondCarats.CARATS_2, label: "2 carats", price: {valueInCents: 610000, flag: "approx"}},
            {classId: 3, choice: DiamondCarats.CARATS_5, label: "5 carats", price: {flag: "on-demand"}},
        ],
    },
    otherNonRenderingAttributes: [
        {
            classId: 434,
            label: "Certificare GIA",
            choices: [
                {attributeId: 9293, label: "Cu certificare", price: {valueInCents: 32454}},
                {attributeId: 30023, label: "Fara certificare", price: 0},
            ],
        },
    ],
};

/** A ring: it comes in four metals, and always with a diamond. The diamond is not restricted. */
export const ringProduct: ProductConfigurationChoices<"LEI"> = {
    currency: "LEI",
    type: "jewelry",
    jewelry: {
        jewelryType: [
            {classId: 10, choice: JewelryType.RING, label: "Engagement ring", price: {valueInCents: 120000}},
        ],
        jewelryMetalType: [
            {classId: 11, choice: MetalTypes.METAL_GOLD_14K, label: "Gold 14k", price: {valueInCents: 140000}},
            {classId: 11, choice: MetalTypes.METAL_GOLD_18K, label: "Gold 18k", price: {valueInCents: 180000}},
            {classId: 11, choice: MetalTypes.METAL_GOLD_24K, label: "Gold 24k", price: {valueInCents: 230000}},
            {classId: 11, choice: MetalTypes.METAL_PLATINUM, label: "Platinum", price: {valueInCents: 240000}},
        ],
    },
    otherNonRenderingAttributes: [
        {
            classId: 12,
            label: "Engraving",
            choices: [
                {attributeId: 120, label: "None", price: 0},
                {attributeId: 121, label: "Up to 20 letters", price: {valueInCents: 15000}},
            ],
        },
    ],
};
