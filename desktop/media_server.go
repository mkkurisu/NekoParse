package main

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"net"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/mkkurisu/NekoParse/core/media"
)

// MediaServer hosts core/media.Handler on 127.0.0.1:0 behind a per-launch random token.
type MediaServer struct {
	listener   net.Listener
	srv        *http.Server
	handler    *media.Handler
	resolver   media.RootResolver
	thumbs     *ThumbCache
	transcoder *TranscodeCache
	token      string
	addr       string
}

const (
	mediaErrorHeader    = "X-NekoParse-Error"
	mediaErrorEmptyFile = "empty-file"
)

var errEmptyMediaFile = errors.New("media file is empty (0 bytes)")

func writeEmptyMediaError(w http.ResponseWriter) {
	w.Header().Set(mediaErrorHeader, mediaErrorEmptyFile)
	http.Error(w, "empty media file", http.StatusUnprocessableEntity)
}

func isEmptyMediaFile(resolver media.RootResolver, chatID, filename string) bool {
	if resolver == nil {
		return false
	}
	root, err := resolver.GetMediaRoot(chatID)
	if err != nil {
		return false
	}
	targetPath, ok := media.ResolveSafeFile(root, filename)
	if !ok {
		return false
	}
	st, err := os.Stat(targetPath)
	return err == nil && !st.IsDir() && st.Size() == 0
}

// NewMediaServer starts an ephemeral loopback HTTP Range media, thumbnail, and transcode server.
func NewMediaServer(resolver media.RootResolver, thumbs *ThumbCache, transcoder *TranscodeCache) (*MediaServer, error) {
	var raw [16]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return nil, fmt.Errorf("generate media token: %w", err)
	}
	token := hex.EncodeToString(raw[:])

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, fmt.Errorf("listen media server: %w", err)
	}

	h := media.NewHandler(resolver)
	ms := &MediaServer{
		listener:   ln,
		handler:    h,
		resolver:   resolver,
		thumbs:     thumbs,
		transcoder: transcoder,
		token:      token,
		addr:       ln.Addr().String(),
	}
	ms.srv = &http.Server{
		Handler:           ms.routes(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		err := ms.srv.Serve(ln)
		if err != nil && !errors.Is(err, http.ErrServerClosed) {
			_ = err
		}
	}()
	return ms, nil
}

// Origin returns the authenticated base URL (without trailing slash) for media requests.
func (m *MediaServer) Origin() string {
	if m == nil {
		return ""
	}
	return fmt.Sprintf("http://%s/m/%s", m.addr, m.token)
}

// InvalidateChat evicts cached media root paths when a chat is removed.
func (m *MediaServer) InvalidateChat(chatID string) {
	if m != nil && m.handler != nil {
		m.handler.InvalidateChat(chatID)
	}
}

// Close gracefully shuts down the loopback server.
func (m *MediaServer) Close() error {
	if m == nil || m.srv == nil {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	return m.srv.Shutdown(ctx)
}

func (m *MediaServer) routes() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		setCORSHeaders(w)
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if subPath, ok := stripTokenPrefix(r.URL.Path, "/m/", m.token); ok {
			if r.Method == http.MethodGet || r.Method == http.MethodHead {
				if chatID, filename, valid := parseThumbRoute(subPath); valid && isEmptyMediaFile(m.resolver, chatID, filename) {
					writeEmptyMediaError(w)
					return
				}
			}
			cloned := r.Clone(r.Context())
			cloned.URL.Path = subPath
			m.handler.ServeHTTP(w, cloned)
			return
		}
		if subPath, ok := stripTokenPrefix(r.URL.Path, "/t/", m.token); ok && m.thumbs != nil {
			cloned := r.Clone(r.Context())
			cloned.URL.Path = subPath
			m.thumbs.ServeHTTP(w, cloned)
			return
		}
		if subPath, ok := stripTokenPrefix(r.URL.Path, "/v/", m.token); ok && m.transcoder != nil {
			cloned := r.Clone(r.Context())
			cloned.URL.Path = subPath
			m.transcoder.ServeHTTP(w, cloned)
			return
		}
		http.NotFound(w, r)
	})
}

func stripTokenPrefix(rawPath, prefix, token string) (string, bool) {
	if !strings.HasPrefix(rawPath, prefix) {
		return "", false
	}
	rest := strings.TrimPrefix(rawPath, prefix)
	slash := strings.IndexByte(rest, '/')
	if slash <= 0 {
		return "", false
	}
	gotToken := rest[:slash]
	if subtle.ConstantTimeCompare([]byte(gotToken), []byte(token)) != 1 {
		return "", false
	}
	return rest[slash:], true
}

func setCORSHeaders(w http.ResponseWriter) {
	h := w.Header()
	h.Set("Access-Control-Allow-Origin", "*")
	h.Set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
	h.Set("Access-Control-Allow-Headers", "Range, Content-Type")
	h.Set("Access-Control-Expose-Headers", "Content-Range, Content-Length, Accept-Ranges, X-NekoParse-Error")
}
