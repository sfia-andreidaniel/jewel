import {act, cleanup, fireEvent, render, screen, within} from "@testing-library/react";
import {renderToString} from "react-dom/server";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {DiamondCompatibility} from "../src/compatibilities/DiamondCompatibility";
import {JewelConfigurator} from "../src/components/JewelConfigurator";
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
            {classId: 11, choice: MetalTypes.METAL_SILVER, label: "Silver", price: 0},
        ],
    },
    otherNonRenderingAttributes: [],
};

const scenes = () => world.scenes as FakeScene[];
const lastScene = () => scenes().at(-1) as FakeScene;
const field = (name: string) => screen.getByLabelText(name) as HTMLSelectElement;
const choose = (name: string, value: string) => fireEvent.change(field(name), {target: {value}});
const light = (name: string) => screen.getByRole("radio", {name: `Light from the ${name}`}) as HTMLInputElement;
const backdrop = (name: string) => screen.getByRole("radio", {name: `${name} background`}) as HTMLInputElement;
const optionsOf = (name: string) => within(field(name)).getAllByRole("option").map((option) => option.textContent);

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
        expect(html).not.toContain("<select");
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
        const labels = Array.from(document.querySelectorAll(".jewel-configurator__label")).map((node) => node.textContent);
        expect(labels).toEqual(["Diamond cut", "Size", "Shape", "Color", "Jewelry"]);
        expect(optionsOf("Size")).toEqual(Object.values(DiamondCarats).map((carats) => `${carats} ct`));
        expect(optionsOf("Shape")).toContain("Round brilliant");
        expect(optionsOf("Jewelry")).toEqual(["Diamond only", "Earring", "Ring"]);
    });

    it("offers only what the shop sells of a diamond, under the shop's names and prices", () => {
        render(<JewelConfigurator config={shopDiamond} />);

        expect(optionsOf("Shape")).toEqual(["Pară — 100 LEI", "Oval — 84,50 LEI"]);
        expect(optionsOf("Color")).toEqual(["Brown", "VVS-SI"]); // free: no price to show
        expect(optionsOf("Size")).toEqual(["1 carat — ≈ 2.500 LEI", "2 carats — price on demand"]);
        expect(field("Shape").value).toBe("pear");
        expect(field("Color").value).toBe("brown");
    });

    it("offers everything of the classes the shop leaves out, under its own names and without prices", () => {
        render(<JewelConfigurator config={shopDiamond} />);

        expect(optionsOf("Diamond cut")).toEqual(["Ideal"]);
        expect(optionsOf("Jewelry")).toEqual(["Diamond only", "Earring", "Ring"]);
        choose("Jewelry", "ring");
        expect(optionsOf("Metal")).toEqual(["Gold", "Platinum", "Silver"]);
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
        const labels = Array.from(document.querySelectorAll(".jewel-configurator__label")).map((node) => node.textContent);

        // after everything that is drawn; a class with nothing to choose from is not asked for
        expect(labels).toEqual(["Diamond cut", "Size", "Shape", "Color", "Jewelry", "Certificare GIA", "Engraving"]);
        expect(optionsOf("Certificare GIA")).toEqual(["Cu certificare — 324,54 LEI", "Fara certificare"]);
        expect(field("Certificare GIA").selectedIndex).toBe(0);
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            otherAttributes: [{classId: 434, attributeId: 9293}, {classId: "engraving", attributeId: "none"}],
        }));

        choose("Certificare GIA", "1");

        expect(field("Certificare GIA").selectedIndex).toBe(1);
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

        choose("Metal", MetalTypes.METAL_SILVER);
        expect(price()).toBe("1.200 EUR");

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
        const labels = Array.from(document.querySelectorAll(".jewel-configurator__label")).map((node) => node.textContent);

        expect(labels).toEqual(["Jewelry", "Setting", "Metal", "Diamond cut", "Size", "Shape", "Color"]);
        expect(optionsOf("Jewelry")).toEqual(["Engagement ring — 1.200 EUR"]); // no "Diamond only"
        expect(optionsOf("Metal")).toEqual(["Platinum 950 — 2.400 EUR", "Silver"]);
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

        expect(within(field("Jewelry")).getAllByRole("option").every((option) => !(option as HTMLOptionElement).disabled)).toBe(true);
        expect(optionsOf("Shape")).toEqual(["Heart", "Pear"]);
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            diamond: expect.objectContaining({shape: DiamondShapes.SHAPE_HEART}),
            jewelry: {type: JewelryType.EARRING, metal: MetalTypes.METAL_GOLD},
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
        expect(screen.queryByLabelText("Setting")).toBeNull();
        expect(onConfigurationChange.mock.lastCall?.[0]).not.toHaveProperty("jewelry");
    });

    it("reports and renders every change of the diamond", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={diamond} onConfigurationChange={onConfigurationChange} />);

        choose("Size", "2.5");
        choose("Shape", "marquise");
        choose("Color", "green");
        choose("Diamond cut", "ideal");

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

    it("asks for a setting and a metal once a jewelry type is chosen", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator config={diamond} onConfigurationChange={onConfigurationChange} />);
        expect(screen.queryByLabelText("Setting")).toBeNull();
        expect(screen.queryByLabelText("Metal")).toBeNull();

        choose("Shape", "pear");
        choose("Jewelry", "earring");

        expect(optionsOf("Setting")).toEqual(["6 prong", "Bezel", "Halo", "V prong tips"]);
        expect(optionsOf("Metal")).toEqual(["Gold", "Platinum", "Silver"]);
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            jewelry: {type: JewelryType.EARRING, metal: MetalTypes.METAL_GOLD},
        }));
        expect(lastScene().setConfiguration).toHaveBeenLastCalledWith(expect.objectContaining({
            jewelryType: JewelryType.EARRING,
            jewelrySlot: JewelrySlot.SLOT_6_PRONG,
            metalType: MetalTypes.METAL_GOLD,
        }));

        // the setting is how the diamond is drawn on the jewelry: the shop is not told about it
        const reported = onConfigurationChange.mock.calls.length;
        choose("Setting", "halo");
        expect(onConfigurationChange).toHaveBeenCalledTimes(reported);
        expect(lastScene().setConfiguration).toHaveBeenLastCalledWith(expect.objectContaining({jewelrySlot: JewelrySlot.SLOT_HALO}));

        choose("Metal", "silver");
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            jewelry: {type: JewelryType.EARRING, metal: MetalTypes.METAL_SILVER},
        }));

        choose("Jewelry", "");
        expect(screen.queryByLabelText("Setting")).toBeNull();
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
        expect(field("Setting").value).toBe("bezel");
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            diamond: expect.objectContaining({shape: DiamondShapes.SHAPE_HEART}),
            jewelry: {type: JewelryType.RING, metal: MetalTypes.METAL_GOLD},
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

        const earring = within(field("Jewelry")).getByRole("option", {name: "Earring (not for this shape)"}) as HTMLOptionElement;
        const ring = within(field("Jewelry")).getByRole("option", {name: "Ring"}) as HTMLOptionElement;
        expect(earring.disabled).toBe(true);
        expect(ring.disabled).toBe(false);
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
            const shown = () => root.classList.contains("jewel-configurator--touched");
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

    it("leaves the control bar to hovering when a mouse is used", () => {
        const {container} = render(<JewelConfigurator config={diamond} />);
        const root = container.querySelector(".jewel-configurator") as HTMLElement;

        fireEvent.pointerDown(root, {pointerType: "mouse"});
        fireEvent.pointerUp(root, {pointerType: "mouse"});

        expect(root.classList.contains("jewel-configurator--touched")).toBe(false);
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
        expect(screen.queryByLabelText("Shape")).toBeNull();

        fireEvent.click(screen.getByRole("button", {name: "Options"}));
        expect(field("Shape")).toBeTruthy();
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
        const shapes = screen.getAllByLabelText("Shape") as HTMLSelectElement[];
        fireEvent.change(shapes[0], {target: {value: "oval"}});
        expect(shapes.map((select) => select.value)).toEqual(["oval", "heart"]);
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
