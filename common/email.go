package common

import (
	"crypto/tls"
	"encoding/base64"
	"fmt"
	"html"
	"net/smtp"
	"slices"
	"strings"
	"time"
)

func generateMessageID() (string, error) {
	split := strings.Split(SMTPFrom, "@")
	if len(split) < 2 {
		return "", fmt.Errorf("invalid SMTP account")
	}
	domain := strings.Split(SMTPFrom, "@")[1]
	return fmt.Sprintf("<%d.%s@%s>", time.Now().UnixNano(), GetRandomString(12), domain), nil
}

func shouldUseSMTPLoginAuth() bool {
	if SMTPForceAuthLogin {
		return true
	}
	return isOutlookServer(SMTPAccount) || slices.Contains(EmailLoginAuthServerList, SMTPServer)
}

func getSMTPAuth() smtp.Auth {
	return AutoSMTPAuth(SMTPAccount, SMTPToken)
}

func shouldAuthenticateSMTP() bool {
	return SMTPAccount != "" && SMTPToken != ""
}

func smtpTLSConfig() *tls.Config {
	return &tls.Config{
		ServerName:         SMTPServer,
		InsecureSkipVerify: SMTPInsecureSkipVerify, // #nosec G402 -- admin-controlled SMTP compatibility option.
	}
}

func newSMTPClient(addr string) (*smtp.Client, error) {
	if SMTPSSLEnabled || (SMTPPort == 465 && !SMTPStartTLSEnabled) {
		conn, err := tls.Dial("tcp", addr, smtpTLSConfig())
		if err != nil {
			return nil, err
		}
		client, err := smtp.NewClient(conn, SMTPServer)
		if err != nil {
			_ = conn.Close()
			return nil, err
		}
		return client, nil
	}

	client, err := smtp.Dial(addr)
	if err != nil {
		return nil, err
	}

	if SMTPStartTLSEnabled {
		startTLSSupported, _ := client.Extension("STARTTLS")
		if !startTLSSupported {
			_ = client.Close()
			return nil, fmt.Errorf("SMTP server does not support STARTTLS")
		}
		if err := client.StartTLS(smtpTLSConfig()); err != nil {
			_ = client.Close()
			return nil, err
		}
	}

	return client, nil
}

func SendEmail(subject string, receiver string, content string) error {
	OptionMapRWMutex.RLock()
	provider := OptionMap["EmailProvider"]
	resendKey := OptionMap["ResendApiKey"]
	resendFrom := OptionMap["ResendFrom"]
	OptionMapRWMutex.RUnlock()
	// One selector controls delivery. Never fall back to a second provider:
	// a failed response does not prove that the first provider did not send.
	switch provider {
	case "resend":
		return sendResendEmail(resendKey, resendFrom, subject, receiver, content)
	case "", "smtp": // Preserve existing installations without a selector.
	default:
		return NewMessage("Email sending method must be SMTP or Resend")
	}
	if SMTPFrom == "" { // for compatibility
		SMTPFrom = SMTPAccount
	}
	id, err2 := generateMessageID()
	if err2 != nil {
		return err2
	}
	if SMTPServer == "" && SMTPAccount == "" {
		return NewMessage("SMTP server is not configured")
	}
	encodedSubject := fmt.Sprintf("=?UTF-8?B?%s?=", base64.StdEncoding.EncodeToString([]byte(subject)))
	mail := []byte(fmt.Sprintf("To: %s\r\n"+
		"From: %s <%s>\r\n"+
		"Subject: %s\r\n"+
		"Date: %s\r\n"+
		"Message-ID: %s\r\n"+ // 添加 Message-ID 头
		"Content-Type: text/html; charset=UTF-8\r\n\r\n%s\r\n",
		receiver, SystemName, SMTPFrom, encodedSubject, time.Now().Format(time.RFC1123Z), id, content))
	auth := getSMTPAuth()
	addr := fmt.Sprintf("%s:%d", SMTPServer, SMTPPort)
	to := strings.Split(receiver, ";")
	var err error
	client, err := newSMTPClient(addr)
	if err != nil {
		return err
	}
	defer client.Close()
	if shouldAuthenticateSMTP() {
		if err = client.Auth(auth); err != nil {
			return err
		}
	}
	if err = client.Mail(SMTPFrom); err != nil {
		return err
	}
	for _, receiver := range to {
		if err = client.Rcpt(receiver); err != nil {
			return err
		}
	}
	w, err := client.Data()
	if err != nil {
		return err
	}
	_, err = w.Write(mail)
	if err != nil {
		return err
	}
	err = w.Close()
	if err != nil {
		return err
	}
	err = client.Quit()
	if err != nil {
		SysError(LogText("failed to send email to %s: %v", receiver, err))
	}
	return err
}

