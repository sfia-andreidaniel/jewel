SHELL := /bin/bash

# The project targets Node 26 (.nvmrc). When nvm is installed, switch to it for every command.
NODE := if [ -s "$$HOME/.nvm/nvm.sh" ]; then . "$$HOME/.nvm/nvm.sh" && nvm use >/dev/null; fi;
BLENDER ?= /Applications/Blender.app/Contents/MacOS/Blender

.PHONY: install test demo build assets

install: ## install pnpm dependencies
	@$(NODE) pnpm install

test: ## run the unit tests (vitest, 100% coverage required)
	@$(NODE) pnpm test

demo: ## run the demo page on http://localhost:3000
	@$(NODE) pnpm demo

build: ## build the component package into dist/
	@$(NODE) pnpm build

assets: ## regenerate the 3D models in assets/ with Blender
	$(BLENDER) --background --python tools/blender/generate.py
