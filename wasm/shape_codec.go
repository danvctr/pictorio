package main

import (
	"encoding/json"
	"fmt"

	"github.com/fogleman/primitive/primitive"
)

// SerializedShape is a compact JSON representation of any fogleman/primitive Shape.
type SerializedShape struct {
	Kind string `json:"k"`

	// Triangle / Rectangle / RotatedRectangle / Ellipse integer fields
	X1     int  `json:"x1,omitempty"`
	Y1     int  `json:"y1,omitempty"`
	X2     int  `json:"x2,omitempty"`
	Y2     int  `json:"y2,omitempty"`
	X3     int  `json:"x3,omitempty"`
	Y3     int  `json:"y3,omitempty"`
	X      int  `json:"x,omitempty"`
	Y      int  `json:"y,omitempty"`
	Rx     int  `json:"rx,omitempty"`
	Ry     int  `json:"ry,omitempty"`
	Sx     int  `json:"sx,omitempty"`
	Sy     int  `json:"sy,omitempty"`
	Angle  int  `json:"a,omitempty"`
	Circle bool `json:"c,omitempty"`

	// RotatedEllipse / Quadratic float fields
	FX1    float64 `json:"fx1,omitempty"`
	FY1    float64 `json:"fy1,omitempty"`
	FX2    float64 `json:"fx2,omitempty"`
	FY2    float64 `json:"fy2,omitempty"`
	FX3    float64 `json:"fx3,omitempty"`
	FY3    float64 `json:"fy3,omitempty"`
	FX     float64 `json:"fx,omitempty"`
	FY     float64 `json:"fy,omitempty"`
	FRx    float64 `json:"frx,omitempty"`
	FRy    float64 `json:"fry,omitempty"`
	FAngle float64 `json:"fa,omitempty"`
	Width  float64 `json:"w,omitempty"`

	// Polygon fields
	Order  int       `json:"o,omitempty"`
	Convex bool      `json:"cv,omitempty"`
	PX     []float64 `json:"px,omitempty"`
	PY     []float64 `json:"py,omitempty"`
}

func marshalShape(shape primitive.Shape) (string, error) {
	var s SerializedShape
	switch v := shape.(type) {
	case *primitive.Triangle:
		s = SerializedShape{
			Kind: "tri",
			X1:   v.X1, Y1: v.Y1,
			X2: v.X2, Y2: v.Y2,
			X3: v.X3, Y3: v.Y3,
		}
	case *primitive.Rectangle:
		s = SerializedShape{
			Kind: "rect",
			X1:   v.X1, Y1: v.Y1,
			X2: v.X2, Y2: v.Y2,
		}
	case *primitive.RotatedRectangle:
		s = SerializedShape{
			Kind:  "rrect",
			X:     v.X, Y: v.Y,
			Sx:    v.Sx, Sy: v.Sy,
			Angle: v.Angle,
		}
	case *primitive.Ellipse:
		s = SerializedShape{
			Kind:   "ell",
			X:      v.X, Y: v.Y,
			Rx:     v.Rx, Ry: v.Ry,
			Circle: v.Circle,
		}
	case *primitive.RotatedEllipse:
		s = SerializedShape{
			Kind:   "rell",
			FX:     v.X, FY: v.Y,
			FRx:    v.Rx, FRy: v.Ry,
			FAngle: v.Angle,
		}
	case *primitive.Polygon:
		px := make([]float64, len(v.X))
		py := make([]float64, len(v.Y))
		copy(px, v.X)
		copy(py, v.Y)
		s = SerializedShape{
			Kind:   "poly",
			Order:  v.Order,
			Convex: v.Convex,
			PX:     px,
			PY:     py,
		}
	case *primitive.Quadratic:
		s = SerializedShape{
			Kind:  "quad",
			FX1:   v.X1, FY1: v.Y1,
			FX2:   v.X2, FY2: v.Y2,
			FX3:   v.X3, FY3: v.Y3,
			Width: v.Width,
		}
	default:
		return "", fmt.Errorf("unsupported shape type: %T", shape)
	}

	b, err := json.Marshal(s)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

func unmarshalShape(raw string, worker *primitive.Worker) (primitive.Shape, error) {
	var s SerializedShape
	if err := json.Unmarshal([]byte(raw), &s); err != nil {
		return nil, err
	}

	switch s.Kind {
	case "tri":
		return &primitive.Triangle{
			Worker: worker,
			X1:     s.X1, Y1: s.Y1,
			X2: s.X2, Y2: s.Y2,
			X3: s.X3, Y3: s.Y3,
		}, nil
	case "rect":
		return &primitive.Rectangle{
			Worker: worker,
			X1:     s.X1, Y1: s.Y1,
			X2: s.X2, Y2: s.Y2,
		}, nil
	case "rrect":
		return &primitive.RotatedRectangle{
			Worker: worker,
			X:      s.X, Y: s.Y,
			Sx:    s.Sx, Sy: s.Sy,
			Angle: s.Angle,
		}, nil
	case "ell":
		return &primitive.Ellipse{
			Worker: worker,
			X:      s.X, Y: s.Y,
			Rx:     s.Rx, Ry: s.Ry,
			Circle: s.Circle,
		}, nil
	case "rell":
		return &primitive.RotatedEllipse{
			Worker: worker,
			X:      s.FX, Y: s.FY,
			Rx:    s.FRx, Ry: s.FRy,
			Angle: s.FAngle,
		}, nil
	case "poly":
		return &primitive.Polygon{
			Worker: worker,
			Order:  s.Order,
			Convex: s.Convex,
			X:      s.PX,
			Y:      s.PY,
		}, nil
	case "quad":
		return &primitive.Quadratic{
			Worker: worker,
			X1:     s.FX1, Y1: s.FY1,
			X2:    s.FX2, Y2: s.FY2,
			X3:    s.FX3, Y3: s.FY3,
			Width: s.Width,
		}, nil
	default:
		return nil, fmt.Errorf("unknown serialized shape kind: %q", s.Kind)
	}
}
