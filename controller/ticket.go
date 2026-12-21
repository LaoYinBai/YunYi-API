package controller

import (
	"fmt"
	"html"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

type submitTicketRequest struct {
	Category     string `json:"category"`
	Subject      string `json:"subject"`
	Message      string `json:"message"`
	ContactEmail string `json:"contact_email"`
}

var ticketCategoryLabels = map[string]string{
	"billing": "充值 / 额度",
	"model":   "模型异常 / 降智",
	"appeal":  "账号申诉",
	"other":   "建议 / 其他",
}

func SubmitTicket(c *gin.Context) {
	recipient := strings.TrimSpace(common.SMTPFrom)
	if recipient == "" {
		recipient = strings.TrimSpace(common.SMTPAccount)
	}
	if recipient == "" {
		common.ApiErrorT(c, "Support email is not configured")
		return
	}

	var req submitTicketRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}

	category := strings.TrimSpace(req.Category)
	categoryLabel, ok := ticketCategoryLabels[category]
	if !ok {
		category = "other"
		categoryLabel = ticketCategoryLabels[category]
	}

	subject := strings.TrimSpace(req.Subject)
	message := strings.TrimSpace(req.Message)
	if subject == "" || message == "" {
		common.ApiErrorT(c, "Please fill in both subject and message")
		return
	}
	if utf8.RuneCountInString(subject) > 120 || utf8.RuneCountInString(message) > 4000 {
		common.ApiErrorT(c, "Subject or message is too long")
		return
	}

	replyEmail := strings.TrimSpace(req.ContactEmail)
	userSummary := "未登录访客"
	userID := c.GetInt("id")
	if userID > 0 {
		if user, err := model.GetUserById(userID, false); err == nil && user != nil {
			userSummary = fmt.Sprintf("%s (#%d, 分组: %s)", user.Username, user.Id, user.Group)
			if replyEmail == "" {
				replyEmail = strings.TrimSpace(user.Email)
			}
		} else {
			userSummary = fmt.Sprintf("User #%d", userID)
		}
	}

	if replyEmail == "" || common.Validate.Var(replyEmail, "email") != nil {
		common.ApiErrorT(c, "Please provide a valid contact email")
		return
	}

	mailSubject := fmt.Sprintf("[工单][%s] %s (%s)", categoryLabel, subject, userSummary)
	submittedAt := time.Now().Format("2006-01-02 15:04:05 MST")
	escMessage := strings.ReplaceAll(html.EscapeString(message), "\n", "<br>")
	content := fmt.Sprintf(
		`<!DOCTYPE html><html lang="zh-CN"><body style="margin:0;padding:24px 16px;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;color:#18181b;">`+
			`<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:10px;overflow:hidden;">`+
			`<tr><td style="height:4px;background-color:#fffa00;font-size:0;line-height:0;">&nbsp;</td></tr>`+
			`<tr><td style="padding:24px;">`+
			`<div style="font-size:12px;font-weight:700;letter-spacing:0.06em;color:#52525b;text-transform:uppercase;margin-bottom:8px;">%s · 用户工单</div>`+
			`<h2 style="margin:0 0 16px 0;font-size:18px;color:#09090b;">%s</h2>`+
			`<table role="presentation" width="100%%" cellpadding="6" cellspacing="0" border="0" style="margin-bottom:16px;background-color:#fafafa;border:1px solid #e4e4e7;border-radius:6px;font-size:13px;color:#3f3f46;">`+
			`<tr><td style="width:92px;color:#71717a;">问题类型</td><td><strong>%s</strong></td></tr>`+
			`<tr><td style="color:#71717a;">提交用户</td><td>%s</td></tr>`+
			`<tr><td style="color:#71717a;">回复邮箱</td><td><a href="mailto:%s" style="color:#0284c7;text-decoration:none;">%s</a></td></tr>`+
			`<tr><td style="color:#71717a;">来源 IP</td><td>%s</td></tr>`+
			`<tr><td style="color:#71717a;">提交时间</td><td>%s</td></tr>`+
			`</table>`+
			`<div style="font-size:12px;font-weight:700;color:#71717a;margin-bottom:8px;">问题描述</div>`+
			`<div style="padding:14px;background-color:#f4f4f5;border-radius:6px;font-size:14px;line-height:1.65;color:#18181b;word-break:break-word;">%s</div>`+
			`</td></tr></table></body></html>`,
		html.EscapeString(common.SystemName),
		html.EscapeString(subject),
		html.EscapeString(categoryLabel),
		html.EscapeString(userSummary),
		html.EscapeString(replyEmail),
		html.EscapeString(replyEmail),
		html.EscapeString(c.ClientIP()),
		html.EscapeString(submittedAt),
		escMessage,
	)

	if err := common.SendEmail(mailSubject, recipient, content); err != nil {
		common.SysError(common.LogText("failed to deliver support ticket email: %s", err.Error()))
		common.ApiErrorT(c, "Failed to send ticket email, please try again later")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
	})
}
