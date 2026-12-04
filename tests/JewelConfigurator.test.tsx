import {act, cleanup, fireEvent, render, screen, within} from "@testing-library/react";
import {renderToString} from "react-dom/server";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {DiamondCompatibility} from "../src/compatibilities/DiamondCompatibility";
import {JewelConfigurator} from "../src/components/JewelConfigurator";
import {ALL_OPTIONS, ConfigurationResolver} from "../src/configuration/ConfigurationResolver";
import {LightPosition} from "../src/scene/LightPosition";
import {DiamondCarats} from "../src/types/DiamondCarats";
import {DiamondColors} from "../src/types/DiamondColors";
import {DiamondCuts} from "../src/types/DiamondCuts";
import {DiamondShapes} from "../src/types/DiamondShapes";
import {JewelrySlot} from "../src/types/JewelrySlot";
import {JewelryType} from "../src/types/JewelryType";
import {MetalTypes} from "../src/types/MetalTypes";
import {ProductConfigurationChoices} from "../src/types/ProductConfigurationChoices";

interface FakeScene {
    container: HTMLElement;
    options: {
        assetsStaticFolderPrefix: string;
        backgroundColor: string;
        onLoadingChange: (loading: boolean) => void;
        onError: (error: Error) => void;
    };
    setConfiguration: ReturnType<typeof vi.fn>;
    setAutoRotate: ReturnType<typeof vi.fn>;
    setBackgroundColor: ReturnType<typeof vi.fn>;
    setLightPosition: ReturnType<typeof vi.fn>;
    setAmbientLight: ReturnType<typeof vi.fn>;
    setBottomInset: ReturnType<typeof vi.fn>;
    zoomBy: ReturnType<typeof vi.fn>;
    rotateBy: ReturnType<typeof vi.fn>;
    resize: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
}

const world = vi.hoisted(() => ({scenes: [] as unknown[], webgl: true, observers: [] as unknown[]}));

// the real scene needs WebGL; the component only talks to this interface
vi.mock("../src/scene/ConfiguratorScene", () => ({
    ConfiguratorScene: class {
        public setConfiguration = vi.fn(() => Promise.resolve());
        public setAutoRotate = vi.fn();
        public setBackgroundColor = vi.fn();
        public setLightPosition = vi.fn();
        public setAmbientLight = vi.fn();
        public setBottomInset = vi.fn();
        public zoomBy = vi.fn();
        public rotateBy = vi.fn();
        public resize = vi.fn();
        public dispose = vi.fn();

        public constructor(public container: HTMLElement, public options: unknown) {
            if (!world.webgl) {
                throw new Error("WebGL is not supported");
            }
            world.scenes.push(this);
        }
    },
}));

class FakeResizeObserver {
    public observe = vi.fn();
    public disconnect = vi.fn();

    public constructor(public callback: () => void) {
        world.observers.push(this);
    }
}

