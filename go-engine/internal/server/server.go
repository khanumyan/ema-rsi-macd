package server

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gorilla/websocket"
	"github.com/trading/go-engine/internal/config"
	"github.com/trading/go-engine/internal/types"
)

// SignalProvider is implemented by signals.Generator.
type SignalProvider interface {
	GetRecentSignals(n int) []types.Signal
}

// PriceProvider is implemented by binance.Client.
type PriceProvider interface {
	GetPrices() map[string]float64
	GetCandles(symbol string) []types.Candle
}

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 4096,
	CheckOrigin: func(r *http.Request) bool {
		return true // CORS handled separately
	},
}

type Server struct {
	cfg      *config.Config
	hub      *Hub
	signals  SignalProvider
	prices   PriceProvider
	mux      *http.ServeMux
}

func New(cfg *config.Config, hub *Hub, sigProvider SignalProvider, priceProvider PriceProvider) *Server {
	s := &Server{
		cfg:     cfg,
		hub:     hub,
		signals: sigProvider,
		prices:  priceProvider,
		mux:     http.NewServeMux(),
	}
	s.routes()
	return s
}

func (s *Server) routes() {
	s.mux.HandleFunc("/ws", s.handleWS)
	s.mux.HandleFunc("/ws/account", s.handleAccountStream) // Binance User Data Stream proxy
	s.mux.HandleFunc("/ws/stream/", s.handleMarketStream)  // Binance market data proxy
	s.mux.HandleFunc("/api/health", s.handleHealth)
	s.mux.HandleFunc("/api/signals", s.handleSignals)
	s.mux.HandleFunc("/api/prices", s.handlePrices)
	s.mux.HandleFunc("/api/candles/", s.handleCandles)
	s.mux.HandleFunc("/api/symbols", s.handleSymbols)
}

func (s *Server) Start() error {
	addr := fmt.Sprintf(":%s", s.cfg.ServerPort)
	log.Printf("Go engine listening on %s", addr)
	return http.ListenAndServe(addr, s.withCORS(s.mux))
}

// RefreshSnapshot updates the hub snapshot (called periodically by main).
func (s *Server) RefreshSnapshot() {
	snap := types.WSMessage{
		Type:    "snapshot",
		Prices:  s.prices.GetPrices(),
		Signals: s.signals.GetRecentSignals(50),
	}
	data, _ := json.Marshal(snap)
	s.hub.SetSnapshot(data)
}

func (s *Server) withCORS(next http.Handler) http.Handler {
	allowed := make(map[string]bool)
	for _, o := range s.cfg.CORSOrigins {
		allowed[o] = true
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if allowed[origin] || len(s.cfg.CORSOrigins) == 0 {
			w.Header().Set("Access-Control-Allow-Origin", origin)
		} else {
			w.Header().Set("Access-Control-Allow-Origin", "*")
		}
		w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) handleWS(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("WS upgrade error: %v", err)
		return
	}

	c := &client{conn: conn, send: make(chan []byte, 128)}
	s.hub.register(c)

	go s.writePump(c)
	go s.readPump(c)
}

