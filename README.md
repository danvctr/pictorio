# Pictorio

**Pictorio** is a 100% client-side, zero-cost web studio that transforms photos into geometric primitive art (triangles, circles, ellipses, rectangles, polygons, and Bézier curves). It compiles Michael Fogleman's Go [`primitive`](https://github.com/fogleman/primitive) engine to WebAssembly and runs it inside a browser Web Worker, with no backend server, no uploads leaving your device, and **$0/month** static hosting on GitHub Pages (`danv.tech/pictorio`).

## Features

- **100% In-Browser WebAssembly Engine:** Photos never leave the user's browser.
- **Live Progressive Rendering:** Watch shapes land in real time, pause/resume, or add +50 more shapes without restarting.
- **1-Click Sample Photos & Style Presets:** Try Low-Poly Triangles, Impressionist Circles, Abstract Mixed, Stained Glass, or Modernist Blocks immediately.
- **Before / After Split Comparison Slider:** Drag to compare the geometric reconstruction against the original photo.
- **Instant Client-Side Exports:**
  - **SVG:** crisp infinite-resolution vector file
  - **PNG:** arbitrary output width (Original, 1024px, 2048px, 4K)
  - **Animated GIF:** shape-by-shape timelapse encoded off-thread with `gifenc`

## Local Development (Podman)

All tooling (Go 1.24 + Node 22) is packaged in `Containerfile.dev` so nothing needs to be installed on your host OS.

```bash
# 1. Build the local dev container image
make dev-image

# 2. Install npm dependencies
make install

# 3. Compile Go -> WebAssembly (public/wasm/primitive.wasm + wasm_exec.js)
make wasm

# 4. Run the Vite dev server (http://localhost:5173/pictorio/)
make dev
```

### Other Useful Commands

```bash
make test-go    # Run native Go engine unit tests
make typecheck  # Run TypeScript strict type checking
make build      # Compile WASM + production Vite bundle into dist/
make preview    # Preview the production build at http://localhost:4173/pictorio/
make shell      # Open an interactive bash shell inside the dev container
```

## Deploying to GitHub Pages (`danv.tech/pictorio`)

1. Push this repository to GitHub (if your root user Pages site is already bound to `danv.tech`, name this repository `pictorio` so GitHub Pages serves it automatically at `https://danv.tech/pictorio/`).
2. In your repository settings, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Pushing to `main` triggers `.github/workflows/deploy.yml`, which runs Go tests, compiles `primitive.wasm`, builds the Vite bundle with `BASE_PATH=/pictorio/`, and deploys to GitHub Pages.

## License

Pictorio is licensed under the **PolyForm Strict License 1.0.0** (see [LICENSE](./LICENSE)). You may read, study, and run the code for personal or noncommercial purposes, but you may not modify, redistribute, or use it commercially without permission.

Third-party open-source dependencies (including `fogleman/primitive` and `gifenc`) remain under their respective MIT licenses. See [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md).
