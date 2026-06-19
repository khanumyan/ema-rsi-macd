.PHONY: run build tidy docker

run:
	go run ./cmd/engine

build:
	CGO_ENABLED=0 go build -ldflags="-s -w" -o engine ./cmd/engine

tidy:
	go mod tidy

docker:
	docker build -t trading-engine .

test:
	go test ./...
