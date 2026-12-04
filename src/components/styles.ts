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
    gap: 12px;
    /*
     * As wide as what it holds would like to be, up to half of the configurator. The configurator
     * works that width out once, and sets it: it is not to change with what is picked.
     */
    max-width: 50%;
    height: 100%;
    padding: 10px 8px;
    overflow-y: auto;
    /* the room of its scroll bar is kept from the start: what it holds does not move when the bar comes */
    scrollbar-gutter: stable;
    color: #fff;
    /* over the backdrop of the scene, which the configurator paints behind it */
    background: rgba(0, 0, 0, 0.5);
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.4) transparent;
}
.jewel-configurator__section {
    flex: 0 0 auto;
    min-width: 0;
}
.jewel-configurator .jewel-configurator__section-header {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
    height: auto;
    padding: 2px 0;
    text-align: left;
    background: none;
    border: 0;
    border-radius: 4px;
}
.jewel-configurator .jewel-configurator__section-header:hover {
    background: none;
}
/* kept, empty, by the sections without an icon: every title starts at the same place */
.jewel-configurator__section-icon {
    flex: 0 0 16px;
    height: 16px;
}
.jewel-configurator__section-icon svg {
    display: block;
    width: 16px;
    height: 16px;
}
.jewel-configurator__section-title {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
}
/* what is picked in a section which is folded away */
.jewel-configurator__section-value {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
    opacity: 0.75;
}
.jewel-configurator__chevron {
    flex: 0 0 12px;
    width: 12px;
    height: 12px;
    margin-left: auto;
    opacity: 0.75;
    transition: transform 0.15s ease;
}
.jewel-configurator__section-header:hover .jewel-configurator__chevron {
    opacity: 1;
}
/* points down over the choices, and to the side when they are folded away */
.jewel-configurator__section--collapsed .jewel-configurator__chevron {
    transform: rotate(-90deg);
}
.jewel-configurator__rule {
    height: 0;
    margin: 4px 0 0;
    border: 0;
    border-top: 1px solid rgba(255, 255, 255, 0.35);
}
/*
 * Only there while the configurator works out how wide the panel is to be: every array of
 * choices the product may come to show, unseen and taking no height. The widest of them is how
 * wide the panel would like to be.
 */
.jewel-configurator__sizer {
    flex: 0 0 auto;
    height: 0;
    overflow: hidden;
    visibility: hidden;
}
/*
 * One line, however many choices, as wide as the panel is inside: never wider. Choices that
 * leave room on the line share it, a lone one takes it all; choices that are too many for it
 * give way, down to nothing. Both in proportion to how wide each would like to be: giving way
 * does so by itself, sharing the room does through the flex-grow the configurator gives a choice.
 */
.jewel-configurator__choices {
    display: flex;
    margin-top: 6px;
}
.jewel-configurator__choice {
    position: relative;
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    justify-content: center;
    /* it may be cut shorter than what it says */
    min-width: 0;
    min-height: 28px;
    /* clips the price, which goes from edge to edge, to the corners of the button */
    overflow: hidden;
    text-align: center;
    /* whatever a button says, it says on one line */
    white-space: nowrap;
    color: #fff;
    background: #26262b;
    border: 1px solid rgba(255, 255, 255, 0.3);
    cursor: pointer;
    /* a choice which is not the one picked stands back a little */
    opacity: 0.8;
    user-select: none;
}
/* one line between two choices, and round corners at the two ends of the array only */
.jewel-configurator__choice + .jewel-configurator__choice {
    border-left-width: 0;
}
.jewel-configurator__choice:first-child {
    border-top-left-radius: 6px;
    border-bottom-left-radius: 6px;
}
.jewel-configurator__choice:last-child {
    border-top-right-radius: 6px;
    border-bottom-right-radius: 6px;
}
/* the radio button itself is the whole face of the button, unseen */
.jewel-configurator__choice input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: inherit;
}
.jewel-configurator__choice:hover {
    background: #3d3d45;
}
.jewel-configurator__choice:has(input:checked) {
    color: #26262b;
    background: #fff;
    opacity: 1;
}
.jewel-configurator__choice:has(input:disabled) {
    color: rgba(255, 255, 255, 0.45);
    background: #26262b;
    cursor: not-allowed;
}
/*
 * The choice which has the focus is the one which is picked: a group of radio buttons moves the
 * two together. It wears a ring around it, over the edges of its neighbours, which are right
 * against it. With the keyboard or not: a choice which was just clicked has the focus too.
 */
