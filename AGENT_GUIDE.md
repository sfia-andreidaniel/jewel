# Jewel configurator: guide for AI agents

You are working in a project that embeds `@sfia-andreidaniel/jewel-configurator`, or is about to.
This file says how to install it, serve its assets and render it. It ships inside the package
(`node_modules/@sfia-andreidaniel/jewel-configurator/AGENT_GUIDE.md`) and matches the installed
version. The exact types are in `dist/jewel-configurator.d.ts`, next to it.

## What it is

A React component, `JewelConfigurator`, that draws a diamond in 3D with three.js: alone, or set on
a ring or an earring. The visitor picks the shape, carats, colour, jewelry, setting and metal in a
panel on the left; the component reports the configuration back to the host site and can add up
the price. It is one component with no stylesheet to import and no provider to set up.

## Checklist

1. The registry is configured and a token is available (see Install).
2. The package is installed, with `react` and `react-dom` 19.
3. The `assets` folder of the same version is served by the site as static files.
4. `<JewelConfigurator>` is rendered inside an element that has a width and a height.
5. In a framework with server components (Next.js App Router), it is in a client component.

## Install

The package is on GitHub Packages, not on npmjs.com. GitHub Packages asks for a token on every
install, even though the repository is public. In the `.npmrc` of the host project:

```ini
@sfia-andreidaniel:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

`GITHUB_TOKEN` is an environment variable holding a GitHub personal access token (classic) with
the `read:packages` scope. Never write the token itself into `.npmrc` or any committed file, and
do not create one for the user: ask them to export it. In CI, pass it as a secret.

```bash
npm install @sfia-andreidaniel/jewel-configurator
```

- `react` and `react-dom` `^19.0.0` are peer dependencies. React 18 does not work: the component
  uses React 19 stylesheet hoisting.
- `three` is a regular dependency and is installed with the package.
- The package is ESM and CommonJS, with its types. Node 26 or later is declared in `engines`.

## Assets

The 3D models and materials are not in the npm package. Each GitHub release carries them as
`jewel-assets.zip`. Take the release with the same version as the installed package
(`npm ls @sfia-andreidaniel/jewel-configurator`):

```bash
gh release download v0.0.0 --repo sfia-andreidaniel/jewel --pattern jewel-assets.zip
```

```bash
unzip jewel-assets.zip -d public
```

The zip holds one folder, `assets` (about 24 MB, `objects/` and `textures/`). Unzip it into the
folder the site serves static files from (`public/` in Vite and Next.js), so that
`/assets/objects/diamond/shape/round/round.gltf` answers with HTTP 200.

- Every file is JSON: `.json` definitions and `.gltf` models with embedded buffers. They are
  fetched at runtime with `fetch`, only the ones the current configuration needs. Do not `import`
  them and do not run them through the bundler.
- Served somewhere else (a CDN, a sub-path)? Pass that URL as `assetsStaticFolderPrefix`. Another
  origin must allow CORS.
- After upgrading the package, download the assets of the new version again.

## Render it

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

The configurator is `width: 100%; height: 100%` of its parent and follows it when it resizes. A
parent with no height gives a configurator that cannot be seen: this is the most common mistake.

### Props (`JewelConfiguratorProps`)

| Prop                       | Type                                                   | Default    | What it does                                                                                      |
|----------------------------|--------------------------------------------------------|------------|---------------------------------------------------------------------------------------------------|
| `config`                   | `ProductConfigurationChoices<string>`                  | required   | The product of the shop: what it sells of it, under which names and prices                        |
| `onConfigurationChange`    | `(filters: ProductConfigurationEmitEventType) => void` | none       | Called with the initial configuration, and again each time it changes                             |
| `assetsStaticFolderPrefix` | `string`                                               | `/assets`  | URL the `assets` folder is served at                                                              |
| `backgroundColor`          | `string`                                               | `#006a4e`  | Backdrop of the scene, a CSS hex colour (`#002243` or `#024`). Anything else is ignored           |
| `calculatePrice`           | `boolean`                                              | `false`    | Shows the total price of the configuration in the top-right corner                                |

`config` is compared by content, so a new object on every render is fine. `onConfigurationChange`
does not need `useCallback`.

## Describe the product: `config`

The shop keeps a product as classes (categories) of attributes, each attribute with a name and a
price. `config` is that product with each attribute mapped to a value the configurator can draw.

