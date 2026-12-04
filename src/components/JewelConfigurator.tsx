import {HTMLAttributes, PointerEvent, ReactElement, ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState} from "react";
import {ConfigurationResolver} from "../configuration/ConfigurationResolver";
import {ProductOffer} from "../configuration/ProductOffer";
import {ConfiguratorScene} from "../scene/ConfiguratorScene";
import {LightPosition} from "../scene/LightPosition";
import {DiamondCarats} from "../types/DiamondCarats";
import {DiamondColors} from "../types/DiamondColors";
import {DiamondCuts} from "../types/DiamondCuts";
import {DiamondShapes} from "../types/DiamondShapes";
import {JewelConfiguration} from "../types/JewelConfiguration";
import {JewelrySlot} from "../types/JewelrySlot";
import {JewelryType} from "../types/JewelryType";
import {MetalTypes} from "../types/MetalTypes";
import {IDENTITY, ProductConfigurationChoices} from "../types/ProductConfigurationChoices";
import {ProductConfigurationEmitEventType} from "../types/ProductConfigurationEmitEventType";
import {LightIcon} from "./LightIcon";
import {SectionIcon, SectionIconName} from "./SectionIcon";
import {SwitchIcon} from "./SwitchIcon";
import {STYLES} from "./styles";

export interface JewelConfiguratorProps {
    /**
     * The product of the shop the configurator is shown for: a diamond or a jewelry, with the
     * attributes the shop sells of it and their prices. `CURRENCY` is the 3-letter currency code.
     *
     * A diamond can be previewed on its own or on a jewelry. A jewelry always comes with a diamond
     * that fits it. Whatever the shop does not list is offered in full, as far as it is compatible.
     */
    config: ProductConfigurationChoices<string>;
    /**
     * Called with the initial configuration and again every time it changes, so the shop can show
     * the products that go with it.
     */
    onConfigurationChange?: (filters: ProductConfigurationEmitEventType) => void;
    /** Folder (URL prefix) the `assets` directory is served from. Defaults to `/assets`. */
    assetsStaticFolderPrefix?: string;
    /**
     * Background of the 3D scene, as a CSS hex colour: `#002243` (or the short form, `#024`).
     * Anything else is ignored. Bottle green by default.
     * The user can switch to black, gray or white in the UI, and back to this one.
     */
    backgroundColor?: string;
    /**
     * Shows what the product costs the way it is configured, in the top-right corner: the sum of
     * the prices of the attributes picked, in the currency of the product. Off by default.
     *
     * The sum is "Free" when everything picked is free, an amount ("4.800 LEI") when the prices are
     * fixed, "About 4.800 LEI" when one of them is approximate, and "On demand" when one of them is.
     */
    calculatePrice?: boolean;
}

const ZOOM_STEP = 0.85;
const ROTATE_STEP = Math.PI / 8;
const NO_JEWELRY = "";
/** How long the control bar stays after the last touch, in milliseconds. */
const TOUCH_CONTROLS_MS = 3000;
/** How much room a tooltip needs above what it names, in pixels. With less, it hangs below. */
const TOOLTIP_ROOM = 28;
/** Bottle green, the colour of a green beer bottle. */
const DEFAULT_BACKGROUND = "#006a4e";
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
/** Backdrops the user can preview the jewel on. `null` stands for the host's own `backgroundColor`. */
const BACKGROUNDS: {name: string; color: string | null}[] = [
    {name: "Default", color: null},
    {name: "Black", color: "#000000"},
    {name: "Gray", color: "#808080"},
    {name: "White", color: "#ffffff"},
];
/** In reading order, which is also their place in the 2 × 2 light picker. */
const LIGHT_POSITIONS = Object.values(LightPosition);

/** A CSS hex colour the way the backgrounds are written: "#0AF" → "#00aaff". */
function normalizeHex(color: string): string {
    const hex = color.slice(1).toLowerCase();
    return `#${hex.length === 3 ? hex.replace(/./g, "$&$&") : hex}`;
}

