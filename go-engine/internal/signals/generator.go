package signals

import (
	"encoding/json"
	"fmt"
	"log"
	"math"
	"strings"
	"sync"
	"time"

	"github.com/trading/go-engine/internal/config"
	"github.com/trading/go-engine/internal/indicators"
	engineredis "github.com/trading/go-engine/internal/redis"
	"github.com/trading/go-engine/internal/telegram"
	"github.com/trading/go-engine/internal/types"
)

// Broadcaster is implemented by server.Hub to push messages to WebSocket clients.
type Broadcaster interface {
	Broadcast(data []byte)
}

type Generator struct {
	cfg         *config.Config
	redis       *engineredis.Client
	tg          *telegram.Bot
	broadcaster Broadcaster

	lastSignals sync.Map // key "SYMBOL_TYPE" → time.Time

	recentMu   sync.RWMutex
	recentSigs []types.Signal
}

func NewGenerator(
	cfg *config.Config,
	redis *engineredis.Client,
	tg *telegram.Bot,
	broadcaster Broadcaster,
) *Generator {
	return &Generator{
		cfg:         cfg,
		redis:       redis,
		tg:          tg,
		broadcaster: broadcaster,
		recentSigs:  make([]types.Signal, 0, 100),
	}
}

// OnTick broadcasts a live price update to all WebSocket clients.
func (g *Generator) OnTick(symbol string, price float64) {
	msg := types.WSMessage{
		Type:   "price",
		Symbol: symbol,
		Price:  price,
		Time:   time.Now().UnixMilli(),
	}
	data, _ := json.Marshal(msg)
	g.broadcaster.Broadcast(data)
}

// Analyze runs indicator calculations and generates a signal for the given candles.
func (g *Generator) Analyze(symbol string, candles []types.Candle) {
	if len(candles) < 51 {
		return
	}

	closes := make([]float64, len(candles))
	highs := make([]float64, len(candles))
	lows := make([]float64, len(candles))
	for i, c := range candles {
		closes[i] = c.Close
		highs[i] = c.High
		lows[i] = c.Low
	}

	ind := indicators.Calculate(closes, highs, lows)
	if ind == nil {
		return
	}

	price := closes[len(closes)-1]
	sig := g.score(symbol, price, ind)
	if sig == nil {
		return
	}

	// Only broadcast STRONG / MEDIUM signals
	if sig.Strength == types.Weak {
		return
	}

	// Cooldown deduplication
	key := fmt.Sprintf("%s_%s", sig.Symbol, sig.Type)
	cooldown := 90 * time.Minute
	if sig.Strength == types.Strong {
		cooldown = 120 * time.Minute
	}
	now := time.Now()
	if last, ok := g.lastSignals.Load(key); ok {
		if now.Sub(last.(time.Time)) < cooldown {
			return
		}
	}
	g.lastSignals.Store(key, now)

	log.Printf("[SIGNAL] %s %s %s @ %.4f  RSI=%.1f  MACD=%.6f",
		sig.Symbol, sig.Type, sig.Strength, sig.Price, sig.RSI, sig.MACD)

	g.store(*sig)
	g.broadcastSignal(sig)
	g.redis.PublishSignal(sig)
	g.tg.SendSignal(sig)
}

// GetRecentSignals returns the last n signals (newest first).
func (g *Generator) GetRecentSignals(n int) []types.Signal {
	g.recentMu.RLock()
	defer g.recentMu.RUnlock()
	if n > len(g.recentSigs) {
		n = len(g.recentSigs)
	}
	out := make([]types.Signal, n)
	copy(out, g.recentSigs[:n])
	return out
}

func (g *Generator) store(sig types.Signal) {
	g.recentMu.Lock()
	defer g.recentMu.Unlock()
	g.recentSigs = append([]types.Signal{sig}, g.recentSigs...)
	if len(g.recentSigs) > 200 {
		g.recentSigs = g.recentSigs[:200]
	}
}

func (g *Generator) broadcastSignal(sig *types.Signal) {
	msg := types.WSMessage{Type: "signal", Signal: sig}
	data, _ := json.Marshal(msg)
	g.broadcaster.Broadcast(data)
}

// score applies the EMA+RSI+MACD scoring logic (ported from PHP).
func (g *Generator) score(symbol string, price float64, ind *indicators.Result) *types.Signal {
	longScore := 0
	shortScore := 0
	var reasons []string

	// EMA trend: price above/below both EMAs
	if price > ind.EMAFast && ind.EMAFast > ind.EMASlow {
		longScore += 40
		reasons = append(reasons, "Цена выше EMA20>EMA50")
	} else if price < ind.EMAFast && ind.EMAFast < ind.EMASlow {
		shortScore += 40
		reasons = append(reasons, "Цена ниже EMA20<EMA50")
	}

	// MACD direction
	if ind.MACD > ind.MACDSignal {
		longScore += 20
	} else {
		shortScore += 20
	}

	// MACD histogram momentum
	if ind.MACDHistogram > 0 {
		longScore += 10
	} else {
		shortScore += 10
	}

	// RSI zones
	switch {
	case ind.RSI <= 30:
		longScore += 20
		reasons = append(reasons, fmt.Sprintf("RSI oversold %.1f", ind.RSI))
	case ind.RSI >= 70:
		shortScore += 20
		reasons = append(reasons, fmt.Sprintf("RSI overbought %.1f", ind.RSI))
	case ind.RSI > 30 && ind.RSI <= 50:
		longScore += 15
		reasons = append(reasons, fmt.Sprintf("RSI %.1f зона покупки", ind.RSI))
	case ind.RSI > 50 && ind.RSI < 70:
		shortScore += 15
		reasons = append(reasons, fmt.Sprintf("RSI %.1f зона продажи", ind.RSI))
	}

	total := float64(longScore + shortScore)
	if total == 0 {
		return nil
	}

	longProb := float64(longScore) / total * 100
	shortProb := float64(shortScore) / total * 100
	diff := math.Abs(longProb - shortProb)

	var sigType types.SignalType
	switch {
	case longProb > shortProb && diff > 10:
		sigType = types.Buy
	case shortProb > longProb && diff > 10:
		sigType = types.Sell
	default:
		return nil
	}

	var strength types.SignalStrength
	switch {
	case diff > 20:
		strength = types.Strong
	case diff > 10:
		strength = types.Medium
	default:
		strength = types.Weak
	}

	var sl, tp float64
	if sigType == types.Buy {
		sl = price - (ind.ATR * 3.3)
		tp = price + (ind.ATR * 2.5)
	} else {
		sl = price + (ind.ATR * 3.3)
		tp = price - (ind.ATR * 2.5)
	}

	return &types.Signal{
		ID:            fmt.Sprintf("%s_%d", symbol, time.Now().UnixMilli()),
		Symbol:        strings.ToUpper(symbol),
		Type:          sigType,
		Strength:      strength,
		Price:         price,
		RSI:           ind.RSI,
		EMAFast:       ind.EMAFast,
		EMASlow:       ind.EMASlow,
		MACD:          ind.MACD,
		MACDSignal:    ind.MACDSignal,
		MACDHistogram: ind.MACDHistogram,
		ATR:           ind.ATR,
		StopLoss:      sl,
		TakeProfit:    tp,
		LongScore:     longScore,
		ShortScore:    shortScore,
		LongProb:      longProb,
		ShortProb:     shortProb,
		Reason:        strings.Join(reasons, " | "),
		CreatedAt:     time.Now(),
	}
}
