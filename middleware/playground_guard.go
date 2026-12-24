package middleware

import (
	"bytes"
	"fmt"
	"io"
	"mime"
	"mime/multipart"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
)

const (
	playgroundMaxBodyBytes      = 12 << 20 // 12 MiB
	playgroundMaxEditImageBytes = 10 << 20 // 10 MiB
	playgroundMaxChatMessages   = 100
	playgroundMaxChatRunes      = 120000
	playgroundMaxChatImages     = 4
	playgroundMaxChatTokens     = 16384
	playgroundMaxImageN         = 2
	playgroundMaxPromptRunes    = 4000
	playgroundChatPerMin        = 20
	playgroundImagePerMin       = 6
	playgroundMaxConcurrent     = 2
)

type playgroundConcurrencyTracker struct {
	mu       sync.Mutex
	inFlight map[int]int
}

var globalPlaygroundConcurrency = &playgroundConcurrencyTracker{
	inFlight: make(map[int]int),
}

func (t *playgroundConcurrencyTracker) acquire(userID int) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.inFlight[userID] >= playgroundMaxConcurrent {
		return false
	}
	t.inFlight[userID]++
	return true
}

func (t *playgroundConcurrencyTracker) release(userID int) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.inFlight[userID] <= 1 {
		delete(t.inFlight, userID)
		return
	}
	t.inFlight[userID]--
}

func isPlaygroundPath(path string) bool {
	return strings.HasPrefix(path, "/pg/chat/completions") ||
		strings.HasPrefix(path, "/pg/images/generations") ||
		strings.HasPrefix(path, "/pg/images/edits")
}

func isLoopbackHost(host string) bool {
	h := host
	if parsed, _, err := net.SplitHostPort(host); err == nil {
		h = parsed
	}
	return strings.EqualFold(h, "localhost") || h == "127.0.0.1" || h == "::1"
}

func isSameOriginPlaygroundRequest(c *gin.Context) bool {
	rawOrigin := strings.TrimSpace(c.GetHeader("Origin"))
	if rawOrigin == "" {
		rawOrigin = strings.TrimSpace(c.GetHeader("Referer"))
	}
	if rawOrigin == "" {
		return false
	}
	u, err := url.Parse(rawOrigin)
	if err != nil || u.Host == "" {
		return false
	}
	if strings.EqualFold(u.Host, c.Request.Host) {
		return true
	}
	if srvAddr := strings.TrimSpace(system_setting.ServerAddress); srvAddr != "" {
		if srvURL, parseErr := url.Parse(srvAddr); parseErr == nil && srvURL.Host != "" {
			if strings.EqualFold(u.Host, srvURL.Host) {
				return true
			}
		}
	}
	if isLoopbackHost(c.Request.Host) && isLoopbackHost(u.Host) {
		return true
	}
	return false
}

type playgroundChatValidation struct {
	N                   *int     `json:"n"`
	MaxTokens           *int     `json:"max_tokens"`
	MaxCompletionTokens *int     `json:"max_completion_tokens"`
	Temperature         *float64 `json:"temperature"`
	Messages            []struct {
		Content any `json:"content"`
	} `json:"messages"`
}

func validatePlaygroundChatBody(c *gin.Context) (int, string) {
	var req playgroundChatValidation
	if err := common.UnmarshalBodyReusable(c, &req); err != nil {
		return http.StatusBadRequest, "Invalid playground chat request body"
	}
	if req.N != nil && (*req.N < 1 || *req.N > 1) {
		return http.StatusBadRequest, "Playground chat only allows n=1"
	}
	if req.MaxTokens != nil && (*req.MaxTokens < 1 || *req.MaxTokens > playgroundMaxChatTokens) {
		return http.StatusBadRequest, fmt.Sprintf("max_tokens exceeds playground limit (%d)", playgroundMaxChatTokens)
	}
	if req.MaxCompletionTokens != nil && (*req.MaxCompletionTokens < 1 || *req.MaxCompletionTokens > playgroundMaxChatTokens) {
		return http.StatusBadRequest, fmt.Sprintf("max_completion_tokens exceeds playground limit (%d)", playgroundMaxChatTokens)
	}
	if req.Temperature != nil && (*req.Temperature < 0 || *req.Temperature > 2) {
		return http.StatusBadRequest, "temperature must be between 0 and 2"
	}
	if len(req.Messages) == 0 {
		return http.StatusBadRequest, "messages cannot be empty"
	}
	if len(req.Messages) > playgroundMaxChatMessages {
		return http.StatusBadRequest, fmt.Sprintf("messages count exceeds playground limit (%d)", playgroundMaxChatMessages)
	}
	totalRunes := 0
	totalImages := 0
	for _, msg := range req.Messages {
		switch content := msg.Content.(type) {
		case string:
			totalRunes += len([]rune(content))
		case []any:
			for _, part := range content {
				m, ok := part.(map[string]any)
				if !ok {
					continue
				}
				switch pType, _ := m["type"].(string); pType {
				case "text":
					if text, ok := m["text"].(string); ok {
						totalRunes += len([]rune(text))
					}
				case "image_url":
					totalImages++
				}
			}
		}
		if totalRunes > playgroundMaxChatRunes {
			return http.StatusBadRequest, fmt.Sprintf("total message length exceeds playground limit (%d chars)", playgroundMaxChatRunes)
		}
		if totalImages > playgroundMaxChatImages {
			return http.StatusBadRequest, fmt.Sprintf("too many images in playground request (max %d)", playgroundMaxChatImages)
		}
	}
	return 0, ""
}

