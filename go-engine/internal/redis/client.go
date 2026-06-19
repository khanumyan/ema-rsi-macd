package redis

import (
	"context"
	"encoding/json"
	"log"

	goredis "github.com/redis/go-redis/v9"
	"github.com/trading/go-engine/internal/config"
	"github.com/trading/go-engine/internal/types"
)

const signalChannel = "trading:signals"

type Client struct {
	rdb *goredis.Client
}

func NewClient(cfg *config.Config) *Client {
	opt, err := goredis.ParseURL(cfg.RedisURL)
	if err != nil {
		log.Printf("Redis URL parse error: %v, using default", err)
		opt = &goredis.Options{Addr: "localhost:6379"}
	}
	rdb := goredis.NewClient(opt)

	ctx := context.Background()
	if err := rdb.Ping(ctx).Err(); err != nil {
		log.Printf("Redis ping failed: %v (signals will not be published)", err)
	} else {
		log.Println("Redis connected")
	}

	return &Client{rdb: rdb}
}

func (c *Client) PublishSignal(sig *types.Signal) {
	data, err := json.Marshal(sig)
	if err != nil {
		return
	}
	ctx := context.Background()
	if err := c.rdb.Publish(ctx, signalChannel, data).Err(); err != nil {
		log.Printf("Redis publish error: %v", err)
	}
}

func (c *Client) Close() {
	c.rdb.Close()
}
