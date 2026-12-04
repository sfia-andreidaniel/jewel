import react from "@vitejs/plugin-react";
import {defineConfig} from "vitest/config";

// Library build (`make build`) and unit tests (`make test`). The demo has its own config in demo/.
export default defineConfig({
    plugins: [react()],
    build: {
        sourcemap: true,
        lib: {
            entry: "src/index.ts",
            formats: ["es", "cjs"],
            fileName: (format) => (format === "es" ? "jewel-configurator.js" : "jewel-configurator.cjs"),
        },
        rollupOptions: {
            // provided by the host application
            external: ["react", "react/jsx-runtime", "react-dom", /^three($|\/)/],
        },
    },
    test: {
        environment: "jsdom",
        include: ["tests/**/*.test.{ts,tsx}"],
        restoreMocks: true,
        coverage: {
            provider: "v8",
            include: ["src/**/*.{ts,tsx}"],
            reporter: ["text", "html"],
            thresholds: {
                statements: 100,
                branches: 100,
                functions: 100,
                lines: 100,
            },
        },
    },
});
