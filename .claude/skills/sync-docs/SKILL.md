---
name: sync-docs
description: Regenerate README.md, AGENT_GUIDE.md and CLAUDE.md from the current state of the jewel project. Use at the end of every change to this project (code under src/, package.json, the Makefile, the release workflow, the assets layout, the demo, tools/, a spec), before reporting the work as done or committing, and whenever the user asks to update, refresh or regenerate the docs.
---

# Sync the docs of the jewel project

Three files describe this project. They are generated from the code, never the other way round.
Each has one reader:

| File             | Reader                                                   | Holds                                                                                                  |
|------------------|----------------------------------------------------------|--------------------------------------------------------------------------------------------------------|
| `README.md`      | a person who embeds the library, or works on it          | what it is, install, assets, a minimal example, the props, the make commands, how a release happens    |
| `AGENT_GUIDE.md` | an AI agent in another project that embeds the library   | the full embedding reference. Ships in the npm package (`files` in `package.json`)                     |
| `CLAUDE.md`      | Claude Code working on this repository                   | commands, layout, the rules of the project, code style. Not shipped                                    |

Run this after the change itself is finished and its tests pass, so the docs describe what the
code does now.

## 1. See what changed

```bash
git status --short && git diff HEAD --stat
```

Read the diff of anything in the table below. A change that touches none of it (a refactor inside
a class, a test, a visual tweak) needs no doc change: say so and stop after step 4.

## 2. Read the sources of truth

Do not write from memory or from the old docs. Read the files:

| Fact                                                  | Source                                                                  | Goes in                          |
|-------------------------------------------------------|-------------------------------------------------------------------------|----------------------------------|
| public exports                                        | `src/index.ts`                                                          | AGENT_GUIDE                      |
| props, their defaults and behaviour                   | `JewelConfiguratorProps` and the top of `JewelConfigurator` in `src/components/JewelConfigurator.tsx` | AGENT_GUIDE, README |
| shape of `config` and of the event                    | `src/types/ProductConfigurationChoices.ts`, `src/types/ProductConfigurationEmitEventType.ts` | AGENT_GUIDE |
| enum values                                           | `src/types/*.ts`                                                        | AGENT_GUIDE                      |
| which values the shop can restrict, what is dropped   | `src/configuration/ProductOffer.ts`                                     | AGENT_GUIDE                      |
| compatibility rules and helper methods                | `src/configuration/ConfigurationResolver.ts`, `src/compatibilities/`    | AGENT_GUIDE                      |
| price kinds and how amounts are written               | `src/configuration/PriceCalculator.ts`                                  | AGENT_GUIDE                      |
| asset URLs, folder layout, error messages             | `src/assets/AssetPaths.ts`, `src/assets/AssetLoader.ts`, `assets/`      | AGENT_GUIDE, README              |
| package name, peer dependencies, engines, `files`     | `package.json`                                                          | all three                        |
| make targets                                          | `Makefile`                                                              | README, CLAUDE                   |
| release steps, what is published                      | `.github/workflows/release.yml`, `tools/release/`                       | README, CLAUDE                   |
| folder layout, test and coverage setup                | the tree, `vite.config.ts`, `tsconfig.json`                             | CLAUDE                           |
| a complete, working example                           | `demo/App.tsx`, `demo/products.ts`                                      | README, AGENT_GUIDE              |
| conventions the user asked for                        | the last chapters of the newest file in `specs/`                        | CLAUDE                           |

## 3. Rewrite what is stale

Edit the sections that no longer match; keep the structure and the wording of the rest. When a
file has drifted in many places, rewrite it whole from the sources.

- Every code sample must compile against `src/index.ts` as it is now. Use real enum members.
- The same fact reads the same in all three files (the package name, a default value, a command).
- `AGENT_GUIDE.md` is complete and self-contained: its reader cannot see this repository's
  source, only the package. Every export, every prop, every enum value is named in it.
- `README.md` stays short: it gives the common path and links to `AGENT_GUIDE.md` for the rest.
- `CLAUDE.md` holds only what cannot be seen at a glance in the code: commands, where things
  are, the rules. No API reference in it.
- No versions that go stale: write `v0.0.0` only as the example it already is. No dates.
- The repository is public. No tokens, private URLs or personal data.
- Plain sentences, the tone of the existing docs. Tables for props, commands and enum values.

## 4. Check

```bash
make test
```

`tests/docs.test.ts` reads the three files and fails when one of them misses a public export, a
prop of `JewelConfiguratorProps`, an enum value or a make target, or when `AGENT_GUIDE.md` is not
in `files` of `package.json`. It cannot tell whether a sentence is true: read the changed sections
once more against the code.

If the public API changed, also run `make build` and check that `dist/jewel-configurator.d.ts`
declares what the guide says.

## 5. Report

Say which of the three files changed and what was updated in each, or that none needed a change.
Do not commit: every push to `main` is a release, and the user decides when.
