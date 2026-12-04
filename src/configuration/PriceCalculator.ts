import {ProductConfigurationPrice} from "../types/ProductConfigurationChoices";

/**
 * How sure a price is, from the surest to the least sure. A sum is as sure as the least sure
 * price in it.
 */
export type PriceKind = "free" | "fixed" | "approx" | "on-demand";

/** The sum of some prices. `valueInCents` is what is known of it: an on-demand price adds nothing. */
export interface PriceTotal {
    kind: PriceKind;
    valueInCents: number;
}

const KINDS: PriceKind[] = ["free", "fixed", "approx", "on-demand"];

/** Adds up the prices of the attributes the user picked, and writes prices the way the user reads them. */
export class PriceCalculator {

    /** What kind of price this is. A price of nothing is free, whatever else it says. */
    public static kindOf(price: ProductConfigurationPrice<string>): PriceKind {
        if (price === 0) {
            return "free";
        }
        if (!("valueInCents" in price)) {
            return "on-demand";
        }
        if (price.valueInCents === 0) {
            return "free";
        }
        return "flag" in price ? "approx" : "fixed";
    }

    /**
     * The sum of the prices:
     * - free, when all of them are free (or there are none);
     * - fixed, when free and fixed prices are added;
     * - approx, when at least one is approximate, and the rest are free or fixed;
     * - on-demand, when at least one is on demand, whatever the rest are.
     */
    public static sum(prices: ProductConfigurationPrice<string>[]): PriceTotal {
        let kind = 0;
        let valueInCents = 0;
        for (const price of prices) {
            kind = Math.max(kind, KINDS.indexOf(PriceCalculator.kindOf(price)));
            if (price !== 0 && "valueInCents" in price) {
                valueInCents += price.valueInCents;
            }
        }
        return {kind: KINDS[kind], valueInCents};
    }

    /**
     * "4.800 LEI" for 480000 cents: thousands are grouped with a dot. The cents only show when
     * there are any, after a comma: "84,50 LEI".
     */
    public static formatAmount(valueInCents: number, currency: string): string {
        const cents = Math.round(Math.abs(valueInCents));
        const units = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+$)/g, ".");
        const fraction = cents % 100 === 0 ? "" : `,${String(cents % 100).padStart(2, "0")}`;
        return `${valueInCents < 0 && cents > 0 ? "-" : ""}${units}${fraction} ${currency}`;
    }

    /** A sum the way the user reads it: "Free", "4.800 LEI", "About 4.800 LEI" or "On demand". */
    public static formatTotal(total: PriceTotal, currency: string): string {
        switch (total.kind) {
            case "free":
                return "Free";
            case "on-demand":
                return "On demand";
            case "approx":
                return `About ${PriceCalculator.formatAmount(total.valueInCents, currency)}`;
            default:
                return PriceCalculator.formatAmount(total.valueInCents, currency);
        }
    }

}
