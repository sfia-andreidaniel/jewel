import {describe, expect, it} from "vitest";
import {ALL_OPTIONS, ConfigurationResolver} from "../src/configuration/ConfigurationResolver";
import {ProductOffer} from "../src/configuration/ProductOffer";
import {DiamondCarats} from "../src/types/DiamondCarats";
import {DiamondColors} from "../src/types/DiamondColors";
import {DiamondCuts} from "../src/types/DiamondCuts";
import {DiamondShapes} from "../src/types/DiamondShapes";
import {JewelryType} from "../src/types/JewelryType";
import {MetalTypes} from "../src/types/MetalTypes";
import {JewelConfiguration} from "../src/types/JewelConfiguration";
import {IDENTITY, ProductConfigurationChoices} from "../src/types/ProductConfigurationChoices";

const diamond: ProductConfigurationChoices<string> = {
    currency: "LEI",
    type: "diamond",
    diamond: {
        shapes: [
            {classId: 1, choice: DiamondShapes.SHAPE_OVAL, label: "Oval", price: {valueInCents: 8450}},
            {classId: 1, choice: DiamondShapes.SHAPE_PEAR, label: "Pară", price: {valueInCents: 10000}},
        ],
        colors: [{classId: 2, choice: DiamondColors.COLOR_BROWN, label: "Brown", price: 0}],
        cuts: [{classId: 3, choice: DiamondCuts.CUT_IDEAL, label: "Ideal cut", price: {flag: "on-demand"}}],
        carats: [{classId: 4, choice: DiamondCarats.CARATS_3, label: "3 carats", price: {valueInCents: 990000, flag: "approx"}}],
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
        {classId: "empty", label: "Nothing to choose", choices: []},
        {classId: "box", label: "Gift box", choices: [{attributeId: "red", label: "Red", price: 0}]},
    ],
};

const ring: ProductConfigurationChoices<string> = {
    currency: "EUR",
    type: "jewelry",
    jewelry: {
        jewelryType: [{classId: 10, choice: JewelryType.RING, label: "Engagement ring", price: {valueInCents: 120000}}],
        jewelryMetalType: [{classId: 11, choice: MetalTypes.METAL_PLATINUM, label: "Platinum 950", price: {valueInCents: 240000}}],
    },
    otherNonRenderingAttributes: [],
};