/** "top-left" → "Top Left" */
function titleCase(value: string): string {
    return value.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

/**
 * Where the tooltip of a control hangs in the stage: above the control, growing towards the middle.
 * `below` is for a control with no room above it: `top` is then the bottom of the control.
 */
interface Tooltip {
    text: string;
    below: boolean;
    top: number;
    left?: number;
    right?: number;
}

function label(value: string): string {
    const text = value.replace(/-/g, " ");
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/** One of the values of a section, shown as a button. */
interface Choice {
    value: string;
    label: string;
    /** What the choice costs, on a line of its own under the name. What is free has none. */
    price?: string | null;
    /** The small print under the name: why the choice cannot be picked. */
    note?: string;
    disabled?: boolean;
}

interface SectionProps {
    /** Unique on the page: it ties the choices of the section together, and names what its icon is drawn with. */
    id: string;
    title: string;
    /** Only the sections the configurator knows have one. The rest keep its place empty, so every title starts at the same place. */
    icon?: SectionIconName;
    value: string;
    choices: Choice[];
    collapsed: boolean;
    onToggle: () => void;
    onChange: (value: string) => void;
    /** Props that show a choice whole, in a tooltip, when it does not fit on its button. */
    hint: (text: string) => HTMLAttributes<HTMLLabelElement>;
}

/**
 * A line of a choice: its name, its price or its note. It never wraps: when the choices of a
 * section are too many for the panel, a line is cut short with "…".
 *
 * What is read is laid over what gives the line its width: the same text, unseen, on one line.
 * It is how wide the line would like to be, whatever room it is given.
 */
function Line({kind, text}: {kind: "name" | "price" | "note"; text: string}): ReactElement {
    return (
        <span className={`jewel-configurator__choice-${kind}`}>
            <span className="jewel-configurator__choice-room" aria-hidden="true">{text}</span>
            <span className="jewel-configurator__choice-text">{text}</span>
        </span>
    );
}

/** What a choice says on its button: its name, and under it its price or why it cannot be picked. */
function ChoiceLines({choice}: {choice: Choice}): ReactElement {
    return (
        <>
            <Line kind="name" text={choice.label} />
            {choice.price && <Line kind="price" text={choice.price} />}
            {choice.note && <Line kind="note" text={choice.note} />}
        </>
    );
}

/**
 * A class of the product in the property panel: its title, a rule, and its values on one line,
 * as an array of buttons of which one is picked (radio buttons, to the keyboard and to assistive technology).
 * The name of a choice stays on one line; its price goes under it, in the colours of the button swapped.
 * The array is as wide as the panel is inside, never wider: choices that leave room share it,
 * choices that are too many are cut short, each in proportion to how wide it would like to be.
 * The title folds the values away; what is picked then shows next to it.
 */
function Section({id, title, icon, value, choices, collapsed, onToggle, onChange, hint}: SectionProps): ReactElement {
    const array = useRef<HTMLDivElement>(null);

    // The room left on the line goes to each choice in proportion to how wide it would like to be:
    // that width is its share. (Choices that are too many give way in that proportion by themselves.)
    useLayoutEffect(() => {
        for (const choice of Array.from(array.current?.children ?? []) as HTMLElement[]) {
            const lines = Array.from(choice.querySelectorAll(".jewel-configurator__choice-room"));
            choice.style.flexGrow = String(Math.max(...lines.map((line) => line.getBoundingClientRect().width)));
        }
    });

    return (
        <div className={`jewel-configurator__section${collapsed ? " jewel-configurator__section--collapsed" : ""}`}>
            <button type="button" className="jewel-configurator__section-header" aria-expanded={!collapsed} onClick={onToggle}>
                <span className="jewel-configurator__section-icon" aria-hidden="true">
                    {icon !== undefined && <SectionIcon name={icon} id={id} />}
                </span>
                <span className="jewel-configurator__section-title">{title}</span>
                {collapsed && (
                    <span className="jewel-configurator__section-value">{(choices.find((choice) => choice.value === value) as Choice).label}</span>
                )}
                <svg className="jewel-configurator__chevron" viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </button>
            <hr className="jewel-configurator__rule" />
            {!collapsed && (
                <div className="jewel-configurator__choices" role="radiogroup" aria-label={title} ref={array}>
                    {choices.map((choice) => (
                        <label
                            key={choice.value}
                            className="jewel-configurator__choice"
                            {...hint([choice.label, choice.price, choice.note].filter(Boolean).join(" — "))}
                        >
                            <input
                                type="radio"
                                name={id}
                                value={choice.value}
                                checked={choice.value === value}
                                disabled={choice.disabled}
                                onChange={() => onChange(choice.value)}
                            />
                            <ChoiceLines choice={choice} />
                        </label>
                    ))}
                </div>
            )}
        </div>
    );
}

/**
 * A titled group of related controls in the control bar. `name` is what assistive technology
 * calls the group, for a title that only makes sense next to what it sits above.
 */
function Ribbon({title, name = title, children}: {title: string; name?: string; children: ReactNode}): ReactElement {
    return (
        <div className="jewel-configurator__ribbon" role="group" aria-label={name}>
            <div className="jewel-configurator__ribbon-title" aria-hidden="true">{title}</div>
            <div className="jewel-configurator__ribbon-controls">{children}</div>
        </div>
    );
}

const plain = (values: string[]): Choice[] => values.map((value) => ({value, label: label(value)}));

/**
 * 3D jewelry configurator. Fills its parent element (give the parent a size) and follows it
 * when it resizes. Renders an empty shell on the server; the 3D scene and the controls only
 * exist in the browser.
 */
export function JewelConfigurator(props: JewelConfiguratorProps): ReactElement {
    const {assetsStaticFolderPrefix = "/assets"} = props;
    const hostBackground = HEX_COLOR.test(props.backgroundColor ?? "") ? props.backgroundColor as string : DEFAULT_BACKGROUND;

    // the product usually arrives as a fresh object on every render: compare it by content
    const configKey = JSON.stringify(props.config);
    const offer = useMemo(() => new ProductOffer(props.config), [configKey]);
    const {options, jewelryRequired} = offer;

    const [selection, setSelection] = useState<Partial<JewelConfiguration>>({});
    const configuration = useMemo(() => ConfigurationResolver.resolve(selection, options, jewelryRequired), [selection, offer]);
    const configurationKey = JSON.stringify(configuration);

    /** The attribute the user picked in the classes that are not drawn: class id → attribute id. */
    const [picked, setPicked] = useState<ReadonlyMap<IDENTITY, IDENTITY>>(new Map());
    const attributes = useMemo(() => offer.resolveAttributes(picked), [offer, picked]);
    const filters = useMemo(() => offer.toEvent(configuration, attributes), [configurationKey, attributes]);
    const filtersKey = JSON.stringify(filters);
    const totalPrice = props.calculatePrice ? offer.totalPrice(configuration, attributes) : null;

    const [mounted, setMounted] = useState(false);
    const [panelOpen, setPanelOpen] = useState(true);
    /** The sections the user folded away, by their key. */
    const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
    const [autoRotate, setAutoRotate] = useState(true);
    const [lightPosition, setLightPosition] = useState(LightPosition.TOP_LEFT);
    const [ambientLight, setAmbientLight] = useState(false);
    /** The backdrop the user picked, `null` while it is the host's. */
    const [background, setBackground] = useState<string | null>(null);
    const backgroundColor = background ?? hostBackground;
    const shownBackground = normalizeHex(backgroundColor);
    // a host background that is one of the fixed ones needs no square of its own
    const hostIsFixed = BACKGROUNDS.some(({color}) => color === normalizeHex(hostBackground));
    const backgrounds = BACKGROUNDS.filter(({color}) => color !== null || !hostIsFixed);
    const id = useId();
    /** A mouse is over the configurator. */
    const [hovered, setHovered] = useState(false);
    /** A finger is, or just was, on the configurator: there is no hover on a touch screen. */
    const [touched, setTouched] = useState(false);
    /** The keyboard is on a control of the control bar. */
    const [controlsFocused, setControlsFocused] = useState(false);
    // out of the way until asked for: by a mouse over the configurator, a finger on it, or the keyboard
    const controlsOpen = hovered || touched || controlsFocused;
    const touchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [tooltip, setTooltip] = useState<Tooltip | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const viewport = useRef<HTMLDivElement>(null);
    const controls = useRef<HTMLDivElement>(null);
    const scene = useRef<ConfiguratorScene | null>(null);
    const onChange = useRef(props.onConfigurationChange);
    onChange.current = props.onConfigurationChange;

    useEffect(() => setMounted(true), []);

    /** How wide the property panel is, in pixels, and the product that was worked out for. Until then, as wide as what it holds. */
    const [fitted, setFitted] = useState<{product: string; width: number} | null>(null);
    /** The width of the panel is still to work out for this product. */
    const fitting = fitted?.product !== configKey;
    const panel = useRef<HTMLDivElement>(null);

    // The property panel is as wide as what it holds would like to be (the stylesheet keeps it to
    // half of the configurator). That is worked out once for a product, and kept: picking another
    // choice or folding a section away does not move the panel. While it is worked out, the panel
    // also holds every array of choices the product may come to show: it is wide enough for the
    // widest of them, shown yet or not.
    const fitPanel = () => {
        const element = panel.current;
        if (element === null || !fitting) {
            return;
        }
        const {width, maxWidth} = element.style;
        element.style.width = "max-content";
        element.style.maxWidth = "none";
        const wanted = Math.ceil(element.getBoundingClientRect().width);
        element.style.width = width;
        element.style.maxWidth = maxWidth;
        // nothing to measure while the page does not show the configurator: it is tried again when it does
        if (wanted > 0) {
            setFitted({product: configKey, width: wanted});
        }
    };
    const fit = useRef(fitPanel);
    fit.current = fitPanel;
    useLayoutEffect(fitPanel, [mounted, panelOpen, configKey]);
    useEffect(() => () => clearTimeout(touchTimer.current), []);

    // the control bar shows while the configurator is touched, and for a moment after;
    // so does the tooltip of the choice that was touched last
    const onTouch = (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType === "mouse") {
            return; // a mouse hovers: it is over the configurator before it is pressed
        }
        clearTimeout(touchTimer.current);
        if (event.type === "pointerdown") {
            setTouched(true);
            // a choice sees to its own tooltip: it was touched before the configurator around it
            if ((event.target as Element).closest(".jewel-configurator__choice") === null) {
                setTooltip(null);
            }
        } else {
            touchTimer.current = setTimeout(() => {
                setTouched(false);
                setTooltip(null);
            }, TOUCH_CONTROLS_MS);
        }
    };

    // the scene lives as long as the component (and is rebuilt if the assets move)
    useEffect(() => {
        const container = viewport.current as HTMLDivElement;
        let created: ConfiguratorScene;
        try {
            created = new ConfiguratorScene(container, {
                assetsStaticFolderPrefix,
                backgroundColor,
                onLoadingChange: (isLoading) => {
                    setLoading(isLoading);
                    if (isLoading) {
                        setError(null);
                    }
                },
                onError: (failure) => setError(failure.message),
            });
        } catch (failure) {
            setError(`3D preview is not available: ${(failure as Error).message}`);
            return;
        }
        scene.current = created;
        const observer = new ResizeObserver(() => {
            created.resize();
            fit.current();
            // the control bar may now be on more lines, or fewer
            cover.current();
        });
        observer.observe(container);
        return () => {
            observer.disconnect();
            created.dispose();
            scene.current = null;
        };
    }, [assetsStaticFolderPrefix]);

    useEffect(() => {
        void scene.current?.setConfiguration(configuration);
    }, [configurationKey, assetsStaticFolderPrefix]);

    useEffect(() => {
        onChange.current?.(filters);
    }, [filtersKey]);

    useEffect(() => {
        scene.current?.setAutoRotate(autoRotate);
    }, [autoRotate, assetsStaticFolderPrefix]);

    useEffect(() => {
        scene.current?.setLightPosition(lightPosition);
    }, [lightPosition, assetsStaticFolderPrefix]);

    useEffect(() => {
        scene.current?.setAmbientLight(ambientLight);
    }, [ambientLight, assetsStaticFolderPrefix]);

    useEffect(() => {
        scene.current?.setBackgroundColor(backgroundColor);
    }, [backgroundColor, assetsStaticFolderPrefix]);

    // The control bar lies over the bottom of the scene while it is open. The scene is told how
    // much of it: the jewel moves to the middle of what the bar leaves, and comes back when the
    // bar goes. The bar is as high closed as it is open: it is only unseen.
    const coverScene = () => {
        const covered = controlsOpen
            ? (viewport.current as HTMLDivElement).getBoundingClientRect().bottom - (controls.current as HTMLDivElement).getBoundingClientRect().top
            : 0;
        scene.current?.setBottomInset(covered);
    };
    const cover = useRef(coverScene);
    cover.current = coverScene;
    useEffect(coverScene, [controlsOpen, assetsStaticFolderPrefix]);

    /** Where the tooltip of this control goes. The property panel is to the left of the stage: so are the tooltips of its choices. */
    const place = (text: string, element: Element): Tooltip => {
        const stage = (viewport.current as HTMLDivElement).getBoundingClientRect();
        const control = element.getBoundingClientRect();
        // anchored to the side of the control that is nearest the edge, so it never leaves the stage
        const onTheLeft = control.left + control.width / 2 < stage.left + stage.width / 2;
        // a control at the very top of the configurator has no room above it
        const below = control.top - stage.top < TOOLTIP_ROOM;
        return {
            text,
            below,
            top: (below ? control.bottom : control.top) - stage.top,
            ...(onTheLeft ? {left: control.left - stage.left} : {right: stage.right - control.right}),
        };
    };

    /** Props that name an icon-only control in a tooltip while the mouse is over it. */
    const tip = (text: string) => ({
        onPointerEnter: (event: PointerEvent<HTMLElement>) => {
            if (event.pointerType === "mouse") {
                setTooltip(place(text, event.currentTarget));
            }
        },
        onPointerLeave: () => setTooltip(null),
    });

    /**
     * Props that show a choice whole in a tooltip, when its button is too narrow for it: while the
     * mouse is over it, while it has the focus, and once it is touched (there is no hover on a
     * touch screen, and not every browser gives the focus to what is touched).
     */
    const hint = (text: string): HTMLAttributes<HTMLLabelElement> => {
        const show = (choice: HTMLLabelElement) => {
            const cut = Array.from(choice.querySelectorAll(".jewel-configurator__choice-text"))
                .some((line) => line.scrollWidth > line.clientWidth);
            setTooltip(cut ? place(text, choice) : null);
        };
        return {
            onPointerEnter: (event) => {
                if (event.pointerType === "mouse") {
                    show(event.currentTarget);
                }
            },
            onPointerLeave: (event) => {
                // a finger leaves as soon as it is lifted: its tooltip stays for a moment, like the control bar
                if (event.pointerType === "mouse") {
                    setTooltip(null);
                }
            },
            onPointerDown: (event) => {
                if (event.pointerType !== "mouse") {
                    show(event.currentTarget);
                }
            },
            onFocus: (event) => show(event.currentTarget),
            onBlur: () => setTooltip(null),
        };
    };

    const select = (change: Partial<JewelConfiguration>) => setSelection({...configuration, ...change});
    const {jewelryType} = configuration;
    // a jewelry product only shows the diamonds that fit it; a diamond product shows every
    // jewelry on offer, the ones the diamond cannot be mounted on greyed out
    const diamondShapes = jewelryRequired && jewelryType !== null
        ? ConfigurationResolver.getCompatibleDiamondShapes(jewelryType, options.diamondShapes)
        : options.diamondShapes;
    const jewelryTypes = jewelryRequired
        ? ConfigurationResolver.getMountableJewelryTypes(options.jewelryTypes, options.diamondShapes)
        : options.jewelryTypes;
    const mountable = jewelryRequired
        ? jewelryTypes
        : ConfigurationResolver.getCompatibleJewelryTypes(configuration.diamondShape, jewelryTypes);
    /** A value of a class the shop may sell: under the shop's name and with its price when it does. */
    const sold = (list: keyof typeof options, text: (value: string) => string = label) => (value: string): Choice => {
        const {label: name, price} = offer.describe(list, value, text(value));
        return {value, label: name, price};
    };
    /** What makes a section its own: `key` tells it from the other sections of this configurator. */
    const fold = (key: string) => ({
        id: `${id}-${key}`,
        hint,
        collapsed: collapsed.has(key),
        onToggle: () => {
            const next = new Set(collapsed);
            if (!next.delete(key)) {
                next.add(key);
            }
            setCollapsed(next);
        },
    });

    /**
     * Every array of choices the property panel may come to show for this product, each as full
     * as it can get: whatever is picked now, or folded away. The panel is made wide enough for
     * the widest of them.
     */
    const possibleArrays = (): Choice[][] => {
        // a diamond is shown bare when it is the product, or when the jewelry which is has no diamond that fits
        const bare = !jewelryRequired || jewelryTypes.length === 0;
        const settings = new Map<string, Choice[]>();
        for (const shape of options.diamondShapes) {
            for (const type of jewelryTypes) {
                const slots = ConfigurationResolver.getCompatibleSlots(shape, type);
                settings.set(slots.join(), plain(slots));
            }
        }
        return [
            options.diamondCuts.map(sold("diamondCuts")),
            options.diamondCarats.map(sold("diamondCarats", (value) => `${value} ct`)),
            ...(bare ? [options.diamondShapes] : jewelryTypes.map((type) => ConfigurationResolver.getCompatibleDiamondShapes(type, options.diamondShapes)))
                .map((shapes) => shapes.map(sold("diamondShapes"))),
            options.diamondColors.map(sold("diamondColors")),
            [
                ...(bare ? [{value: NO_JEWELRY, label: "Diamond only"}] : []),
                // a jewelry a diamond product is previewed on may not be for every shape
                ...jewelryTypes.map(sold("jewelryTypes")).map((choice) => (jewelryRequired ? choice : {...choice, note: "not for this shape"})),
            ],
            ...settings.values(),
            options.metalTypes.map(sold("metalTypes")),
            ...offer.attributes.map(({choices}) => choices.map((choice, position) => ({
                value: String(position),
                label: choice.label,
                price: offer.formatPrice(choice.price),
            }))),
        ];
    };

    const diamondSections = (
        <>
            <Section
                {...fold("cut")}
                title="Diamond cut"
                icon="cut"
                value={configuration.diamondCut}
                choices={options.diamondCuts.map(sold("diamondCuts"))}
                onChange={(value) => select({diamondCut: value as DiamondCuts})}
            />
            <Section
                {...fold("size")}
                title="Size"
                icon="size"
                value={configuration.diamondCarats}
                choices={options.diamondCarats.map(sold("diamondCarats", (value) => `${value} ct`))}
                onChange={(value) => select({diamondCarats: value as DiamondCarats})}
            />
            <Section
                {...fold("shape")}
                title="Shape"
                icon="shape"
                value={configuration.diamondShape}
                choices={diamondShapes.map(sold("diamondShapes"))}
                onChange={(value) => select({diamondShape: value as DiamondShapes})}
            />
            <Section
                {...fold("color")}
                title="Color"
                icon="color"
                value={configuration.diamondColor}
                choices={options.diamondColors.map(sold("diamondColors"))}
                onChange={(value) => select({diamondColor: value as DiamondColors})}
            />
        </>
    );
    const jewelrySections = (
        <>
            <Section
                {...fold("jewelry")}
                title="Jewelry"
                icon="jewelry"
                value={jewelryType ?? NO_JEWELRY}
                choices={[
                    // a jewelry product is never just a diamond (unless no diamond fits it at all)
                    ...(jewelryRequired && jewelryType !== null ? [] : [{value: NO_JEWELRY, label: "Diamond only"}]),
                    ...jewelryTypes.map(sold("jewelryTypes")).map((choice) => (
                        mountable.includes(choice.value as JewelryType) ? choice : {...choice, price: null, note: "not for this shape", disabled: true}
                    )),
                ]}
                onChange={(value) => select({jewelryType: value === NO_JEWELRY ? null : value as JewelryType})}
            />
            {jewelryType !== null && (
                <>
                    <Section
                        {...fold("setting")}
                        title="Setting"
                        icon="setting"
                        value={configuration.jewelrySlot as JewelrySlot}
                        choices={plain(ConfigurationResolver.getCompatibleSlots(configuration.diamondShape, jewelryType))}
                        onChange={(value) => select({jewelrySlot: value as JewelrySlot})}
                    />
                    <Section
                        {...fold("metal")}
                        title="Metal"
                        icon="metal"
                        value={configuration.metalType as MetalTypes}
                        choices={options.metalTypes.map(sold("metalTypes"))}
                        onChange={(value) => select({metalType: value as MetalTypes})}
                    />
                </>
            )}
        </>
    );

    return (
        <div
            className={`jewel-configurator${controlsOpen ? " jewel-configurator--controls-open" : ""}`}
            // the backdrop of the scene, behind the property panel too: the panel only darkens it
            style={{backgroundColor}}
            onPointerEnter={(event) => setHovered(event.pointerType === "mouse")}
            onPointerLeave={() => setHovered(false)}
            onPointerDown={onTouch}
            onPointerUp={onTouch}
            onPointerCancel={onTouch}
        >
            <style href="jewel-configurator" precedence="default">{STYLES}</style>
            {mounted && panelOpen && (
                <div className="jewel-configurator__panel" ref={panel} style={{width: fitted?.width}}>
                    {fitting && (
                        <div className="jewel-configurator__sizer" aria-hidden="true">
                            {possibleArrays().map((choices, index) => (
                                <div key={index} className="jewel-configurator__choices">
                                    {choices.map((choice) => (
                                        <span key={choice.value} className="jewel-configurator__choice"><ChoiceLines choice={choice} /></span>
                                    ))}
                                </div>
                            ))}
                        </div>
                    )}
                    {/* the product the user came for first, what goes with it after */}
                    {jewelryRequired ? <>{jewelrySections}{diamondSections}</> : <>{diamondSections}{jewelrySections}</>}
                    {offer.attributes.map(({classId, label: name, choices}, index) => (
                        <Section
                            key={classId}
                            {...fold(`class-${classId}`)}
                            title={name}
                            value={String(choices.findIndex(({attributeId}) => attributeId === attributes[index].attributeId))}
                            choices={choices.map((choice, position) => ({
                                value: String(position),
                                label: choice.label,
                                price: offer.formatPrice(choice.price),
                            }))}
                            onChange={(value) => setPicked(new Map(picked).set(classId, choices[Number(value)].attributeId))}
                        />
                    ))}
                </div>
            )}
            <div className="jewel-configurator__stage">
                <div className="jewel-configurator__viewport" ref={viewport} />
                {mounted && (
                    <>
                        <button
                            type="button"
                            className="jewel-configurator__toggle"
                            aria-expanded={panelOpen}
                            onClick={() => setPanelOpen(!panelOpen)}
                        >
                            {panelOpen ? "Hide options" : "Options"}
                        </button>
                        {/* the price first: it keeps the corner, what comes and goes sits under it */}
                        <div className="jewel-configurator__corner">
                            {totalPrice !== null && (
                                <output className="jewel-configurator__price" aria-label="Total price">{totalPrice}</output>
                            )}
                            {error !== null && (
                                <div className="jewel-configurator__status jewel-configurator__status--error" role="alert">{error}</div>
                            )}
                            {error === null && loading && (
                                <div className="jewel-configurator__status" role="status">Loading…</div>
                            )}
                        </div>
                        {tooltip !== null && (
                            <div
                                className={`jewel-configurator__tooltip${tooltip.below ? " jewel-configurator__tooltip--below" : ""}`}
                                role="tooltip"
                                style={{top: tooltip.top, left: tooltip.left, right: tooltip.right}}
                            >
                                {tooltip.text}
                            </div>
                        )}
                        <div
                            className="jewel-configurator__controls"
                            ref={controls}
                            // with the keyboard only: what a mouse or a finger pressed has the focus too, and keeps it
                            onFocus={(event) => setControlsFocused(event.target.matches(":focus-visible"))}
                            onBlur={() => setControlsFocused(false)}
                        >
                            <Ribbon title="Camera">
                                <button type="button" aria-label="Rotate left" {...tip("Rotate Left")} onClick={() => scene.current?.rotateBy(-ROTATE_STEP)}>⟲</button>
                                <button type="button" aria-label="Rotate right" {...tip("Rotate Right")} onClick={() => scene.current?.rotateBy(ROTATE_STEP)}>⟳</button>
                                <button type="button" aria-label="Zoom out" {...tip("Zoom Out")} onClick={() => scene.current?.zoomBy(1 / ZOOM_STEP)}>−</button>
                                <button type="button" aria-label="Zoom in" {...tip("Zoom In")} onClick={() => scene.current?.zoomBy(ZOOM_STEP)}>+</button>
                                <label className="jewel-configurator__check">
                                    <input type="checkbox" checked={autoRotate} onChange={(event) => setAutoRotate(event.target.checked)} />
                                    <SwitchIcon name="rotation" />
                                    360° rotation
                                </label>
                            </Ribbon>
                            <Ribbon title="Light">
                                <div className="jewel-configurator__light" role="radiogroup" aria-label="Light position">
                                    {LIGHT_POSITIONS.map((position) => (
                                        <span key={position} className="jewel-configurator__lamp">
                                            <input
                                                type="radio"
                                                name={`${id}-light`}
                                                aria-label={`Light from the ${position.replace("-", " ")}`}
                                                {...tip(`${titleCase(position)} Light`)}
                                                checked={lightPosition === position}
                                                onChange={() => setLightPosition(position)}
                                            />
                                            <LightIcon position={position} />
                                        </span>
                                    ))}
                                </div>
                                <label className="jewel-configurator__check">
                                    <input type="checkbox" checked={ambientLight} onChange={(event) => setAmbientLight(event.target.checked)} />
                                    <SwitchIcon name="ambient-light" />
                                    Ambient light
                                </label>
                            </Ribbon>
                            <Ribbon title="Color" name="Background color">
                                <div className="jewel-configurator__backgrounds" role="radiogroup" aria-label="Background">
                                    {backgrounds.map(({name, color}) => (
                                        <input
                                            key={name}
                                            type="radio"
                                            name={`${id}-background`}
                                            aria-label={`${name} background`}
                                            {...tip(`${name} Background`)}
                                            style={{backgroundColor: color ?? hostBackground}}
                                            checked={color === null ? background === null : shownBackground === color}
                                            onChange={() => setBackground(color)}
                                        />
                                    ))}
                                </div>
                            </Ribbon>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
