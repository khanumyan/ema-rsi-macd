# Trading Platform — Setup Guide

## Architecture

```
Browser (React :3000)
    ↕ WebSocket + REST
Go Engine (:8080)
    ↕ WebSocket streams
Binance Futures API
    ↕ Pub/Sub
Redis (:6379)
    ↑ Subscribe
Laravel (:8000)
    ↕ SQL
PostgreSQL (:5432)
```

---

## Quick Start (Docker)

### 1. Setup Go engine environment
```bash
cd go-engine
cp .env.example .env
# Edit .env: fill in TELEGRAM tokens, adjust SYMBOLS
```

### 2. Start infrastructure
```bash
docker-compose up -d redis postgres go-engine
```

### 3. Start React dev server
```bash
cd frontend
npm install
npm run dev
# Open http://localhost:3000
```

---

## Running Go engine locally (without Docker)

### Install Go 1.22+
```bash
# Ubuntu/Debian:
wget https://go.dev/dl/go1.22.0.linux-amd64.tar.gz
sudo tar -C /usr/local -xzf go1.22.0.linux-amd64.tar.gz
export PATH=$PATH:/usr/local/go/bin

# Or via snap:
sudo snap install go --classic
```

### Run engine
```bash
cd go-engine
cp .env.example .env
go mod tidy          # downloads dependencies + generates go.sum
make run             # starts the engine
```

### Test engine
```bash
curl http://localhost:8080/api/health
curl http://localhost:8080/api/prices
curl http://localhost:8080/api/signals
```

---

## Production Deploy (Docker Compose)

```bash
# Copy env files
cp go-engine/.env.example go-engine/.env
# Edit go-engine/.env with real Telegram tokens

# Build and start all services
docker-compose up -d --build

# Check logs
docker-compose logs -f go-engine
docker-compose logs -f frontend
```

Services:
- React Dashboard: http://localhost:3000
- Go Engine API: http://localhost:8080
- Redis: localhost:6379
- PostgreSQL: localhost:5432

---

## Laravel + Redis Integration

After migration from SQLite to PostgreSQL + Redis, update `.env`:

```env
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=trading
DB_USERNAME=trading
DB_PASSWORD=trading_secret

QUEUE_CONNECTION=redis
CACHE_STORE=redis
SESSION_DRIVER=redis

REDIS_HOST=127.0.0.1
REDIS_PORT=6379
```

Then run:
```bash
php artisan migrate
php artisan queue:work --queue=default
```

### Subscribe to Go engine signals in Laravel

The Go engine publishes signals to Redis channel `trading:signals`.
Laravel can subscribe to receive them:

```bash
php artisan make:command RedisSignalSubscriber
```

---

## Go Engine API Reference

| Endpoint | Description |
|----------|-------------|
| `GET /api/health` | Engine status, client count |
| `GET /api/prices` | Current prices for all symbols |
| `GET /api/signals?limit=50` | Recent generated signals |
| `GET /api/candles/BTCUSDT` | Historical candles for chart |
| `GET /api/symbols` | Symbol list with prices |
| `WS /ws` | WebSocket stream (prices + signals) |

### WebSocket message types

```json
// Price tick (every WebSocket tick from Binance)
{ "type": "price", "symbol": "BTCUSDT", "price": 42000.0, "time": 1234567890 }

// New signal (STRONG or MEDIUM only)
{ "type": "signal", "signal": { "id": "...", "symbol": "BTCUSDT", ... } }

// Snapshot sent to new clients on connect
{ "type": "snapshot", "prices": { "BTCUSDT": 42000 }, "signals": [...] }
```

---

## File Structure

```
ema-rsi+macd/
├── app/                    # Laravel (PHP) — auth, web UI, strategy builder
├── go-engine/              # Go trading engine
│   ├── cmd/engine/         # Entry point
│   ├── internal/
│   │   ├── binance/        # Binance WebSocket client
│   │   ├── indicators/     # EMA, RSI, MACD, ATR calculations
│   │   ├── signals/        # Signal generation logic
│   │   ├── server/         # HTTP + WebSocket server
│   │   ├── redis/          # Redis publisher
│   │   ├── telegram/       # Telegram notifications
│   │   ├── config/         # Config loading
│   │   └── types/          # Shared types
│   ├── Dockerfile
│   └── .env.example
├── frontend/               # React dashboard
│   ├── src/
│   │   ├── components/     # Dashboard, SignalCard, PriceChart, LiveTicker
│   │   ├── context/        # TradingContext (global state)
│   │   ├── hooks/          # useWebSocket
│   │   ├── services/       # API calls
│   │   └── types/          # TypeScript types
│   ├── Dockerfile
│   └── nginx.conf
├── docker-compose.yml      # Full stack orchestration
└── SETUP.md                # This file
```
