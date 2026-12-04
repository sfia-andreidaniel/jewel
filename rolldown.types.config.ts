import {defineConfig} from "rolldown";
import {dts} from "rolldown-plugin-dts";

// Last step of the library build (`make build`): tsc emits one declaration file per source file
// into the cache folder below, and this bundles them into the single .d.ts file of the package.
export default defineConfig({
    input: {"jewel-configurator": "node_modules/.cache/jewel-configurator/types/index.d.ts"},
    plugins: [dts({dtsOnly: true, generator: "oxc"})],
    // provided by the host application, the same as in vite.config.ts
    external: ["react", "react/jsx-runtime", "react-dom", /^three($|\/)/],
    output: {dir: "dist"},
});
