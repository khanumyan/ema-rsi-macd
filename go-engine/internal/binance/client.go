package binance

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"github.com/trading/go-engine/internal/config"
	"github.com/trading/go-engine/internal/types"
)

// OnCandleClose is called when a 15m candle closes for a symbol.
type OnCandleClose func(symbol string, candles []types.Candle)

// OnTick is called on every WebSocket tick with the latest price.
type OnTick func(symbol string, price float64)

type Client struct {
	cfg          *config.Config
	onClose      OnCandleClose
	onTick       OnTick
	candles      map[string][]types.Candle
	prices       map[string]float64
	mu           sync.RWMutex
}

func NewClient(cfg *config.Config, onClose OnCandleClose, onTick OnTick) *Client {
	return &Client{
		cfg:     cfg,
		onClose: onClose,
		onTick:  onTick,
		candles: make(map[string][]types.Candle),
		prices:  make(map[string]float64),
	}
}

// Start fetches historical candles then opens the WebSocket stream.
func (c *Client) Start(ctx context.Context) error {
	log.Printf("Fetching history for %d symbols...", len(c.cfg.Symbols))
	var wg sync.WaitGroup
	semaphore := make(chan struct{}, 10) // 10 concurrent REST calls

	for _, sym := range c.cfg.Symbols {
		wg.Add(1)
		go func(symbol string) {
			defer wg.Done()
			semaphore <- struct{}{}
			defer func() { <-semaphore }()

			candles, err := c.fetchKlines(symbol)
			if err != nil {
				log.Printf("history fetch failed %s: %v", symbol, err)
				return
			}
			c.mu.Lock()
			c.candles[strings.ToLower(symbol)] = candles
			if len(candles) > 0 {
				c.prices[strings.ToLower(symbol)] = candles[len(candles)-1].Close
			}
			c.mu.Unlock()
		}(sym)
	}
	wg.Wait()
	log.Printf("History loaded. Running initial signal analysis...")

	// Analyze loaded history immediately so signals appear at startup
	for _, sym := range c.cfg.Symbols {
		c.mu.RLock()
		candles := c.candles[strings.ToLower(sym)]
		c.mu.RUnlock()
		if len(candles) > 0 && c.onClose != nil {
			c.onClose(sym, candles)
		}
	}

	log.Printf("Initial analysis done. Starting WebSocket stream...")
	return c.stream(ctx)
}

func (c *Client) fetchKlines(symbol string) ([]types.Candle, error) {
	url := fmt.Sprintf("%s/fapi/v1/klines?symbol=%s&interval=%s&limit=%d",
		c.cfg.BinanceBaseURL, symbol, c.cfg.KlineInterval, c.cfg.KlineLimit)

	resp, err := http.Get(url)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)

	var raw [][]interface{}
	if err := json.Unmarshal(body, &raw); err != nil {
		return nil, fmt.Errorf("parse klines %s: %w", symbol, err)
	}

	candles := make([]types.Candle, 0, len(raw))
	for _, r := range raw {
		if len(r) < 7 {
			continue
		}
		open, _ := strconv.ParseFloat(r[1].(string), 64)
		high, _ := strconv.ParseFloat(r[2].(string), 64)
		low, _ := strconv.ParseFloat(r[3].(string), 64)
		cls, _ := strconv.ParseFloat(r[4].(string), 64)
		vol, _ := strconv.ParseFloat(r[5].(string), 64)
		candles = append(candles, types.Candle{
			OpenTime:  int64(r[0].(float64)),
			Open:      open,
			High:      high,
			Low:       low,
			Close:     cls,
			Volume:    vol,
			CloseTime: int64(r[6].(float64)),
		})
	}
	return candles, nil
}

// stream connects to Binance combined WebSocket and reconnects on failure.
func (c *Client) stream(ctx context.Context) error {
	// Build stream list: up to 200 per connection
	streams := make([]string, 0, len(c.cfg.Symbols)*2)
	for _, s := range c.cfg.Symbols {
		sym := strings.ToLower(s)
		streams = append(streams, fmt.Sprintf("%s@kline_%s", sym, c.cfg.KlineInterval))
	}

	// Split into chunks of 200 if needed
	chunks := chunkSlice(streams, 200)
	for _, chunk := range chunks {
		go c.runStreamChunk(ctx, chunk)
	}

	<-ctx.Done()
	return nil
}

