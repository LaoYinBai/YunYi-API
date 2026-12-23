package router

import (
	"embed"
	"net/http"
	"os"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/controller"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/gin-contrib/gzip"
	"github.com/gin-gonic/gin"
)

// WebAssets holds the embedded dashboard frontend assets.
type WebAssets struct {
	BuildFS         embed.FS
	IndexPage       []byte
	DefaultWechatQR []byte
}

// wechatQRRuntimePath is the runtime override file for the admin WeChat QR
// code shown site-wide (ContactAdminCard and the admin WeChat modal). It is
// read from disk on every request, so swapping the QR later is just replacing
// this file — no frontend rebuild and no restart.
const wechatQRRuntimePath = "/var/lib/relay-station/wechat-qr.jpg"

func SetWebRouter(router *gin.Engine, assets WebAssets, pluginDispatcher gin.HandlerFunc) {
	// Runtime QR file, registered before the SPA fallback so it is never
	// swallowed by NoRoute.
	router.GET("/wechat-qr.jpg", func(c *gin.Context) {
		c.Header("Cache-Control", "no-cache")
		if data, err := os.ReadFile(wechatQRRuntimePath); err == nil {
			contentType := "image/jpeg"
			if len(data) >= 4 && data[0] == 0x89 && data[1] == 'P' && data[2] == 'N' && data[3] == 'G' {
				contentType = "image/png"
			}
			c.Data(http.StatusOK, contentType, data)
			return
		}
		c.Data(http.StatusOK, "image/jpeg", assets.DefaultWechatQR)
	})

	frontendFS := common.EmbedFolder(assets.BuildFS, "web/dist")
	compress := gzip.Gzip(gzip.DefaultCompression)

	router.NoRoute(
		pluginDispatcher,
		middleware.RouteTag("web"),
		func(c *gin.Context) {
			// ServeFrontendFiles sends build files already compressed.
			if !frontendFS.Exists("/", c.Request.URL.Path) {
				compress(c)
			}
		},
		middleware.AccessTokenAudit(),
		middleware.GlobalWebRateLimit(frontendFS),
		middleware.Cache(),
		middleware.ServeFrontendFiles(frontendFS),
		func(c *gin.Context) {
			if strings.HasPrefix(c.Request.RequestURI, "/v1") || strings.HasPrefix(c.Request.RequestURI, "/api") || strings.HasPrefix(c.Request.RequestURI, "/assets") {
				controller.RelayNotFound(c)
				return
			}
			c.Header("Cache-Control", "no-cache")
			c.Data(http.StatusOK, "text/html; charset=utf-8", assets.IndexPage)
		},
	)
}
