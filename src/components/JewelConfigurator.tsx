import {ReactElement, useEffect, useMemo, useRef, useState} from "react";
import {ConfigurationResolver} from "../configuration/ConfigurationResolver";
import {ConfiguratorScene} from "../scene/ConfiguratorScene";
import {DiamondCarats} from "../types/DiamondCarats";
import {DiamondColors} from "../types/DiamondColors";
import {DiamondCuts} from "../types/DiamondCuts";
import {DiamondShapes} from "../types/DiamondShapes";
import {JewelConfiguration} from "../types/JewelConfiguration";
import {JewelrySlot} from "../types/JewelrySlot";
import {JewelryType} from "../types/JewelryType";
import {MetalTypes} from "../types/MetalTypes";
import {STYLES} from "./styles";

export interface JewelConfiguratorProps {
    /** Diamond shapes on offer. Defaults to every shape. */
    diamondShapes?: DiamondShapes[];
    /** Diamond cuts on offer. Defaults to every cut. */
    diamondCuts?: DiamondCuts[];
    /** Carat weights on offer. Defaults to every weight. */
    diamondCarats?: DiamondCarats[];
    /** Diamond colours on offer. Defaults to every colour. */
    diamondColors?: DiamondColors[];
    /** Jewelry types the diamond can be mounted on. Defaults to every type. */
    jewelryTypes?: JewelryType[];
    /** Metals a jewelry piece can be made of. Defaults to every metal. */
    metalTypes?: MetalTypes[];
    /** Called with the initial configuration and again every time it changes. */
    onConfigurationChange?: (configuration: JewelConfiguration) => void;
    /** Folder (URL prefix) the `assets` directory is served from. Defaults to `/assets`. */
    assetsStaticFolderPrefix?: string;
    /** Background of the 3D scene, any CSS colour three.js understands. */
    backgroundColor?: string;
}

const ZOOM_STEP = 0.85;
const ROTATE_STEP = Math.PI / 8;
const NO_JEWELRY = "";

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

const plain = (values: string[]) => values.map((value) => ({value, text: label(value)}));

/**
 * 3D jewelry configurator. Fills its parent element (give the parent a size) and follows it
 * when it resizes. Renders an empty shell on the server; the 3D scene and the controls only
 * exist in the browser.
 */
export function JewelConfigurator(props: JewelConfiguratorProps): ReactElement {
    const {assetsStaticFolderPrefix = "/assets", backgroundColor = "#f3f3f6"} = props;
    const {diamondCuts, diamondCarats, diamondShapes, diamondColors, jewelryTypes, metalTypes} = props;

    // the option lists usually arrive as fresh arrays on every render: compare them by content
    const optionsKey = JSON.stringify([diamondCuts, diamondCarats, diamondShapes, diamondColors, jewelryTypes, metalTypes]);
    const options = useMemo(
        () => ConfigurationResolver.resolveOptions({diamondCuts, diamondCarats, diamondShapes, diamondColors, jewelryTypes, metalTypes}),
        [optionsKey],
    );

    const [selection, setSelection] = useState<Partial<JewelConfiguration>>({});
    const configuration = useMemo(() => ConfigurationResolver.resolve(selection, options), [selection, options]);
    const configurationKey = JSON.stringify(configuration);

    const [mounted, setMounted] = useState(false);
    const [panelOpen, setPanelOpen] = useState(true);
    const [autoRotate, setAutoRotate] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const viewport = useRef<HTMLDivElement>(null);
    const scene = useRef<ConfiguratorScene | null>(null);
    const onChange = useRef(props.onConfigurationChange);
    onChange.current = props.onConfigurationChange;

    useEffect(() => setMounted(true), []);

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
        onChange.current?.(configuration);
    }, [configurationKey]);

    useEffect(() => {
        scene.current?.setAutoRotate(autoRotate);
    }, [autoRotate, assetsStaticFolderPrefix]);

    useEffect(() => {
        scene.current?.setBackgroundColor(backgroundColor);
    }, [backgroundColor, assetsStaticFolderPrefix]);

    const select = (change: Partial<JewelConfiguration>) => setSelection({...configuration, ...change});
    const mountable = ConfigurationResolver.getCompatibleJewelryTypes(configuration.diamondShape, options.jewelryTypes);
    const {jewelryType} = configuration;

    return (
        <div className="jewel-configurator">
            <style href="jewel-configurator" precedence="default">{STYLES}</style>
            {mounted && panelOpen && (
                <div className="jewel-configurator__panel">
                    <Field
                        name="Diamond cut"
                        value={configuration.diamondCut}
                        options={plain(options.diamondCuts)}
                        onChange={(value) => select({diamondCut: value as DiamondCuts})}
                    />
                    <Field
                        name="Size"
                        value={configuration.diamondCarats}
                        options={options.diamondCarats.map((value) => ({value, text: `${value} ct`}))}
                        onChange={(value) => select({diamondCarats: value as DiamondCarats})}
                    />
                    <Field
                        name="Shape"
                        value={configuration.diamondShape}
                        options={plain(options.diamondShapes)}
                        onChange={(value) => select({diamondShape: value as DiamondShapes})}
                    />
                    <Field
                        name="Color"
                        value={configuration.diamondColor}
                        options={plain(options.diamondColors)}
                        onChange={(value) => select({diamondColor: value as DiamondColors})}
                    />
                    <Field
                        name="Jewelry"
                        value={jewelryType ?? NO_JEWELRY}
                        options={[
                            {value: NO_JEWELRY, text: "Diamond only"},
                            ...options.jewelryTypes.map((value) => ({
                                value,
                                text: mountable.includes(value) ? label(value) : `${label(value)} (not for this shape)`,
                                disabled: !mountable.includes(value),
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
                                options={plain(options.metalTypes)}
                                onChange={(value) => select({metalType: value as MetalTypes})}
                            />
                        </>
                    )}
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
                        {error !== null && (
                            <div className="jewel-configurator__status jewel-configurator__status--error" role="alert">{error}</div>
                        )}
                        {error === null && loading && (
                            <div className="jewel-configurator__status" role="status">Loading…</div>
                        )}
                        <div className="jewel-configurator__controls">
                            <button type="button" aria-label="Rotate left" title="Rotate left" onClick={() => scene.current?.rotateBy(-ROTATE_STEP)}>⟲</button>
                            <button type="button" aria-label="Rotate right" title="Rotate right" onClick={() => scene.current?.rotateBy(ROTATE_STEP)}>⟳</button>
                            <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => scene.current?.zoomBy(1 / ZOOM_STEP)}>−</button>
                            <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => scene.current?.zoomBy(ZOOM_STEP)}>+</button>
                            <label className="jewel-configurator__spin">
                                <input type="checkbox" checked={autoRotate} onChange={(event) => setAutoRotate(event.target.checked)} />
                                360° rotation
                            </label>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
