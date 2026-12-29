#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WASM_SRC_DIR="$ROOT_DIR/wasm"
WASM_OUT_DIR="$ROOT_DIR/public/wasm"

mkdir -p "$WASM_OUT_DIR"

echo "Building Go WebAssembly module..."
(
  cd "$WASM_SRC_DIR"
  GOOS=js GOARCH=wasm go build -ldflags="-s -w" -o "$WASM_OUT_DIR/primitive.wasm" .
)

GOROOT="$(go env GOROOT)"
if [[ -f "$GOROOT/lib/wasm/wasm_exec.js" ]]; then
  WASM_EXEC_SRC="$GOROOT/lib/wasm/wasm_exec.js"
elif [[ -f "$GOROOT/misc/wasm/wasm_exec.js" ]]; then
  WASM_EXEC_SRC="$GOROOT/misc/wasm/wasm_exec.js"
else
  echo "Error: could not locate wasm_exec.js in GOROOT ($GOROOT)" >&2
  exit 1
fi

cp "$WASM_EXEC_SRC" "$WASM_OUT_DIR/wasm_exec.js"

WASM_SIZE="$(du -h "$WASM_OUT_DIR/primitive.wasm" | cut -f1)"
echo "Built $WASM_OUT_DIR/primitive.wasm ($WASM_SIZE) and copied wasm_exec.js"
