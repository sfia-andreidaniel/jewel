import {describe, expect, it} from "vitest";
import {PriceCalculator} from "../src/configuration/PriceCalculator";
import {ProductConfigurationPrice} from "../src/types/ProductConfigurationChoices";

const fixed = (valueInCents: number): ProductConfigurationPrice<string> => ({valueInCents});
const approx = (valueInCents: number): ProductConfigurationPrice<string> => ({valueInCents, flag: "approx"});
const onDemand: ProductConfigurationPrice<string> = {flag: "on-demand"};

describe("PriceCalculator", () => {
    it("tells the four kinds of prices apart", () => {
        expect(PriceCalculator.kindOf(0)).toBe("free");
        expect(PriceCalculator.kindOf(fixed(480000))).toBe("fixed");
        expect(PriceCalculator.kindOf(approx(480000))).toBe("approx");
        expect(PriceCalculator.kindOf(onDemand)).toBe("on-demand");
        // a price of nothing is free, however it is written
        expect(PriceCalculator.kindOf(fixed(0))).toBe("free");
        expect(PriceCalculator.kindOf(approx(0))).toBe("free");
    });

    it("sums free prices to a free one", () => {
        expect(PriceCalculator.sum([])).toEqual({kind: "free", valueInCents: 0});
        expect(PriceCalculator.sum([0, fixed(0), 0])).toEqual({kind: "free", valueInCents: 0});
    });

    it("sums free and fixed prices to a fixed one", () => {
        expect(PriceCalculator.sum([fixed(480000)])).toEqual({kind: "fixed", valueInCents: 480000});
        expect(PriceCalculator.sum([0, fixed(8450), fixed(32454), 0])).toEqual({kind: "fixed", valueInCents: 40904});
    });

    it("sums approximate prices with fixed and free ones to an approximate one", () => {
        expect(PriceCalculator.sum([approx(100)])).toEqual({kind: "approx", valueInCents: 100});
        expect(PriceCalculator.sum([approx(250000), fixed(230000), 0])).toEqual({kind: "approx", valueInCents: 480000});
        expect(PriceCalculator.sum([fixed(1), approx(2), fixed(3), approx(4)])).toEqual({kind: "approx", valueInCents: 10});
    });

    it("sums an on-demand price with anything else to an on-demand one", () => {
        expect(PriceCalculator.sum([onDemand])).toEqual({kind: "on-demand", valueInCents: 0});
        expect(PriceCalculator.sum([onDemand, 0])).toEqual({kind: "on-demand", valueInCents: 0});
        // what is known of it is still added up
        expect(PriceCalculator.sum([fixed(100), onDemand, approx(50), 0])).toEqual({kind: "on-demand", valueInCents: 150});
    });

    it("writes an amount with its thousands grouped, and its cents only when there are any", () => {
        expect(PriceCalculator.formatAmount(480000, "LEI")).toBe("4.800 LEI");
        expect(PriceCalculator.formatAmount(100, "LEI")).toBe("1 LEI");
        expect(PriceCalculator.formatAmount(99900, "EUR")).toBe("999 EUR");
        expect(PriceCalculator.formatAmount(100000, "EUR")).toBe("1.000 EUR");
        expect(PriceCalculator.formatAmount(123456789, "USD")).toBe("1.234.567,89 USD");
        expect(PriceCalculator.formatAmount(8450, "LEI")).toBe("84,50 LEI");
        expect(PriceCalculator.formatAmount(5, "LEI")).toBe("0,05 LEI");
        expect(PriceCalculator.formatAmount(0, "LEI")).toBe("0 LEI");
        // a discount, and cents that are not whole
        expect(PriceCalculator.formatAmount(-150050, "LEI")).toBe("-1.500,50 LEI");
        expect(PriceCalculator.formatAmount(199.6, "LEI")).toBe("2 LEI");
        expect(PriceCalculator.formatAmount(-0.4, "LEI")).toBe("0 LEI");
    });

    it("writes a sum the way the user reads it", () => {
        expect(PriceCalculator.formatTotal({kind: "free", valueInCents: 0}, "LEI")).toBe("Free");
        expect(PriceCalculator.formatTotal({kind: "fixed", valueInCents: 480000}, "LEI")).toBe("4.800 LEI");
        expect(PriceCalculator.formatTotal({kind: "approx", valueInCents: 480000}, "LEI")).toBe("About 4.800 LEI");
        expect(PriceCalculator.formatTotal({kind: "on-demand", valueInCents: 480000}, "LEI")).toBe("On demand");
    });
});
