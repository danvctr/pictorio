IMAGE := pictorio-dev:latest
CONTAINER_RUN := podman run --rm --userns=keep-id -v "$(CURDIR):/workspace:z" -w /workspace
TTY_FLAGS := $(shell [ -t 0 ] && echo -it)

.PHONY: dev-image shell install wasm test-go typecheck dev build preview

dev-image:
	podman build -f Containerfile.dev -t $(IMAGE) .

shell:
	podman run --rm -it --userns=keep-id --network=host -v "$(CURDIR):/workspace:z" -w /workspace $(IMAGE) bash

install:
	$(CONTAINER_RUN) $(IMAGE) npm install

wasm:
	$(CONTAINER_RUN) $(IMAGE) bash scripts/build-wasm.sh

test-go:
	$(CONTAINER_RUN) $(IMAGE) bash -c "cd wasm && go test -v ./..."

typecheck:
	$(CONTAINER_RUN) $(IMAGE) npx tsc --noEmit

dev:
	podman run --rm $(TTY_FLAGS) --userns=keep-id --network=host -v "$(CURDIR):/workspace:z" -w /workspace $(IMAGE) npm run dev -- --host 127.0.0.1

build: wasm
	$(CONTAINER_RUN) $(IMAGE) npm run build

preview:
	podman run --rm $(TTY_FLAGS) --userns=keep-id --network=host -v "$(CURDIR):/workspace:z" -w /workspace $(IMAGE) npm run preview -- --host 127.0.0.1 --port 4173
