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
    width: 150px;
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
    justify-content: flex-end;
    align-items: center;
    gap: 4px;
    max-width: calc(100% - 16px);
    padding: 6px;
    background: var(--jc-surface);
    border: 1px solid var(--jc-border);
    border-radius: 10px;
    backdrop-filter: blur(8px);
}
.jewel-configurator__spin {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0 4px;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
}
.jewel-configurator__status {
    position: absolute;
    top: 8px;
    right: 8px;
    max-width: calc(100% - 120px);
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
