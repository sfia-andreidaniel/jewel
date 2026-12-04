import {ReactElement} from "react";
import {LightPosition} from "../scene/LightPosition";

/** How the lamp of the top left corner is turned over, in its 16 × 16 box, to become the lamp of another corner. */
const FLIPS: Record<LightPosition, string | undefined> = {
    [LightPosition.TOP_LEFT]: undefined,
    [LightPosition.TOP_RIGHT]: "translate(16 0) scale(-1 1)",
    [LightPosition.BOTTOM_LEFT]: "translate(0 16) scale(1 -1)",
    [LightPosition.BOTTOM_RIGHT]: "translate(16 16) scale(-1 -1)",
};

/**
 * A lamp in the corner the light comes from, turned to the opposite corner: in the 2 × 2 light
 * picker, the four of them shine on its middle, as the lights do on the jewel. The lamp is drawn
 * lying along x, its mount and its shade first and its three rays after them, and then turned to the diagonal of its box.
 */
export function LightIcon({position}: {position: LightPosition}): ReactElement {
    return (
        <svg viewBox="0 0 16 16" data-lamp={position} aria-hidden="true">
            <g transform={FLIPS[position]}>
                <g transform="translate(3.1 3.1) rotate(45) scale(1.2)">
                    <path className="jewel-configurator__lamp-shade" d="M-1.2-1H0v-.6c2 0 4.6-1 5.2-2.4v8C4.6 2.6 2 1.6 0 1.6V1h-1.2z" />
                    <path className="jewel-configurator__lamp-rays" d="M7.8 0h2.4M7.3-3l2-1.2M7.3 3l2 1.2" />
                </g>
            </g>
        </svg>
    );
}