/** A diamond the shop does not restrict in any way. */
const diamond: ProductConfigurationChoices<string> = {currency: "LEI", type: "diamond", diamond: {}, otherNonRenderingAttributes: []};
/** A jewelry the shop does not restrict in any way. */
const jewelry: ProductConfigurationChoices<string> = {currency: "LEI", type: "jewelry", jewelry: {}, otherNonRenderingAttributes: []};
/** The diamond of the shop in specs/003.md: two shapes, two colours, a certificate which is not drawn. */
const shopDiamond: ProductConfigurationChoices<string> = {
    currency: "LEI",
    type: "diamond",
    diamond: {
        shapes: [
            {classId: 1, choice: DiamondShapes.SHAPE_PEAR, label: "Pară", price: {valueInCents: 10000}},
            {classId: 1, choice: DiamondShapes.SHAPE_OVAL, label: "Oval", price: {valueInCents: 8450}},
        ],
        colors: [
            {classId: 2, choice: DiamondColors.COLOR_BROWN, label: "Brown", price: 0},
            {classId: 2, choice: DiamondColors.COLOR_COLORLESS, label: "VVS-SI", price: 0},
        ],
        carats: [
            {classId: 3, choice: DiamondCarats.CARATS_1, label: "1 carat", price: {valueInCents: 250000, flag: "approx"}},
            {classId: 3, choice: DiamondCarats.CARATS_2, label: "2 carats", price: {flag: "on-demand"}},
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
        {classId: "engraving", label: "Engraving", choices: [{attributeId: "none", label: "None", price: 0}]},
        {classId: 999, label: "Nothing to choose", choices: []},
    ],
};
/** A ring of the shop, in two metals. */
const shopRing: ProductConfigurationChoices<string> = {
    currency: "EUR",
    type: "jewelry",
    jewelry: {
        jewelryType: [{classId: 10, choice: JewelryType.RING, label: "Engagement ring", price: {valueInCents: 120000}}],
        jewelryMetalType: [
            {classId: 11, choice: MetalTypes.METAL_PLATINUM, label: "Platinum 950", price: {valueInCents: 240000}},
            {classId: 11, choice: MetalTypes.METAL_GOLD_18K, label: "Gold 18k", price: {valueInCents: 180000}},
        ],
    },
    otherNonRenderingAttributes: [],
};

const scenes = () => world.scenes as FakeScene[];
const lastScene = () => scenes().at(-1) as FakeScene;
/** The choices of a section of the property panel: radio buttons, each the face of its button. */
const choices = (name: string) => within(screen.getByRole("radiogroup", {name})).getAllByRole("radio") as HTMLInputElement[];
const choice = (name: string, value: string) => choices(name).find((radio) => radio.value === value) as HTMLInputElement;
const choose = (name: string, value: string) => fireEvent.click(choice(name, value));
/** What is picked in a section. */
const picked = (name: string) => choices(name).filter((radio) => radio.checked).map((radio) => radio.value);
const section = (name: string) => screen.queryByRole("radiogroup", {name});
/** The title of a section, which folds it away and brings it back. */
const header = (name: string) => Array.from(document.querySelectorAll(".jewel-configurator__section-title"))
    .find((title) => title.textContent === name)?.closest("button") as HTMLButtonElement;
const titles = () => Array.from(document.querySelectorAll(".jewel-configurator__section-title")).map((node) => node.textContent);
const light = (name: string) => screen.getByRole("radio", {name: `Light from the ${name}`}) as HTMLInputElement;
const backdrop = (name: string) => screen.getByRole("radio", {name: `${name} background`}) as HTMLInputElement;
/** What the buttons of a section say: the name of each choice, and under it its price when it has one. */
const optionsOf = (name: string) => choices(name)
    .map((radio) => Array.from(radio.parentElement!.querySelectorAll(".jewel-configurator__choice-text")).map((line) => line.textContent).join(" — "));
/** The button of a choice: the label around its radio button. */
const button = (name: string, value: string) => choice(name, value).parentElement as HTMLLabelElement;
/** Makes a choice too narrow for what it says, or wide enough again: jsdom lays nothing out. */
const squeeze = (name: string, value: string, cut = true) => {
    for (const line of button(name, value).querySelectorAll(".jewel-configurator__choice-text")) {
        Object.defineProperty(line, "scrollWidth", {configurable: true, value: cut ? 90 : 40});
        Object.defineProperty(line, "clientWidth", {configurable: true, value: 40});
    }
};
const tooltip = () => screen.queryByRole("tooltip");

beforeEach(() => {
    world.scenes.length = 0;
    world.observers.length = 0;
    world.webgl = true;
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe("JewelConfigurator", () => {
    it("renders only an empty shell on the server", () => {
        const html = renderToString(<JewelConfigurator config={diamond} />);
        expect(html).toContain("jewel-configurator__viewport");
        expect(html).not.toContain("<input");
        expect(html).not.toContain("<button");
        expect(scenes()).toHaveLength(0);
    });

    it("creates the 3D scene in its viewport and shows the first configuration", () => {
        const onConfigurationChange = vi.fn();
        const {container} = render(<JewelConfigurator config={diamond} onConfigurationChange={onConfigurationChange} />);

        const initial = {
            diamondCut: DiamondCuts.CUT_IDEAL,
            diamondCarats: DiamondCarats.CARATS_0_5,
            diamondShape: DiamondShapes.SHAPE_ASSCHER,
            diamondColor: DiamondColors.COLOR_COLORLESS,
            jewelryType: null,
            jewelrySlot: null,
            metalType: null,
        };
        expect(scenes()).toHaveLength(1);
        expect(lastScene().container).toBe(container.querySelector(".jewel-configurator__viewport"));
        expect(lastScene().options.assetsStaticFolderPrefix).toBe("/assets");
        expect(lastScene().options.backgroundColor).toBe("#006a4e"); // bottle green
        expect(lastScene().setConfiguration).toHaveBeenCalledWith(initial);
        expect(lastScene().setAutoRotate).toHaveBeenCalledWith(true);
        expect(onConfigurationChange).toHaveBeenCalledTimes(1);
        expect(onConfigurationChange).toHaveBeenCalledWith({
            diamond: {
                carat: DiamondCarats.CARATS_0_5,
                color: DiamondColors.COLOR_COLORLESS,
                cut: DiamondCuts.CUT_IDEAL,
                shape: DiamondShapes.SHAPE_ASSCHER,
            },
            otherAttributes: [],
        });
    });

    it("lists the diamond steps in order, then the jewelry", () => {
        render(<JewelConfigurator config={diamond} />);
        expect(titles()).toEqual(["Diamond cut", "Size", "Shape", "Color", "Jewelry"]);
        expect(optionsOf("Size")).toEqual(Object.values(DiamondCarats).map((carats) => `${carats} ct`));
        expect(optionsOf("Shape")).toContain("Round brilliant");
        expect(optionsOf("Jewelry")).toEqual(["Diamond only", "Earring", "Ring"]);
    });

    it("offers only what the shop sells of a diamond, under the shop's names and prices", () => {
        render(<JewelConfigurator config={shopDiamond} />);

        expect(optionsOf("Shape")).toEqual(["Pară — 100 LEI", "Oval — 84,50 LEI"]);
        expect(optionsOf("Color")).toEqual(["Brown", "VVS-SI"]); // free: no price to show
        expect(optionsOf("Size")).toEqual(["1 carat — ≈ 2.500 LEI", "2 carats — On demand"]);
        expect(picked("Shape")).toEqual(["pear"]);
        expect(picked("Color")).toEqual(["brown"]);
    });

    it("offers everything of the classes the shop leaves out, under its own names and without prices", () => {
        render(<JewelConfigurator config={shopDiamond} />);

        expect(optionsOf("Diamond cut")).toEqual(["Ideal"]);
        expect(optionsOf("Jewelry")).toEqual(["Diamond only", "Earring", "Ring"]);
        choose("Jewelry", "ring");
        expect(optionsOf("Metal")).toEqual(["Gold 14k", "Gold 18k", "Gold 24k", "Platinum"]);
    });

    it("does not offer what it cannot draw, or the same thing twice", () => {
        render(
            <JewelConfigurator
                config={{
                    ...diamond,
                    diamond: {
                        shapes: [
                            {classId: 1, choice: "hexagon" as DiamondShapes, label: "Hexagon", price: 0},
                            {classId: 1, choice: DiamondShapes.SHAPE_HEART, label: "Heart", price: 0},
                            {classId: 1, choice: DiamondShapes.SHAPE_HEART, label: "Heart again", price: {valueInCents: 100}},
                        ],
                        colors: [{classId: 2, choice: "pink" as DiamondColors, label: "Pink", price: 0}],
                        carats: [],
                    },
                }}
            />,
        );

        expect(optionsOf("Shape")).toEqual(["Heart"]);
        // a class with nothing left in it is like a class which was left out
        expect(optionsOf("Color")).toHaveLength(Object.values(DiamondColors).length);
        expect(optionsOf("Size")).toHaveLength(Object.values(DiamondCarats).length);
    });

    it("asks for the classes which are not drawn too, and reports the attribute picked in each", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={shopDiamond} onConfigurationChange={onConfigurationChange} />);

        // after everything that is drawn; a class with nothing to choose from is not asked for
        expect(titles()).toEqual(["Diamond cut", "Size", "Shape", "Color", "Jewelry", "Certificare GIA", "Engraving"]);
        expect(optionsOf("Certificare GIA")).toEqual(["Cu certificare — 324,54 LEI", "Fara certificare"]);
        expect(picked("Certificare GIA")).toEqual(["0"]);
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            otherAttributes: [{classId: 434, attributeId: 9293}, {classId: "engraving", attributeId: "none"}],
        }));

        choose("Certificare GIA", "1");

        expect(picked("Certificare GIA")).toEqual(["1"]);
        expect(onConfigurationChange).toHaveBeenCalledTimes(2);
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            otherAttributes: [{classId: 434, attributeId: 30023}, {classId: "engraving", attributeId: "none"}],
        }));
        expect(lastScene().setConfiguration).toHaveBeenCalledTimes(1); // nothing to draw again
    });

    it("does not show a price unless asked to", () => {
        render(<JewelConfigurator config={shopDiamond} />);
        expect(screen.queryByLabelText("Total price")).toBeNull();

        cleanup();
        expect(renderToString(<JewelConfigurator config={shopDiamond} calculatePrice />)).not.toContain("Total price");
    });

    it("shows what the product costs the way it is configured, in the top-right corner", () => {
        render(<JewelConfigurator config={shopDiamond} calculatePrice />);
        const corner = document.querySelector(".jewel-configurator__corner") as HTMLElement;
        const price = () => within(corner).getByLabelText("Total price").textContent;

        // a pear of 1 carat (about 2.500) with a certificate: an approximate price makes the sum approximate
        expect(price()).toBe("About 2.924,54 LEI");

        choose("Certificare GIA", "1");
        expect(price()).toBe("About 2.600 LEI");

        choose("Shape", DiamondShapes.SHAPE_OVAL);
        expect(price()).toBe("About 2.584,50 LEI");

        choose("Size", DiamondCarats.CARATS_2); // on demand: so is the sum
        expect(price()).toBe("On demand");

        // the jewelry the diamond is previewed on is not part of the product
        choose("Size", DiamondCarats.CARATS_1);
        choose("Jewelry", JewelryType.RING);
        expect(price()).toBe("About 2.584,50 LEI");
    });

    it("adds fixed prices up to a fixed price, and nothing but free ones to \"Free\"", () => {
        const {rerender} = render(<JewelConfigurator config={shopRing} calculatePrice />);
        const price = () => screen.getByLabelText("Total price").textContent;

        expect(price()).toBe("3.600 EUR"); // the ring in platinum

        choose("Metal", MetalTypes.METAL_GOLD_18K);
        expect(price()).toBe("3.000 EUR");

        rerender(<JewelConfigurator config={jewelry} calculatePrice />);
        expect(price()).toBe("Free");

        rerender(<JewelConfigurator config={jewelry} calculatePrice={false} />);
        expect(screen.queryByLabelText("Total price")).toBeNull();
    });

    it("keeps the price in the corner, and what is loading or failed under it", () => {
        render(<JewelConfigurator config={shopRing} calculatePrice />);
        act(() => lastScene().options.onLoadingChange(true));
        const corner = document.querySelector(".jewel-configurator__corner") as HTMLElement;

        expect(Array.from(corner.children).map((node) => node.textContent)).toEqual(["3.600 EUR", "Loading…"]);

        act(() => lastScene().options.onError(new Error("Could not load /assets/x.json (HTTP 404)")));
        expect(Array.from(corner.children).map((node) => node.textContent)).toEqual(["3.600 EUR", "Could not load /assets/x.json (HTTP 404)"]);
    });

    it("always mounts a diamond on a jewelry product, which comes first", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={shopRing} onConfigurationChange={onConfigurationChange} />);

        expect(titles()).toEqual(["Jewelry", "Setting", "Metal", "Diamond cut", "Size", "Shape", "Color"]);
        expect(optionsOf("Jewelry")).toEqual(["Engagement ring — 1.200 EUR"]); // no "Diamond only"
        expect(optionsOf("Metal")).toEqual(["Platinum 950 — 2.400 EUR", "Gold 18k — 1.800 EUR"]);
        // the diamond is the shop's other product: any that fits can be picked
        expect(optionsOf("Shape")).toHaveLength(Object.values(DiamondShapes).length);
        expect(onConfigurationChange).toHaveBeenCalledTimes(1);
        expect(onConfigurationChange).toHaveBeenCalledWith({
            diamond: {
                carat: DiamondCarats.CARATS_0_5,
                color: DiamondColors.COLOR_COLORLESS,
                cut: DiamondCuts.CUT_IDEAL,
                shape: DiamondShapes.SHAPE_ASSCHER,
            },
            jewelry: {type: JewelryType.RING, metal: MetalTypes.METAL_PLATINUM},
            otherAttributes: [],
        });
        expect(lastScene().setConfiguration).toHaveBeenCalledWith(expect.objectContaining({
            jewelryType: JewelryType.RING,
            jewelrySlot: JewelrySlot.SLOT_4_PRONG,
            metalType: MetalTypes.METAL_PLATINUM,
        }));
    });

    it("only offers the diamonds that fit the jewelry of a jewelry product", () => {
        // princess cuts are tension set, which only a ring can do; hearts and pears go on anything
        vi.spyOn(DiamondCompatibility, "getCompatibleSlotsByDiamondShape").mockImplementation((shape) => {
            switch (shape) {
                case DiamondShapes.SHAPE_PRINCESS:
                    return [JewelrySlot.SLOT_TENSION];
                case DiamondShapes.SHAPE_HEART:
                case DiamondShapes.SHAPE_PEAR:
                    return [JewelrySlot.SLOT_FLUSH];
                default:
                    return [];
            }
        });
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={jewelry} onConfigurationChange={onConfigurationChange} />);

        expect(optionsOf("Jewelry")).toEqual(["Earring", "Ring"]);
        expect(optionsOf("Shape")).toEqual(["Heart", "Pear"]);

        choose("Jewelry", "ring");
        expect(optionsOf("Shape")).toEqual(["Heart", "Pear", "Princess"]);

        choose("Shape", "princess");
        choose("Jewelry", "earring"); // the jewelry is the product: the diamond gives way

        expect(choices("Jewelry").every((radio) => !radio.disabled)).toBe(true);
        expect(optionsOf("Shape")).toEqual(["Heart", "Pear"]);
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            diamond: expect.objectContaining({shape: DiamondShapes.SHAPE_HEART}),
            jewelry: {type: JewelryType.EARRING, metal: MetalTypes.METAL_GOLD_14K},
        }));
    });

    it("leaves out the jewelry no diamond on offer fits, and shows the bare diamond when none is left", () => {
        vi.spyOn(DiamondCompatibility, "getCompatibleSlotsByDiamondShape").mockReturnValue([JewelrySlot.SLOT_TENSION]);
        const onConfigurationChange = vi.fn();
        const {rerender} = render(<JewelConfigurator config={jewelry} onConfigurationChange={onConfigurationChange} />);
        expect(optionsOf("Jewelry")).toEqual(["Ring"]); // nothing can be tension set on an earring

        rerender(
            <JewelConfigurator
                config={{...jewelry, jewelry: {jewelryType: [{classId: 1, choice: JewelryType.EARRING, label: "Stud", price: 0}]}}}
                onConfigurationChange={onConfigurationChange}
            />,
        );

        expect(optionsOf("Jewelry")).toEqual(["Diamond only"]);
        expect(section("Setting")).toBeNull();
        expect(onConfigurationChange.mock.lastCall?.[0]).not.toHaveProperty("jewelry");
    });

    it("reports and renders every change of the diamond", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={diamond} onConfigurationChange={onConfigurationChange} />);

        choose("Size", "2.5");
        choose("Shape", "marquise");
        choose("Color", "green");
        choose("Diamond cut", "ideal"); // the only cut there is: already picked

        expect(onConfigurationChange).toHaveBeenCalledTimes(4); // initial + 3 real changes
        expect(onConfigurationChange).toHaveBeenLastCalledWith({
            diamond: {
                carat: DiamondCarats.CARATS_2_5,
                color: DiamondColors.COLOR_GREEN,
                cut: DiamondCuts.CUT_IDEAL,
                shape: DiamondShapes.SHAPE_MARQUISE,
            },
            otherAttributes: [],
        });
        expect(lastScene().setConfiguration).toHaveBeenLastCalledWith(expect.objectContaining({
            diamondCarats: DiamondCarats.CARATS_2_5,
            diamondShape: DiamondShapes.SHAPE_MARQUISE,
            diamondColor: DiamondColors.COLOR_GREEN,
        }));
    });

    it("lets the user pick another cut, once there is more than one to draw", () => {
        const brilliant = "brilliant" as DiamondCuts;
        ALL_OPTIONS.diamondCuts.push(brilliant);
        try {
            const onConfigurationChange = vi.fn();
            render(<JewelConfigurator config={diamond} onConfigurationChange={onConfigurationChange} />);
            expect(optionsOf("Diamond cut")).toEqual(["Ideal", "Brilliant"]);

            choose("Diamond cut", brilliant);

            expect(picked("Diamond cut")).toEqual([brilliant]);
            expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
                diamond: expect.objectContaining({cut: brilliant}),
            }));
            expect(lastScene().setConfiguration).toHaveBeenLastCalledWith(expect.objectContaining({diamondCut: brilliant}));
        } finally {
            ALL_OPTIONS.diamondCuts.pop();
        }
    });

    it("asks for a setting and a metal once a jewelry type is chosen", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={diamond} onConfigurationChange={onConfigurationChange} />);
        expect(section("Setting")).toBeNull();
        expect(section("Metal")).toBeNull();

        choose("Shape", "pear");
        choose("Jewelry", "earring");

        expect(optionsOf("Setting")).toEqual(["6 prong", "Bezel", "Halo", "V prong tips"]);
        expect(optionsOf("Metal")).toEqual(["Gold 14k", "Gold 18k", "Gold 24k", "Platinum"]);
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            jewelry: {type: JewelryType.EARRING, metal: MetalTypes.METAL_GOLD_14K},
        }));
        expect(lastScene().setConfiguration).toHaveBeenLastCalledWith(expect.objectContaining({
            jewelryType: JewelryType.EARRING,
            jewelrySlot: JewelrySlot.SLOT_6_PRONG,
            metalType: MetalTypes.METAL_GOLD_14K,
        }));

        // the setting is how the diamond is drawn on the jewelry: the shop is not told about it
        const reported = onConfigurationChange.mock.calls.length;
        choose("Setting", "halo");
        expect(onConfigurationChange).toHaveBeenCalledTimes(reported);
        expect(lastScene().setConfiguration).toHaveBeenLastCalledWith(expect.objectContaining({jewelrySlot: JewelrySlot.SLOT_HALO}));

        choose("Metal", "platinum");
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            jewelry: {type: JewelryType.EARRING, metal: MetalTypes.METAL_PLATINUM},
        }));

        choose("Jewelry", "");
        expect(section("Setting")).toBeNull();
        expect(onConfigurationChange.mock.lastCall?.[0]).not.toHaveProperty("jewelry");
        expect(lastScene().setConfiguration).toHaveBeenLastCalledWith(expect.objectContaining({
            jewelryType: null,
            jewelrySlot: null,
            metalType: null,
        }));
    });

    it("keeps the configuration compatible when the diamond shape changes", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={diamond} onConfigurationChange={onConfigurationChange} />);
        choose("Shape", "princess");
        choose("Jewelry", "ring");
        choose("Setting", "channel");

        choose("Shape", "heart"); // a heart cannot be channel set

        expect(optionsOf("Setting")).toEqual(["Bezel", "Halo", "V prong tips"]);
        expect(picked("Setting")).toEqual(["bezel"]);
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            diamond: expect.objectContaining({shape: DiamondShapes.SHAPE_HEART}),
            jewelry: {type: JewelryType.RING, metal: MetalTypes.METAL_GOLD_14K},
        }));
        expect(lastScene().setConfiguration).toHaveBeenLastCalledWith(expect.objectContaining({
            diamondShape: DiamondShapes.SHAPE_HEART,
            jewelryType: JewelryType.RING,
            jewelrySlot: JewelrySlot.SLOT_BEZEL,
        }));
    });

    it("does not offer jewelry the diamond cannot be mounted on", () => {
        vi.spyOn(DiamondCompatibility, "getCompatibleSlotsByDiamondShape").mockReturnValue([JewelrySlot.SLOT_TENSION]);
        render(<JewelConfigurator config={diamond} />);

        expect(optionsOf("Jewelry")).toEqual(["Diamond only", "Earring — not for this shape", "Ring"]);
        expect(choices("Jewelry").map((radio) => radio.disabled)).toEqual([false, true, false]);
        // why it cannot be picked is small print, not a price
        expect(button("Jewelry", "earring").querySelector(".jewel-configurator__choice-note .jewel-configurator__choice-text")?.textContent)
            .toBe("not for this shape");
        expect(button("Jewelry", "earring").querySelector(".jewel-configurator__choice-price")).toBeNull();
    });

    it("shows every class as a section: a title, a rule, and its choices as buttons of which one is picked", () => {
        render(<JewelConfigurator config={shopDiamond} />);
        const sections = Array.from(document.querySelectorAll(".jewel-configurator__section"));

        expect(sections).toHaveLength(7);
        for (const part of sections) {
            const [title, rule, group] = Array.from(part.children);
            expect(title).toBe(part.querySelector("button.jewel-configurator__section-header"));
            expect(rule.tagName).toBe("HR");
            expect(group.className).toBe("jewel-configurator__choices");
            expect(group.getAttribute("role")).toBe("radiogroup");
            expect(group.getAttribute("aria-label")).toBe(title.querySelector(".jewel-configurator__section-title")?.textContent);

            // radio buttons of one group, each inside the button it is the face of
            const radios = Array.from(group.querySelectorAll("input"));
            expect(radios.length).toBe(group.children.length);
            expect(radios.every((radio) => radio.type === "radio" && radio.parentElement?.tagName === "LABEL")).toBe(true);
            expect(new Set(radios.map((radio) => radio.name)).size).toBe(1);
            expect(radios.filter((radio) => radio.checked)).toHaveLength(1);
        }
        // one group per section
        expect(new Set(sections.map((part) => part.querySelector("input")?.name)).size).toBe(7);
        expect(document.querySelector(".jewel-configurator__panel select")).toBeNull();
    });

    it("writes the price of a choice on its button, on a line of its own under its name", () => {
        render(<JewelConfigurator config={shopDiamond} />);
        const lines = (name: string, value: string) => Array.from(button(name, value).children)
            .filter((line) => line.tagName === "SPAN")
            .map((line) => [line.className, line.querySelector(".jewel-configurator__choice-text")?.textContent]);

        expect(lines("Shape", "oval")).toEqual([
            ["jewel-configurator__choice-name", "Oval"],
            ["jewel-configurator__choice-price", "84,50 LEI"],
        ]);
        expect(lines("Certificare GIA", "0")).toEqual([
            ["jewel-configurator__choice-name", "Cu certificare"],
            ["jewel-configurator__choice-price", "324,54 LEI"],
        ]);
        // what is free, or not the shop's, has no price to show
        expect(lines("Color", "brown")).toEqual([["jewel-configurator__choice-name", "Brown"]]);
        expect(lines("Certificare GIA", "1")).toEqual([["jewel-configurator__choice-name", "Fara certificare"]]);
        expect(lines("Diamond cut", "ideal")).toEqual([["jewel-configurator__choice-name", "Ideal"]]);
    });

    it("lays what is read of a choice over what says how wide it would like to be, which is not read", () => {
        render(<JewelConfigurator config={shopDiamond} />);
        const rooms = Array.from(document.querySelectorAll(".jewel-configurator__choice-room"));

        expect(rooms.length).toBeGreaterThan(10);
        for (const room of rooms) {
            expect(room.getAttribute("aria-hidden")).toBe("true");
            expect(room.nextElementSibling?.className).toBe("jewel-configurator__choice-text");
            expect(room.nextElementSibling?.textContent).toBe(room.textContent);
        }
        // a choice is named once: by its name, and its price
        expect(screen.getByRole("radio", {name: /^Oval\s*84,50 LEI$/})).toBe(choice("Shape", "oval"));
    });

    it("shares the room left on a line between its choices in proportion to how wide each would like to be", () => {
        // what a line would like: 6px a letter (5px in a price, which is smaller), and 9px on each side
        vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
            const letter = this.parentElement?.className === "jewel-configurator__choice-name" ? 6 : 5;
            const wide = this.className === "jewel-configurator__choice-room" ? (this.textContent as string).length * letter + 18 : 0;
            return new DOMRect(0, 0, wide, 0);
        });
        render(<JewelConfigurator config={shopDiamond} />);
        const shares = (name: string) => choices(name).map((radio) => button(name, radio.value).style.flexGrow);

        // the widest line of a choice is how wide the choice would like to be
        expect(shares("Shape")).toEqual(["53", "63"]); // "Pară" over "100 LEI", "Oval" over "84,50 LEI": the prices are wider
        expect(shares("Color")).toEqual(["48", "54"]); // "Brown", "VVS-SI"
        expect(shares("Diamond cut")).toEqual(["48"]);

        // and it is worked out again for the choices which come, and for a section which is brought back
        choose("Jewelry", JewelryType.RING);
        expect(shares("Metal")).toEqual(["66", "66", "66", "66"]); // "Gold 14k", "Gold 18k", "Gold 24k", "Platinum": as long as each other
        fireEvent.click(header("Metal"));
        fireEvent.click(header("Metal"));
        expect(shares("Metal")).toEqual(["66", "66", "66", "66"]);
    });

    it("shows a choice whole in a tooltip while the mouse is over it, when its button is too narrow for it", () => {
        render(<JewelConfigurator config={shopDiamond} />);
        squeeze("Shape", "oval");
        squeeze("Certificare GIA", "1");
        expect(tooltip()).toBeNull();

        fireEvent.pointerEnter(button("Shape", "oval"), {pointerType: "mouse"});
        expect(tooltip()?.textContent).toBe("Oval — 84,50 LEI");

        fireEvent.pointerLeave(button("Shape", "oval"), {pointerType: "mouse"});
        expect(tooltip()).toBeNull();

        fireEvent.pointerEnter(button("Certificare GIA", "1"), {pointerType: "mouse"});
        expect(tooltip()?.textContent).toBe("Fara certificare"); // free: there is no price to add

        // a choice which says it all has nothing to add
        fireEvent.pointerEnter(button("Shape", "pear"), {pointerType: "mouse"});
        expect(tooltip()).toBeNull();
        expect(button("Shape", "oval").hasAttribute("title")).toBe(false); // or the browser would add a tooltip of its own
    });

    it("says in the tooltip why a choice cannot be picked, when that is cut short too", () => {
        vi.spyOn(DiamondCompatibility, "getCompatibleSlotsByDiamondShape").mockReturnValue([JewelrySlot.SLOT_TENSION]);
        render(<JewelConfigurator config={diamond} />);
        squeeze("Jewelry", "earring");

        fireEvent.pointerEnter(button("Jewelry", "earring"), {pointerType: "mouse"});
        expect(tooltip()?.textContent).toBe("Earring — not for this shape");
    });

    it("shows the tooltip of a choice which is cut short while it has the focus", () => {
        render(<JewelConfigurator config={shopDiamond} />);
        squeeze("Shape", "oval");

        fireEvent.focus(choice("Shape", "oval"));
        expect(tooltip()?.textContent).toBe("Oval — 84,50 LEI");

        fireEvent.blur(choice("Shape", "oval"));
        expect(tooltip()).toBeNull();

        fireEvent.focus(choice("Shape", "pear")); // not cut short
        expect(tooltip()).toBeNull();
    });

    it("shows the tooltip of a choice which is cut short once it is touched, and for a moment after", () => {
        vi.useFakeTimers();
        try {
            const {container} = render(<JewelConfigurator config={shopDiamond} />);
            const canvas = container.querySelector(".jewel-configurator__viewport") as HTMLElement;
            const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
            const tap = (target: HTMLElement) => {
                fireEvent.pointerDown(target, {pointerType: "touch"});
                fireEvent.pointerUp(target, {pointerType: "touch"});
                fireEvent.pointerLeave(target, {pointerType: "touch"}); // a finger leaves when it is lifted
            };
            squeeze("Shape", "oval");
            squeeze("Size", "1");

            // there is no hover on a touch screen
            fireEvent.pointerEnter(button("Shape", "oval"), {pointerType: "touch"});
            expect(tooltip()).toBeNull();

            tap(button("Shape", "oval"));
            expect(tooltip()?.textContent).toBe("Oval — 84,50 LEI");
            wait(2000);
            expect(tooltip()).not.toBeNull();
            wait(1000);
            expect(tooltip()).toBeNull();

            // the next choice touched takes its place, cut short or not
            tap(button("Shape", "oval"));
            tap(button("Size", "1"));
            expect(tooltip()?.textContent).toBe("1 carat — ≈ 2.500 LEI");
            tap(button("Shape", "pear"));
            expect(tooltip()).toBeNull();

            // and so does a touch anywhere else
            tap(button("Shape", "oval"));
            tap(canvas);
            expect(tooltip()).toBeNull();

            // a mouse button going down on a choice is not a touch
            fireEvent.pointerDown(button("Shape", "oval"), {pointerType: "mouse"});
            expect(tooltip()).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });

    it("hangs the tooltip of a choice over the property panel, below the choice when there is no room above it", () => {
        const {container} = render(<JewelConfigurator config={shopDiamond} />);
        const place = (element: Element, left: number, top: number, width: number, height: number) =>
            vi.spyOn(element, "getBoundingClientRect").mockReturnValue(new DOMRect(left, top, width, height));
        // a 400 × 300 stage at (300, 50) on the page, the property panel to the left of it
        place(container.querySelector(".jewel-configurator__viewport") as Element, 300, 50, 400, 300);
        place(button("Shape", "oval"), 110, 150, 60, 40);
        place(button("Diamond cut", "ideal"), 110, 70, 180, 28);
        squeeze("Shape", "oval");
        squeeze("Diamond cut", "ideal");

        fireEvent.pointerEnter(button("Shape", "oval"), {pointerType: "mouse"});
        let shown = tooltip() as HTMLElement;
        expect([shown.style.top, shown.style.left, shown.style.right]).toEqual(["100px", "-190px", ""]);
        expect(shown.classList.contains("jewel-configurator__tooltip--below")).toBe(false);

        // 20px from the top of the configurator: the tooltip would not fit above
        fireEvent.pointerEnter(button("Diamond cut", "ideal"), {pointerType: "mouse"});
        shown = tooltip() as HTMLElement;
        expect([shown.style.top, shown.style.left, shown.style.right]).toEqual(["48px", "-190px", ""]);
        expect(shown.classList.contains("jewel-configurator__tooltip--below")).toBe(true);
    });

    it("draws an icon in front of the sections it knows, and keeps its place in front of the others", () => {
        render(<JewelConfigurator config={{...shopRing, otherNonRenderingAttributes: shopDiamond.otherNonRenderingAttributes}} />);
        const icon = (name: string) => header(name).firstElementChild as HTMLElement;
        const drawn = (name: string) => icon(name).querySelector("svg")?.getAttribute("data-icon") ?? null;

        expect(titles().map((name) => [name, drawn(name)])).toEqual([
            ["Jewelry", "jewelry"],
            ["Setting", "setting"],
            ["Metal", "metal"],
            ["Diamond cut", "cut"],
            ["Size", "size"],
            ["Shape", "shape"],
            ["Color", "color"],
            ["Certificare GIA", null],
            ["Engraving", null],
        ]);
        for (const name of titles()) {
            // the same slot in front of every title, drawn in or not: the titles line up
            expect(icon(name).className).toBe("jewel-configurator__section-icon");
            expect(icon(name).getAttribute("aria-hidden")).toBe("true");
            expect(icon(name).nextElementSibling?.textContent).toBe(name);
        }
        expect(icon("Engraving").childElementCount).toBe(0);
    });

    it("draws the metal as a square of gold and the colour as a ball of gold, each with a gradient of its own", () => {
        render(
            <>
                <JewelConfigurator config={shopRing} />
                <JewelConfigurator config={shopRing} />
            </>,
        );
        const icons = (name: string) => Array.from(document.querySelectorAll(`svg[data-icon="${name}"]`));
        const gradients = Array.from(document.querySelectorAll("linearGradient, radialGradient"));

        for (const [name, shape, gradient] of [["metal", "rect", "linearGradient"], ["color", "circle", "radialGradient"]]) {
            expect(icons(name)).toHaveLength(2);
            for (const drawing of icons(name)) {
                const paint = drawing.querySelector(gradient) as Element;
                expect(drawing.querySelector(shape)?.getAttribute("fill")).toBe(`url(#${paint.id})`);
                expect(paint.querySelector("stop:nth-child(2)")?.getAttribute("stop-color")).toBe("#f2c063"); // gold
            }
        }
        // no two drawings share a gradient, on a page with several configurators either
        expect(gradients).toHaveLength(4);
        expect(new Set(gradients.map((gradient) => gradient.id)).size).toBe(4);
    });

    it("folds a section away and brings it back from its title, which says which way it is", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={shopDiamond} onConfigurationChange={onConfigurationChange} />);
        const folded = (name: string) => header(name).parentElement?.classList.contains("jewel-configurator__section--collapsed");
        choose("Shape", "oval");

        expect(header("Shape").getAttribute("aria-expanded")).toBe("true");
        expect(header("Shape").querySelector("svg.jewel-configurator__chevron")).toBeTruthy();
        expect(folded("Shape")).toBe(false);
        expect(header("Shape").querySelector(".jewel-configurator__section-value")).toBeNull();

        fireEvent.click(header("Shape"));

        expect(header("Shape").getAttribute("aria-expanded")).toBe("false");
        expect(folded("Shape")).toBe(true);
        expect(section("Shape")).toBeNull();
        // what is picked stays in sight, and the rule stays under the title
        expect(header("Shape").querySelector(".jewel-configurator__section-value")?.textContent).toBe("Oval");
        expect(header("Shape").nextElementSibling?.tagName).toBe("HR");
        // the other sections are left alone
        expect(folded("Size")).toBe(false);
        expect(section("Size")).toBeTruthy();

        fireEvent.click(header("Certificare GIA"));
        expect(section("Certificare GIA")).toBeNull();
        expect(header("Certificare GIA").querySelector(".jewel-configurator__section-value")?.textContent).toBe("Cu certificare");

        // a section stays folded while the options are hidden
        fireEvent.click(screen.getByRole("button", {name: "Hide options"}));
        fireEvent.click(screen.getByRole("button", {name: "Options"}));
        expect(folded("Shape")).toBe(true);

        fireEvent.click(header("Shape"));

        expect(header("Shape").getAttribute("aria-expanded")).toBe("true");
        expect(picked("Shape")).toEqual(["oval"]);
        expect(folded("Certificare GIA")).toBe(true);
        expect(onConfigurationChange).toHaveBeenCalledTimes(2); // folding is not configuring
    });

    it("paints the backdrop of the scene behind the property panel too", () => {
        const {container} = render(<JewelConfigurator config={diamond} backgroundColor="#002243" />);
        const root = container.querySelector(".jewel-configurator") as HTMLElement;
        expect(root.style.backgroundColor).toBe("rgb(0, 34, 67)");

        fireEvent.click(backdrop("White"));
        expect(root.style.backgroundColor).toBe("rgb(255, 255, 255)");
    });

    describe("the width of the property panel", () => {
        /** What the page would lay out: how wide the panel would like to be, and how it was asked. */
        const layout = {wanted: 240, asked: [] as string[], arrays: [] as string[][]};
        const panel = () => document.querySelector(".jewel-configurator__panel") as HTMLElement;
        /** The arrays of choices the panel holds only to be measured with: what each of their choices says. */
        const sized = () => Array.from(document.querySelectorAll(".jewel-configurator__sizer > .jewel-configurator__choices"))
            .map((array) => Array.from(array.children)
                .map((cell) => Array.from(cell.querySelectorAll(".jewel-configurator__choice-text")).map((line) => line.textContent).join(" — ")));

        beforeEach(() => {
            layout.wanted = 240;
            layout.asked = [];
            layout.arrays = [];
            vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
                if (this.className !== "jewel-configurator__panel") {
                    return new DOMRect();
                }
                layout.asked.push(`${this.style.width} / ${this.style.maxWidth}`);
                layout.arrays = sized();
                return new DOMRect(0, 0, layout.wanted, 400);
            });
        });

        it("is what the panel holds would like, worked out once: it does not move with what is picked", () => {
            render(<JewelConfigurator config={shopDiamond} />);

            // asked without the limits it has in the page: the stylesheet keeps it to half of the configurator
            expect(layout.asked).toEqual(["max-content / none"]);
            expect(panel().style.width).toBe("240px");
            expect(panel().style.maxWidth).toBe("");

            layout.wanted = 410; // what it holds changes: more sections, other choices
            choose("Shape", "oval");
            choose("Jewelry", JewelryType.RING);
            choose("Metal", MetalTypes.METAL_PLATINUM);
            choose("Certificare GIA", "1");
            fireEvent.click(header("Size"));
            fireEvent.click(backdrop("White"));

            expect(panel().style.width).toBe("240px");
            expect(layout.asked).toHaveLength(1);
        });

        it("is worked out with every array of choices a diamond may come to show, each as full as it gets", () => {
            render(<JewelConfigurator config={shopDiamond} />);

            const named = (slots: JewelrySlot[]) => slots.map((slot) => slot.charAt(0).toUpperCase() + slot.slice(1).replace(/-/g, " "));
            // the settings of every shape on sale on every jewelry, the same ones once
            const settings = [
                ConfigurationResolver.getCompatibleSlots(DiamondShapes.SHAPE_PEAR, JewelryType.EARRING),
                ConfigurationResolver.getCompatibleSlots(DiamondShapes.SHAPE_PEAR, JewelryType.RING),
                ConfigurationResolver.getCompatibleSlots(DiamondShapes.SHAPE_OVAL, JewelryType.EARRING),
                ConfigurationResolver.getCompatibleSlots(DiamondShapes.SHAPE_OVAL, JewelryType.RING),
            ].map(named).filter((slots, index, all) => all.findIndex((other) => other.join() === slots.join()) === index);
            expect(settings.length).toBeGreaterThan(1);
            expect(settings[0]).toEqual(["6 prong", "Bezel", "Halo", "V prong tips"]);

            expect(layout.arrays).toEqual([
                ["Ideal"],
                ["1 carat — ≈ 2.500 LEI", "2 carats — On demand"],
                ["Pară — 100 LEI", "Oval — 84,50 LEI"],
                ["Brown", "VVS-SI"],
                // no jewelry is picked yet: its settings and its metals are not shown, and are counted in
                ["Diamond only", "Earring — not for this shape", "Ring — not for this shape"],
                ...settings,
                ["Gold 14k", "Gold 18k", "Gold 24k", "Platinum"],
                ["Cu certificare — 324,54 LEI", "Fara certificare"],
                ["None"],
            ]);

            // they are only there to be measured with: not read, and gone once the width is known
            expect(sized()).toEqual([]);
            expect(document.querySelector(".jewel-configurator__sizer")).toBeNull();
        });

        it("is worked out with the diamonds that fit each jewelry of a jewelry product", () => {
            // princess cuts are tension set, which only a ring can do; hearts go on anything
            vi.spyOn(DiamondCompatibility, "getCompatibleSlotsByDiamondShape").mockImplementation((shape) => {
                switch (shape) {
                    case DiamondShapes.SHAPE_PRINCESS:
                        return [JewelrySlot.SLOT_TENSION];
                    case DiamondShapes.SHAPE_HEART:
                        return [JewelrySlot.SLOT_FLUSH];
                    default:
                        return [];
                }
            });
            render(<JewelConfigurator config={{...jewelry, jewelry: {jewelryMetalType: shopRing.jewelry.jewelryMetalType}} as ProductConfigurationChoices<string>} />);

            expect(layout.arrays).toEqual([
                ["Ideal"],
                Object.values(DiamondCarats).map((carats) => `${carats} ct`),
                ["Heart"], // on an earring
                ["Heart", "Princess"], // on a ring
                expect.arrayContaining(["Colorless", "Black"]),
                ["Earring", "Ring"], // always a jewelry, and every one of them can be picked
                [], // most shapes go on nothing here
                ["Flush"],
                ["Tension"],
                ["Platinum 950 — 2.400 LEI", "Gold 18k — 1.800 LEI"],
            ]);
        });

        it("is worked out with the bare diamond of a jewelry no diamond fits", () => {
            vi.spyOn(DiamondCompatibility, "getCompatibleSlotsByDiamondShape").mockReturnValue([]);
            render(<JewelConfigurator config={jewelry} />);

            expect(layout.arrays[2]).toHaveLength(Object.values(DiamondShapes).length);
            expect(layout.arrays[4]).toEqual(["Diamond only"]);
            expect(layout.arrays).toHaveLength(6); // no setting to show, ever
        });

        it("holds the arrays to measure with until the width is known, unread", () => {
            layout.wanted = 0;
            render(<JewelConfigurator config={shopDiamond} />);
            const sizer = document.querySelector(".jewel-configurator__sizer") as HTMLElement;

            expect(sizer.getAttribute("aria-hidden")).toBe("true");
            expect(sizer.parentElement).toBe(panel());
            expect(sizer.querySelector("input")).toBeNull();
            expect(screen.getAllByRole("radiogroup").some((group) => sizer.contains(group))).toBe(false);
        });

        it("rounds the width up, so that nothing is cut short for a fraction of a pixel", () => {
            layout.wanted = 231.48;
            render(<JewelConfigurator config={shopDiamond} />);
            expect(panel().style.width).toBe("232px");
        });

        it("is kept while the options are hidden, and by the other props of the configurator", () => {
            const {rerender} = render(<JewelConfigurator config={shopDiamond} />);
            layout.wanted = 410;

            fireEvent.click(screen.getByRole("button", {name: "Hide options"}));
            fireEvent.click(screen.getByRole("button", {name: "Options"}));
            expect(panel().style.width).toBe("240px");

            rerender(<JewelConfigurator config={structuredClone(shopDiamond)} backgroundColor="#000" calculatePrice onConfigurationChange={vi.fn()} />);
            expect(panel().style.width).toBe("240px");
            expect(layout.asked).toHaveLength(1);
        });

        it("is worked out again when the product changes", () => {
            const {rerender} = render(<JewelConfigurator config={shopDiamond} />);
            layout.wanted = 180;

            rerender(<JewelConfigurator config={shopRing} />);

            // the width it had is not in the way of what it would like now
            expect(layout.asked).toEqual(["max-content / none", "max-content / none"]);
            expect(panel().style.width).toBe("180px");
            // with what the new product may come to show
            expect(layout.arrays).toContainEqual(["Platinum 950 — 2.400 EUR", "Gold 18k — 1.800 EUR"]);
            expect(layout.arrays).not.toContainEqual(["Pară — 100 LEI", "Oval — 84,50 LEI"]);
            expect(sized()).toEqual([]);
        });

        it("is worked out when the options are shown again, for a product which changed while they were hidden", () => {
            const {rerender} = render(<JewelConfigurator config={shopDiamond} />);
            layout.wanted = 180;
            fireEvent.click(screen.getByRole("button", {name: "Hide options"}));
            rerender(<JewelConfigurator config={shopRing} />);
            expect(layout.asked).toHaveLength(1);

            fireEvent.click(screen.getByRole("button", {name: "Options"}));
            expect(panel().style.width).toBe("180px");
        });

        it("waits for the page to show the configurator, and is worked out then", () => {
            layout.wanted = 0; // in a part of the page which is not shown: nothing is laid out
            render(<JewelConfigurator config={shopDiamond} />);
            expect(panel().style.width).toBe("");

            choose("Shape", "oval");
            expect(panel().style.width).toBe("");

            // the page shows it: the configurator gets a size
            layout.wanted = 240;
            const observer = world.observers[0] as FakeResizeObserver;
            act(() => observer.callback());
            expect(panel().style.width).toBe("240px");
            expect(lastScene().resize).toHaveBeenCalledTimes(1);

            // and that was the once: the configurator resizing is not the product changing
            layout.wanted = 410;
            const asked = layout.asked.length;
            act(() => observer.callback());
            expect(panel().style.width).toBe("240px");
            expect(layout.asked).toHaveLength(asked);
        });
    });

    it("has rotate and zoom buttons", () => {
        render(<JewelConfigurator config={diamond} />);
        fireEvent.click(screen.getByRole("button", {name: "Rotate left"}));
        fireEvent.click(screen.getByRole("button", {name: "Rotate right"}));
        fireEvent.click(screen.getByRole("button", {name: "Zoom in"}));
        fireEvent.click(screen.getByRole("button", {name: "Zoom out"}));

        expect(lastScene().rotateBy.mock.calls).toEqual([[-Math.PI / 8], [Math.PI / 8]]);
        const [[zoomIn], [zoomOut]] = lastScene().zoomBy.mock.calls;
        expect(zoomIn).toBeLessThan(1);
        expect(zoomOut).toBeCloseTo(1 / zoomIn);
    });

    it("has a checkbox that switches the 360° rotation off and on", () => {
        render(<JewelConfigurator config={diamond} />);
        const checkbox = screen.getByRole("checkbox", {name: "360° rotation"}) as HTMLInputElement;
        expect(checkbox.checked).toBe(true);

        fireEvent.click(checkbox);
        expect(lastScene().setAutoRotate).toHaveBeenLastCalledWith(false);
        fireEvent.click(checkbox);
        expect(lastScene().setAutoRotate).toHaveBeenLastCalledWith(true);
    });

    it("lights the jewel from the top left, and lets the user move the light to any corner", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={diamond} onConfigurationChange={onConfigurationChange} />);
        const corners = within(screen.getByRole("radiogroup", {name: "Light position"})).getAllByRole("radio");

        // laid out as a 2 × 2 grid: the place of a button is the place of the light
        expect(corners.map((corner) => corner.getAttribute("aria-label"))).toEqual([
            "Light from the top left",
            "Light from the top right",
            "Light from the bottom left",
            "Light from the bottom right",
        ]);
        expect(light("top left").checked).toBe(true);
        expect(lastScene().setLightPosition.mock.calls).toEqual([[LightPosition.TOP_LEFT]]);

        fireEvent.click(light("bottom right"));
        expect(light("bottom right").checked).toBe(true);
        expect(light("top left").checked).toBe(false);
        expect(lastScene().setLightPosition).toHaveBeenLastCalledWith(LightPosition.BOTTOM_RIGHT);

        fireEvent.click(light("top right"));
        expect(lastScene().setLightPosition).toHaveBeenLastCalledWith(LightPosition.TOP_RIGHT);
        fireEvent.click(light("bottom left"));
        expect(lastScene().setLightPosition).toHaveBeenLastCalledWith(LightPosition.BOTTOM_LEFT);

        // the light is a viewing preference, not part of the configuration
        expect(onConfigurationChange).toHaveBeenCalledTimes(1);
        expect(lastScene().setConfiguration).toHaveBeenCalledTimes(1);
    });

    it("draws each light as a lamp in its corner, turned to the middle of the four", () => {
        render(<JewelConfigurator config={diamond} />);
        const lamp = (name: string) => light(name).nextElementSibling as SVGElement;
        const turned = (name: string) => lamp(name).firstElementChild?.getAttribute("transform") ?? null;

        expect(["top left", "top right", "bottom left", "bottom right"].map((name) => [lamp(name).getAttribute("data-lamp"), turned(name)])).toEqual([
            [LightPosition.TOP_LEFT, null], // the lamp as it is drawn
            [LightPosition.TOP_RIGHT, "translate(16 0) scale(-1 1)"], // turned over, left to right
            [LightPosition.BOTTOM_LEFT, "translate(0 16) scale(1 -1)"], // top to bottom
            [LightPosition.BOTTOM_RIGHT, "translate(16 16) scale(-1 -1)"], // both
        ]);
        for (const name of ["top left", "top right", "bottom left", "bottom right"]) {
            // the radio button says what it is: the drawing is for the eyes only
            expect(lamp(name).getAttribute("aria-hidden")).toBe("true");
            expect(lamp(name).getAttribute("viewBox")).toBe("0 0 16 16");
            expect(lamp(name).querySelector(".jewel-configurator__lamp-shade")).not.toBeNull();
            expect(lamp(name).querySelector(".jewel-configurator__lamp-rays")).not.toBeNull();
            expect(light(name).parentElement?.className).toBe("jewel-configurator__lamp");
        }
    });

    it("draws its two checkboxes as what they switch: the rotation and the ambient light", () => {
        render(<JewelConfigurator config={diamond} />);

        for (const [name, drawn] of [["360° rotation", "rotation"], ["Ambient light", "ambient-light"]]) {
            const checkbox = screen.getByRole("checkbox", {name});
            const icon = checkbox.nextElementSibling as SVGElement;
            // the checkbox and what it says are still there: the drawing is for the eyes only
            expect(checkbox.parentElement?.className).toBe("jewel-configurator__check");
            expect(checkbox.parentElement?.textContent).toBe(name);
            expect(icon.getAttribute("data-switch")).toBe(drawn);
            expect(icon.getAttribute("aria-hidden")).toBe("true");
            expect(icon.getAttribute("viewBox")).toBe("0 0 16 16");
            // what is there on or off, and what only shows while it is on
            expect(icon.querySelector(".jewel-configurator__switch-body")).not.toBeNull();
            expect(icon.querySelector(".jewel-configurator__switch-lines")).not.toBeNull();
            expect(icon.querySelector(".jewel-configurator__switch-rays")).not.toBeNull();
        }
    });

    it("has a checkbox that switches the ambient light on and off", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={diamond} onConfigurationChange={onConfigurationChange} />);
        const checkbox = screen.getByRole("checkbox", {name: "Ambient light"}) as HTMLInputElement;
        expect(checkbox.checked).toBe(false); // dark by default: the light source does the work
        expect(lastScene().setAmbientLight.mock.calls).toEqual([[false]]);

        fireEvent.click(checkbox);
        expect(lastScene().setAmbientLight).toHaveBeenLastCalledWith(true);
        fireEvent.click(checkbox);
        expect(lastScene().setAmbientLight).toHaveBeenLastCalledWith(false);

        expect(onConfigurationChange).toHaveBeenCalledTimes(1); // not part of the configuration either
    });

    it("groups the controls in ribbons: camera, light and color", () => {
        render(<JewelConfigurator config={diamond} />);
        const controls = document.querySelector(".jewel-configurator__controls") as HTMLElement;
        const ribbons = within(controls).getAllByRole("group");
        const inside = (ribbon: HTMLElement) => Array.from(ribbon.querySelectorAll("button, input"))
            .map((control) => control.getAttribute("aria-label") ?? control.parentElement?.textContent);

        expect(Array.from(controls.querySelectorAll(".jewel-configurator__ribbon-title")).map((title) => title.textContent))
            .toEqual(["Camera", "Light", "Color"]);
        expect(ribbons.map((ribbon) => ribbon.getAttribute("aria-label"))).toEqual(["Camera", "Light", "Background color"]);
        expect(inside(ribbons[0])).toEqual(["Rotate left", "Rotate right", "Zoom out", "Zoom in", "360° rotation"]);
        expect(inside(ribbons[1])).toEqual([
            "Light from the top left",
            "Light from the top right",
            "Light from the bottom left",
            "Light from the bottom right",
            "Ambient light",
        ]);
        expect(inside(ribbons[2])).toEqual(["Default background", "Black background", "Gray background", "White background"]);
        // nothing is left outside a ribbon
        expect(Array.from(controls.children)).toEqual(ribbons);
    });

    it("shows the control bar while the configurator is touched, and for a moment after", () => {
        vi.useFakeTimers();
        try {
            const {container} = render(<JewelConfigurator config={diamond} />);
            const root = container.querySelector(".jewel-configurator") as HTMLElement;
            const canvas = container.querySelector(".jewel-configurator__viewport") as HTMLElement;
            const shown = () => root.classList.contains("jewel-configurator--controls-open");
            const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
            expect(shown()).toBe(false);

            fireEvent.pointerDown(canvas, {pointerType: "touch"});
            expect(shown()).toBe(true);
            wait(60_000); // a finger resting on the model keeps the bar there
            expect(shown()).toBe(true);

            fireEvent.pointerUp(canvas, {pointerType: "touch"});
            wait(2000);
            expect(shown()).toBe(true);

            // using a control counts as touching the configurator: the countdown starts again
            const zoom = screen.getByRole("button", {name: "Zoom in"});
            fireEvent.pointerDown(zoom, {pointerType: "touch"});
            fireEvent.pointerUp(zoom, {pointerType: "touch"});
            wait(2000);
            expect(shown()).toBe(true);
            wait(1000);
            expect(shown()).toBe(false);

            // an interrupted touch (the browser took over the gesture) ends the same way
            fireEvent.pointerDown(canvas, {pointerType: "pen"});
            fireEvent.pointerCancel(canvas, {pointerType: "pen"});
            expect(shown()).toBe(true);
            wait(3000);
            expect(shown()).toBe(false);
        } finally {
            vi.useRealTimers();
        }
    });

    it("shows the control bar while a mouse is over the configurator", () => {
        const {container} = render(<JewelConfigurator config={diamond} />);
        const root = container.querySelector(".jewel-configurator") as HTMLElement;
        const shown = () => root.classList.contains("jewel-configurator--controls-open");
        expect(shown()).toBe(false);

        fireEvent.pointerEnter(root, {pointerType: "mouse"});
        expect(shown()).toBe(true);
        fireEvent.pointerLeave(root, {pointerType: "mouse"});
        expect(shown()).toBe(false);

        // a finger does not hover: the bar waits for it to touch the configurator
        fireEvent.pointerEnter(root, {pointerType: "touch"});
        expect(shown()).toBe(false);
    });

    it("shows the control bar while the keyboard is on one of its controls", () => {
        const {container} = render(<JewelConfigurator config={diamond} />);
        const root = container.querySelector(".jewel-configurator") as HTMLElement;
        const shown = () => root.classList.contains("jewel-configurator--controls-open");
        const zoom = screen.getByRole("button", {name: "Zoom in"});
        const matches = vi.spyOn(zoom, "matches");

        // what a mouse or a finger pressed has the focus too: that does not keep the bar there
        matches.mockReturnValue(false);
        act(() => zoom.focus());
        expect(matches).toHaveBeenLastCalledWith(":focus-visible");
        expect(shown()).toBe(false);
        act(() => zoom.blur());

        matches.mockReturnValue(true);
        act(() => zoom.focus());
        expect(shown()).toBe(true);
        act(() => zoom.blur());
        expect(shown()).toBe(false);
    });

    it("moves the jewel out from under the control bar while the bar is open", () => {
        const {container, rerender} = render(<JewelConfigurator config={diamond} assetsStaticFolderPrefix="/a" />);
        const root = container.querySelector(".jewel-configurator") as HTMLElement;
        const place = (element: Element, top: number, height: number) =>
            vi.spyOn(element, "getBoundingClientRect").mockReturnValue(new DOMRect(0, top, 400, height));
        // a stage from 50 to 350 down the page, and a bar over its last 100 pixels but 8
        place(container.querySelector(".jewel-configurator__viewport") as Element, 50, 300);
        const bar = place(container.querySelector(".jewel-configurator__controls") as Element, 250, 92);
        // closed, the bar covers nothing
        expect(lastScene().setBottomInset.mock.calls).toEqual([[0]]);

        // the scene is told how much of its bottom the bar covers, from the top of the bar down
        fireEvent.pointerEnter(root, {pointerType: "mouse"});
        expect(lastScene().setBottomInset).toHaveBeenLastCalledWith(100);

        // a stage that changes size may have a bar on more lines
        bar.mockReturnValue(new DOMRect(0, 200, 400, 142));
        (world.observers[0] as FakeResizeObserver).callback();
        expect(lastScene().setBottomInset).toHaveBeenLastCalledWith(150);

        // a scene which is built again is told too
        rerender(<JewelConfigurator config={diamond} assetsStaticFolderPrefix="/b" />);
        expect(scenes()).toHaveLength(2);
        expect(lastScene().setBottomInset.mock.calls).toEqual([[150]]);

        fireEvent.pointerLeave(root, {pointerType: "mouse"});
        expect(lastScene().setBottomInset).toHaveBeenLastCalledWith(0);

        // a finger opens the bar too
        fireEvent.pointerDown(root, {pointerType: "touch"});
        expect(lastScene().setBottomInset).toHaveBeenLastCalledWith(150);
    });

    it("leaves the control bar to hovering when a mouse is used", () => {
        const {container} = render(<JewelConfigurator config={diamond} />);
        const root = container.querySelector(".jewel-configurator") as HTMLElement;

        fireEvent.pointerDown(root, {pointerType: "mouse"});
        fireEvent.pointerUp(root, {pointerType: "mouse"});

        expect(root.classList.contains("jewel-configurator--controls-open")).toBe(false);
    });

    it("stops waiting to hide the control bar when it is removed from the page", () => {
        vi.useFakeTimers();
        try {
            const {container, unmount} = render(<JewelConfigurator config={diamond} />);
            const root = container.querySelector(".jewel-configurator") as HTMLElement;
            fireEvent.pointerDown(root, {pointerType: "touch"});
            fireEvent.pointerUp(root, {pointerType: "touch"});
            expect(vi.getTimerCount()).toBe(1);

            unmount();

            expect(vi.getTimerCount()).toBe(0);
        } finally {
            vi.useRealTimers();
        }
    });

    it.each([
        ["Rotate left", "Rotate Left"],
        ["Rotate right", "Rotate Right"],
        ["Zoom out", "Zoom Out"],
        ["Zoom in", "Zoom In"],
        ["Light from the top left", "Top Left Light"],
        ["Light from the top right", "Top Right Light"],
        ["Light from the bottom left", "Bottom Left Light"],
        ["Light from the bottom right", "Bottom Right Light"],
        ["Default background", "Default Background"],
        ["Black background", "Black Background"],
        ["Gray background", "Gray Background"],
        ["White background", "White Background"],
    ])("names the icon-only control \"%s\" in a tooltip while the mouse is over it", (name, text) => {
        render(<JewelConfigurator config={diamond} />);
        const control = screen.getByLabelText(name);
        expect(control.textContent?.trim().length).toBeLessThan(2); // an icon at most
        expect(control.hasAttribute("title")).toBe(false); // or the browser would add a tooltip of its own
        expect(screen.queryByRole("tooltip")).toBeNull();

        fireEvent.pointerEnter(control, {pointerType: "mouse"});
        expect(screen.getByRole("tooltip").textContent).toBe(text);

        fireEvent.pointerLeave(control, {pointerType: "mouse"});
        expect(screen.queryByRole("tooltip")).toBeNull();
    });

    it("has no tooltip for the controls that say what they are, or for fingers", () => {
        render(<JewelConfigurator config={diamond} />);

        fireEvent.pointerEnter(screen.getByRole("checkbox", {name: "360° rotation"}), {pointerType: "mouse"});
        fireEvent.pointerEnter(screen.getByRole("checkbox", {name: "Ambient light"}), {pointerType: "mouse"});
        expect(screen.queryByRole("tooltip")).toBeNull();

        fireEvent.pointerEnter(screen.getByRole("button", {name: "Zoom in"}), {pointerType: "touch"});
        expect(screen.queryByRole("tooltip")).toBeNull();
    });

    it("hangs the tooltip above its control, growing towards the middle so it stays inside", () => {
        const {container} = render(<JewelConfigurator config={diamond} />);
        const place = (element: Element, left: number, top: number, width: number, height: number) =>
            vi.spyOn(element, "getBoundingClientRect").mockReturnValue(new DOMRect(left, top, width, height));
        // a 400 × 300 stage at (100, 50) on the page
        place(container.querySelector(".jewel-configurator__viewport") as Element, 100, 50, 400, 300);
        const onTheLeft = screen.getByRole("button", {name: "Rotate left"});
        const onTheRight = screen.getByLabelText("White background");
        place(onTheLeft, 130, 310, 28, 28);
        place(onTheRight, 460, 315, 18, 18);

        fireEvent.pointerEnter(onTheLeft, {pointerType: "mouse"});
        let tooltip = screen.getByRole("tooltip");
        expect([tooltip.style.top, tooltip.style.left, tooltip.style.right]).toEqual(["260px", "30px", ""]);

        fireEvent.pointerLeave(onTheLeft, {pointerType: "mouse"});
        fireEvent.pointerEnter(onTheRight, {pointerType: "mouse"});
        tooltip = screen.getByRole("tooltip");
        expect([tooltip.style.top, tooltip.style.left, tooltip.style.right]).toEqual(["265px", "", "22px"]);
    });

    it("can hide the options to leave the whole area to the model", () => {
        render(<JewelConfigurator config={diamond} />);
        fireEvent.click(screen.getByRole("button", {name: "Hide options"}));
        expect(section("Shape")).toBeNull();
        expect(titles()).toEqual([]);

        fireEvent.click(screen.getByRole("button", {name: "Options"}));
        expect(section("Shape")).toBeTruthy();
    });

    it("tells the user when assets are loading or failed to load", () => {
        render(<JewelConfigurator config={diamond} />);
        expect(screen.queryByRole("status")).toBeNull();

        act(() => lastScene().options.onLoadingChange(true));
        expect(screen.getByRole("status").textContent).toBe("Loading…");

        act(() => {
            lastScene().options.onLoadingChange(false);
            lastScene().options.onError(new Error("Could not load /assets/x.json (HTTP 404)"));
        });
        expect(screen.queryByRole("status")).toBeNull();
        expect(screen.getByRole("alert").textContent).toBe("Could not load /assets/x.json (HTTP 404)");

        act(() => lastScene().options.onLoadingChange(true)); // the next attempt clears the error
        expect(screen.queryByRole("alert")).toBeNull();
        expect(screen.getByRole("status")).toBeTruthy();
    });

    it("still configures when the browser has no WebGL", () => {
        world.webgl = false;
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={diamond} onConfigurationChange={onConfigurationChange} />);

        expect(screen.getByRole("alert").textContent).toBe("3D preview is not available: WebGL is not supported");
        fireEvent.click(screen.getByRole("button", {name: "Rotate left"}));
        fireEvent.click(screen.getByRole("button", {name: "Rotate right"}));
        fireEvent.click(screen.getByRole("button", {name: "Zoom in"}));
        fireEvent.click(screen.getByRole("button", {name: "Zoom out"}));
        choose("Shape", "oval");
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            diamond: expect.objectContaining({shape: DiamondShapes.SHAPE_OVAL}),
        }));
        expect(world.observers).toHaveLength(0);
    });

    it("resizes the scene with its parent and tears it down on unmount", () => {
        const {unmount} = render(<JewelConfigurator config={diamond} />);
        const observer = world.observers[0] as FakeResizeObserver;
        expect(observer.observe).toHaveBeenCalledWith(lastScene().container);

        observer.callback();
        expect(lastScene().resize).toHaveBeenCalledTimes(1);

        unmount();
        expect(observer.disconnect).toHaveBeenCalledTimes(1);
        expect(lastScene().dispose).toHaveBeenCalledTimes(1);
    });

    it("rebuilds the scene when the assets move, and recolours it in place", () => {
        const onConfigurationChange = vi.fn();
        const {rerender} = render(<JewelConfigurator config={diamond} assetsStaticFolderPrefix="/a" onConfigurationChange={onConfigurationChange} />);
        const first = lastScene();

        rerender(<JewelConfigurator config={diamond} assetsStaticFolderPrefix="/a" backgroundColor="#000000" onConfigurationChange={onConfigurationChange} />);
        expect(scenes()).toHaveLength(1);
        expect(first.setBackgroundColor).toHaveBeenLastCalledWith("#000000");

        rerender(<JewelConfigurator config={diamond} assetsStaticFolderPrefix="/b" backgroundColor="#000000" onConfigurationChange={onConfigurationChange} />);
        expect(first.dispose).toHaveBeenCalledTimes(1);
        expect(scenes()).toHaveLength(2);
        expect(lastScene().options.assetsStaticFolderPrefix).toBe("/b");
        expect(lastScene().setConfiguration).toHaveBeenCalledTimes(1);
        expect(onConfigurationChange).toHaveBeenCalledTimes(1); // the configuration itself did not change
    });

    it("keeps the lights the way the user set them when the scene is rebuilt", () => {
        const {rerender} = render(<JewelConfigurator config={diamond} assetsStaticFolderPrefix="/a" />);
        fireEvent.click(light("bottom left"));
        fireEvent.click(screen.getByRole("checkbox", {name: "Ambient light"}));

        rerender(<JewelConfigurator config={diamond} assetsStaticFolderPrefix="/b" />);

        expect(scenes()).toHaveLength(2);
        expect(lastScene().setLightPosition.mock.calls).toEqual([[LightPosition.BOTTOM_LEFT]]);
        expect(lastScene().setAmbientLight.mock.calls).toEqual([[true]]);
    });

    it.each(["#002243", "#0AF", "#fFa07A"])("takes the background colour as a CSS hex colour: %s", (color) => {
        render(<JewelConfigurator config={diamond} backgroundColor={color} />);
        expect(lastScene().options.backgroundColor).toBe(color);
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith(color);
    });

    it.each(["navy", "rgb(0, 34, 67)", "002243", "#0022", "#00224g", ""])("keeps its bottle green background when given %j, which is not a hex colour", (color) => {
        render(<JewelConfigurator config={diamond} backgroundColor={color} />);
        expect(lastScene().options.backgroundColor).toBe("#006a4e");
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith("#006a4e");
    });

    it("shows the backgrounds the jewel can be previewed on as squares of that colour, the host's one selected", () => {
        render(<JewelConfigurator config={diamond} backgroundColor="#002243" />);
        const squares = within(screen.getByRole("radiogroup", {name: "Background"})).getAllByRole("radio") as HTMLInputElement[];

        expect(squares.map((square) => [square.getAttribute("aria-label"), square.style.backgroundColor, square.checked])).toEqual([
            ["Default background", "rgb(0, 34, 67)", true],
            ["Black background", "rgb(0, 0, 0)", false],
            ["Gray background", "rgb(128, 128, 128)", false],
            ["White background", "rgb(255, 255, 255)", false],
        ]);
    });

    it("offers its own bottle green as the default background when the host gives none", () => {
        render(<JewelConfigurator config={diamond} />);
        expect(backdrop("Default").style.backgroundColor).toBe("rgb(0, 106, 78)");
        expect(backdrop("Default").checked).toBe(true);

        fireEvent.click(backdrop("Black"));
        fireEvent.click(backdrop("Default"));
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith("#006a4e");
    });

    it("lets the user pick one background at a time, and go back to the host's", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={diamond} backgroundColor="#002243" onConfigurationChange={onConfigurationChange} />);

        fireEvent.click(backdrop("White"));
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith("#ffffff");
        expect(backdrop("White").checked).toBe(true);
        expect(backdrop("Default").checked).toBe(false);

        fireEvent.click(backdrop("Gray"));
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith("#808080");
        expect(backdrop("White").checked).toBe(false);

        fireEvent.click(backdrop("Black"));
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith("#000000");

        fireEvent.click(backdrop("Default"));
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith("#002243");
        expect(backdrop("Default").checked).toBe(true);

        expect(onConfigurationChange).toHaveBeenCalledTimes(1); // a preview aid, not part of the configuration
    });

    it.each([
        ["#000000", "Black"],
        ["#808080", "Gray"],
        ["#ffffff", "White"],
        ["#FFF", "White"],
        ["#000", "Black"],
    ])("has no square for the host's background %s, which is one of the fixed ones: %s is selected", (color, name) => {
        render(<JewelConfigurator config={diamond} backgroundColor={color} />);
        const squares = within(screen.getByRole("radiogroup", {name: "Background"})).getAllByRole("radio") as HTMLInputElement[];

        expect(squares.map((square) => square.getAttribute("aria-label"))).toEqual(["Black background", "Gray background", "White background"]);
        expect(squares.filter((square) => square.checked)).toEqual([backdrop(name)]);
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith(color);
    });

    it("still lets the user switch between the fixed backgrounds when the host's is one of them", () => {
        render(<JewelConfigurator config={diamond} backgroundColor="#000" />);

        fireEvent.click(backdrop("White"));
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith("#ffffff");
        expect(backdrop("White").checked).toBe(true);
        expect(backdrop("Black").checked).toBe(false);

        fireEvent.click(backdrop("Black"));
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith("#000000");
        expect(backdrop("Black").checked).toBe(true);
    });

    it("brings the default square back when the host's background stops being one of the fixed ones", () => {
        const {rerender} = render(<JewelConfigurator config={diamond} backgroundColor="#808080" />);
        expect(screen.queryByRole("radio", {name: "Default background"})).toBeNull();

        rerender(<JewelConfigurator config={diamond} backgroundColor="#002243" />);
        expect(backdrop("Default").checked).toBe(true);
        expect(backdrop("Gray").checked).toBe(false);
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith("#002243");

        rerender(<JewelConfigurator config={diamond} backgroundColor="#ffffff" />);
        expect(screen.queryByRole("radio", {name: "Default background"})).toBeNull();
        expect(backdrop("White").checked).toBe(true);
    });

    it("keeps the background the user picked when the host changes its own, or the scene is rebuilt", () => {
        const {rerender} = render(<JewelConfigurator config={diamond} assetsStaticFolderPrefix="/a" backgroundColor="#002243" />);
        fireEvent.click(backdrop("Gray"));
        const calls = lastScene().setBackgroundColor.mock.calls.length;

        rerender(<JewelConfigurator config={diamond} assetsStaticFolderPrefix="/a" backgroundColor="#440000" />);
        expect(lastScene().setBackgroundColor).toHaveBeenCalledTimes(calls);
        expect(backdrop("Default").style.backgroundColor).toBe("rgb(68, 0, 0)");

        rerender(<JewelConfigurator config={diamond} assetsStaticFolderPrefix="/b" backgroundColor="#440000" />);
        expect(scenes()).toHaveLength(2);
        expect(lastScene().options.backgroundColor).toBe("#808080");

        fireEvent.click(backdrop("Default"));
        expect(lastScene().setBackgroundColor).toHaveBeenLastCalledWith("#440000");
    });

    it("is not disturbed by a product that is recreated on every render", () => {
        const onConfigurationChange = vi.fn();
        const product = () => structuredClone(shopDiamond);
        const {rerender} = render(<JewelConfigurator config={product()} onConfigurationChange={onConfigurationChange} />);
        rerender(<JewelConfigurator config={product()} onConfigurationChange={onConfigurationChange} />);

        expect(onConfigurationChange).toHaveBeenCalledTimes(1);
        expect(lastScene().setConfiguration).toHaveBeenCalledTimes(1);
    });

    it("keeps what the user picked when the shop changes the product, as long as it is still sold", () => {
        const onConfigurationChange = vi.fn();
        const {rerender} = render(<JewelConfigurator config={shopDiamond} onConfigurationChange={onConfigurationChange} />);
        choose("Shape", "oval");
        choose("Color", "colorless");
        choose("Certificare GIA", "1");

        // the shop stops selling colourless diamonds without a certificate
        rerender(
            <JewelConfigurator
                config={{
                    ...shopDiamond,
                    diamond: {...shopDiamond.diamond, colors: [{classId: 2, choice: DiamondColors.COLOR_BROWN, label: "Brown", price: 0}]},
                    otherNonRenderingAttributes: [
                        {classId: 434, label: "Certificare GIA", choices: [{attributeId: 9293, label: "Cu certificare", price: 0}]},
                    ],
                } as ProductConfigurationChoices<string>}
                onConfigurationChange={onConfigurationChange}
            />,
        );

        expect(onConfigurationChange).toHaveBeenLastCalledWith({
            diamond: {
                carat: DiamondCarats.CARATS_1,
                color: DiamondColors.COLOR_BROWN,
                cut: DiamondCuts.CUT_IDEAL,
                shape: DiamondShapes.SHAPE_OVAL,
            },
            otherAttributes: [{classId: 434, attributeId: 9293}],
        });
    });

    it("can be embedded several times on one page", () => {
        render(
            <>
                <JewelConfigurator config={diamond} />
                <JewelConfigurator config={{...diamond, diamond: {shapes: [{classId: 1, choice: DiamondShapes.SHAPE_HEART, label: "Heart", price: 0}]}}} />
            </>,
        );
        expect(scenes()).toHaveLength(2);
        const shapes = screen.getAllByRole("radiogroup", {name: "Shape"})
            .map((group) => within(group).getAllByRole("radio") as HTMLInputElement[]);
        fireEvent.click(shapes[0].find((radio) => radio.value === "oval") as HTMLInputElement);
        // the choices of one configurator are not the alternatives of the other's
        expect(shapes.map((radios) => radios.filter((radio) => radio.checked).map((radio) => radio.value))).toEqual([["oval"], ["heart"]]);
        expect(new Set(shapes.map((radios) => radios[0].name)).size).toBe(2);
        expect(scenes()[1].setConfiguration).toHaveBeenCalledTimes(1);

        // each one has its own light
        const [first, second] = screen.getAllByRole("radio", {name: "Light from the top right"}) as HTMLInputElement[];
        fireEvent.click(first);
        expect(first.checked).toBe(true);
        expect(second.checked).toBe(false);
        expect(scenes()[1].setLightPosition).toHaveBeenCalledTimes(1);

        // and its own background
        const [, white] = screen.getAllByRole("radio", {name: "White background"}) as HTMLInputElement[];
        fireEvent.click(white);
        expect(white.checked).toBe(true);
        expect(scenes()[1].setBackgroundColor).toHaveBeenLastCalledWith("#ffffff");
        expect(scenes()[0].setBackgroundColor).toHaveBeenCalledTimes(1);
    });
});
