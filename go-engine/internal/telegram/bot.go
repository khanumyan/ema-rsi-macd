package telegram

import (
	"bytes"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"

	"github.com/trading/go-engine/internal/config"
	"github.com/trading/go-engine/internal/types"
)

const telegramAPI = "https://api.telegram.org/bot"

type Bot struct {
	cfg *config.Config
}

func NewBot(cfg *config.Config) *Bot {
	return &Bot{cfg: cfg}
}

func (b *Bot) SendSignal(sig *types.Signal) {
	if b.cfg.TelegramInstantToken == "" && b.cfg.TelegramBotToken == "" {
		return
	}
	if len(b.cfg.TelegramChatIDs) == 0 {
		return
	}

	token := b.cfg.TelegramInstantToken
	if token == "" {
		token = b.cfg.TelegramBotToken
	}

	msg := b.formatSignal(sig)
	for _, chatID := range b.cfg.TelegramChatIDs {
		if err := b.send(token, chatID, msg); err != nil {
			log.Printf("Telegram send error chat=%s: %v", chatID, err)
		}
	}
}

func (b *Bot) formatSignal(sig *types.Signal) string {
	emoji := "🟢"
	direction := "LONG"
	if sig.Type == types.Sell {
		emoji = "🔴"
		direction = "SHORT"
	}

	strengthEmoji := "⚡"
	if sig.Strength == types.Strong {
		strengthEmoji = "🔥"
	}

	return fmt.Sprintf(
		"%s *%s %s* %s\n\n"+
			"💰 Цена: `%.4f`\n"+
			"🎯 TP: `%.4f`\n"+
			"🛡 SL: `%.4f`\n\n"+
			"📊 RSI: `%.1f`\n"+
			"📈 MACD: `%.6f`\n"+
			"⚖️ Вероятность: `%.0f%%`\n\n"+
			"_%s_",
		emoji, sig.Symbol, direction, strengthEmoji,
		sig.Price, sig.TakeProfit, sig.StopLoss,
		sig.RSI, sig.MACD,
		func() float64 {
			if sig.Type == types.Buy {
				return sig.LongProb
			}
			return sig.ShortProb
		}(),
		strings.ReplaceAll(sig.Reason, "|", "•"),
	)
}

func (b *Bot) send(token, chatID, text string) error {
	payload := map[string]interface{}{
		"chat_id":    chatID,
		"text":       text,
		"parse_mode": "Markdown",
	}
	body, _ := json.Marshal(payload)
	url := fmt.Sprintf("%s%s/sendMessage", telegramAPI, token)

	resp, err := http.Post(url, "application/json", bytes.NewReader(body))
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("telegram status %d", resp.StatusCode)
	}
	return nil
}
