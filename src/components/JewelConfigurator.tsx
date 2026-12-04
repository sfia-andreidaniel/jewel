import {PointerEvent, ReactElement, ReactNode, useEffect, useId, useMemo, useRef, useState} from "react";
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

/** Where the tooltip of a control hangs in the stage: above the control, growing towards the middle. */
interface Tooltip {
    text: string;
    top: number;
    left?: number;
    right?: number;
}

function label(value: string): string {
    const text = value.replace(/-/g, " ");
    return text.charAt(0).toUpperCase() + text.slice(1);
}

interface FieldProps {
    name: string;
    value: string;
    options: {value: string; text: string; disabled?: boolean}[];
    onChange: (value: string) => void;
}

function Field({name, value, options, onChange}: FieldProps): ReactElement {
    return (
        <label className="jewel-configurator__field">
            <span className="jewel-configurator__label">{name}</span>
            <select value={value} onChange={(event) => onChange(event.target.value)}>
                {options.map((option) => (
                    <option key={option.value} value={option.value} disabled={option.disabled}>{option.text}</option>
                ))}
            </select>
        </label>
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

const plain = (values: string[]) => values.map((value) => ({value, text: label(value)}));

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
    /** A finger is, or just was, on the configurator: there is no hover on a touch screen. */
    const [touched, setTouched] = useState(false);
    const touchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [tooltip, setTooltip] = useState<Tooltip | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const viewport = useRef<HTMLDivElement>(null);
    const scene = useRef<ConfiguratorScene | null>(null);
    const onChange = useRef(props.onConfigurationChange);
    onChange.current = props.onConfigurationChange;

    useEffect(() => setMounted(true), []);
    useEffect(() => () => clearTimeout(touchTimer.current), []);

    // the control bar shows while the configurator is touched, and for a moment after
    const onTouch = (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType === "mouse") {
            return; // a mouse hovers: CSS takes care of it
        }
        clearTimeout(touchTimer.current);
        if (event.type === "pointerdown") {
            setTouched(true);
        } else {
            touchTimer.current = setTimeout(() => setTouched(false), TOUCH_CONTROLS_MS);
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
        const observer = new ResizeObserver(() => created.resize());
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

    /** Props that name an icon-only control in a tooltip while the mouse is over it. */
    const tip = (text: string) => ({
        onPointerEnter: (event: PointerEvent<HTMLElement>) => {
            if (event.pointerType !== "mouse") {
                return;
            }
            const stage = (viewport.current as HTMLDivElement).getBoundingClientRect();
            const control = event.currentTarget.getBoundingClientRect();
            // anchored to the side of the control that is nearest the edge, so it never leaves the stage
            const onTheLeft = control.left + control.width / 2 < stage.left + stage.width / 2;
            setTooltip({
                text,
                top: control.top - stage.top,
                ...(onTheLeft ? {left: control.left - stage.left} : {right: stage.right - control.right}),
            });
        },
        onPointerLeave: () => setTooltip(null),
    });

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
    const named = (list: keyof typeof options, text: (value: string) => string = label) =>
        (value: string) => ({value, text: offer.text(list, value, text(value))});

    const diamondFields = (
        <>
            <Field
                name="Diamond cut"
                value={configuration.diamondCut}
                options={options.diamondCuts.map(named("diamondCuts"))}
                onChange={(value) => select({diamondCut: value as DiamondCuts})}
            />
            <Field
                name="Size"
                value={configuration.diamondCarats}
                options={options.diamondCarats.map(named("diamondCarats", (value) => `${value} ct`))}
                onChange={(value) => select({diamondCarats: value as DiamondCarats})}
            />
            <Field
                name="Shape"
                value={configuration.diamondShape}
                options={diamondShapes.map(named("diamondShapes"))}
                onChange={(value) => select({diamondShape: value as DiamondShapes})}
            />
            <Field
                name="Color"
                value={configuration.diamondColor}
                options={options.diamondColors.map(named("diamondColors"))}
                onChange={(value) => select({diamondColor: value as DiamondColors})}
            />
        </>
    );
    const jewelryFields = (
        <>
            <Field
                name="Jewelry"
                value={jewelryType ?? NO_JEWELRY}
                options={[
                    // a jewelry product is never just a diamond (unless no diamond fits it at all)
                    ...(jewelryRequired && jewelryType !== null ? [] : [{value: NO_JEWELRY, text: "Diamond only"}]),
                    ...jewelryTypes.map(named("jewelryTypes")).map(({value, text}) => ({
                        value,
                        text: mountable.includes(value as JewelryType) ? text : `${text} (not for this shape)`,
                        disabled: !mountable.includes(value as JewelryType),
                    })),
                ]}
                onChange={(value) => select({jewelryType: value === NO_JEWELRY ? null : value as JewelryType})}
            />
            {jewelryType !== null && (
                <>
                    <Field
                        name="Setting"
                        value={configuration.jewelrySlot as JewelrySlot}
                        options={plain(ConfigurationResolver.getCompatibleSlots(configuration.diamondShape, jewelryType))}
                        onChange={(value) => select({jewelrySlot: value as JewelrySlot})}
                    />
                    <Field
                        name="Metal"
                        value={configuration.metalType as MetalTypes}
                        options={options.metalTypes.map(named("metalTypes"))}
                        onChange={(value) => select({metalType: value as MetalTypes})}
                    />
                </>
            )}
        </>
    );

    return (
        <div
            className={`jewel-configurator${touched ? " jewel-configurator--touched" : ""}`}
            onPointerDown={onTouch}
            onPointerUp={onTouch}
            onPointerCancel={onTouch}
        >
            <style href="jewel-configurator" precedence="default">{STYLES}</style>
            {mounted && panelOpen && (
                <div className="jewel-configurator__panel">
                    {/* the product the user came for first, what goes with it after */}
                    {jewelryRequired ? <>{jewelryFields}{diamondFields}</> : <>{diamondFields}{jewelryFields}</>}
                    {offer.attributes.map(({classId, label: name, choices}, index) => (
                        <Field
                            key={classId}
                            name={name}
                            value={String(choices.findIndex(({attributeId}) => attributeId === attributes[index].attributeId))}
                            options={choices.map((choice, position) => ({value: String(position), text: offer.priced(choice.label, choice.price)}))}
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
                                className="jewel-configurator__tooltip"
                                role="tooltip"
                                style={{top: tooltip.top, left: tooltip.left, right: tooltip.right}}
                            >
                                {tooltip.text}
                            </div>
                        )}
                        <div className="jewel-configurator__controls">
                            <Ribbon title="Camera">
                                <button type="button" aria-label="Rotate left" {...tip("Rotate Left")} onClick={() => scene.current?.rotateBy(-ROTATE_STEP)}>⟲</button>
                                <button type="button" aria-label="Rotate right" {...tip("Rotate Right")} onClick={() => scene.current?.rotateBy(ROTATE_STEP)}>⟳</button>
                                <button type="button" aria-label="Zoom out" {...tip("Zoom Out")} onClick={() => scene.current?.zoomBy(1 / ZOOM_STEP)}>−</button>
                                <button type="button" aria-label="Zoom in" {...tip("Zoom In")} onClick={() => scene.current?.zoomBy(ZOOM_STEP)}>+</button>
                                <label className="jewel-configurator__check">
                                    <input type="checkbox" checked={autoRotate} onChange={(event) => setAutoRotate(event.target.checked)} />
                                    360° rotation
                                </label>
                            </Ribbon>
                            <Ribbon title="Light">
                                <div className="jewel-configurator__light" role="radiogroup" aria-label="Light position">
                                    {LIGHT_POSITIONS.map((position) => (
                                        <input
                                            key={position}
                                            type="radio"
                                            name={`${id}-light`}
                                            aria-label={`Light from the ${position.replace("-", " ")}`}
                                            {...tip(`${titleCase(position)} Light`)}
                                            checked={lightPosition === position}
                                            onChange={() => setLightPosition(position)}
                                        />
                                    ))}
                                </div>
                                <label className="jewel-configurator__check">
                                    <input type="checkbox" checked={ambientLight} onChange={(event) => setAmbientLight(event.target.checked)} />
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
