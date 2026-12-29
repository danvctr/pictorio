package main

import (
	"errors"
	"fmt"
	"image"
	"math/rand"
	"strings"
	"time"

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

// SearchResult holds the best candidate shape found by a single worker slice.
type SearchResult struct {
	ShapeJSON string
	Alpha     int
	Energy    float64
}

// AppliedShape pairs a serialized shape with its alpha for cross-worker sync.
type AppliedShape struct {
	ShapeJSON string `json:"shape"`
	Alpha     int    `json:"alpha"`
}

// ApplyResult holds the SVG fragments, serialized shapes, and updated score after committing shapes.
type ApplyResult struct {
	Shapes      []string
	Applied     []AppliedShape
	Score       float64
	TotalShapes int
}

// Engine manages a stateful fogleman/primitive Model for incremental and multi-worker execution.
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
// seedOffset differentiates RNG streams across parallel Web Workers.
func (e *Engine) Init(rgba []byte, width, height int, bgHex string, seedOffset int64) (InitResult, error) {
	if width <= 0 || height <= 0 {
		return InitResult{}, errors.New("width and height must be positive")
	}
	expected := width * height * 4
	if len(rgba) != expected {
		return InitResult{}, fmt.Errorf("invalid RGBA buffer length: got %d, want %d", len(rgba), expected)
	}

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

	primitive.LogLevel = 0

	// Use 1 internal worker per WASM instance; parallelism is orchestrated across multiple Web Workers.
	e.model = primitive.NewModel(img, bg, outputSize, 1)
	e.width = width
	e.height = height

	// Give every parallel worker a distinct PRNG seed so workers don't explore identical candidates
	// even when browser timers are coarsened for security.
	seed := time.Now().UnixNano() ^ (seedOffset * 6364136223846793005) ^ (seedOffset + 1013904223)
	e.model.Workers[0].Rnd = rand.New(rand.NewSource(seed))

	return InitResult{
		Width:        width,
		Height:       height,
		Background:   fmt.Sprintf("#%02x%02x%02x", bg.R, bg.G, bg.B),
		InitialScore: e.model.Score,
	}, nil
}

func (e *Engine) formatShapeSVG(idx int) string {
	shape := e.model.Shapes[idx]
	c := e.model.Colors[idx]
	attrs := fmt.Sprintf("fill=\"#%02x%02x%02x\" fill-opacity=\"%.4f\"", c.R, c.G, c.B, float64(c.A)/255.0)
	return shape.SVG(attrs)
}

// Search runs searchCount hill-climb trials on this worker's current canvas without mutating the model.
// Matches fogleman/primitive's Model.Step parameters (n=1000 random trials, age=100 hill-climb steps).
func (e *Engine) Search(mode, alpha, searchCount int) (SearchResult, error) {
	if e.model == nil {
		return SearchResult{}, errors.New("engine is not initialized")
	}
	if mode < int(primitive.ShapeTypeAny) || mode > int(primitive.ShapeTypePolygon) {
		return SearchResult{}, fmt.Errorf("invalid shape mode: %d", mode)
	}
	if alpha < 0 || alpha > 255 {
		return SearchResult{}, fmt.Errorf("alpha must be between 0 and 255, got %d", alpha)
	}
	if searchCount < 1 {
		searchCount = 1
	}

	worker := e.model.Workers[0]
	worker.Init(e.model.Current, e.model.Score)
	state := worker.BestHillClimbState(primitive.ShapeType(mode), alpha, 1000, 100, searchCount)

	shapeJSON, err := marshalShape(state.Shape)
	if err != nil {
		return SearchResult{}, err
	}

	return SearchResult{
		ShapeJSON: shapeJSON,
		Alpha:     state.Alpha,
		Energy:    state.Energy(),
	}, nil
}

// Apply commits a winning candidate shape to the model and optionally runs repeat extra hill-climbs.
func (e *Engine) Apply(shapeJSON string, alpha, repeat int) (ApplyResult, error) {
	if e.model == nil {
		return ApplyResult{}, errors.New("engine is not initialized")
	}
	if repeat < 0 {
		repeat = 0
	}

	worker := e.model.Workers[0]
	shape, err := unmarshalShape(shapeJSON, worker)
	if err != nil {
		return ApplyResult{}, err
	}

	prevCount := len(e.model.Shapes)
	e.model.Add(shape, alpha)

	applied := make([]AppliedShape, 0, 1+repeat)
	applied = append(applied, AppliedShape{ShapeJSON: shapeJSON, Alpha: alpha})

	if repeat > 0 {
		state := primitive.NewState(worker, shape, alpha)
		for i := 0; i < repeat; i++ {
			worker.Init(e.model.Current, e.model.Score)
			a := state.Energy()
			state = primitive.HillClimb(state, 100).(*primitive.State)
			b := state.Energy()
			if a == b {
				break
			}
			e.model.Add(state.Shape, state.Alpha)
			extraJSON, err := marshalShape(state.Shape)
			if err != nil {
				return ApplyResult{}, err
			}
			applied = append(applied, AppliedShape{ShapeJSON: extraJSON, Alpha: state.Alpha})
		}
	}

	newCount := len(e.model.Shapes)
	svgs := make([]string, 0, newCount-prevCount)
	for i := prevCount; i < newCount; i++ {
		svgs = append(svgs, e.formatShapeSVG(i))
	}

	return ApplyResult{
		Shapes:      svgs,
		Applied:     applied,
		Score:       e.model.Score,
		TotalShapes: newCount,
	}, nil
}

// ApplyBatch commits an already-determined list of shapes (used to synchronize peer workers).
func (e *Engine) ApplyBatch(items []AppliedShape) (StepResult, error) {
	if e.model == nil {
		return StepResult{}, errors.New("engine is not initialized")
	}

	worker := e.model.Workers[0]
	prevCount := len(e.model.Shapes)

	for _, item := range items {
		shape, err := unmarshalShape(item.ShapeJSON, worker)
		if err != nil {
			return StepResult{}, err
		}
		e.model.Add(shape, item.Alpha)
	}

	newCount := len(e.model.Shapes)
	svgs := make([]string, 0, newCount-prevCount)
	for i := prevCount; i < newCount; i++ {
		svgs = append(svgs, e.formatShapeSVG(i))
	}

	return StepResult{
		Shapes:      svgs,
		Score:       e.model.Score,
		TotalShapes: newCount,
	}, nil
}

// Step performs a single single-threaded primitive optimization step (kept for single-worker fallback & tests).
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
		added = append(added, e.formatShapeSVG(i))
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