```ts
type ProductConfigurationChoices<CURRENCY> =
    {currency: CURRENCY}                      // printed after every amount: "EUR", "LEI"
    & (
        | {type: "diamond"; diamond: {carats?, colors?, cuts?, shapes?}}
        | {type: "jewelry"; jewelry: {jewelryMetalType?, jewelryType?}}
    )
    & {otherNonRenderingAttributes: NonRenderableProductAttribute<CURRENCY>[]};  // required, may be []
```

Each list holds `ProductConfigurationRenderableOnScreenValue` items:

```ts
{classId: IDENTITY, choice: DiamondShapes.SHAPE_OVAL, label: "Oval", price: {valueInCents: 8450}}
```

- `classId` is the id of the class in the shop (`IDENTITY` is `number | string`).
- `choice` is the enum value the attribute stands for. `label` is what the visitor reads.
- `price` (`ProductConfigurationPrice`) is one of: `0` (free), `{valueInCents: 8450}`,
  `{valueInCents: 8450, flag: "approx"}`, `{flag: "on-demand"}`. Amounts are in cents.

Rules the component applies:

- **`type: "diamond"`**: the product is a diamond. The visitor can preview it alone or on a jewelry;
  the jewelry is optional, not restricted and has no price.
- **`type: "jewelry"`**: the product is a ring or an earring. It always comes with a diamond that
  fits it; the diamond is not restricted and has no price.
- A list that is left out or empty is not restricted: every value the configurator knows is
  offered, under its own English name, without a price.
- An item whose `choice` is not a value of the enum is dropped, and so is a repeated `choice`.
- Only combinations that can be built are offered: a diamond shape goes on a jewelry type through
  a setting (`JewelrySlot`) both support. The visitor picks the setting; the shop cannot restrict it.
- `otherNonRenderingAttributes` are classes the visitor must choose from but which do not change
  the picture (a certificate, an engraving). Each is
  `{classId, label, choices: [{attributeId, label, price}]}` (`NonRenderableConfiguratorChoice`).
  The first choice is picked by default. A class with no choices is not shown.

A jewelry product:

```ts
import {JewelryType, MetalTypes, ProductConfigurationChoices} from "@sfia-andreidaniel/jewel-configurator";

const ring: ProductConfigurationChoices<"EUR"> = {
    currency: "EUR",
    type: "jewelry",
    jewelry: {
        jewelryType: [{classId: 10, choice: JewelryType.RING, label: "Engagement ring", price: {valueInCents: 120000}}],
        jewelryMetalType: [
            {classId: 11, choice: MetalTypes.METAL_GOLD_18K, label: "Gold 18k", price: {valueInCents: 180000}},
            {classId: 11, choice: MetalTypes.METAL_PLATINUM, label: "Platinum", price: {valueInCents: 240000}},
        ],
    },
    otherNonRenderingAttributes: [
        {
            classId: 12,
            label: "Engraving",
            choices: [
                {attributeId: 120, label: "None", price: 0},
                {attributeId: 121, label: "Up to 20 letters", price: {valueInCents: 15000}},
            ],
        },
    ],
};
```

## What comes back: `onConfigurationChange`

```ts
type ProductConfigurationEmitEventType = {
    diamond: {carat: DiamondCarats; color: DiamondColors; cut: DiamondCuts; shape: DiamondShapes};
    jewelry?: {type: JewelryType; metal: MetalTypes};       // absent for a bare diamond
    otherAttributes?: ConfiguratorNonRenderableAttribute[]; // [{classId, attributeId}], ids of the shop
};
```

It is called once with the initial configuration and again on every change. The values are the
enum values, not the labels of the shop: map them back through your own data if you need the
shop's attribute ids. The setting the visitor picked is not reported.

## Price

With `calculatePrice`, the top-right corner shows the sum of the prices of what is picked among
what the shop listed: "Free" when all of it is free, an amount when the prices are fixed,
"About …" when one of them is approximate, "On demand" when one of them is on demand. Amounts
are written `4.800 EUR` and `84,50 EUR`: a dot groups thousands, a comma precedes the cents, and
the currency follows as it was given. The format cannot be changed.

## Enum values

Import the enums and use their members; the strings are what `onConfigurationChange` reports.

