import {createReadStream, existsSync, statSync} from "node:fs";
import {dirname, join, normalize, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import react from "@vitejs/plugin-react";
import {defineConfig, Plugin} from "vite";

const here = dirname(fileURLToPath(import.meta.url));
const assets = resolve(here, "../assets");

/** Serves the repository's `assets` folder at /assets, the way a host site would. */
function serveAssets(): Plugin {
    return {
        name: "jewel-serve-assets",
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

// POC page: `make demo` serves it on http://localhost:3000
export default defineConfig({
    root: here,
    plugins: [react(), serveAssets()],
    server: {
        port: 3000,
        strictPort: true,
    },
});