func (s *Server) writePump(c *client) {
	ticker := time.NewTicker(30 * time.Second)
	defer func() {
		ticker.Stop()
		c.conn.Close()
	}()

	for {
		select {
		case msg, ok := <-c.send:
			c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if !ok {
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := c.conn.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}
		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func (s *Server) readPump(c *client) {
	defer s.hub.remove(c)
	c.conn.SetReadLimit(512)
	c.conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	c.conn.SetPongHandler(func(string) error {
		c.conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		return nil
	})
	for {
		if _, _, err := c.conn.ReadMessage(); err != nil {
			return
		}
	}
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	prices := s.prices.GetPrices()
	jsonResponse(w, map[string]interface{}{
		"status":        "ok",
		"symbols_count": len(prices),
		"clients":       s.hub.count(),
		"time":          time.Now().Unix(),
	})
}

func (s *Server) handleSignals(w http.ResponseWriter, r *http.Request) {
	limit := 50
	if l := r.URL.Query().Get("limit"); l != "" {
		if n, err := strconv.Atoi(l); err == nil && n > 0 && n <= 200 {
			limit = n
		}
	}
	sigs := s.signals.GetRecentSignals(limit)
	if sigs == nil {
		sigs = []types.Signal{}
	}

	// Optional symbol filter: ?symbol=BTCUSDT
	if sym := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("symbol"))); sym != "" {
		filtered := sigs[:0]
		for _, sig := range sigs {
			if sig.Symbol == sym {
				filtered = append(filtered, sig)
			}
		}
		sigs = filtered
	}

	jsonResponse(w, sigs)
}

func (s *Server) handlePrices(w http.ResponseWriter, r *http.Request) {
	jsonResponse(w, s.prices.GetPrices())
}

func (s *Server) handleCandles(w http.ResponseWriter, r *http.Request) {
	symbol := strings.TrimPrefix(r.URL.Path, "/api/candles/")
	symbol = strings.ToUpper(strings.TrimSpace(symbol))
	if symbol == "" {
		http.Error(w, "symbol required", http.StatusBadRequest)
		return
	}
	candles := s.prices.GetCandles(symbol)
	jsonResponse(w, candles)
}

func (s *Server) handleSymbols(w http.ResponseWriter, r *http.Request) {
	prices := s.prices.GetPrices()
	type symbolInfo struct {
		Symbol string  `json:"symbol"`
		Price  float64 `json:"price"`
	}
	out := make([]symbolInfo, 0, len(prices))
	for sym, p := range prices {
		out = append(out, symbolInfo{Symbol: sym, Price: p})
	}
	jsonResponse(w, out)
}

// handleAccountStream proxies the Binance User Data Stream to the browser.
// Path: /ws/account?key={listenKey}&testnet=1|0
// Forwards ORDER_TRADE_UPDATE, ACCOUNT_UPDATE, ACCOUNT_CONFIG_UPDATE events.
func (s *Server) handleAccountStream(w http.ResponseWriter, r *http.Request) {
	listenKey := r.URL.Query().Get("key")
	if listenKey == "" {
		http.Error(w, "key required", http.StatusBadRequest)
		return
	}

	binanceWS := "wss://fstream.binance.com"
	if r.URL.Query().Get("testnet") == "1" {
		binanceWS = "wss://fstream.binancefuture.com"
	}
	binanceURL := fmt.Sprintf("%s/ws/%s", binanceWS, listenKey)

	client, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}

	upstream, _, err := websocket.DefaultDialer.Dial(binanceURL, nil)
	if err != nil {
		log.Printf("account stream: dial Binance: %v", err)
		client.WriteMessage(websocket.CloseMessage, //nolint
			websocket.FormatCloseMessage(1011, "upstream unavailable"))
		client.Close()
		return
	}

	log.Printf("account stream proxy: key=%s...", listenKey[:min8(listenKey)])

	done := make(chan struct{}, 1)

	// Binance → browser
	go func() {
		defer func() { done <- struct{}{} }()
		for {
			mt, msg, err := upstream.ReadMessage()
			if err != nil {
				return
			}
			if err := client.WriteMessage(mt, msg); err != nil {
				return
			}
		}
	}()

	// browser → drain (keep-alive pings / close frames)
	go func() {
		for {
			if _, _, err := client.ReadMessage(); err != nil {
				upstream.Close()
				return
			}
		}
	}()

	<-done
	client.Close()
	upstream.Close()
}

func min8(s string) int {
	if len(s) < 8 {
		return len(s)
	}
	return 8
}

// handleMarketStream proxies Binance market data WebSocket to the browser.
// Path: /ws/stream/{symbol}?market=futures|spot
// Streams: @ticker, @depth10@250ms, @aggTrade
func (s *Server) handleMarketStream(w http.ResponseWriter, r *http.Request) {
	symbol := strings.ToLower(strings.TrimPrefix(r.URL.Path, "/ws/stream/"))
	symbol = strings.TrimSpace(symbol)
	if symbol == "" {
		http.Error(w, "symbol required", http.StatusBadRequest)
		return
	}

	// Always use the spot stream — fstream.binance.com (futures WS) does not stream
	// market-data (ticker/depth/aggTrade) reliably from this network.
	// Spot and futures prices for the same symbol are essentially identical (~0.01% basis).
	// Funding rate is already fetched separately via REST in the frontend hook.
	_ = r.URL.Query().Get("market") // kept for future use
	binanceBase := "wss://stream.binance.com:9443"
	// Spot depth uses @100ms speed (futures used @250ms, which is invalid for spot)
	binanceURL := fmt.Sprintf("%s/stream?streams=%s@ticker/%s@depth10@100ms/%s@aggTrade",
		binanceBase, symbol, symbol, symbol)

	// Upgrade the browser connection FIRST so the 101 goes back immediately.
	// This prevents the Vite proxy from timing out while waiting for the response.
	client, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}

	// Now connect to Binance upstream.
	upstream, _, err := websocket.DefaultDialer.Dial(binanceURL, nil)
	if err != nil {
		log.Printf("market stream: dial Binance %s: %v", symbol, err)
		client.WriteMessage(websocket.CloseMessage, //nolint
			websocket.FormatCloseMessage(1011, "upstream unavailable"))
		client.Close()
		return
	}

	log.Printf("market stream proxy: %s (spot)", symbol)

	done := make(chan struct{}, 1)

	// Binance → browser
	go func() {
		defer func() { done <- struct{}{} }()
		for {
			mt, msg, err := upstream.ReadMessage()
			if err != nil {
				return
			}
			if err := client.WriteMessage(mt, msg); err != nil {
				return
			}
		}
	}()

	// browser → drain (keep-alive pings / close frames)
	go func() {
		for {
			if _, _, err := client.ReadMessage(); err != nil {
				upstream.Close()
				return
			}
		}
	}()

	<-done
	client.Close()
	upstream.Close()
}

func jsonResponse(w http.ResponseWriter, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}