| Enum            | Values                                                                                                                                                                                       |
|-----------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `DiamondShapes` | `asscher`, `cushion`, `emerald`, `heart`, `marquise`, `old-european`, `old-mine`, `oval`, `pear`, `princess`, `radiant`, `rose`, `round`, `round-brilliant`, `trillion`                      |
| `DiamondCarats` | `0.5`, `1`, `1.5`, `2`, `2.5`, `3`, `3.5`, `4`, `4.5`, `5`                                                                                                                                   |
| `DiamondColors` | `black`, `blue`, `brown`, `colorless`, `green`, `laboratory-grown`, `yellow`                                                                                                                 |
| `DiamondCuts`   | `ideal`                                                                                                                                                                                      |
| `JewelryType`   | `earring`, `ring`                                                                                                                                                                            |
| `MetalTypes`    | `gold-14k`, `gold-18k`, `gold-24k`, `platinum`                                                                                                                                               |
| `JewelrySlot`   | `4-prong`, `6-prong`, `bar`, `bezel`, `channel`, `flush`, `half-bezel`, `halo`, `invisible`, `pave`, `tension`, `v-prong-tips`                                                               |

Members are named after the value: `DiamondShapes.SHAPE_ROUND_BRILLIANT`, `DiamondCarats.CARATS_1_5`,
`DiamondColors.COLOR_COLORLESS`, `DiamondCuts.CUT_IDEAL`, `JewelryType.RING`,
`MetalTypes.METAL_GOLD_18K`, `JewelrySlot.SLOT_4_PRONG`.

## Other exports

Everything is imported from the package root; there are no sub-paths.

- `ConfigurationResolver`: the rules the component uses, as static methods, for a host that
  wants to check combinations itself (to filter a catalogue, to validate an order on the server):
  `getCompatibleSlots(shape, jewelryType)`, `getCompatibleJewelryTypes(shape, jewelryTypes)`,
  `getCompatibleDiamondShapes(jewelryType, shapes)`, `getMountableJewelryTypes(jewelryTypes, shapes)`,
  `resolveOptions(partialOptions)` and `resolve(selection, options, jewelryRequired)`, which turns
  a partial selection into a valid `JewelConfiguration`. They take and return
  `JewelConfiguration` and `JewelConfigurationOptions`.
- `DiamondCompatibility.getCompatibleSlotsByDiamondShape(shape)`: the settings a shape fits.
- `SlotCompatibility.getCompatibleJewelryTypesBySlotType(slot)`: the jewelry types a setting exists for.
- Types: `JewelConfiguratorProps`, `ProductConfigurationChoices`,
  `ProductConfigurationRenderableOnScreenValue`, `ProductConfigurationPrice`,
  `NonRenderableProductAttribute`, `NonRenderableConfiguratorChoice`, `IDENTITY`,
  `ProductConfigurationEmitEventType`, `ConfiguratorNonRenderableAttribute`, `JewelConfiguration`,
  `JewelConfigurationOptions`.

These helpers have no DOM or WebGL dependency and can run on a server.

## Framework notes

- **Next.js App Router, Remix, Astro**: the component uses hooks and WebGL. Put it in a file that
  starts with `"use client"` (or load it with `client:only="react"` in Astro). On the server it
  renders an empty shell; the scene and the controls appear in the browser.
- **Styles**: the component brings its own, scoped under `.jewel-configurator`. There is no CSS
  file to import and nothing to add to a Tailwind or PostCSS setup.
- **Several on a page**: fine. They share the downloaded assets.
- **Content Security Policy**: the assets are fetched from `assetsStaticFolderPrefix`
  (`connect-src`), and the styles are an inline `<style>` element (`style-src`).

## Troubleshooting

| Symptom                                               | Cause and fix                                                                                              |
|-------------------------------------------------------|------------------------------------------------------------------------------------------------------------|
| `npm install` answers 401 or 403                      | `GITHUB_TOKEN` is not set, or lacks `read:packages`; or the `.npmrc` lines are missing                     |
| Nothing visible where the configurator should be      | Its parent has no height. Give the parent one                                                              |
| "Could not load /assets/… (HTTP 404)" on the scene    | The assets are not served at `assetsStaticFolderPrefix`, or are those of another version                   |
| "Unexpected token '<'" while loading                  | The dev server answered with its HTML fallback: the `assets` folder is not in the static folder            |
| "3D preview is not available: …"                      | The browser could not create a WebGL context                                                               |
| A value listed in `config` is not offered             | Its `choice` is not an enum value, it is repeated, or no setting connects it to the rest of the product    |
| Hooks or `window` errors during a server render       | The component is rendered in a server component: move it to a client component                             |

## Do not

- Do not import from `dist/` files or copy source out of the repository: use the package root.
- Do not edit, rename or regenerate the files in `assets/`: the component builds their URLs itself.
- Do not put the GitHub token in the repository.
