package main

import (
	"math"
	"strings"
	"testing"
)

func makeTestRGBA(w, h int) []byte {
	buf := make([]byte, w*h*4)
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			idx := (y*w + x) * 4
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

	initRes, err := eng.Init(rgba, w, h, "", 1)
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
		res, err := eng.Step(1, 128, 0)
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

	initRes, err := eng.Init(rgba, w, h, "#112233", 2)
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

func TestMultiWorkerSearchAndSyncAcrossAllModes(t *testing.T) {
	w, h := 40, 32
	rgba := makeTestRGBA(w, h)

	const numWorkers = 4
	workers := make([]*Engine, numWorkers)
	for i := 0; i < numWorkers; i++ {
		workers[i] = NewEngine()
		if _, err := workers[i].Init(rgba, w, h, "", int64(i+1)); err != nil {
			t.Fatalf("worker %d init failed: %v", i, err)
		}
	}

	// Test every shape mode (0..8) with both repeat=0 and repeat=1
	for mode := 0; mode <= 8; mode++ {
		// 1. Every worker searches its slice (16 / 4 = 4 trials each)
		var best SearchResult
		for i, eng := range workers {
			res, err := eng.Search(mode, 128, 4)
			if err != nil {
				t.Fatalf("mode %d worker %d search failed: %v", mode, i, err)
			}
			if i == 0 || res.Energy < best.Energy {
				best = res
			}
		}

		// 2. Worker 0 commits winner (with repeat=1 on odd modes)
		repeat := mode % 2
		leaderRes, err := workers[0].Apply(best.ShapeJSON, best.Alpha, repeat)
		if err != nil {
			t.Fatalf("mode %d leader Apply failed: %v", mode, err)
		}
		if len(leaderRes.Shapes) < 1 || len(leaderRes.Shapes) > 1+repeat {
			t.Fatalf("mode %d: expected 1..%d shapes, got %d", mode, 1+repeat, len(leaderRes.Shapes))
		}
		if len(leaderRes.Applied) != len(leaderRes.Shapes) {
			t.Fatalf("mode %d: Applied len (%d) != Shapes len (%d)", mode, len(leaderRes.Applied), len(leaderRes.Shapes))
		}

		// 3. Peer workers sync via ApplyBatch and must reach identical score & SVG
		for i := 1; i < numWorkers; i++ {
			peerRes, err := workers[i].ApplyBatch(leaderRes.Applied)
			if err != nil {
				t.Fatalf("mode %d peer %d ApplyBatch failed: %v", mode, i, err)
			}
			if math.Abs(peerRes.Score-leaderRes.Score) > 1e-9 {
				t.Fatalf("mode %d peer %d score mismatch: got %f, want %f", mode, i, peerRes.Score, leaderRes.Score)
			}
			if len(peerRes.Shapes) != len(leaderRes.Shapes) {
				t.Fatalf("mode %d peer %d shape count mismatch", mode, i)
			}
			for j := range leaderRes.Shapes {
				if peerRes.Shapes[j] != leaderRes.Shapes[j] {
					t.Fatalf("mode %d peer %d svg[%d] mismatch:\n got: %s\nwant: %s", mode, i, j, peerRes.Shapes[j], leaderRes.Shapes[j])
				}
			}
		}
	}
}
