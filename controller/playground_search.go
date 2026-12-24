package controller

import (
	"bytes"
	"context"
	"io"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

const (
	tavilySearchURL      = "https://api.tavily.com/search"
	tavilyMaxResults     = 5
	tavilyMaxQueryRunes  = 400
	tavilyUserPerMinute  = 10
	tavilyIPPerMinute    = 20
	tavilyUserPerDay     = 50
	tavilyRequestTimeout = 15 * time.Second
)

type playgroundSearchReq struct {
	Query string `json:"query"`
}

type tavilySearchPayload struct {
	APIKey        string `json:"api_key"`
	Query         string `json:"query"`
	SearchDepth   string `json:"search_depth"`
	MaxResults    int    `json:"max_results"`
	IncludeAnswer bool   `json:"include_answer"`
}

type tavilySearchResp struct {
	Results []PlaygroundSearchResult `json:"results"`
}

type PlaygroundSearchResult struct {
	Title   string `json:"title"`
	URL     string `json:"url"`
	Content string `json:"content"`
}

type userSearchCounter struct {
	mu        sync.Mutex
	buckets   map[int][]int64
	ipBuckets map[string][]int64
}

var playgroundSearchLimiter = &userSearchCounter{
	buckets:   make(map[int][]int64),
	ipBuckets: make(map[string][]int64),
}

func (l *userSearchCounter) allow(userID int, clientIP string, isAdmin bool, nowUnix int64) (bool, string) {
	l.mu.Lock()
	defer l.mu.Unlock()

	dayCutoff := nowUnix - 86400
	minCutoff := nowUnix - 60

	if clientIP != "" && !isAdmin {
		ipPrev := l.ipBuckets[clientIP]
		ipKept := make([]int64, 0, len(ipPrev)+1)
		for _, ts := range ipPrev {
			if ts > minCutoff {
				ipKept = append(ipKept, ts)
			}
		}
		if len(ipKept) >= tavilyIPPerMinute {
			l.ipBuckets[clientIP] = ipKept
			return false, "Too many web search requests from this IP, please wait a minute"
		}
		l.ipBuckets[clientIP] = append(ipKept, nowUnix)
	}

	prev := l.buckets[userID]
	kept := make([]int64, 0, len(prev)+1)
	recentMin := 0
	for _, ts := range prev {
		if ts > dayCutoff {
			kept = append(kept, ts)
			if ts > minCutoff {
				recentMin++
			}
		}
	}
	if recentMin >= tavilyUserPerMinute {
		l.buckets[userID] = kept
		return false, "Too many web search requests, please wait a minute"
	}
	if !isAdmin && len(kept) >= tavilyUserPerDay {
		l.buckets[userID] = kept
		return false, "Daily web search quota reached for this account"
	}
	kept = append(kept, nowUnix)
	l.buckets[userID] = kept
	return true, ""
}

func checkRedisSearchLimit(ctx context.Context, key string, limit int64, window time.Duration) (bool, error) {
	if !common.RedisEnabled || common.RDB == nil {
		return true, nil
	}
	count, err := common.RDB.Incr(ctx, key).Result()
	if err != nil {
		return true, err
	}
	if count == 1 {
		_ = common.RDB.Expire(ctx, key, window).Err()
	}
	return count <= limit, nil
}

// PlaygroundWebSearch executes a basic Tavily search for the authenticated
// user inside the in-site Playground. The API key lives only in server env
// (TAVILY_API_KEY) and is never exposed to clients.
func PlaygroundWebSearch(c *gin.Context) {
	apiKey := strings.TrimSpace(os.Getenv("TAVILY_API_KEY"))
	if apiKey == "" {
		c.JSON(http.StatusServiceUnavailable, gin.H{
			"success": false,
			"message": "Web search is not configured",
		})
		return
	}

	var req playgroundSearchReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Invalid search request",
		})
		return
	}
	query := strings.TrimSpace(req.Query)
	if query == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Search query cannot be empty",
		})
		return
	}
	runes := []rune(query)
	if len(runes) > tavilyMaxQueryRunes {
		query = string(runes[:tavilyMaxQueryRunes])
	}

	userID := c.GetInt("id")
	role := c.GetInt("role")
	isAdmin := role >= common.RoleAdminUser

	if userID > 0 {
		userCache, err := model.GetUserCache(userID)
		if err != nil || userCache == nil || userCache.Status != common.UserStatusEnabled {
			c.JSON(http.StatusForbidden, gin.H{
				"success": false,
				"message": "Account is disabled or unavailable",
			})
			return
		}
		if !isAdmin && userCache.Quota <= 0 {
			c.JSON(http.StatusForbidden, gin.H{
				"success": false,
				"message": "Balance must be greater than $0 to use web search",
			})
			return
		}
	}

	clientIP := c.ClientIP()
	if common.RedisEnabled && common.RDB != nil {
		ctx := c.Request.Context()
		now := time.Now()
		minBucket := now.Unix() / 60
		dayBucket := now.Format("20060102")
		if ok, err := checkRedisSearchLimit(ctx, "pg:search:u:min:"+strconv.Itoa(userID)+":"+strconv.FormatInt(minBucket, 10), tavilyUserPerMinute, 2*time.Minute); err == nil && !ok {
			c.JSON(http.StatusTooManyRequests, gin.H{"success": false, "message": "Too many web search requests, please wait a minute"})
			return
		}
		if !isAdmin && clientIP != "" {
			if ok, err := checkRedisSearchLimit(ctx, "pg:search:ip:min:"+clientIP+":"+strconv.FormatInt(minBucket, 10), tavilyIPPerMinute, 2*time.Minute); err == nil && !ok {
				c.JSON(http.StatusTooManyRequests, gin.H{"success": false, "message": "Too many web search requests from this IP, please wait a minute"})
				return
			}
		}
		if !isAdmin {
			if ok, err := checkRedisSearchLimit(ctx, "pg:search:u:day:"+strconv.Itoa(userID)+":"+dayBucket, tavilyUserPerDay, 25*time.Hour); err == nil && !ok {
				c.JSON(http.StatusTooManyRequests, gin.H{"success": false, "message": "Daily web search quota reached for this account"})
				return
			}
		}
	} else {
		if ok, msg := playgroundSearchLimiter.allow(userID, clientIP, isAdmin, time.Now().Unix()); !ok {
			c.JSON(http.StatusTooManyRequests, gin.H{
				"success": false,
				"message": msg,
			})
			return
		}
	}

	body, err := common.Marshal(tavilySearchPayload{
		APIKey:        apiKey,
		Query:         query,
		SearchDepth:   "basic",
		MaxResults:    tavilyMaxResults,
		IncludeAnswer: false,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to encode search request",
		})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), tavilyRequestTimeout)
	defer cancel()
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, tavilySearchURL, bytes.NewReader(body))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to create search request",
		})
		return
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Accept", "application/json")

	client := &http.Client{Timeout: tavilyRequestTimeout}
	resp, err := client.Do(httpReq)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{
			"success": false,
			"message": "Web search upstream request failed",
		})
		return
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{
			"success": false,
			"message": "Failed to read web search response",
		})
		return
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		c.JSON(http.StatusBadGateway, gin.H{
			"success": false,
			"message": "Web search upstream returned an error",
		})
		return
	}

	var parsed tavilySearchResp
	if err := common.Unmarshal(respBody, &parsed); err != nil {
		c.JSON(http.StatusBadGateway, gin.H{
			"success": false,
			"message": "Failed to parse web search response",
		})
		return
	}

	results := make([]PlaygroundSearchResult, 0, len(parsed.Results))
	for _, r := range parsed.Results {
		title := strings.TrimSpace(r.Title)
		url := strings.TrimSpace(r.URL)
		content := strings.TrimSpace(r.Content)
		if url == "" {
			continue
		}
		cr := []rune(content)
		if len(cr) > 500 {
			content = string(cr[:500]) + "..."
		}
		results = append(results, PlaygroundSearchResult{
			Title:   title,
			URL:     url,
			Content: content,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"query":   query,
			"results": results,
		},
	})
}
