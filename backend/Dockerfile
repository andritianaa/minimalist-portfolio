FROM golang:1.27-bookworm AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -tags timetzdata -ldflags "-s -w" -o /portfolio .

FROM alpine:3
RUN apk add --no-cache ca-certificates && adduser -D -u 10001 app && mkdir -p /data/media && chown -R app /data
USER app
COPY --from=build /portfolio /portfolio
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["/portfolio", "healthcheck"]
ENTRYPOINT ["/portfolio"]
