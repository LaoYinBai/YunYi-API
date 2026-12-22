package common

import (
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"regexp"
	"strings"
)

//go:embed legal/*.md
var legalDocumentsFS embed.FS

// LegalDocument describes a single versioned legal document served from the
// repository's single source of truth. The internal launch checklist is
// intentionally excluded from this directory and never embedded or served.
type LegalDocument struct {
	Key           string   `json:"key"`
	Title         string   `json:"title"`
	TitleEn       string   `json:"title_en"`
	Version       string   `json:"version"`
	UpdatedAt     string   `json:"updated_at"`
	EffectiveDate string   `json:"effective_date"`
	PendingReview bool     `json:"pending_review"`
	ContentHash   string   `json:"content_hash"`
	Placeholders  []string `json:"placeholders"`
	Highlights    []string `json:"highlights"`
	Content       string   `json:"content,omitempty"`
}

const (
	LegalDocTerms       = "terms"
	LegalDocPrivacy     = "privacy"
	LegalDocDisclaimer  = "disclaimer"
	LegalDocCrossBorder = "cross_border"

	CurrentLegalVersion       = "V1.0"
	CurrentLegalUpdatedAt     = "2026-12-22"
	CurrentLegalEffectiveDate = "2026-12-22"
	CurrentLegalPendingReview = false
)

var legalPlaceholderRe = regexp.MustCompile(`【[^】\n]+】`)

type legalDocSpec struct {
	key        string
	file       string
	title      string
	titleEn    string
	highlights []string
}

var legalDocSpecs = []legalDocSpec{
	{
		key:     LegalDocTerms,
		file:    "legal/terms.md",
		title:   "用户服务协议",
		titleEn: "Terms of Service",
		highlights: []string{
			"仅面向年满 18 周岁的用户提供服务。",
			"预付额度为内部计量单位，未消费付费余额可依法申请人工核查退款（原则上 7 个工作日内反馈审核结果）。",
			"当前未启用在线支付网关，充值通过兑换码及人工客服核验办理。",
			"重试、并发、流式中断与 Agent 自动调用均可能产生多次请求与费用；责任限制条款不排除依法不得免除的责任。",
		},
	},
	{
		key:     LegalDocPrivacy,
		file:    "legal/privacy.md",
		title:   "隐私政策",
		titleEn: "Privacy Policy",
		highlights: []string{
			"密码采用 Argon2id 哈希存储，会话 Cookie 开启 HTTPS/Secure 保护；48 位 API 密钥当前在数据库明文存储以便控制台读取。",
			"常规日志表记录调用元数据与用量，不默认保存正常请求的提示词/响应正文；模型推理请求仍会传输至对应上游。",
			"服务部署于阿里云中国香港 ECS，上游涉及跨境传输；跨境数据处理需单独确认，不等同于概括性协议同意。",
			"前端仅使用必要主题/语言/公告已读本地存储，无第三方统计或广告追踪 Cookie。",
		},
	},
	{
		key:     LegalDocDisclaimer,
		file:    "legal/disclaimer.md",
		title:   "服务免责声明",
		titleEn: "Service Disclaimer",
		highlights: []string{
			"云驿为独立 API 接入与转发平台，并非所列全部模型的原厂直营站或当然的授权代理。",
			"模型生成内容存在幻觉与偏差风险，不应作为医疗、法律、投资或关键生产决策的唯一依据。",
			"本站不提供代理节点或第三方机场服务；第三方客户端链接仅作导航。",
			"所有免责与限责条款仅在适用法律允许的最大范围内生效，不排除故意、重大过失或法定责任。",
		},
	},
}

func extractUniquePlaceholders(markdown string) []string {
	matches := legalPlaceholderRe.FindAllString(markdown, -1)
	if len(matches) == 0 {
		return nil
	}
	seen := make(map[string]struct{}, len(matches))
	out := make([]string, 0, len(matches))
	for _, m := range matches {
		if _, ok := seen[m]; ok {
			continue
		}
		seen[m] = struct{}{}
		out = append(out, m)
	}
	return out
}

func buildLegalDocument(spec legalDocSpec, includeContent bool) LegalDocument {
	raw, err := legalDocumentsFS.ReadFile(spec.file)
	content := ""
	if err == nil {
		content = strings.TrimSpace(string(raw))
	}
	sum := sha256.Sum256([]byte(content))
	doc := LegalDocument{
		Key:           spec.key,
		Title:         spec.title,
		TitleEn:       spec.titleEn,
		Version:       CurrentLegalVersion,
		UpdatedAt:     CurrentLegalUpdatedAt,
		EffectiveDate: CurrentLegalEffectiveDate,
		PendingReview: CurrentLegalPendingReview,
		ContentHash:   hex.EncodeToString(sum[:]),
		Placeholders:  extractUniquePlaceholders(content),
		Highlights:    spec.highlights,
	}
	if includeContent {
		doc.Content = content
	}
	return doc
}

// ListLegalDocuments returns metadata for all publicly published legal documents.
func ListLegalDocuments() []LegalDocument {
	docs := make([]LegalDocument, 0, len(legalDocSpecs))
	for _, spec := range legalDocSpecs {
		docs = append(docs, buildLegalDocument(spec, false))
	}
	return docs
}

// GetLegalDocument returns a single legal document including full Markdown body.
func GetLegalDocument(key string) (LegalDocument, bool) {
	normalized := strings.ToLower(strings.TrimSpace(key))
	for _, spec := range legalDocSpecs {
		if spec.key == normalized {
			return buildLegalDocument(spec, true), true
		}
	}
	return LegalDocument{}, false
}

// IsValidLegalConsentKey reports whether key can be recorded in legal_consents.
func IsValidLegalConsentKey(key string) bool {
	switch key {
	case LegalDocTerms, LegalDocPrivacy, LegalDocDisclaimer, LegalDocCrossBorder:
		return true
	default:
		return false
	}
}