// FormatVerificationEmailHTML renders a minimal, high-contrast verification
// code email matching major platforms (Apple/Google/OpenAI/GitHub style):
// a short hidden preheader puts the code first in chat/lockscreen previews,
// and the body centers a large monospace code box above a brief expiry note.
func FormatVerificationEmailHTML(systemName, code, intro, validity string) string {
	escName := html.EscapeString(strings.TrimSpace(systemName))
	if escName == "" {
		escName = "YunYi API"
	}
	escCode := html.EscapeString(strings.TrimSpace(code))
	escIntro := html.EscapeString(strings.TrimSpace(intro))
	escValidity := html.EscapeString(strings.TrimSpace(validity))
	preheader := fmt.Sprintf("%s — %s", escCode, escValidity)
	if escValidity == "" {
		preheader = escCode
	}
	return fmt.Sprintf(
		`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>%s</title></head>`+
			`<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;color:#18181b;">`+
			`<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">%s</div>`+
			`<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f4f5;padding:32px 16px;">`+
			`<tr><td align="center">`+
			`<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="max-width:460px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;">`+
			`<tr><td style="height:4px;background-color:#fffa00;font-size:0;line-height:0;">&nbsp;</td></tr>`+
			`<tr><td style="padding:28px 28px 24px 28px;">`+
			`<div style="font-size:13px;font-weight:700;letter-spacing:0.06em;color:#52525b;text-transform:uppercase;margin-bottom:14px;">%s</div>`+
			`<p style="margin:0 0 18px 0;font-size:15px;line-height:1.5;color:#18181b;">%s</p>`+
			`<div style="margin:0 auto 18px auto;padding:18px 12px;background-color:#f4f4f5;border:1px solid #e4e4e7;border-radius:8px;text-align:center;">`+
			`<span style="display:inline-block;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:36px;font-weight:800;letter-spacing:10px;padding-left:10px;color:#09090b;user-select:all;-webkit-user-select:all;">%s</span>`+
			`</div>`+
			`<p style="margin:0;font-size:13px;line-height:1.6;color:#71717a;">%s</p>`+
			`</td></tr>`+
			`<tr><td style="padding:14px 28px;border-top:1px solid #f4f4f5;background-color:#fafafa;font-size:12px;color:#a1a1aa;text-align:center;">%s</td></tr>`+
			`</table>`+
			`</td></tr></table></body></html>`,
		escName, preheader, escName, escIntro, escCode, escValidity, escName,
	)
}

