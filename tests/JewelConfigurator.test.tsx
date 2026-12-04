import {act, cleanup, fireEvent, render, screen, within} from "@testing-library/react";
import {renderToString} from "react-dom/server";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {DiamondCompatibility} from "../src/compatibilities/DiamondCompatibility";
import {JewelConfigurator} from "../src/components/JewelConfigurator";
import {DiamondCarats} from "../src/types/DiamondCarats";
import {DiamondColors} from "../src/types/DiamondColors";
import {DiamondCuts} from "../src/types/DiamondCuts";
import {DiamondShapes} from "../src/types/DiamondShapes";
import {JewelrySlot} from "../src/types/JewelrySlot";
import {JewelryType} from "../src/types/JewelryType";
import {MetalTypes} from "../src/types/MetalTypes";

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

const scenes = () => world.scenes as FakeScene[];
const lastScene = () => scenes().at(-1) as FakeScene;
const field = (name: string) => screen.getByLabelText(name) as HTMLSelectElement;
const choose = (name: string, value: string) => fireEvent.change(field(name), {target: {value}});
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
        const html = renderToString(<JewelConfigurator />);
        expect(html).toContain("jewel-configurator__viewport");
        expect(html).not.toContain("<select");
        expect(html).not.toContain("<button");
        expect(scenes()).toHaveLength(0);
    });

    it("creates the 3D scene in its viewport and shows the first configuration", () => {
        const onConfigurationChange = vi.fn();
        const {container} = render(<JewelConfigurator onConfigurationChange={onConfigurationChange} />);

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
        expect(lastScene().options.backgroundColor).toBe("#f3f3f6");
        expect(lastScene().setConfiguration).toHaveBeenCalledWith(initial);
        expect(lastScene().setAutoRotate).toHaveBeenCalledWith(true);
        expect(onConfigurationChange).toHaveBeenCalledTimes(1);
        expect(onConfigurationChange).toHaveBeenCalledWith(initial);
    });

    it("lists the diamond steps in order, then the jewelry", () => {
        render(<JewelConfigurator />);
        const labels = Array.from(document.querySelectorAll(".jewel-configurator__label")).map((node) => node.textContent);
        expect(labels).toEqual(["Diamond cut", "Size", "Shape", "Color", "Jewelry"]);
        expect(optionsOf("Size")).toEqual(Object.values(DiamondCarats).map((carats) => `${carats} ct`));
        expect(optionsOf("Shape")).toContain("Round brilliant");
        expect(optionsOf("Jewelry")).toEqual(["Diamond only", "Earring", "Ring"]);
    });

    it("offers only what the host site passes in", () => {
        render(
            <JewelConfigurator
                diamondShapes={[DiamondShapes.SHAPE_PEAR, DiamondShapes.SHAPE_OVAL]}
                diamondCuts={[DiamondCuts.CUT_IDEAL]}
                diamondCarats={[DiamondCarats.CARATS_1, DiamondCarats.CARATS_2]}
                diamondColors={[DiamondColors.COLOR_YELLOW]}
                jewelryTypes={[JewelryType.RING]}
                metalTypes={[MetalTypes.METAL_PLATINUM]}
            />,
        );
        expect(optionsOf("Shape")).toEqual(["Pear", "Oval"]);
        expect(optionsOf("Size")).toEqual(["1 ct", "2 ct"]);
        expect(optionsOf("Color")).toEqual(["Yellow"]);
        expect(optionsOf("Jewelry")).toEqual(["Diamond only", "Ring"]);
        expect(field("Shape").value).toBe("pear");

        choose("Jewelry", "ring");
        expect(optionsOf("Metal")).toEqual(["Platinum"]);
    });

    it("reports and renders every change of the diamond", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator onConfigurationChange={onConfigurationChange} />);

        choose("Size", "2.5");
        choose("Shape", "marquise");
        choose("Color", "green");
        choose("Diamond cut", "ideal");

        const expected = expect.objectContaining({
            diamondCarats: DiamondCarats.CARATS_2_5,
            diamondShape: DiamondShapes.SHAPE_MARQUISE,
            diamondColor: DiamondColors.COLOR_GREEN,
        });
        expect(onConfigurationChange).toHaveBeenCalledTimes(4); // initial + 3 real changes
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expected);
        expect(lastScene().setConfiguration).toHaveBeenLastCalledWith(expected);
    });

    it("asks for a setting and a metal once a jewelry type is chosen", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator onConfigurationChange={onConfigurationChange} />);
        expect(screen.queryByLabelText("Setting")).toBeNull();
        expect(screen.queryByLabelText("Metal")).toBeNull();

        choose("Shape", "pear");
        choose("Jewelry", "earring");

        expect(optionsOf("Setting")).toEqual(["6 prong", "Bezel", "Halo", "V prong tips"]);
        expect(optionsOf("Metal")).toEqual(["Gold", "Platinum", "Silver"]);
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            jewelryType: JewelryType.EARRING,
            jewelrySlot: JewelrySlot.SLOT_6_PRONG,
            metalType: MetalTypes.METAL_GOLD,
        }));

        choose("Setting", "halo");
        choose("Metal", "silver");
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            jewelrySlot: JewelrySlot.SLOT_HALO,
            metalType: MetalTypes.METAL_SILVER,
        }));

        choose("Jewelry", "");
        expect(screen.queryByLabelText("Setting")).toBeNull();
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            jewelryType: null,
            jewelrySlot: null,
            metalType: null,
        }));
    });

    it("keeps the configuration compatible when the diamond shape changes", () => {
        const onConfigurationChange = vi.fn();
        render(<JewelConfigurator onConfigurationChange={onConfigurationChange} />);
        choose("Shape", "princess");
        choose("Jewelry", "ring");
        choose("Setting", "channel");

        choose("Shape", "heart"); // a heart cannot be channel set

        expect(optionsOf("Setting")).toEqual(["Bezel", "Halo", "V prong tips"]);
        expect(field("Setting").value).toBe("bezel");
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
            diamondShape: DiamondShapes.SHAPE_HEART,
            jewelryType: JewelryType.RING,
            jewelrySlot: JewelrySlot.SLOT_BEZEL,
        }));
    });

    it("does not offer jewelry the diamond cannot be mounted on", () => {
        vi.spyOn(DiamondCompatibility, "getCompatibleSlotsByDiamondShape").mockReturnValue([JewelrySlot.SLOT_TENSION]);
        render(<JewelConfigurator />);

        const earring = within(field("Jewelry")).getByRole("option", {name: "Earring (not for this shape)"}) as HTMLOptionElement;
        const ring = within(field("Jewelry")).getByRole("option", {name: "Ring"}) as HTMLOptionElement;
        expect(earring.disabled).toBe(true);
        expect(ring.disabled).toBe(false);
    });

    it("has rotate and zoom buttons", () => {
        render(<JewelConfigurator />);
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
        render(<JewelConfigurator />);
        const checkbox = screen.getByRole("checkbox", {name: "360° rotation"}) as HTMLInputElement;
        expect(checkbox.checked).toBe(true);

        fireEvent.click(checkbox);
        expect(lastScene().setAutoRotate).toHaveBeenLastCalledWith(false);
        fireEvent.click(checkbox);
        expect(lastScene().setAutoRotate).toHaveBeenLastCalledWith(true);
    });

    it("can hide the options to leave the whole area to the model", () => {
        render(<JewelConfigurator />);
        fireEvent.click(screen.getByRole("button", {name: "Hide options"}));
        expect(screen.queryByLabelText("Shape")).toBeNull();

        fireEvent.click(screen.getByRole("button", {name: "Options"}));
        expect(field("Shape")).toBeTruthy();
    });

    it("tells the user when assets are loading or failed to load", () => {
        render(<JewelConfigurator />);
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
        render(<JewelConfigurator onConfigurationChange={onConfigurationChange} />);

        expect(screen.getByRole("alert").textContent).toBe("3D preview is not available: WebGL is not supported");
        fireEvent.click(screen.getByRole("button", {name: "Rotate left"}));
        fireEvent.click(screen.getByRole("button", {name: "Rotate right"}));
        fireEvent.click(screen.getByRole("button", {name: "Zoom in"}));
        fireEvent.click(screen.getByRole("button", {name: "Zoom out"}));
        choose("Shape", "oval");
        expect(onConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({diamondShape: DiamondShapes.SHAPE_OVAL}));
        expect(world.observers).toHaveLength(0);
    });

    it("resizes the scene with its parent and tears it down on unmount", () => {
        const {unmount} = render(<JewelConfigurator />);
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
        const {rerender} = render(<JewelConfigurator assetsStaticFolderPrefix="/a" onConfigurationChange={onConfigurationChange} />);
        const first = lastScene();

        rerender(<JewelConfigurator assetsStaticFolderPrefix="/a" backgroundColor="#000000" onConfigurationChange={onConfigurationChange} />);
        expect(scenes()).toHaveLength(1);
        expect(first.setBackgroundColor).toHaveBeenLastCalledWith("#000000");

        rerender(<JewelConfigurator assetsStaticFolderPrefix="/b" backgroundColor="#000000" onConfigurationChange={onConfigurationChange} />);
        expect(first.dispose).toHaveBeenCalledTimes(1);
        expect(scenes()).toHaveLength(2);
        expect(lastScene().options.assetsStaticFolderPrefix).toBe("/b");
        expect(lastScene().setConfiguration).toHaveBeenCalledTimes(1);
        expect(onConfigurationChange).toHaveBeenCalledTimes(1); // the configuration itself did not change
    });

    it("is not disturbed by option lists that are recreated on every render", () => {
        const onConfigurationChange = vi.fn();
        const {rerender} = render(<JewelConfigurator diamondShapes={[DiamondShapes.SHAPE_OVAL]} onConfigurationChange={onConfigurationChange} />);
        rerender(<JewelConfigurator diamondShapes={[DiamondShapes.SHAPE_OVAL]} onConfigurationChange={onConfigurationChange} />);

        expect(onConfigurationChange).toHaveBeenCalledTimes(1);
        expect(lastScene().setConfiguration).toHaveBeenCalledTimes(1);
    });

    it("can be embedded several times on one page", () => {
        render(
            <>
                <JewelConfigurator />
                <JewelConfigurator diamondShapes={[DiamondShapes.SHAPE_HEART]} />
            </>,
        );
        expect(scenes()).toHaveLength(2);
        const shapes = screen.getAllByLabelText("Shape") as HTMLSelectElement[];
        fireEvent.change(shapes[0], {target: {value: "oval"}});
        expect(shapes.map((select) => select.value)).toEqual(["oval", "heart"]);
        expect(scenes()[1].setConfiguration).toHaveBeenCalledTimes(1);
    });
});
