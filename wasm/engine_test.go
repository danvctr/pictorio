package main

import (
	"strings"
	"testing"
)

func makeTestRGBA(w, h int) []byte {
	buf := make([]byte, w*h*4)
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			idx := (y*w + x) * 4
			// Two-tone diagonal pattern so shapes measurably reduce RMSE.
			if x+y < (w+h)/2 {
				buf[idx] = 230
				buf[idx+1] = 60
				buf[idx+2] = 40
				buf[idx+3] = 255
			} else {
				buf[idx] = 30
				buf[idx+1] = 110
				buf[idx+2] = 210
				buf[idx+3] = 255
			}
		}
	}
	return buf
}

func TestEngineInitAndStepImprovesScore(t *testing.T) {
	w, h := 48, 36
	rgba := makeTestRGBA(w, h)
	eng := NewEngine()

	initRes, err := eng.Init(rgba, w, h, "")
	if err != nil {
		t.Fatalf("Init failed: %v", err)
	}
	if initRes.Width != w || initRes.Height != h {
		t.Fatalf("unexpected dimensions: %dx%d", initRes.Width, initRes.Height)
	}
	if !strings.HasPrefix(initRes.Background, "#") || len(initRes.Background) != 7 {
		t.Fatalf("unexpected background hex: %q", initRes.Background)
	}

	var lastScore = initRes.InitialScore
	for i := 0; i < 3; i++ {
		res, err := eng.Step(1, 128, 0) // Triangles
		if err != nil {
			t.Fatalf("Step %d failed: %v", i, err)
		}
		if len(res.Shapes) != 1 {
			t.Fatalf("expected 1 shape, got %d", len(res.Shapes))
		}
		if !strings.Contains(res.Shapes[0], "<polygon") {
			t.Fatalf("expected triangle <polygon>, got %s", res.Shapes[0])
		}
		lastScore = res.Score
	}

	if lastScore >= initRes.InitialScore {
		t.Fatalf("expected score to improve: initial=%f final=%f", initRes.InitialScore, lastScore)
	}

	eng.Reset()
	if _, err := eng.Step(1, 128, 0); err == nil {
		t.Fatal("expected error calling Step after Reset")
	}
}

func TestEngineAllShapeModesAndCustomBg(t *testing.T) {
	w, h := 32, 32
	rgba := makeTestRGBA(w, h)
	eng := NewEngine()

	initRes, err := eng.Init(rgba, w, h, "#112233")
	if err != nil {
		t.Fatalf("Init failed: %v", err)
	}
	if initRes.Background != "#112233" {
		t.Fatalf("expected #112233, got %s", initRes.Background)
	}

	for mode := 0; mode <= 8; mode++ {
		res, err := eng.Step(mode, 128, 1)
		if err != nil {
			t.Fatalf("mode %d failed: %v", mode, err)
		}
		if len(res.Shapes) != 2 {
			t.Fatalf("mode %d with repeat=1: expected 2 shapes, got %d", mode, len(res.Shapes))
		}
		for _, svg := range res.Shapes {
			if !strings.HasPrefix(svg, "<") || (!strings.HasSuffix(svg, "/>") && !strings.HasSuffix(svg, "</g>")) {
				t.Fatalf("mode %d produced invalid SVG element: %q", mode, svg)
			}
		}
	}
}
