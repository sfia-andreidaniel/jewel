# Jewel configurator

An embeddable 3D jewelry configurator: a React 19 component (`JewelConfigurator`) that draws a
diamond with three.js, alone or set on a ring or an earring. It is published as the npm package
`@sfia-andreidaniel/jewel-configurator` on GitHub Packages; the 3D assets are released
separately, as a zip on each GitHub release.

This file is for working on this repository. How to embed the library in another project is in
[AGENT_GUIDE.md](AGENT_GUIDE.md), which ships in the package.

## Commands

Use the Makefile: it switches to Node 26 (`.nvmrc`) through nvm before running pnpm.

| Command        | What it does                                               |
|----------------|------------------------------------------------------------|
| `make install` | installs the dependencies                                  |
| `make test`    | runs the unit tests; 100% coverage of `src/` is required   |
| `make demo`    | serves the demo page on http://localhost:3000              |
| `make build`   | builds the package into `dist/`                            |
| `make assets`  | regenerates the 3D models in `assets/` with Blender        |

`pnpm typecheck` checks the types of `src`, `tests`, `demo` and `tools`. `pnpm demo:build` builds
the demo page into `demo/dist/`, with a copy of `assets/` in it.

## Layout

- `src/index.ts`: the public API. Everything a host project can import is exported here, and
  `tests/index.test.ts` lists the runtime exports.
- `src/components/`: `JewelConfigurator.tsx` (the component, its property panel and control bar),
  its icons, and `styles.ts` (the stylesheet, a string scoped under `.jewel-configurator`).
- `src/configuration/`: `ProductOffer` (what the shop sells, from the `config` prop),
  `ConfigurationResolver` (keeps a selection valid), `PriceCalculator`.
- `src/compatibilities/`: which diamond shape fits which setting, which setting exists for
  which jewelry type.
- `src/scene/`, `src/assets/`: the three.js scene, and loading the assets over HTTP.
- `src/types/`: the enums and the types of the public API.
- `assets/`: generated glTF models and JSON material definitions. Not part of the npm package.
- `tools/blender/`: the Python scripts that generate `assets/`. `tools/release/`: version picking.
- `demo/`: the demo page, two products of a shop, live at
  https://sfia-andreidaniel.github.io/jewel/. `tests/`: vitest, one file per class.
- `specs/`: what was asked for, one numbered file per feature.

## Rules

- **Specs.** Work is driven by `specs/NNN.md`. A later prompt that changes the product is added to
  the spec being worked on as a new `## Follow-up N` chapter, in the user's own wording, with
  bullets only for decisions made while implementing. A prompt that only fixes the result of the
  previous one gets no chapter.
- **Tests.** Every change to `src/` keeps coverage at 100% (statements, branches, functions,
  lines). The release runs the tests and stops when they fail.
- **Docs.** `README.md`, `AGENT_GUIDE.md` and this file are generated from the code. After any
  change to the project, run the `sync-docs` skill before reporting the work as done.
  `tests/docs.test.ts` fails when they miss an export, a prop, an enum value or a make target.
- **Assets and compatibilities stay in sync.** `DiamondCompatibility` and `SlotCompatibility`
  mirror `SHAPE_SLOTS` and `JEWELRY_SLOTS` in `tools/blender/settings.py`; a new enum value needs
  its asset files. `tests/assets.test.ts` checks both. Do not edit files in `assets/` by hand:
  change the generator and run `make assets`.
- **Public API.** A new export goes through `src/index.ts`. `three`, `react` and `react-dom` stay
  external to the bundle (`vite.config.ts`).
- **Releases.** Every push to `main` publishes a new patch version, then deploys the demo page
  to GitHub Pages (`.github/workflows/release.yml`). Commit and push only when asked. The version
  in `package.json` is not bumped for a patch release.
- **The demo runs under a sub-path.** On GitHub Pages it is served from `/jewel/`: in `demo/`,
  build URLs from `import.meta.env.BASE_URL`, never from `/`.
- **The repository is public.** No tokens, credentials or private data in commits, specs or docs.

## Code style

TypeScript, strict. Four spaces, double quotes, no spaces inside import braces. Logic lives in
classes with static methods, one class per file, the file named after the class. Comments say
why, in plain sentences, the way the existing ones do.
