import {BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, Scene} from "three";

/** A light panel: [x, y, width, height, brightness]. Brightness above 1 is HDR. */
type Panel = [number, number, number, number, number];

/** How far from the jewel (at the origin) the light hangs. */
const LIGHT_DISTANCE = 9.6;
/** What the room gives off with only the lamp on: just enough for the dark side of the jewel to keep its outline. */
const DARK_ROOM = 0.03;
/** The same with the ambient light on: an even glow from all around, filling in what the lamp does not reach. */
const AMBIENT_ROOM = 0.2;

/**
 * The one light in the room, a lamp hanging on the +Z axis and facing the jewel. Diamonds and
 * polished metal have almost no colour of their own, they show their surroundings, so the lamp
 * is built like a photographer's: a soft box that models the metal, a hot core and a few small
 * hard bulbs around it for the pinpoint flashes in the facets.
 */
const LAMP: Panel[] = [
    // the soft box, brightest in the middle and fading out towards its edges
    [0, 0, 64, 64, 0.1],
    [0, 0, 40, 40, 0.18],
    [0, 0, 26, 26, 0.3],
    [0, 0, 19, 19, 0.8],
    [0, 0, 13, 13, 2],
    [0, 0, 8, 8, 5],
    [0, 0, 4, 4, 12],
    [0, 0, 1.6, 1.6, 45],
    // small hard bulbs: the pinpoint flashes
    [-4.6, 3.4, 0.7, 0.7, 60],
    [4.4, 4, 0.7, 0.7, 60],
    [-4.2, -4.2, 0.7, 0.7, 50],
    [4.8, -3.2, 0.7, 0.7, 50],
    [-8.5, -0.8, 0.6, 0.6, 45],
    [8.8, 0.6, 0.6, 0.6, 45],
    [0.6, 8.6, 0.6, 0.6, 45],
    [-0.8, -8.8, 0.6, 0.6, 45],
];

/**
 * What the jewel reflects: a dark room with a single lamp in it, and optionally an ambient
 * light, which has no direction: the whole room glows a little. The lamp hangs on the +Z
 * axis; rotate the environment to light the jewel from somewhere else.
 */
export function createStudioEnvironment(ambientLight: boolean): Scene {
    const scene = new Scene();
    const box = new BoxGeometry(1, 1, 1);

    const room = new Mesh(box, new MeshBasicMaterial({color: new Color().setScalar(ambientLight ? AMBIENT_ROOM : DARK_ROOM), side: BackSide}));
    room.scale.setScalar(80);
    scene.add(room);

    LAMP.forEach(([x, y, width, height, brightness], index) => {
        const panel = new Mesh(box, new MeshBasicMaterial({color: new Color().setScalar(brightness)}));
        // each panel a little in front of the previous one, so the bulbs are not hidden by the soft box
        panel.position.set(x, y, LIGHT_DISTANCE - index * 0.05);
        panel.scale.set(width, height, 0.04);
        scene.add(panel);
    });
    return scene;
}

/** Frees the GPU resources of a scene made by `createStudioEnvironment`. */
export function disposeStudioEnvironment(scene: Scene): void {
    for (const child of scene.children as Mesh[]) {
        (child.material as MeshBasicMaterial).dispose();
    }
    (scene.children[0] as Mesh).geometry.dispose();
}
