import {ReactElement, ReactNode} from "react";

/** The sections of the property panel the configurator knows, and so has an icon for. */
export type SectionIconName = "cut" | "size" | "shape" | "color" | "jewelry" | "setting" | "metal";

/** A drawing in lines, in the colour of the text it sits next to. */
function outline(children: ReactNode): ReactElement {
    return (
        <g fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">{children}</g>
    );
}

/** What each icon draws in its 16 × 16 box. `id` keeps the gradients of one icon apart from the next one's. */
const ICONS: Record<SectionIconName, (id: string) => ReactElement> = {
    /** A brilliant seen from the side, with its facets. */
    cut: () => outline(
        <>
            <path d="M4 2.5h8l3 3.5-7 8.5L1 6z" />
            <path d="M1 6h14M4 2.5 5.5 6 8 2.5 10.5 6 12 2.5M5.5 6 8 14.5 10.5 6" />
        </>,
    ),
    /** The same stone, small and large. */
    size: () => outline(
        <>
            <path d="M1.5 10.5h3L5.8 12 3 15 .2 12z" />
            <path d="M7 3.5h6l2.5 3-5.5 7-5.5-7z" />
            <path d="M4.5 6.5h11" />
        </>,
    ),
    /** Two of the outlines a stone can have. */
    shape: () => outline(
        <>
            <rect x="1.5" y="6" width="8" height="8" rx="1" />
            <circle cx="10.5" cy="5.5" r="4" />
        </>,
    ),
    /** A ball of gold, lit from the top left. */
    color: (id) => (
        <>
            <defs>
                <radialGradient id={`${id}-ball`} cx="0.36" cy="0.3" r="0.8">
                    <stop offset="0" stopColor="#fff7d6" />
                    <stop offset="0.35" stopColor="#f2c063" />
                    <stop offset="0.75" stopColor="#b07d1c" />
                    <stop offset="1" stopColor="#5f3f06" />
                </radialGradient>
            </defs>
            <circle cx="8" cy="8" r="6.5" fill={`url(#${id}-ball)`} />
            <ellipse cx="5.6" cy="5" rx="1.8" ry="1.1" fill="#fff" fillOpacity="0.7" transform="rotate(-35 5.6 5)" />
        </>
    ),
    /** A ring with its stone. */
    jewelry: () => outline(
        <>
            <circle cx="8" cy="10.5" r="4.5" />
            <path d="M6.3 1.5h3.4L11 3.1 8 6 5 3.1z" />
        </>,
    ),
    /** A stone held in its mount. */
    setting: () => outline(
        <>
            <path d="M5.5 3h5l2 2.2L8 10.5 3.5 5.2z" />
            <path d="M2 4.5V8c0 3.5 2.5 5.5 6 5.5s6-2 6-5.5V4.5M8 13.5v2" />
        </>,
    ),
    /** A square of polished gold. */
    metal: (id) => (
        <>
            <defs>
                <linearGradient id={`${id}-plate`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fff1b8" />
                    <stop offset="0.45" stopColor="#f2c063" />
                    <stop offset="1" stopColor="#9c6a12" />
                </linearGradient>
            </defs>
            <rect x="1.5" y="1.5" width="13" height="13" rx="2" fill={`url(#${id}-plate)`} stroke="#7a520c" strokeWidth="0.5" />
            <path d="M3.5 9.5l6-6" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />
        </>
    ),
};

/** The icon in front of the title of a section the configurator knows. `id` is unique on the page. */
export function SectionIcon({name, id}: {name: SectionIconName; id: string}): ReactElement {
    return <svg viewBox="0 0 16 16" data-icon={name}>{ICONS[name](id)}</svg>;
}