.jewel-configurator__choice:has(input:focus) {
    z-index: 1;
    outline: 2px solid #8fb8ff;
    outline-offset: 1px;
}
/* a line of a choice: one line high, and as wide as the choice is */
.jewel-configurator__choice-name, .jewel-configurator__choice-price, .jewel-configurator__choice-note {
    position: relative;
    flex: 0 0 auto;
    display: block;
    height: calc(1.3em + 3px);
    padding: 1px 0 2px;
    overflow: hidden;
}
.jewel-configurator__choice-name {
    height: calc(1.3em + 8px);
    padding: 4px 0;
}
/*
 * What gives a line the width it would like to have, unseen: its text on one line, and 9px on
 * each side of it. It keeps that width when the choice is given less, and is clipped.
 */
.jewel-configurator__choice-room {
    display: block;
    width: max-content;
    padding: 0 9px;
    visibility: hidden;
}
/*
 * What is read: on one line, over the width the line really has, with "…" for what does not
 * fit. Its room on the sides gives way too when the choice is very narrow.
 */
.jewel-configurator__choice-text {
    position: absolute;
    top: 1px;
    right: min(9px, 12%);
    left: min(9px, 12%);
    overflow: hidden;
    text-overflow: ellipsis;
}
.jewel-configurator__choice-name .jewel-configurator__choice-text {
    top: 4px;
}
/* on the next line, in the colours of the button the other way round */
.jewel-configurator__choice-price {
    color: #26262b;
    font-size: 10px;
    font-variant-numeric: tabular-nums;
    background: #fff;
}
.jewel-configurator__choice:has(input:checked) .jewel-configurator__choice-price {
    color: #fff;
    background: #26262b;
}
/* as high as a price, so the two can share a line */
.jewel-configurator__choice-note {
    font-size: 10px;
    opacity: 0.8;
}
.jewel-configurator button {
    font: inherit;
    color: inherit;
    background: #fff;
    border: 1px solid var(--jc-border);
    border-radius: 6px;
    min-width: 28px;
    height: 28px;
    padding: 0 8px;
    cursor: pointer;
}
.jewel-configurator button:hover {
    background: #f1f1f4;
}
.jewel-configurator button:focus-visible, .jewel-configurator input:focus-visible {
    outline: 2px solid #2f6fed;
    outline-offset: 1px;
}
.jewel-configurator .jewel-configurator__section-header:focus-visible {
    outline-color: #8fb8ff;
}
.jewel-configurator .jewel-configurator__toggle {
    position: absolute;
    top: 8px;
    left: 8px;
    /* dark over the scene, like the property panel it shows and hides: what it says is light */
    color: #fff;
    background: rgba(0, 0, 0, 0.5);
    border-color: rgba(255, 255, 255, 0.18);
}
.jewel-configurator .jewel-configurator__toggle:hover {
    background: rgba(0, 0, 0, 0.65);
}
.jewel-configurator .jewel-configurator__toggle:focus-visible {
    outline-color: #8fb8ff;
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
    /* in a configurator too small for it, it stays inside and scrolls */
    max-height: calc(100% - 16px);
    /* clips the dividers that are not between two ribbons, see below */
    overflow: hidden auto;
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.4) transparent;
    /* dark over the scene, like the property panel: what it holds is light */
    color: #fff;
    background: rgba(0, 0, 0, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 10px;
    backdrop-filter: blur(8px);
    --jc-divider: #6b6b73;
    /*
     * Out of the way until asked for: by a mouse over the configurator, a finger on it, or the
     * keyboard on one of its controls. The configurator says when, as it also moves the jewel out
     * from under the bar then.
     */
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s ease;
}
.jewel-configurator--controls-open .jewel-configurator__controls {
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
    /*
     * The controls, with what they say and the room between them, are one and a half times the
     * size they are written in here: a button is 42px, and nothing is under 32px, the least a
     * finger needs. The bar around them, and the titles of its ribbons, are not.
     */
    zoom: 1.5;
}
/*
 * Four lamps, each in the corner its light comes from and turned to the middle of the four. The
 * one which is lit is where the jewel is lit from; the others are off, and dim. A lamp is 32px
 * each way once the bar has zoomed it, the least a finger needs.
 */
