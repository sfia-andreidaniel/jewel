# Jewel configurator

An embeddable 3D jewelry configurator: a React component that draws a diamond, alone or set on a
ring or an earring, with three.js, and lets the visitor configure it.

The library is an npm package. The 3D models and materials it draws (the assets) are not part of
the package: they are downloaded separately and served by the site that embeds the configurator.

The repository is public: the source code can be read and cloned from anywhere, without an account.

Live demo: https://sfia-andreidaniel.github.io/jewel/

| Document                         | For whom                                                              |
|----------------------------------|-----------------------------------------------------------------------|
| this file                        | people who embed the library, or work on it                           |
| [AGENT_GUIDE.md](AGENT_GUIDE.md) | an AI agent that embeds the library in another project                |
| [CLAUDE.md](CLAUDE.md)           | an AI agent (Claude Code) that works on this repository               |

## Install the library

The package is hosted on GitHub Packages, not on npmjs.com. Tell npm where the `@sfia-andreidaniel`
scope lives, in the `.npmrc` of your project:

```ini
@sfia-andreidaniel:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

`GITHUB_TOKEN` is an environment variable holding a GitHub personal access token (classic) with
the `read:packages` scope. GitHub Packages asks for one on every install, even though the
repository is public. Keep the token out of the `.npmrc` you commit.

```bash
npm install @sfia-andreidaniel/jewel-configurator
```

`react` and `react-dom` (19) are peer dependencies. The package comes with its type definitions.

## Download the assets

Each release on GitHub carries `jewel-assets.zip`. Take the one of the version you installed:

```bash
gh release download v0.0.0 --repo sfia-andreidaniel/jewel --pattern jewel-assets.zip
```

Or download it from the [releases page](https://github.com/sfia-andreidaniel/jewel/releases).
Unzip it into the folder your site serves static files from. It holds one folder, `assets`:

```bash
unzip jewel-assets.zip -d public
```

## Use it

```tsx
import {DiamondShapes, JewelConfigurator, ProductConfigurationChoices} from "@sfia-andreidaniel/jewel-configurator";

const product: ProductConfigurationChoices<"EUR"> = {
    currency: "EUR",
    type: "diamond",
    diamond: {
        shapes: [
            {classId: 1, choice: DiamondShapes.SHAPE_OVAL, label: "Oval", price: {valueInCents: 8450}},
            {classId: 1, choice: DiamondShapes.SHAPE_PEAR, label: "Pear", price: {valueInCents: 10000}},
        ],
    },
    otherNonRenderingAttributes: [],
};

export function ProductPage() {
    return (
        <div style={{height: 600}}>
            <JewelConfigurator
                config={product}
                assetsStaticFolderPrefix="/assets"
                onConfigurationChange={(filters) => console.log(filters)}
                calculatePrice
            />
        </div>
    );
}
```

The configurator fills the element it is placed in: give that element a height. `demo/` has a
complete example with two products, the one of the
[live demo](https://sfia-andreidaniel.github.io/jewel/).

| Prop                       | Default   | What it does                                                               |
|----------------------------|-----------|----------------------------------------------------------------------------|
| `config`                   | required  | the product of the shop: what it sells of it, under which names and prices |
| `onConfigurationChange`    | none      | called with the initial configuration, and again each time it changes      |
| `assetsStaticFolderPrefix` | `/assets` | URL the `assets` folder is served at                                       |
| `backgroundColor`          | `#006a4e` | backdrop of the scene, a CSS hex colour                                    |
| `calculatePrice`           | `false`   | shows the total price of the configuration in the top-right corner         |

`config` describes a diamond (`type: "diamond"`, the jewelry is optional) or a jewelry
(`type: "jewelry"`, it always comes with a diamond that fits). A class of attributes the shop
leaves out is offered in full. [AGENT_GUIDE.md](AGENT_GUIDE.md) has the whole reference: the shape
of `config`, what `onConfigurationChange` reports, every enum value, the other exports, framework
notes and troubleshooting.

## Use it with an AI agent

[AGENT_GUIDE.md](AGENT_GUIDE.md) is written for an AI coding agent (Claude Code, Cursor, Codex…)
working in the project that embeds the library. It is part of the npm package, so it is on disk
after the install and matches the installed version. Point the agent at it from the instructions
file of your project, `CLAUDE.md` or `AGENTS.md`:

```markdown
The product pages use the jewel configurator. Before touching it, read
@node_modules/@sfia-andreidaniel/jewel-configurator/AGENT_GUIDE.md
```

Before the package is installed, the agent can read the same file from the repository:
https://github.com/sfia-andreidaniel/jewel/blob/main/AGENT_GUIDE.md

## Develop

| Command        | What it does                                            |
|----------------|---------------------------------------------------------|
| `make install` | installs the dependencies (pnpm, Node 26)               |
| `make test`    | runs the unit tests, 100% coverage of `src/` required   |
| `make demo`    | serves the demo page on http://localhost:3000           |
| `make build`   | builds the package into `dist/`                         |
| `make assets`  | regenerates the 3D models in `assets/` with Blender     |

`pnpm demo:build` builds the demo page into `demo/dist/`, with a copy of `assets/` in it, the way
the release puts it on GitHub Pages.

`README.md`, `AGENT_GUIDE.md` and `CLAUDE.md` are generated from the code. The Claude Code skill
`sync-docs` ([.claude/skills/sync-docs/SKILL.md](.claude/skills/sync-docs/SKILL.md)) regenerates
them after every change to the project, and `tests/docs.test.ts` fails, and with it the release,
when one of them misses an export, a prop, an enum value or a make target.

## Releases

Every push to `main`, a merge or a direct commit, is released by
[.github/workflows/release.yml](.github/workflows/release.yml):

1. the tests run; a failure stops the release
2. the version is picked: the latest `vX.Y.Z` tag with its patch segment incremented
3. the library is built and published on GitHub Packages: `dist/` (the compiled library and its
   type definitions, a single `.d.ts` file), `README.md` and `AGENT_GUIDE.md`
4. the commit is tagged `vX.Y.Z` and a GitHub release is created, with `jewel-assets.zip` attached
5. the demo page is built from the same commit and deployed, with the assets, to GitHub Pages:
   https://sfia-andreidaniel.github.io/jewel/

The version is not committed back: `version` in `package.json` only says where the numbering
starts. To start a new minor or major version, raise it by hand (`0.2.0`, `1.0.0`): the next
release takes that version, and the ones after it increment its patch segment.
