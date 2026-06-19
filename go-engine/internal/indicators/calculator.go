package indicators

import "math"

type Result struct {
	EMAFast       float64
	EMASlow       float64
	RSI           float64
	MACD          float64
	MACDSignal    float64
	MACDHistogram float64
	ATR           float64
}

func Calculate(closes, highs, lows []float64) *Result {
	if len(closes) < 51 {
		return nil
	}
	macdLine := MACDLine(closes)
	macdSig := MACDSignalLine(closes)
	return &Result{
		EMAFast:       EMA(closes, 20),
		EMASlow:       EMA(closes, 50),
		RSI:           RSI(closes, 14),
		MACD:          macdLine,
		MACDSignal:    macdSig,
		MACDHistogram: macdLine - macdSig,
		ATR:           ATR(highs, lows, closes, 14),
	}
}

// EMA computes the last EMA value for the given period.
func EMA(data []float64, period int) float64 {
	if len(data) < period {
		return 0
	}
	slice := emaSlice(data, period)
	return slice[len(slice)-1]
}

// emaSlice computes EMA across the entire slice.
// Indices [0, period-2] are 0 (invalid). Valid from index period-1.
func emaSlice(data []float64, period int) []float64 {
	result := make([]float64, len(data))
	if len(data) < period {
		return result
	}
	k := 2.0 / float64(period+1)

	sum := 0.0
	for i := 0; i < period; i++ {
		sum += data[i]
	}
	result[period-1] = sum / float64(period)

	for i := period; i < len(data); i++ {
		result[i] = data[i]*k + result[i-1]*(1-k)
	}
	return result
}

// RSI computes the 14-period RSI using Wilder's smoothing.
func RSI(closes []float64, period int) float64 {
	if len(closes) < period+1 {
		return 50
	}
	n := len(closes)

	// Initial average gain/loss over first period
	var avgGain, avgLoss float64
	for i := n - period; i < n; i++ {
		diff := closes[i] - closes[i-1]
		if diff > 0 {
			avgGain += diff
		} else {
			avgLoss += math.Abs(diff)
		}
	}
	avgGain /= float64(period)
	avgLoss /= float64(period)

	if avgLoss == 0 {
		return 100
	}
	rs := avgGain / avgLoss
	return 100 - 100/(1+rs)
}

// MACDLine returns the current MACD line value (EMA12 - EMA26).
func MACDLine(closes []float64) float64 {
	if len(closes) < 26 {
		return 0
	}
	return EMA(closes, 12) - EMA(closes, 26)
}

// MACDSignalLine returns EMA(9) of the MACD line.
func MACDSignalLine(closes []float64) float64 {
	if len(closes) < 35 {
		return 0
	}
	ema12 := emaSlice(closes, 12)
	ema26 := emaSlice(closes, 26)

	// MACD line valid from index 25 onward
	macdSlice := make([]float64, 0, len(closes)-25)
	for i := 25; i < len(closes); i++ {
		macdSlice = append(macdSlice, ema12[i]-ema26[i])
	}
	if len(macdSlice) < 9 {
		return 0
	}
	return EMA(macdSlice, 9)
}

// ATR computes the Average True Range over the last period candles.
func ATR(highs, lows, closes []float64, period int) float64 {
	n := len(closes)
	if n < period+1 {
		return 0
	}
	var sum float64
	for i := n - period; i < n; i++ {
		hl := highs[i] - lows[i]
		hc := math.Abs(highs[i] - closes[i-1])
		lc := math.Abs(lows[i] - closes[i-1])
		sum += math.Max(hl, math.Max(hc, lc))
	}
	return sum / float64(period)
}
