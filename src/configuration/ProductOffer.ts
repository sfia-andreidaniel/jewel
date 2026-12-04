import {JewelConfiguration, JewelConfigurationOptions} from "../types/JewelConfiguration";
import {MetalTypes} from "../types/MetalTypes";
import {
    IDENTITY,
    NonRenderableProductAttribute,
    ProductConfigurationChoices,
    ProductConfigurationPrice,
    ProductConfigurationRenderableOnScreenValue,
} from "../types/ProductConfigurationChoices";
import {ConfiguratorNonRenderableAttribute, ProductConfigurationEmitEventType} from "../types/ProductConfigurationEmitEventType";
import {ALL_OPTIONS, ConfigurationResolver} from "./ConfigurationResolver";
import {PriceCalculator} from "./PriceCalculator";

type OptionList = keyof JewelConfigurationOptions;
type ShopChoice = ProductConfigurationRenderableOnScreenValue<string, string>;

/**
 * What the shop sells of the product the configurator is embedded for, the way the configurator
 * needs it: the values to pick from, what to call them and what they cost.
 */
export class ProductOffer {

    /** The values on offer. A class the shop left out offers everything the configurator knows. */
    public readonly options: JewelConfigurationOptions;

    /** The product is a jewelry: it always comes with a diamond, and "diamond only" is not on offer. */
    public readonly jewelryRequired: boolean;

    /** The classes that do not change how the product looks, without the ones that have nothing to choose from. */
    public readonly attributes: NonRenderableProductAttribute<string>[];

    private readonly currency: string;
    private readonly choices = new Map<string, ShopChoice>();

    public constructor(config: ProductConfigurationChoices<string>) {
        const classes: Partial<Record<OptionList, ShopChoice[]>> = config.type === "jewelry"
            ? {jewelryTypes: config.jewelry.jewelryType, metalTypes: config.jewelry.jewelryMetalType}
            : {
                diamondCuts: config.diamond.cuts,
                diamondCarats: config.diamond.carats,
                diamondShapes: config.diamond.shapes,
                diamondColors: config.diamond.colors,
            };

        const offered: Partial<Record<OptionList, string[]>> = {};
        for (const list of Object.keys(classes) as OptionList[]) {
            for (const choice of classes[list] ?? []) {
                const key = `${list}:${choice.choice}`;
                // a value the configurator cannot draw is not offered, and neither is one twice
                if ((ALL_OPTIONS[list] as string[]).includes(choice.choice) && !this.choices.has(key)) {
                    this.choices.set(key, choice);
                    (offered[list] ??= []).push(choice.choice);
                }
            }
        }

        this.options = ConfigurationResolver.resolveOptions(offered as Partial<JewelConfigurationOptions>);
        this.jewelryRequired = config.type === "jewelry";
        this.attributes = config.otherNonRenderingAttributes.filter((attribute) => attribute.choices.length > 0);
        this.currency = config.currency;
    }

    /**
     * How a value is shown to the user: under the shop's name and with the shop's price when the
     * shop sells it, under the configurator's own name (`fallback`) otherwise.
     */
    public text(list: OptionList, value: string, fallback: string): string {
        const choice = this.choices.get(`${list}:${value}`);
        return choice ? this.priced(choice.label, choice.price) : fallback;
    }

    /** "Oval — 84,50 LEI". What is free shows no price. */
    public priced(label: string, price: ProductConfigurationPrice<string>): string {
        const text = this.formatPrice(price);
        return text === null ? label : `${label} — ${text}`;
    }

    /** The price the way the user reads it, `null` for what is free. */
    public formatPrice(price: ProductConfigurationPrice<string>): string | null {
        if (price === 0) {
            return null;
        }
        if (!("valueInCents" in price)) {
            return "price on demand";
        }
        if (price.valueInCents === 0) {
            return null;
        }
        const amount = PriceCalculator.formatAmount(price.valueInCents, this.currency);
        return "flag" in price ? `≈ ${amount}` : amount;
    }

    /**
     * What the product costs the way it is configured, the way the user reads it: "Free",
     * "4.800 LEI", "About 4.800 LEI" or "On demand".
     *
     * It is the sum of the attributes picked among the ones the shop sells. What the shop does not
     * list has no price here: it is not part of this product (the jewelry a diamond is previewed
     * on, the diamond of a jewelry) or the shop does not charge for it.
     */
    public totalPrice(configuration: JewelConfiguration, otherAttributes: ConfiguratorNonRenderableAttribute[]): string {
        const drawn: [OptionList, string | null][] = [
            ["diamondCuts", configuration.diamondCut],
            ["diamondCarats", configuration.diamondCarats],
            ["diamondShapes", configuration.diamondShape],
            ["diamondColors", configuration.diamondColor],
            ["jewelryTypes", configuration.jewelryType],
            ["metalTypes", configuration.metalType],
        ];
        const prices = [
            ...drawn.map(([list, value]) => this.choices.get(`${list}:${value}`)?.price ?? 0),
            ...otherAttributes.map(({classId, attributeId}) => this.attributes
                .find((attribute) => attribute.classId === classId)?.choices
                .find((choice) => choice.attributeId === attributeId)?.price ?? 0),
        ];
        return PriceCalculator.formatTotal(PriceCalculator.sum(prices), this.currency);
    }

    /**
     * The attribute picked in each class that is not drawn: the one the user picked (`picked` maps
     * a class id to an attribute id) while the shop still sells it, the first one on sale otherwise.
     */
    public resolveAttributes(picked: ReadonlyMap<IDENTITY, IDENTITY>): ConfiguratorNonRenderableAttribute[] {
        return this.attributes.map(({classId, choices}) => {
            const choice = choices.find(({attributeId}) => attributeId === picked.get(classId)) ?? choices[0];
            return {classId, attributeId: choice.attributeId};
        });
    }

    /** What `onConfigurationChange` reports for this configuration and these picked attributes. */
    public toEvent(configuration: JewelConfiguration, otherAttributes: ConfiguratorNonRenderableAttribute[]): ProductConfigurationEmitEventType {
        const {jewelryType, metalType} = configuration;
        return {
            diamond: {
                carat: configuration.diamondCarats,
                color: configuration.diamondColor,
                cut: configuration.diamondCut,
                shape: configuration.diamondShape,
            },
            // a jewelry type never comes without its metal
            ...(jewelryType !== null ? {jewelry: {type: jewelryType, metal: metalType as MetalTypes}} : {}),
            otherAttributes,
        };
    }

}