type playgroundImageValidation struct {
	N      *int   `json:"n"`
	Prompt string `json:"prompt"`
}

func validatePlaygroundImageBody(c *gin.Context) (int, string) {
	contentType := c.GetHeader("Content-Type")
	mediaType, params, err := mime.ParseMediaType(contentType)
	if err == nil && mediaType == "multipart/form-data" {
		raw, readErr := io.ReadAll(io.LimitReader(c.Request.Body, playgroundMaxBodyBytes+1))
		if readErr != nil {
			return http.StatusBadRequest, "Failed to read multipart request body"
		}
		if len(raw) > playgroundMaxBodyBytes {
			return http.StatusRequestEntityTooLarge, "Playground request body exceeds 12 MiB limit"
		}
		c.Request.Body = io.NopCloser(bytes.NewReader(raw))

		boundary := params["boundary"]
		if boundary == "" {
			return http.StatusBadRequest, "Missing multipart boundary"
		}
		mr := multipart.NewReader(bytes.NewReader(raw), boundary)
		for {
			part, nextErr := mr.NextPart()
			if nextErr == io.EOF {
				break
			}
			if nextErr != nil {
				return http.StatusBadRequest, "Invalid multipart form data"
			}
			name := part.FormName()
			if name == "n" {
				val, _ := io.ReadAll(io.LimitReader(part, 32))
				s := strings.TrimSpace(string(val))
				if s != "" {
					n, convErr := strconv.Atoi(s)
					if convErr != nil || n < 1 || n > playgroundMaxImageN {
						return http.StatusBadRequest, fmt.Sprintf("Playground image count n must be between 1 and %d", playgroundMaxImageN)
					}
				}
			} else if name == "prompt" {
				val, _ := io.ReadAll(io.LimitReader(part, playgroundMaxPromptRunes*4+64))
				if len([]rune(string(val))) > playgroundMaxPromptRunes {
					return http.StatusBadRequest, fmt.Sprintf("prompt exceeds playground limit (%d chars)", playgroundMaxPromptRunes)
				}
			} else if name == "image" {
				size, _ := io.Copy(io.Discard, io.LimitReader(part, playgroundMaxEditImageBytes+1))
				if size > playgroundMaxEditImageBytes {
					return http.StatusRequestEntityTooLarge, "Uploaded image exceeds 10 MiB limit"
				}
			}
			_ = part.Close()
		}
		return 0, ""
	}

	var req playgroundImageValidation
	if err := common.UnmarshalBodyReusable(c, &req); err != nil {
		return http.StatusBadRequest, "Invalid playground image request body"
	}
	if req.N != nil && (*req.N < 1 || *req.N > playgroundMaxImageN) {
		return http.StatusBadRequest, fmt.Sprintf("Playground image count n must be between 1 and %d", playgroundMaxImageN)
	}
	if len([]rune(req.Prompt)) > playgroundMaxPromptRunes {
		return http.StatusBadRequest, fmt.Sprintf("prompt exceeds playground limit (%d chars)", playgroundMaxPromptRunes)
	}
	return 0, ""
}

// PlaygroundGuard enforces session-only auth, same-origin browser checks,
// positive account balance, per-user rate/concurrency limits, and strict
// payload bounds on /pg/* routes before channel distribution and relay.
func PlaygroundGuard(isImage bool) gin.HandlerFunc {
	rateLimiter := userRateLimitFactory(playgroundChatPerMin, 60, "PGC")
	if isImage {
		rateLimiter = userRateLimitFactory(playgroundImagePerMin, 60, "PGI")
	}

	return func(c *gin.Context) {
		if c.GetBool("use_access_token") {
			abortWithOpenAiMessage(c, http.StatusForbidden, "Access tokens are not supported on playground endpoints")
			return
		}
		if !isSameOriginPlaygroundRequest(c) {
			abortWithOpenAiMessage(c, http.StatusForbidden, "Playground requests must originate from this site")
			return
		}
		userID := c.GetInt("id")
		if userID <= 0 {
			abortWithOpenAiMessage(c, http.StatusUnauthorized, "Unauthorized")
			return
		}
		role := c.GetInt("role")
		isAdmin := role >= common.RoleAdminUser

		userCache, err := model.GetUserCache(userID)
		if err != nil || userCache == nil || userCache.Status != common.UserStatusEnabled {
			abortWithOpenAiMessage(c, http.StatusForbidden, "Account is disabled or unavailable")
			return
		}
		if !isAdmin && userCache.Quota <= 0 {
			abortWithOpenAiMessage(c, http.StatusForbidden, "Insufficient balance for playground")
			return
		}

		if c.Request.ContentLength > playgroundMaxBodyBytes {
			abortWithOpenAiMessage(c, http.StatusRequestEntityTooLarge, "Playground request body exceeds 12 MiB limit")
			return
		}

		var statusCode int
		var errMsg string
		if isImage {
			statusCode, errMsg = validatePlaygroundImageBody(c)
		} else {
			statusCode, errMsg = validatePlaygroundChatBody(c)
		}
		if statusCode != 0 {
			abortWithOpenAiMessage(c, statusCode, errMsg)
			return
		}

		rateLimiter(c)
		if c.IsAborted() {
			return
		}

		if !isAdmin {
			if !globalPlaygroundConcurrency.acquire(userID) {
				abortWithOpenAiMessage(c, http.StatusTooManyRequests, "Too many concurrent playground requests, please wait")
				return
			}
			defer globalPlaygroundConcurrency.release(userID)
		}

		c.Next()
	}
}
