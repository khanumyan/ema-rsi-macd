package types

import "time"

type SignalType string
type SignalStrength string

const (
	Buy  SignalType = "BUY"
	Sell SignalType = "SELL"
	Hold SignalType = "HOLD"

	Strong SignalStrength = "STRONG"
	Medium SignalStrength = "MEDIUM"
	Weak   SignalStrength = "WEAK"
)

type Candle struct {
	OpenTime  int64   `json:"t"`
	Open      float64 `json:"o"`
	High      float64 `json:"h"`
	Low       float64 `json:"l"`
	Close     float64 `json:"c"`
	Volume    float64 `json:"v"`
	CloseTime int64   `json:"T"`
}

type Signal struct {
	ID            string        `json:"id"`
	Symbol        string        `json:"symbol"`
	Type          SignalType    `json:"type"`
	Strength      SignalStrength `json:"strength"`
	Price         float64       `json:"price"`
	RSI           float64       `json:"rsi"`
	EMAFast       float64       `json:"ema_fast"`
	EMASlow       float64       `json:"ema_slow"`
	MACD          float64       `json:"macd"`
	MACDSignal    float64       `json:"macd_signal"`
	MACDHistogram float64       `json:"macd_histogram"`
	ATR           float64       `json:"atr"`
	StopLoss      float64       `json:"stop_loss"`
	TakeProfit    float64       `json:"take_profit"`
	LongScore     int           `json:"long_score"`
	ShortScore    int           `json:"short_score"`
	LongProb      float64       `json:"long_probability"`
	ShortProb     float64       `json:"short_probability"`
	Reason        string        `json:"reason"`
	CreatedAt     time.Time     `json:"created_at"`
}

type PriceUpdate struct {
	Type   string  `json:"type"`
	Symbol string  `json:"symbol"`
	Price  float64 `json:"price"`
	Time   int64   `json:"time"`
}

type WSMessage struct {
	Type    string      `json:"type"`
	Signal  *Signal     `json:"signal,omitempty"`
	Symbol  string      `json:"symbol,omitempty"`
	Price   float64     `json:"price,omitempty"`
	Time    int64       `json:"time,omitempty"`
	Prices  map[string]float64 `json:"prices,omitempty"`
	Signals []Signal    `json:"signals,omitempty"`
}
