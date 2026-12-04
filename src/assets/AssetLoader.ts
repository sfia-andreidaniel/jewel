import {Group} from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";

/**
 * Loads assets over HTTP. All assets are JSON: plain `.json` definitions and `.gltf`
 * models with embedded buffers. Every URL is fetched and parsed once and shared by all
 * configurators on the page.
 */
export class AssetLoader {

    private static readonly texts = new Map<string, Promise<string>>();
    private static readonly models = new Map<string, Promise<Group>>();

    /** Forgets everything loaded so far. */
    public static clear(): void {
        AssetLoader.texts.clear();
        AssetLoader.models.clear();
    }

    public static async loadJson<T>(url: string): Promise<T> {
        return JSON.parse(await AssetLoader.loadText(url)) as T;
    }

    /** Resolves to a fresh copy of the model's scene; geometry is shared between copies. */
    public static async loadModel(url: string): Promise<Group> {
        let model = AssetLoader.models.get(url);
        if (!model) {
            model = AssetLoader.loadText(url)
                .then((text) => new GLTFLoader().parseAsync(text, ""))
                .then((gltf) => gltf.scene);
            AssetLoader.remember(AssetLoader.models, url, model);
        }
        return (await model).clone(true);
    }

    private static loadText(url: string): Promise<string> {
        let text = AssetLoader.texts.get(url);
        if (!text) {
            text = fetch(url).then((response) => {
                if (!response.ok) {
                    throw new Error(`Could not load ${url} (HTTP ${response.status})`);
                }
                return response.text();
            });
            AssetLoader.remember(AssetLoader.texts, url, text);
        }
        return text;
    }

    /** Caches a pending load, and drops it again if it fails so it can be retried. */
    private static remember<T>(cache: Map<string, Promise<T>>, url: string, pending: Promise<T>): void {
        cache.set(url, pending);
        pending.catch(() => cache.delete(url));
    }

}
