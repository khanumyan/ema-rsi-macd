package config

import (
	"log"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	BinanceBaseURL string
	BinanceWsURL   string

	RedisURL string

	TelegramBotToken     string
	TelegramInstantToken string
	TelegramChatIDs      []string

	ServerPort  string
	CORSOrigins []string

	Symbols       []string
	KlineInterval string
	KlineLimit    int
}

func Load() *Config {
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file, reading from environment")
	}

	symbols := parseList(getEnv("SYMBOLS", "BTCUSDT,ETHUSDT,BNBUSDT,SOLUSDT,XRPUSDT,ADAUSDT,DOGEUSDT,AVAXUSDT,DOTUSDT,MATICUSDT"))
	for i, s := range symbols {
		symbols[i] = strings.ToUpper(strings.TrimSpace(s))
	}

	klineLimit, _ := strconv.Atoi(getEnv("KLINE_LIMIT", "200"))

	return &Config{
		BinanceBaseURL:       getEnv("BINANCE_BASE_URL", "https://fapi.binance.com"),
		BinanceWsURL:         getEnv("BINANCE_WS_URL", "wss://fstream.binance.com"),
		RedisURL:             getEnv("REDIS_URL", "redis://localhost:6379"),
		TelegramBotToken:     getEnv("TELEGRAM_BOT_TOKEN", ""),
		TelegramInstantToken: getEnv("TELEGRAM_INSTANT_TOKEN", ""),
		TelegramChatIDs:      parseList(getEnv("TELEGRAM_CHAT_IDS", "")),
		ServerPort:           getEnv("SERVER_PORT", "8080"),
		CORSOrigins:          parseList(getEnv("CORS_ORIGINS", "http://localhost:3000")),
		Symbols:              symbols,
		KlineInterval:        getEnv("KLINE_INTERVAL", "15m"),
		KlineLimit:           klineLimit,
	}
}

func getEnv(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func parseList(s string) []string {
	if s == "" {
		return []string{}
	}
	parts := strings.Split(s, ",")
	result := make([]string, 0, len(parts))
	for _, p := range parts {
		if t := strings.TrimSpace(p); t != "" {
			result = append(result, t)
		}
	}
	return result
}
