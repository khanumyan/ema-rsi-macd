FROM golang:1.22-alpine AS builder
WORKDIR /app
# Copy source first; go.sum doesn't exist yet — go mod tidy generates it
COPY . .
RUN go mod tidy && CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o engine ./cmd/engine

FROM alpine:3.19
RUN apk add --no-cache ca-certificates tzdata
WORKDIR /app
COPY --from=builder /app/engine .
EXPOSE 8080
CMD ["./engine"]
