package main

import (
	"context"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/trading/go-engine/internal/binance"
	"github.com/trading/go-engine/internal/config"
	engineredis "github.com/trading/go-engine/internal/redis"
	"github.com/trading/go-engine/internal/server"
	"github.com/trading/go-engine/internal/signals"
	"github.com/trading/go-engine/internal/telegram"
)

func main() {
	log.SetFlags(log.LstdFlags | log.Lshortfile)
	log.Println("=== Go Trading Engine starting ===")

	cfg := config.Load()
	log.Printf("Symbols: %d | Interval: %s | Limit: %d",
		len(cfg.Symbols), cfg.KlineInterval, cfg.KlineLimit)

	// Infrastructure
	redisClient := engineredis.NewClient(cfg)
	defer redisClient.Close()

	tgBot := telegram.NewBot(cfg)

	// WebSocket hub for React clients
	hub := server.NewHub()
	go hub.Run()

	// Signal generator (hub implements signals.Broadcaster via Broadcast method)
	sigGen := signals.NewGenerator(cfg, redisClient, tgBot, hub)

	// Binance client wired to signal generator callbacks
	binanceClient := binance.NewClient(cfg, sigGen.Analyze, sigGen.OnTick)

	// HTTP + WebSocket server
	srv := server.New(cfg, hub, sigGen, binanceClient)

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	// Periodically refresh the "snapshot" sent to new WebSocket clients
	go func() {
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				srv.RefreshSnapshot()
			}
		}
	}()

	// Start services
	go func() {
		if err := binanceClient.Start(ctx); err != nil {
			log.Printf("Binance client stopped: %v", err)
		}
	}()

	go func() {
		if err := srv.Start(); err != nil {
			log.Printf("HTTP server stopped: %v", err)
			os.Exit(1)
		}
	}()

	// Graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	sig := <-quit
	log.Printf("Signal %v received, shutting down...", sig)
	cancel()
	time.Sleep(500 * time.Millisecond)
	log.Println("=== Go Trading Engine stopped ===")
}