// FormatPasswordResetEmailHTML renders a minimal, high-contrast password reset
// email with a centered primary CTA button and a clickable fallback link.
func FormatPasswordResetEmailHTML(systemName, link, intro, buttonText, fallbackLabel, validity string) string {
	escName := html.EscapeString(strings.TrimSpace(systemName))
	if escName == "" {
		escName = "YunYi API"
	}
	escLink := html.EscapeString(strings.TrimSpace(link))
	escIntro := html.EscapeString(strings.TrimSpace(intro))
	escBtn := html.EscapeString(strings.TrimSpace(buttonText))
	escFallback := html.EscapeString(strings.TrimSpace(fallbackLabel))
	escValidity := html.EscapeString(strings.TrimSpace(validity))
	preheader := fmt.Sprintf("%s — %s", escBtn, escValidity)
	if escValidity == "" {
		preheader = escBtn
	}
	return fmt.Sprintf(
		`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>%s</title></head>`+
			`<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;color:#18181b;">`+
			`<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">%s</div>`+
			`<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f4f5;padding:32px 16px;">`+
			`<tr><td align="center">`+
			`<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="max-width:460px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;">`+
			`<tr><td style="height:4px;background-color:#fffa00;font-size:0;line-height:0;">&nbsp;</td></tr>`+
			`<tr><td style="padding:28px 28px 24px 28px;">`+
			`<div style="font-size:13px;font-weight:700;letter-spacing:0.06em;color:#52525b;text-transform:uppercase;margin-bottom:14px;">%s</div>`+
			`<p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#18181b;">%s</p>`+
			`<div style="margin:0 auto 20px auto;text-align:center;">`+
			`<a href="%s" style="display:inline-block;padding:12px 28px;background-color:#18181b;color:#fffa00;font-size:14px;font-weight:700;text-decoration:none;border-radius:6px;letter-spacing:0.02em;">%s</a>`+
			`</div>`+
			`<p style="margin:0 0 12px 0;font-size:12px;line-height:1.6;color:#71717a;word-break:break-all;">%s<br><a href="%s" style="color:#0284c7;text-decoration:underline;">%s</a></p>`+
			`<p style="margin:0;font-size:13px;line-height:1.6;color:#71717a;">%s</p>`+
			`</td></tr>`+
			`<tr><td style="padding:14px 28px;border-top:1px solid #f4f4f5;background-color:#fafafa;font-size:12px;color:#a1a1aa;text-align:center;">%s</td></tr>`+
			`</table>`+
			`</td></tr></table></body></html>`,
		escName, preheader, escName, escIntro, escLink, escBtn, escFallback, escLink, escLink, escValidity, escName,
	)
}

// FormatQuotaLowEmailHTML renders a clean, high-contrast low-balance alert
// email matching the verification and password-reset card style.
func FormatQuotaLowEmailHTML(systemName, prompt, remaining, link, buttonText, note string) string {
	escName := html.EscapeString(strings.TrimSpace(systemName))
	if escName == "" {
		escName = "YunYi API"
	}
	escPrompt := html.EscapeString(strings.TrimSpace(prompt))
	escRemaining := html.EscapeString(strings.TrimSpace(remaining))
	escLink := html.EscapeString(strings.TrimSpace(link))
	escBtn := html.EscapeString(strings.TrimSpace(buttonText))
	escNote := html.EscapeString(strings.TrimSpace(note))
	preheader := fmt.Sprintf("%s · %s", escPrompt, escRemaining)
	return fmt.Sprintf(
		`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>%s</title></head>`+
			`<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;color:#18181b;">`+
			`<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">%s</div>`+
			`<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f4f5;padding:32px 16px;">`+
			`<tr><td align="center">`+
			`<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="max-width:460px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;">`+
			`<tr><td style="height:4px;background-color:#fffa00;font-size:0;line-height:0;">&nbsp;</td></tr>`+
			`<tr><td style="padding:28px 28px 24px 28px;">`+
			`<div style="font-size:13px;font-weight:700;letter-spacing:0.06em;color:#52525b;text-transform:uppercase;margin-bottom:14px;">%s</div>`+
			`<p style="margin:0 0 16px 0;font-size:15px;line-height:1.5;color:#18181b;">%s</p>`+
			`<div style="margin:0 auto 18px auto;padding:16px 12px;background-color:#f4f4f5;border:1px solid #e4e4e7;border-radius:8px;text-align:center;">`+
			`<div style="font-size:12px;color:#71717a;margin-bottom:6px;">当前剩余额度</div>`+
			`<span style="display:inline-block;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:28px;font-weight:800;color:#09090b;">%s</span>`+
			`</div>`+
			`<div style="margin:0 auto 18px auto;text-align:center;">`+
			`<a href="%s" style="display:inline-block;padding:12px 28px;background-color:#18181b;color:#fffa00;font-size:14px;font-weight:700;text-decoration:none;border-radius:6px;letter-spacing:0.02em;">%s</a>`+
			`</div>`+
			`<p style="margin:0;font-size:13px;line-height:1.6;color:#71717a;">%s</p>`+
			`</td></tr>`+
			`<tr><td style="padding:14px 28px;border-top:1px solid #f4f4f5;background-color:#fafafa;font-size:12px;color:#a1a1aa;text-align:center;">%s</td></tr>`+
			`</table>`+
			`</td></tr></table></body></html>`,
		escName, preheader, escName, escPrompt, escRemaining, escLink, escBtn, escNote, escName,
	)
}
