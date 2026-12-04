import {BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, Scene} from "three";

/** A light panel: [x, y, z, width, height, depth, brightness]. Brightness above 1 is HDR. */
type Panel = [number, number, number, number, number, number, number];

/**
 * What the jewel reflects. Diamonds and polished metal have almost no colour of their own,
 * they show their surroundings, so this is a photo studio in miniature: a dark room with a
 * large soft box above, strip lights around and a few small hard lights for the sparkle.
 * The contrast between the lights and the dark walls is what makes the facets read.
 */
const PANELS: Panel[] = [
    // ceiling: one soft box and a broken-up grid of smaller lights, with darkness between them
    [0, 9.6, 0, 4.5, 0.2, 4.5, 7],
    [-6, 9.6, -5, 2.2, 0.2, 2.2, 14],
    [6, 9.6, -5.5, 2, 0.2, 3, 12],
    [-6.5, 9.6, 5, 3, 0.2, 2, 12],
    [6, 9.6, 6, 2.4, 0.2, 2.4, 14],
    // walls: strip lights at different heights
    [-9.6, 4, -3, 0.2, 5, 2.2, 9],
    [-9.6, 1, 5, 0.2, 2.5, 3, 6],
    [9.6, 5, 2, 0.2, 3.5, 2.5, 8],
    [9.6, 0.5, -5, 0.2, 3, 2, 5],
    [-3, 5, -9.6, 3, 3, 0.2, 8],
    [5, 2, -9.6, 2, 5, 0.2, 6],
    [3.5, 4.5, 9.6, 2.5, 4, 0.2, 9],
    [-5, 1.5, 9.6, 3, 2.5, 0.2, 6],
    // small hard lights: the pinpoint flashes
    [-2.5, 7.5, 9.6, 0.9, 0.9, 0.2, 40],
    [8, 8.5, -9.6, 0.9, 0.9, 0.2, 40],
    [-9.6, 8, -8, 0.2, 0.9, 0.9, 36],
    [9.6, 8.5, 8, 0.2, 0.9, 0.9, 36],
    // floor: a soft bounce so the underside is not black
    [0, -9.6, 0, 14, 0.2, 14, 1.3],
];

export function createStudioEnvironment(): Scene {
    const scene = new Scene();
    const box = new BoxGeometry(1, 1, 1);

    const room = new Mesh(box, new MeshBasicMaterial({color: new Color(0.3, 0.3, 0.33), side: BackSide}));
    room.scale.setScalar(20);
    scene.add(room);

    for (const [x, y, z, width, height, depth, brightness] of PANELS) {
        const panel = new Mesh(box, new MeshBasicMaterial({color: new Color(brightness, brightness, brightness)}));
        panel.position.set(x, y, z);
        panel.scale.set(width, height, depth);
        scene.add(panel);
    }
    return scene;
}

/** Frees the GPU resources of a scene made by `createStudioEnvironment`. */
export function disposeStudioEnvironment(scene: Scene): void {
    for (const child of scene.children as Mesh[]) {
        (child.material as MeshBasicMaterial).dispose();
    }
    (scene.children[0] as Mesh).geometry.dispose();
}
