/** Styles of the configurator, scoped under `.jewel-configurator`. Rendered once per page by React. */
export const STYLES = `
.jewel-configurator {
    position: relative;
    display: flex;
    width: 100%;
    height: 100%;
    overflow: hidden;
    box-sizing: border-box;
    color: #1d1d1f;
    font: 12px/1.3 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --jc-surface: rgba(255, 255, 255, 0.86);
    --jc-border: rgba(0, 0, 0, 0.14);
    --jc-divider: #9a9aa2;
}
.jewel-configurator *, .jewel-configurator *::before, .jewel-configurator *::after {
    box-sizing: border-box;
}
.jewel-configurator__stage {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
}
.jewel-configurator__viewport {
    position: absolute;
    inset: 0;
    touch-action: none;
}
.jewel-configurator__panel {
    flex: 0 0 auto;
    display: flex;
    flex-direction: column;
    gap: 6px;
    /* wide enough for a name of the shop followed by its price */
    width: 200px;
    max-width: 45%;
    height: 100%;
    padding: 8px;
    overflow-y: auto;
    background: #fff;
    border-right: 1px solid var(--jc-border);
}
.jewel-configurator__field {
    display: flex;
    flex-direction: column;
    gap: 2px;
}
.jewel-configurator__label {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    opacity: 0.65;
}
.jewel-configurator select, .jewel-configurator button {
    font: inherit;
    color: inherit;
    background: #fff;
    border: 1px solid var(--jc-border);
    border-radius: 6px;
}
.jewel-configurator select {
    width: 100%;
    padding: 4px 6px;
}
.jewel-configurator button {
    min-width: 28px;
    height: 28px;
    padding: 0 8px;
    cursor: pointer;
}
.jewel-configurator button:hover {
    background: #f1f1f4;
}
.jewel-configurator select:focus-visible, .jewel-configurator button:focus-visible, .jewel-configurator input:focus-visible {
    outline: 2px solid #2f6fed;
    outline-offset: 1px;
}
.jewel-configurator .jewel-configurator__toggle {
    position: absolute;
    top: 8px;
    left: 8px;
    background: var(--jc-surface);
}
.jewel-configurator__controls {
    position: absolute;
    right: 8px;
    bottom: 8px;
    display: flex;
    flex-wrap: wrap;
    /* the ribbons are 2px apart, across and down: that is where their dividers go */
    gap: 2px;
    max-width: calc(100% - 16px);
    /* clips the dividers that are not between two ribbons, see below */
    overflow: hidden;
    background: var(--jc-surface);
    border: 1px solid var(--jc-border);
    border-radius: 10px;
    backdrop-filter: blur(8px);
    /* out of the way until asked for: on hover with a mouse, on touch without one */
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s ease;
}
@media (hover: hover) {
    .jewel-configurator:hover .jewel-configurator__controls {
        opacity: 1;
        pointer-events: auto;
    }
}
.jewel-configurator--touched .jewel-configurator__controls,
.jewel-configurator__controls:has(:focus-visible) {
    opacity: 1;
    pointer-events: auto;
}
.jewel-configurator__ribbon {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    max-width: 100%;
    padding: 6px 8px;
    /*
     * A 2px divider on the left of and above every ribbon (and in the corner between the two),
     * in the gap to its neighbour. However the bar wraps, a ribbon with no neighbour on that
     * side sits against the edge of the bar, which clips the divider away.
     */
    box-shadow: -2px 0 0 var(--jc-divider), 0 -2px 0 var(--jc-divider), -2px -2px 0 var(--jc-divider);
}
.jewel-configurator__ribbon-title {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    opacity: 0.65;
}
.jewel-configurator__ribbon-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    min-height: 28px;
}
.jewel-configurator__light {
    display: grid;
    grid-template-columns: repeat(2, 16px);
    grid-template-rows: repeat(2, 13px);
    gap: 2px;
}
.jewel-configurator__light input {
    appearance: none;
    width: 100%;
    height: 100%;
    margin: 0;
    background: #2a2a30;
    border-radius: 3px;
    cursor: pointer;
}
.jewel-configurator__light input:hover {
    background: #55555e;
}
.jewel-configurator__light input:checked {
    background: #fff3c4;
    box-shadow: 0 0 0 1px #d9a400, 0 0 6px #ffcf40;
}
.jewel-configurator__backgrounds {
    display: flex;
    gap: 6px;
    padding: 0 3px;
}
.jewel-configurator__backgrounds input {
    appearance: none;
    width: 18px;
    height: 18px;
    margin: 0;
    border: 1px solid rgba(0, 0, 0, 0.4);
    border-radius: 3px;
    cursor: pointer;
}
.jewel-configurator__backgrounds input:checked {
    box-shadow: 0 0 0 2px #fff, 0 0 0 4px #2f6fed;
}
.jewel-configurator__tooltip {
    position: absolute;
    z-index: 1;
    /* its top is the top of the control it names: sit just above that */
    transform: translateY(calc(-100% - 6px));
    padding: 3px 7px;
    color: #fff;
    font-size: 11px;
    white-space: nowrap;
    background: rgba(20, 20, 24, 0.92);
    border-radius: 5px;
    pointer-events: none;
}
.jewel-configurator__check {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0 4px;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
}
.jewel-configurator__corner {
    position: absolute;
    top: 8px;
    right: 8px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 6px;
    /* leaves the other corner to the options button */
    max-width: calc(100% - 112px);
}
.jewel-configurator__price {
    padding: 4px 9px;
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    /* a long price in a narrow configurator wraps rather than cover the options button */
    text-align: right;
    background: var(--jc-surface);
    border: 1px solid var(--jc-border);
    border-radius: 14px;
    backdrop-filter: blur(8px);
}
.jewel-configurator__status {
    padding: 4px 8px;
    background: var(--jc-surface);
    border: 1px solid var(--jc-border);
    border-radius: 999px;
}
.jewel-configurator__status--error {
    color: #a3131f;
    border-radius: 10px;
}
`;
