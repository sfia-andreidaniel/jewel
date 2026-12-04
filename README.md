# Jewel configurator

An embeddable 3D jewelry configurator: a React component that draws a diamond, alone or set on a
ring or an earring, with three.js, and lets the visitor configure it.

The library is an npm package. The 3D models and materials it draws (the assets) are not part of
the package: they are downloaded separately and served by the site that embeds the configurator.

## Install the library

The package is hosted on GitHub Packages, not on npmjs.com. Tell npm where the `@sfia-andreidaniel`
scope lives, in the `.npmrc` of your project:

```ini
@sfia-andreidaniel:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

`GITHUB_TOKEN` is an environment variable holding a GitHub personal access token (classic) with
the `read:packages` scope. GitHub Packages asks for one on every install, even for public
packages. Keep the token out of the `.npmrc` you commit.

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

`assetsStaticFolderPrefix` is the URL the `assets` folder is served at (`/assets` by default). The
configurator fills the element it is placed in. `demo/` has a complete example with two products.

## Develop

| Command        | What it does                                            |
|----------------|---------------------------------------------------------|
| `make install` | installs the dependencies (pnpm, Node 26)               |
| `make test`    | runs the unit tests, 100% coverage of `src/` required   |
| `make demo`    | serves the demo page on http://localhost:3000           |
| `make build`   | builds the package into `dist/`                         |
| `make assets`  | regenerates the 3D models in `assets/` with Blender     |

## Releases

Every push to `main`, a merge or a direct commit, is released by
[.github/workflows/release.yml](.github/workflows/release.yml):

1. the tests run; a failure stops the release
2. the version is picked: the latest `vX.Y.Z` tag with its patch segment incremented
3. the library is built and published on GitHub Packages (`dist/` only: the compiled library and
   its type definitions, a single `.d.ts` file)
4. the commit is tagged `vX.Y.Z` and a GitHub release is created, with `jewel-assets.zip` attached

The version is not committed back: `version` in `package.json` only says where the numbering
starts. To start a new minor or major version, raise it by hand (`0.2.0`, `1.0.0`): the next
release takes that version, and the ones after it increment its patch segment.
