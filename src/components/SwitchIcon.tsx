import {ReactElement} from "react";

/** What the control bar switches on and off, and so draws: the 360° rotation of the jewel and the ambient light. */
export type SwitchIconName = "rotation" | "ambient-light";

/**
 * What each icon draws in its 16 × 16 box, in the colour of the switch: what is there on or off,
 * and then what only shows while the switch is on.
 */
const ICONS: Record<SwitchIconName, ReactElement> = {
    /** A stone, and an arrow that goes all the way around it. The marks of its turning show while it turns. */
    rotation: (
        <>
            <path className="jewel-configurator__switch-body" d="M8 5.9 9.9 8 8 10.4 6.1 8z" />
            <path className="jewel-configurator__switch-lines" d="M11.5 3.8A5.5 5.5 0 1 1 6.1 2.8M3.7 1.9l2.4.9-1.3 2.3" />
            <path className="jewel-configurator__switch-rays" d="M8.6 1.1q1.6.2 2.9 1M14.6 6.2q.4 1.8 0 3.6" />
        </>
    ),
    /** A light bulb. Its rays show while it is lit. */
    "ambient-light": (
        <>
            <path className="jewel-configurator__switch-body" d="M8 4.5a3 3 0 0 0-1.8 5.4c.4.3.6.8.6 1.3h2.4c0-.5.2-1 .6-1.3A3 3 0 0 0 8 4.5z" />
            <path className="jewel-configurator__switch-lines" d="M6.9 12.8h2.2M7.4 14.3h1.2" />
            <path className="jewel-configurator__switch-rays" d="M8 1.2v1.6M1.7 7.5h1.6M12.7 7.5h1.6M3.7 3.2l1.1 1.1M12.3 3.2l-1.1 1.1" />
        </>
    ),
};

/** The icon of a switch of the control bar, which stands where the box of its checkbox would be. */
export function SwitchIcon({name}: {name: SwitchIconName}): ReactElement {
    return <svg viewBox="0 0 16 16" data-switch={name} aria-hidden="true">{ICONS[name]}</svg>;
}
