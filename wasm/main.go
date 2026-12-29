//go:build js && wasm

package main

import (
	"fmt"
	"syscall/js"
)

var engine = NewEngine()

func jsError(msg string) map[string]any {
	return map[string]any{
		"error": msg,
	}
}

// primitiveInit(rgba: Uint8Array, width: number, height: number, bgHex: string)
func primitiveInit(_ js.Value, args []js.Value) any {
	if len(args) < 3 {
		return jsError("primitiveInit requires (rgba, width, height[, bgHex])")
	}

	rgbaJS := args[0]
	width := args[1].Int()
	height := args[2].Int()
	bgHex := ""
	if len(args) >= 4 && args[3].Type() == js.TypeString {
		bgHex = args[3].String()
	}

	buf := make([]byte, rgbaJS.Get("byteLength").Int())
	js.CopyBytesToGo(buf, rgbaJS)

	res, err := engine.Init(buf, width, height, bgHex)
	if err != nil {
		return jsError(err.Error())
	}

	return map[string]any{
		"width":        res.Width,
		"height":       res.Height,
		"bgColor":      res.Background,
		"initialScore": res.InitialScore,
	}
}

// primitiveStep(mode: number, alpha: number, repeat: number)
func primitiveStep(_ js.Value, args []js.Value) any {
	if len(args) < 2 {
		return jsError("primitiveStep requires (mode, alpha[, repeat])")
	}

	mode := args[0].Int()
	alpha := args[1].Int()
	repeat := 0
	if len(args) >= 3 && args[2].Type() == js.TypeNumber {
		repeat = args[2].Int()
	}

	res, err := engine.Step(mode, alpha, repeat)
	if err != nil {
		return jsError(err.Error())
	}

	shapesAny := make([]any, len(res.Shapes))
	for i, s := range res.Shapes {
		shapesAny[i] = s
	}

	return map[string]any{
		"shapes":      shapesAny,
		"score":       res.Score,
		"totalShapes": res.TotalShapes,
	}
}

// primitiveReset()
func primitiveReset(_ js.Value, _ []js.Value) any {
	engine.Reset()
	return map[string]any{"ok": true}
}

func main() {
	global := js.Global()
	global.Set("primitiveInit", js.FuncOf(primitiveInit))
	global.Set("primitiveStep", js.FuncOf(primitiveStep))
	global.Set("primitiveReset", js.FuncOf(primitiveReset))

	// Signal readiness if worker registered a callback.
	if onReady := global.Get("__onPrimitiveWasmReady"); onReady.Type() == js.TypeFunction {
		onReady.Invoke()
	} else {
		fmt.Println("Pictorio WASM engine initialized")
	}

	// Keep the Go WASM runtime alive.
	select {}
}
