//go:build js && wasm

package main

import (
	"encoding/json"
	"fmt"
	"syscall/js"
)

var engine = NewEngine()

func jsError(msg string) map[string]any {
	return map[string]any{
		"error": msg,
	}
}

// primitiveInit(rgba: Uint8Array, width: number, height: number, bgHex: string, seedOffset: number)
func primitiveInit(_ js.Value, args []js.Value) any {
	if len(args) < 3 {
		return jsError("primitiveInit requires (rgba, width, height[, bgHex, seedOffset])")
	}

	rgbaJS := args[0]
	width := args[1].Int()
	height := args[2].Int()
	bgHex := ""
	if len(args) >= 4 && args[3].Type() == js.TypeString {
		bgHex = args[3].String()
	}
	var seedOffset int64
	if len(args) >= 5 && args[4].Type() == js.TypeNumber {
		seedOffset = int64(args[4].Float())
	}

	buf := make([]byte, rgbaJS.Get("byteLength").Int())
	js.CopyBytesToGo(buf, rgbaJS)

	res, err := engine.Init(buf, width, height, bgHex, seedOffset)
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

// primitiveSearch(mode: number, alpha: number, searchCount: number)
func primitiveSearch(_ js.Value, args []js.Value) any {
	if len(args) < 3 {
		return jsError("primitiveSearch requires (mode, alpha, searchCount)")
	}

	mode := args[0].Int()
	alpha := args[1].Int()
	searchCount := args[2].Int()

	res, err := engine.Search(mode, alpha, searchCount)
	if err != nil {
		return jsError(err.Error())
	}

	return map[string]any{
		"shape":  res.ShapeJSON,
		"alpha":  res.Alpha,
		"energy": res.Energy,
	}
}

// primitiveApply(shapeJSON: string, alpha: number, repeat: number)
func primitiveApply(_ js.Value, args []js.Value) any {
	if len(args) < 2 {
		return jsError("primitiveApply requires (shapeJSON, alpha[, repeat])")
	}

	shapeJSON := args[0].String()
	alpha := args[1].Int()
	repeat := 0
	if len(args) >= 3 && args[2].Type() == js.TypeNumber {
		repeat = args[2].Int()
	}

	res, err := engine.Apply(shapeJSON, alpha, repeat)
	if err != nil {
		return jsError(err.Error())
	}

	shapesAny := make([]any, len(res.Shapes))
	for i, s := range res.Shapes {
		shapesAny[i] = s
	}

	appliedBytes, err := json.Marshal(res.Applied)
	if err != nil {
		return jsError(err.Error())
	}

	return map[string]any{
		"shapes":      shapesAny,
		"appliedJson": string(appliedBytes),
		"score":       res.Score,
		"totalShapes": res.TotalShapes,
	}
}

// primitiveApplyBatch(appliedJson: string)
func primitiveApplyBatch(_ js.Value, args []js.Value) any {
	if len(args) < 1 {
		return jsError("primitiveApplyBatch requires (appliedJson)")
	}

	var items []AppliedShape
	if err := json.Unmarshal([]byte(args[0].String()), &items); err != nil {
		return jsError(err.Error())
	}

	res, err := engine.ApplyBatch(items)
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
	global.Set("primitiveSearch", js.FuncOf(primitiveSearch))
	global.Set("primitiveApply", js.FuncOf(primitiveApply))
	global.Set("primitiveApplyBatch", js.FuncOf(primitiveApplyBatch))
	global.Set("primitiveStep", js.FuncOf(primitiveStep))
	global.Set("primitiveReset", js.FuncOf(primitiveReset))

	if onReady := global.Get("__onPrimitiveWasmReady"); onReady.Type() == js.TypeFunction {
		onReady.Invoke()
	} else {
		fmt.Println("Pictorio WASM engine initialized")
	}

	select {}
}