func (c *Client) runStreamChunk(ctx context.Context, streams []string) {
	wsURL := fmt.Sprintf("%s/stream?streams=%s", c.cfg.BinanceWsURL, strings.Join(streams, "/"))
	backoff := time.Second

	for {
		select {
		case <-ctx.Done():
			return
		default:
		}

		if err := c.runConn(ctx, wsURL); err != nil {
			log.Printf("stream error: %v, reconnecting in %v", err, backoff)
		}

		select {
		case <-ctx.Done():
			return
		case <-time.After(backoff):
			if backoff < 30*time.Second {
				backoff *= 2
			}
		}
	}
}

type combinedMsg struct {
	Stream string          `json:"stream"`
	Data   json.RawMessage `json:"data"`
}

type klineEvent struct {
	EventType string `json:"e"`
	Symbol    string `json:"s"`
	Kline     struct {
		StartTime int64  `json:"t"`
		EndTime   int64  `json:"T"`
		Interval  string `json:"i"`
		Open      string `json:"o"`
		High      string `json:"h"`
		Low       string `json:"l"`
		Close     string `json:"c"`
		Volume    string `json:"v"`
		IsClosed  bool   `json:"x"`
	} `json:"k"`
}

func (c *Client) runConn(ctx context.Context, url string) error {
	conn, _, err := websocket.DefaultDialer.DialContext(ctx, url, nil)
	if err != nil {
		return fmt.Errorf("dial: %w", err)
	}
	defer conn.Close()
	log.Printf("WebSocket connected (%d streams)", strings.Count(url, "/")+1)

	errCh := make(chan error, 1)
	go func() {
		for {
			_, msg, err := conn.ReadMessage()
			if err != nil {
				errCh <- err
				return
			}
			var wrapper combinedMsg
			if err := json.Unmarshal(msg, &wrapper); err != nil {
				continue
			}
			var event klineEvent
			if err := json.Unmarshal(wrapper.Data, &event); err != nil {
				continue
			}
			c.handleKline(event)
		}
	}()

	select {
	case <-ctx.Done():
		return nil
	case err := <-errCh:
		return err
	}
}

func (c *Client) handleKline(e klineEvent) {
	sym := strings.ToLower(e.Symbol)
	k := e.Kline

	cls, _ := strconv.ParseFloat(k.Close, 64)

	c.mu.Lock()
	c.prices[sym] = cls
	c.mu.Unlock()

	if c.onTick != nil {
		c.onTick(strings.ToUpper(e.Symbol), cls)
	}

	if !k.IsClosed {
		return
	}

	open, _ := strconv.ParseFloat(k.Open, 64)
	high, _ := strconv.ParseFloat(k.High, 64)
	low, _ := strconv.ParseFloat(k.Low, 64)
	vol, _ := strconv.ParseFloat(k.Volume, 64)

	newCandle := types.Candle{
		OpenTime: k.StartTime, Open: open, High: high, Low: low,
		Close: cls, Volume: vol, CloseTime: k.EndTime,
	}

	c.mu.Lock()
	buf := append(c.candles[sym], newCandle)
	if len(buf) > c.cfg.KlineLimit {
		buf = buf[1:]
	}
	c.candles[sym] = buf
	snapshot := make([]types.Candle, len(buf))
	copy(snapshot, buf)
	c.mu.Unlock()

	if c.onClose != nil {
		c.onClose(strings.ToUpper(e.Symbol), snapshot)
	}
}

// GetPrices returns a copy of current prices for all symbols.
func (c *Client) GetPrices() map[string]float64 {
	c.mu.RLock()
	defer c.mu.RUnlock()
	out := make(map[string]float64, len(c.prices))
	for k, v := range c.prices {
		out[strings.ToUpper(k)] = v
	}
	return out
}

// GetCandles returns a copy of the candle buffer for a symbol.
func (c *Client) GetCandles(symbol string) []types.Candle {
	c.mu.RLock()
	defer c.mu.RUnlock()
	src := c.candles[strings.ToLower(symbol)]
	out := make([]types.Candle, len(src))
	copy(out, src)
	return out
}

func chunkSlice(s []string, size int) [][]string {
	var chunks [][]string
	for size < len(s) {
		s, chunks = s[size:], append(chunks, s[:size])
	}
	return append(chunks, s)
}
