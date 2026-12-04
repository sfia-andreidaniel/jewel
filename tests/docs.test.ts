// @vitest-environment node
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {describe, expect, it} from "vitest";
import * as api from "../src";

// README.md, AGENT_GUIDE.md and CLAUDE.md are generated from the code (the `sync-docs` skill in
// .claude/skills). These tests cannot tell whether what they say is true, but they fail when
// something was added to the project and the docs were not regenerated.
const root = join(__dirname, "..");
const read = (file: string) => readFileSync(join(root, file), "utf-8");

const readme = read("README.md");
const guide = read("AGENT_GUIDE.md");
const claude = read("CLAUDE.md");
const manifest = JSON.parse(read("package.json"));

/** The names a text has in backticks, alone or at the start of a call or a member access: `name`, `name(…)`, `name.member`. */
function named(text: string): Set<string> {
    return new Set([...text.matchAll(/`([\w.-]+)/g)].flatMap(([, name]) => [name, name.split(".")[0]]));
}

/** Every name `src/index.ts` exports, types included. */
function publicExports(): string[] {
    return [...read("src/index.ts").matchAll(/export (?:type )?\{([^}]+)}/g)]
        .flatMap(([, names]) => names.split(","))
        .map((name) => name.trim())
        .filter((name) => name !== "");
}

/** The props of the component, from its interface. */
function componentProps(): string[] {
    const source = read("src/components/JewelConfigurator.tsx");
    const body = /export interface JewelConfiguratorProps \{\n([\s\S]*?)\n}/.exec(source) as RegExpExecArray;
    return [...body[1].matchAll(/^ {4}(\w+)\??:/gm)].map(([, prop]) => prop);
}

/** The targets of the Makefile. */
function makeTargets(): string[] {
    return [...read("Makefile").matchAll(/^([a-z][\w-]*):/gm)].map(([, target]) => target);
}

describe("the docs follow the code", () => {
    it("finds what it checks the docs against", () => {
        expect(publicExports()).toContain("JewelConfigurator");
        expect(publicExports()).toContain("ProductConfigurationChoices");
        expect(componentProps()).toContain("config");
        expect(makeTargets()).toContain("test");
    });

    it("the agent guide names every public export", () => {
        const names = named(guide);
        expect(publicExports().filter((name) => !names.has(name))).toEqual([]);
    });

    it("the agent guide and the README name every prop of the component", () => {
        for (const text of [guide, readme]) {
            const names = named(text);
            expect(componentProps().filter((prop) => !names.has(prop))).toEqual([]);
        }
    });

    it("the agent guide lists every value of every enum", () => {
        const names = named(guide);
        const enums = Object.entries(api).filter(([, value]) => typeof value === "object");
        expect(enums.length).toBeGreaterThan(0);
        for (const [name, values] of enums) {
            const missing = Object.values(values as Record<string, string>).filter((value) => !names.has(value));
            expect(missing, name).toEqual([]);
        }
    });

    it("the README and CLAUDE.md list every make target", () => {
        for (const text of [readme, claude]) {
            expect(makeTargets().filter((target) => !text.includes(`\`make ${target}\``))).toEqual([]);
        }
    });

    it("the three files name the package", () => {
        for (const text of [readme, guide, claude]) {
            expect(text).toContain(manifest.name);
        }
    });

    it("the agent guide ships in the package", () => {
        expect(manifest.files).toContain("AGENT_GUIDE.md");
    });
});
