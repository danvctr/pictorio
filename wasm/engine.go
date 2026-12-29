package main

import (
	"errors"
	"fmt"
	"image"
	"strings"

	"github.com/fogleman/primitive/primitive"
)

// InitResult holds metadata returned when a model is initialized.
type InitResult struct {
	Width        int
	Height       int
	Background   string
	InitialScore float64
}

// StepResult holds newly generated SVG fragments and metrics for one optimization step.
type StepResult struct {
	Shapes      []string
	Score       float64
	TotalShapes int
}

// Engine manages a stateful fogleman/primitive Model for incremental execution.
type Engine struct {
	model  *primitive.Model
	width  int
	height int
}

// NewEngine creates an uninitialized Engine.
func NewEngine() *Engine {
	return &Engine{}
}

// Init constructs a new primitive.Model from raw RGBA bytes (width * height * 4).
// If bgHex is empty, the average image color is used.
func (e *Engine) Init(rgba []byte, width, height int, bgHex string) (InitResult, error) {
	if width <= 0 || height <= 0 {
		return InitResult{}, errors.New("width and height must be positive")
	}
	expected := width * height * 4
	if len(rgba) != expected {
		return InitResult{}, fmt.Errorf("invalid RGBA buffer length: got %d, want %d", len(rgba), expected)
	}

	// Copy pixel data into an image.RGBA owned by Go so JS buffers can be detached/reused safely.
	pix := make([]byte, expected)
	copy(pix, rgba)
	img := &image.RGBA{
		Pix:    pix,
		Stride: width * 4,
		Rect:   image.Rect(0, 0, width, height),
	}

	var bg primitive.Color
	trimmedHex := strings.TrimPrefix(strings.TrimSpace(bgHex), "#")
	if trimmedHex == "" {
		bg = primitive.MakeColor(primitive.AverageImageColor(img))
	} else {
		bg = primitive.MakeHexColor(trimmedHex)
	}

	outputSize := width
	if height > outputSize {
		outputSize = height
	}

	// Silence upstream console logging inside WASM.
	primitive.LogLevel = 0

	// Use 1 worker inside single-threaded WASM runtime; outputSize == max(w, h)
	// keeps Scale == 1.0 and avoids wasting memory on a large internal gg.Context.
	e.model = primitive.NewModel(img, bg, outputSize, 1)
	e.width = width
	e.height = height

	return InitResult{
		Width:        width,
		Height:       height,
		Background:   fmt.Sprintf("#%02x%02x%02x", bg.R, bg.G, bg.B),
		InitialScore: e.model.Score,
	}, nil
}

// Step performs a single primitive optimization step (plus any repeat shapes)
// and returns the newly added SVG element strings.
func (e *Engine) Step(mode, alpha, repeat int) (StepResult, error) {
	if e.model == nil {
		return StepResult{}, errors.New("engine is not initialized")
	}
	if mode < int(primitive.ShapeTypeAny) || mode > int(primitive.ShapeTypePolygon) {
		return StepResult{}, fmt.Errorf("invalid shape mode: %d", mode)
	}
	if alpha < 0 || alpha > 255 {
		return StepResult{}, fmt.Errorf("alpha must be between 0 and 255, got %d", alpha)
	}
	if repeat < 0 {
		repeat = 0
	}

	prevCount := len(e.model.Shapes)
	e.model.Step(primitive.ShapeType(mode), alpha, repeat)
	newCount := len(e.model.Shapes)

	added := make([]string, 0, newCount-prevCount)
	for i := prevCount; i < newCount; i++ {
		shape := e.model.Shapes[i]
		c := e.model.Colors[i]
		attrs := fmt.Sprintf("fill=\"#%02x%02x%02x\" fill-opacity=\"%.4f\"", c.R, c.G, c.B, float64(c.A)/255.0)
		added = append(added, shape.SVG(attrs))
	}

	return StepResult{
		Shapes:      added,
		Score:       e.model.Score,
		TotalShapes: newCount,
	}, nil
}

// Reset releases the current model so memory can be reclaimed.
func (e *Engine) Reset() {
	e.model = nil
	e.width = 0
	e.height = 0
}