.jewel-configurator__light {
    display: grid;
    grid-template-columns: repeat(2, calc(32px / 1.5));
    grid-template-rows: repeat(2, calc(32px / 1.5));
}
.jewel-configurator__lamp {
    position: relative;
    color: rgba(255, 255, 255, 0.5);
    border-radius: 3px;
}
.jewel-configurator__lamp:hover {
    color: #fff;
}
.jewel-configurator__lamp:has(input:checked) {
    color: #ffcf40;
    filter: drop-shadow(0 0 2px rgba(255, 207, 64, 0.8));
}
/* the radio button itself is unseen, so the lamp wears its focus ring */
.jewel-configurator__lamp:has(input:focus-visible) {
    outline: 2px solid #8fb8ff;
    outline-offset: 1px;
}
.jewel-configurator__lamp svg {
    display: block;
    width: 100%;
    height: 100%;
}
.jewel-configurator__lamp-shade {
    fill: currentColor;
    stroke: currentColor;
    stroke-width: 0.8;
    stroke-linejoin: round;
}
/* only a lamp which is lit has rays */
.jewel-configurator__lamp-rays {
    fill: none;
    stroke: currentColor;
    stroke-width: 1;
    stroke-linecap: round;
    opacity: 0;
}
.jewel-configurator__lamp:has(input:checked) .jewel-configurator__lamp-rays {
    opacity: 1;
}
.jewel-configurator__controls button {
    color: #fff;
    background: #26262b;
    border-color: rgba(255, 255, 255, 0.3);
}
.jewel-configurator__controls button:hover {
    background: #3d3d45;
}
.jewel-configurator__controls button:focus-visible, .jewel-configurator__controls input:focus-visible {
    outline-color: #8fb8ff;
}
/* the radio button itself is the whole face of the lamp, unseen */
.jewel-configurator__lamp input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
}
.jewel-configurator__backgrounds {
    display: flex;
    gap: 6px;
    padding: 0 3px;
}
.jewel-configurator__backgrounds input {
    appearance: none;
    /* 32px each way once the bar has zoomed it, as a lamp is */
    width: calc(32px / 1.5);
    height: calc(32px / 1.5);
    margin: 0;
    border: 1px solid rgba(255, 255, 255, 0.5);
    border-radius: 3px;
    cursor: pointer;
}
.jewel-configurator__backgrounds input:checked {
    box-shadow: 0 0 0 2px #26262b, 0 0 0 4px #8fb8ff;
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
/* its top is then the bottom of the control it names */
.jewel-configurator__tooltip--below {
    transform: translateY(6px);
}
/*
 * A switch of the bar: a checkbox drawn as what it switches, and what it says. The drawing is
 * dim while the switch is off and lit while it is on, the way a lamp of the light picker is.
 */
.jewel-configurator__check {
    position: relative;
    display: flex;
    align-items: center;
    gap: 4px;
    /* as high as a button of the bar: all of it is the checkbox, to a finger */
    min-height: 28px;
    padding: 0 4px;
    /* what it says is not a control: it stays the size of the text of the configurator, 12px once the bar has zoomed it */
    font-size: 8px;
    white-space: nowrap;
    border-radius: 4px;
    cursor: pointer;
    user-select: none;
}
/* the checkbox itself is the whole face of the switch, unseen: the switch wears its focus ring */
.jewel-configurator__check input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: inherit;
}
.jewel-configurator__check:has(input:focus-visible) {
    outline: 2px solid #8fb8ff;
    outline-offset: 1px;
}
/* 32px each way once the bar has zoomed it, as a lamp is */
.jewel-configurator__check svg {
    flex: 0 0 auto;
    width: calc(32px / 1.5);
    height: calc(32px / 1.5);
    color: rgba(255, 255, 255, 0.5);
}
.jewel-configurator__check:hover svg {
    color: #fff;
}
.jewel-configurator__check:has(input:checked) svg {
    color: #ffcf40;
    filter: drop-shadow(0 0 2px rgba(255, 207, 64, 0.8));
}
.jewel-configurator__switch-body {
    fill: currentColor;
    stroke: currentColor;
    stroke-width: 0.8;
    stroke-linejoin: round;
}
.jewel-configurator__switch-lines, .jewel-configurator__switch-rays {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.2;
    stroke-linecap: round;
    stroke-linejoin: round;
}
/* only a switch which is on has them */
.jewel-configurator__switch-rays {
    opacity: 0;
}
.jewel-configurator__check:has(input:checked) .jewel-configurator__switch-rays {
    opacity: 1;
}
.jewel-configurator__corner {
    position: absolute;
    top: 8px;
    right: 8px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 6px;
    /* leaves the other corner to the options button: what is here stays inside the configurator */
    max-width: calc(100% - 112px);
}
.jewel-configurator__price {
    /* on one line, as wide as the corner at most: a price too long for it is cut short with "…" */
    max-width: 100%;
    overflow: hidden;
    padding: 4px 9px;
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
    /* dark over the scene too, lighter than the options button: it is read, not pressed */
    color: #fff;
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid rgba(255, 255, 255, 0.18);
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