describe("ProductOffer", () => {
    it("offers the attributes the shop sells of a diamond, and any jewelry to go with it", () => {
        const offer = new ProductOffer(diamond);

        expect(offer.jewelryRequired).toBe(false);
        expect(offer.options).toEqual({
            ...ALL_OPTIONS,
            diamondShapes: [DiamondShapes.SHAPE_OVAL, DiamondShapes.SHAPE_PEAR],
            diamondColors: [DiamondColors.COLOR_BROWN],
            diamondCuts: [DiamondCuts.CUT_IDEAL],
            diamondCarats: [DiamondCarats.CARATS_3],
        });
    });

    it("offers the attributes the shop sells of a jewelry, and any diamond to go with it", () => {
        const offer = new ProductOffer(ring);

        expect(offer.jewelryRequired).toBe(true);
        expect(offer.options).toEqual({...ALL_OPTIONS, jewelryTypes: [JewelryType.RING], metalTypes: [MetalTypes.METAL_PLATINUM]});
    });

    it("offers everything of a class the shop leaves out, leaves empty, or fills with what cannot be drawn", () => {
        const offer = new ProductOffer({
            ...diamond,
            diamond: {
                shapes: [],
                colors: [{classId: 2, choice: "pink" as DiamondColors, label: "Pink", price: 0}],
                carats: [
                    {classId: 4, choice: DiamondCarats.CARATS_2, label: "Two", price: 0},
                    {classId: 4, choice: "7" as DiamondCarats, label: "Seven", price: 0},
                    {classId: 4, choice: DiamondCarats.CARATS_2, label: "Two again", price: {valueInCents: 5}},
                ],
            },
        });

        expect(offer.options).toEqual({...ALL_OPTIONS, diamondCarats: [DiamondCarats.CARATS_2]});
        expect(offer.describe("diamondCarats", "2", "2 ct")).toEqual({label: "Two", price: null}); // the first of the two
        expect(new ProductOffer({...ring, jewelry: {}}).options).toEqual(ALL_OPTIONS);
    });

    it("shows what the shop sells under the shop's name and price, and the rest under its own name", () => {
        const offer = new ProductOffer(diamond);

        expect(offer.describe("diamondShapes", "oval", "Oval shape")).toEqual({label: "Oval", price: "84,50 LEI"});
        expect(offer.describe("diamondShapes", "pear", "Pear")).toEqual({label: "Pară", price: "100 LEI"});
        expect(offer.describe("diamondColors", "brown", "Brown diamond")).toEqual({label: "Brown", price: null}); // free
        expect(offer.describe("diamondCuts", "ideal", "Ideal")).toEqual({label: "Ideal cut", price: "On demand"});
        expect(offer.describe("diamondCarats", "3", "3 ct")).toEqual({label: "3 carats", price: "≈ 9.900 LEI"});
        expect(offer.describe("jewelryTypes", "ring", "Ring")).toEqual({label: "Ring", price: null});
        // a value is looked up in its own class
        expect(offer.describe("metalTypes", "oval", "Oval metal")).toEqual({label: "Oval metal", price: null});
        expect(new ProductOffer(ring).describe("jewelryTypes", "ring", "Ring")).toEqual({label: "Engagement ring", price: "1.200 EUR"});
    });

    it("writes a price in the currency of the product", () => {
        const offer = new ProductOffer(ring);

        expect(offer.formatPrice({valueInCents: 5})).toBe("0,05 EUR");
        expect(offer.formatPrice({valueInCents: 123456})).toBe("1.234,56 EUR");
        expect(offer.formatPrice({valueInCents: 20000, flag: "approx"})).toBe("≈ 200 EUR");
        expect(offer.formatPrice({flag: "on-demand"})).toBe("On demand");
        expect(offer.formatPrice(0)).toBeNull();
        expect(offer.formatPrice({valueInCents: 0})).toBeNull();
    });

    it("keeps the classes which are not drawn, except the ones with nothing to choose from", () => {
        expect(new ProductOffer(diamond).attributes.map(({classId}) => classId)).toEqual([434, "box"]);
        expect(new ProductOffer(ring).attributes).toEqual([]);
    });

    it("picks the first attribute of each class until the user picks another", () => {
        const offer = new ProductOffer(diamond);

        expect(offer.resolveAttributes(new Map())).toEqual([{classId: 434, attributeId: 9293}, {classId: "box", attributeId: "red"}]);
        expect(offer.resolveAttributes(new Map([[434, 30023]]))).toEqual([{classId: 434, attributeId: 30023}, {classId: "box", attributeId: "red"}]);
        // an attribute the shop does not sell (any more), or of another class
        expect(offer.resolveAttributes(new Map<number | string, number | string>([[434, "red"], ["box", 30023], [7, 7]])))
            .toEqual([{classId: 434, attributeId: 9293}, {classId: "box", attributeId: "red"}]);
    });

    it("adds up what the picked attributes the shop sells cost", () => {
        const offer = new ProductOffer({
            ...diamond,
            diamond: {
                shapes: diamond.diamond.shapes,
                carats: [
                    {classId: 4, choice: DiamondCarats.CARATS_1, label: "1 carat", price: {valueInCents: 250000}},
                    {classId: 4, choice: DiamondCarats.CARATS_2, label: "2 carats", price: {valueInCents: 610000, flag: "approx"}},
                    {classId: 4, choice: DiamondCarats.CARATS_5, label: "5 carats", price: {flag: "on-demand"}},
                ],
            },
        });
        const total = (selection: Partial<JewelConfiguration>, picked: [IDENTITY, IDENTITY][] = []) =>
            offer.totalPrice(ConfigurationResolver.resolve(selection, offer.options), offer.resolveAttributes(new Map(picked)));

        // an oval of 1 carat with a certificate: 84,50 + 2.500 + 324,54; the cut and the colour are not the shop's
        expect(total({})).toBe("2.909,04 LEI");
        expect(total({diamondShape: DiamondShapes.SHAPE_PEAR}, [[434, 30023]])).toBe("2.600 LEI");
        expect(total({diamondCarats: DiamondCarats.CARATS_2})).toBe("About 6.509,04 LEI");
        expect(total({diamondCarats: DiamondCarats.CARATS_5})).toBe("On demand");
        // the jewelry the diamond is previewed on is another product: it adds nothing
        expect(total({jewelryType: JewelryType.RING, metalType: MetalTypes.METAL_GOLD_14K}, [[434, 30023]])).toBe("2.584,50 LEI");
        // an attribute the shop does not sell adds nothing either
        expect(offer.totalPrice(ConfigurationResolver.resolve({}, offer.options), [{classId: 434, attributeId: "?"}, {classId: "?", attributeId: 9293}]))
            .toBe("2.584,50 LEI");
    });

    it("adds up a jewelry and its metal, and says when it all comes for free", () => {
        const offer = new ProductOffer(ring);

        expect(offer.totalPrice(ConfigurationResolver.resolve({}, offer.options, true), [])).toBe("3.600 EUR");
        expect(new ProductOffer({...ring, jewelry: {}}).totalPrice(ConfigurationResolver.resolve({}, ALL_OPTIONS, true), [])).toBe("Free");
    });

    it("reports a diamond on its own, or on its jewelry", () => {
        const offer = new ProductOffer(diamond);
        const bare = ConfigurationResolver.resolve({}, offer.options);
        const mounted = ConfigurationResolver.resolve({jewelryType: JewelryType.EARRING, metalType: MetalTypes.METAL_PLATINUM}, offer.options);
        const attributes = offer.resolveAttributes(new Map());
        const reported = {
            carat: DiamondCarats.CARATS_3,
            color: DiamondColors.COLOR_BROWN,
            cut: DiamondCuts.CUT_IDEAL,
            shape: DiamondShapes.SHAPE_OVAL,
        };

        expect(offer.toEvent(bare, attributes)).toEqual({diamond: reported, otherAttributes: attributes});
        expect(offer.toEvent(bare, attributes)).not.toHaveProperty("jewelry");
        expect(offer.toEvent(mounted, [])).toEqual({
            diamond: reported,
            jewelry: {type: JewelryType.EARRING, metal: MetalTypes.METAL_PLATINUM},
            otherAttributes: [],
        });
    });
});
