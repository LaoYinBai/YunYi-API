package middleware

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestIsSameOriginPlaygroundRequest(t *testing.T) {
	gin.SetMode(gin.TestMode)
	prevAddr := system_setting.ServerAddress
	system_setting.ServerAddress = "https://yunyi.silvite.cn"
	t.Cleanup(func() { system_setting.ServerAddress = prevAddr })

	cases := []struct {
		name    string
		host    string
		origin  string
		referer string
		want    bool
	}{
		{name: "missing origin and referer", host: "yunyi.silvite.cn", want: false},
		{name: "foreign origin rejected", host: "yunyi.silvite.cn", origin: "https://evil.example.com", want: false},
		{name: "matching origin header", host: "yunyi.silvite.cn", origin: "https://yunyi.silvite.cn", want: true},
		{name: "matching referer fallback", host: "yunyi.silvite.cn", referer: "https://yunyi.silvite.cn/playground", want: true},
		{name: "matching server address host", host: "127.0.0.1:3000", origin: "https://yunyi.silvite.cn", want: true},
		{name: "loopback cross-port allowed", host: "127.0.0.1:3000", origin: "http://localhost:5173", want: true},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			req := httptest.NewRequest(http.MethodPost, "/pg/chat/completions", nil)
			req.Host = tc.host
			if tc.origin != "" {
				req.Header.Set("Origin", tc.origin)
			}
			if tc.referer != "" {
				req.Header.Set("Referer", tc.referer)
			}
			c.Request = req
			assert.Equal(t, tc.want, isSameOriginPlaygroundRequest(c))
		})
	}
}

func TestValidatePlaygroundChatBody(t *testing.T) {
	gin.SetMode(gin.TestMode)
	cases := []struct {
		name       string
		body       string
		wantStatus int
	}{
		{name: "valid minimal chat", body: `{"model":"gpt-6.2-sol","messages":[{"role":"user","content":"hi"}]}`, wantStatus: 0},
		{name: "reject n=2", body: `{"model":"gpt-6.2-sol","n":2,"messages":[{"role":"user","content":"hi"}]}`, wantStatus: http.StatusBadRequest},
		{name: "reject oversized max_tokens", body: `{"model":"gpt-6.2-sol","max_tokens":99999,"messages":[{"role":"user","content":"hi"}]}`, wantStatus: http.StatusBadRequest},
		{name: "reject invalid temperature", body: `{"model":"gpt-6.2-sol","temperature":2.5,"messages":[{"role":"user","content":"hi"}]}`, wantStatus: http.StatusBadRequest},
		{name: "reject empty messages", body: `{"model":"gpt-6.2-sol","messages":[]}`, wantStatus: http.StatusBadRequest},
		{
			name:       "reject more than 4 images",
			body:       `{"model":"gpt-6.2-sol","messages":[{"role":"user","content":[{"type":"image_url"},{"type":"image_url"},{"type":"image_url"},{"type":"image_url"},{"type":"image_url"}]}]}`,
			wantStatus: http.StatusBadRequest,
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			req := httptest.NewRequest(http.MethodPost, "/pg/chat/completions", bytes.NewBufferString(tc.body))
			req.Header.Set("Content-Type", "application/json")
			c.Request = req
			status, _ := validatePlaygroundChatBody(c)
			assert.Equal(t, tc.wantStatus, status)
		})
	}
}

func TestValidatePlaygroundImageBody(t *testing.T) {
	gin.SetMode(gin.TestMode)
	cases := []struct {
		name       string
		body       string
		wantStatus int
	}{
		{name: "valid n=2", body: `{"model":"gemini-nano-banana-3","prompt":"cat","n":2}`, wantStatus: 0},
		{name: "reject n=3", body: `{"model":"gemini-nano-banana-3","prompt":"cat","n":3}`, wantStatus: http.StatusBadRequest},
		{name: "reject n=0", body: `{"model":"gemini-nano-banana-3","prompt":"cat","n":0}`, wantStatus: http.StatusBadRequest},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			req := httptest.NewRequest(http.MethodPost, "/pg/images/generations", bytes.NewBufferString(tc.body))
			req.Header.Set("Content-Type", "application/json")
			c.Request = req
			status, _ := validatePlaygroundImageBody(c)
			assert.Equal(t, tc.wantStatus, status)
		})
	}
}

func TestPlaygroundConcurrencyTracker(t *testing.T) {
	tracker := &playgroundConcurrencyTracker{inFlight: make(map[int]int)}
	require.True(t, tracker.acquire(42))
	require.True(t, tracker.acquire(42))
	require.False(t, tracker.acquire(42))
	tracker.release(42)
	require.True(t, tracker.acquire(42))
	tracker.release(42)
	tracker.release(42)
	assert.Empty(t, tracker.inFlight)
}
