import {cpSync, createReadStream, existsSync, statSync} from "node:fs";
import {dirname, join, normalize, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import react from "@vitejs/plugin-react";
import {defineConfig, Plugin, ResolvedConfig} from "vite";

const here = dirname(fileURLToPath(import.meta.url));
const assets = resolve(here, "../assets");

/**
 * Puts the repository's `assets` folder at /assets, the way a host site would: served from the
 * folder by the dev server, copied next to the page by a build.
 */
function serveAssets(): Plugin {
    let config: ResolvedConfig;
    return {
        name: "jewel-serve-assets",
        configResolved(resolved) {
            config = resolved;
        },
        closeBundle() {
            // The dev server calls this hook too, when it stops.
            if (config.command === "build") {
                cpSync(assets, resolve(config.root, config.build.outDir, "assets"), {recursive: true});
            }
        },
        configureServer(server) {
            server.middlewares.use("/assets", (request, response, next) => {
                const path = normalize(decodeURIComponent((request.url ?? "").split("?")[0]));
                const file = join(assets, path);
                if (!file.startsWith(assets) || !existsSync(file) || !statSync(file).isFile()) {
                    next();
                    return;
                }
                response.setHeader("Content-Type", "application/json");
                createReadStream(file).pipe(response);
            });
        },
    };
}

// POC page: `make demo` serves it on http://localhost:3000, `pnpm demo:build` builds it into
// demo/dist for GitHub Pages (the release workflow passes the base path of the site as --base).
export default defineConfig({
    root: here,
    plugins: [react(), serveAssets()],
    build: {
        outDir: "dist",
        // Not "assets", the default: that folder of the site holds the 3D assets.
        assetsDir: "bundle",
    },
    server: {
        port: 3000,
        strictPort: true,
    },
});
