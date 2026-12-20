package controller

import (
	"net/http"
	"os"
	"slices"
	"strconv"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/QuantumNous/new-api/setting/ratio_setting"

	"github.com/gin-gonic/gin"
)

func filterPricingByUsableGroups(pricing []model.Pricing, usableGroup map[string]string) []model.Pricing {
	if len(pricing) == 0 {
		return pricing
	}
	if len(usableGroup) == 0 {
		return []model.Pricing{}
	}

	filtered := make([]model.Pricing, 0, len(pricing))
	for _, item := range pricing {
		// The pricing cache is shared by all viewers.
		groups := make([]string, 0, len(item.EnableGroup))
		for _, group := range item.EnableGroup {
			if _, ok := usableGroup[group]; ok || group == "all" {
				groups = append(groups, group)
			}
		}
		if len(groups) > 0 {
			item.EnableGroup = groups
			filtered = append(filtered, item)
		}
	}
	return filtered
}

func GetPricing(c *gin.Context) {
	userGroup := common.GetContextKeyString(c, constant.ContextKeyUserGroup)
	usableGroup := service.GetUserUsableGroups(userGroup)
	pricing := filterPricingByUsableGroups(model.GetPricing(), usableGroup)
	groupRatio := ratio_setting.GetGroupRatioCopy()
	baseGroupRatio := make(map[string]float64)
	for group, base := range groupRatio {
		if _, ok := usableGroup[group]; !ok {
			delete(groupRatio, group)
			continue
		}
		baseGroupRatio[group] = base
		if userGroup != "" {
			if ratio, ok := ratio_setting.GetGroupGroupRatio(userGroup, group); ok {
				groupRatio[group] = ratio
			}
		}
	}

	c.JSON(200, gin.H{
		"success":            true,
		"data":               pricing,
		"vendors":            model.GetVendors(),
		"group_ratio":        groupRatio,
		"base_group_ratio":   baseGroupRatio,
		"usable_group":       usableGroup,
		"supported_endpoint": model.GetSupportedEndpointMap(),
		"auto_groups":        service.GetUserAutoGroup(userGroup),
		"model_order":        service.BuildModelSquareOrder(pricing),
		"pricing_version":    "a42d372ccf0b5dd13ecf71203521f9d2",
	})
}

type modelSquareUsage struct {
	ModelName  string `json:"model_name"`
	Icon       string `json:"icon,omitempty"`
	VendorName string `json:"vendor_name,omitempty"`
	VendorIcon string `json:"vendor_icon,omitempty"`
	Requests   int64  `json:"requests"`
	Tokens     int64  `json:"tokens"`
}

// GetModelSquareUsage lists every model of the model square, whichever group
// can see it, with its usage for the order preview.
func GetModelSquareUsage(c *gin.Context) {
	days := c.DefaultQuery("days", "7")
	if err := operation_setting.ValidateModelSquareOption("model_square_setting.sort_days", days); err != nil {
		common.ApiErrorStatus(c, http.StatusBadRequest, err)
		return
	}
	dayCount, _ := strconv.Atoi(days)
	totals, err := service.GetModelUsageTotals(dayCount)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	usage := make(map[string]model.ModelUsageTotal, len(totals))
	for _, total := range totals {
		usage[total.ModelName] = total
	}
	pricing := model.GetPricing()
	vendors := make(map[int]model.PricingVendor)
	for _, vendor := range model.GetVendors() {
		vendors[vendor.ID] = vendor
	}
	rows := make([]modelSquareUsage, 0, len(pricing))
	for _, item := range pricing {
		vendor := vendors[item.VendorID]
		total := usage[item.ModelName]
		rows = append(rows, modelSquareUsage{
			ModelName:  item.ModelName,
			Icon:       item.Icon,
			VendorName: vendor.Name,
			VendorIcon: vendor.Icon,
			Requests:   total.Requests,
			Tokens:     total.Tokens,
		})
	}
	common.ApiSuccess(c, rows)
}

func ResetModelRatio(c *gin.Context) {
	defaultStr := ratio_setting.DefaultModelRatio2JSONString()
	err := model.UpdateOption("ModelRatio", defaultStr)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	err = ratio_setting.UpdateModelRatioByJSONString(defaultStr)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccessT(c, "Model ratios reset", nil)
}

type ModelHealthStat struct {
	ModelName       string            `json:"model_name"`
	Total           int               `json:"total"`
	Success         int               `json:"success"`
	AvailabilityPct float64           `json:"availability_pct"`
	AvgLatencyMs    int               `json:"avg_latency_ms"`
	Recent          []int             `json:"recent"`
	GroupDegraded   map[string]string `json:"group_degraded,omitempty"`
}

type probeEntry struct {
	Status     string  `json:"status"`
	Identified string  `json:"identified"`
	Support    float64 `json:"support"`
	Reason     string  `json:"reason"`
}

type probeSnapshot struct {
	UpdatedAt string                           `json:"updated_at"`
	ByGroup   map[string]map[string]probeEntry `json:"by_group"`
}

// GetModelHealth returns strictly aggregated, non-PII model reliability and
// average latency metrics computed from the last 7 days of consume/error logs.
func GetModelHealth(c *gin.Context) {
	if model.LOG_DB == nil {
		common.ApiSuccess(c, []ModelHealthStat{})
		return
	}
	type logSample struct {
		ModelName string `gorm:"column:model_name"`
		Type      int    `gorm:"column:type"`
		UseTime   int    `gorm:"column:use_time"`
	}
	since := time.Now().Add(-7 * 24 * time.Hour).Unix()
	var rows []logSample
	err := model.LOG_DB.Table("logs").
		Select("model_name, type, use_time").
		Where("created_at >= ? AND model_name <> '' AND type IN ?", since, []int{model.LogTypeConsume, model.LogTypeError}).
		Order("created_at desc").
		Limit(5000).
		Scan(&rows).Error
	if err != nil {
		common.ApiError(c, err)
		return
	}

	const maxSamplesPerModel = 80
	type acc struct {
		total      int
		success    int
		latencySum int64
		latencyCnt int64
		recentDesc []int
	}
	stats := make(map[string]*acc)
	for _, r := range rows {
		a, ok := stats[r.ModelName]
		if !ok {
			a = &acc{}
			stats[r.ModelName] = a
		}
		if a.total >= maxSamplesPerModel {
			continue
		}
		a.total++
		okFlag := 0
		if r.Type == model.LogTypeConsume {
			a.success++
			okFlag = 1
			if r.UseTime > 0 {
				a.latencySum += int64(r.UseTime) * 1000
				a.latencyCnt++
			}
		}
		if len(a.recentDesc) < 24 {
			a.recentDesc = append(a.recentDesc, okFlag)
		}
	}

	probePath := os.Getenv("PROBE_STATUS_PATH")
	if probePath == "" {
		probePath = "/var/lib/relay-station/model_probe.json"
	}
	var snap probeSnapshot
	if raw, err := os.ReadFile(probePath); err == nil {
		_ = common.Unmarshal(raw, &snap)
	}
	modelGroupDegraded := make(map[string]map[string]string)
	for grp, entries := range snap.ByGroup {
		for modelName, pm := range entries {
			if pm.Status != "degraded" {
				continue
			}
			note := "指纹未匹配"
			if pm.Identified != "" {
				note = "疑似 " + pm.Identified
			}
			if modelGroupDegraded[modelName] == nil {
				modelGroupDegraded[modelName] = make(map[string]string)
			}
			modelGroupDegraded[modelName][grp] = note
		}
	}

	out := make([]ModelHealthStat, 0, len(stats))
	seen := make(map[string]bool, len(stats))
	for name, a := range stats {
		seen[name] = true
		pct := 0.0
		if a.total > 0 {
			pct = float64(a.success) * 100.0 / float64(a.total)
		}
		avgMs := 0
		if a.latencyCnt > 0 {
			avgMs = int(a.latencySum / a.latencyCnt)
		}
		recent := slices.Clone(a.recentDesc)
		slices.Reverse(recent)
		out = append(out, ModelHealthStat{
			ModelName:       name,
			Total:           a.total,
			Success:         a.success,
			AvailabilityPct: pct,
			AvgLatencyMs:    avgMs,
			Recent:          recent,
			GroupDegraded:   modelGroupDegraded[name],
		})
	}
	for name, gd := range modelGroupDegraded {
		if seen[name] {
			continue
		}
		out = append(out, ModelHealthStat{
			ModelName:     name,
			GroupDegraded: gd,
		})
	}
	slices.SortFunc(out, func(x, y ModelHealthStat) int {
		if x.ModelName < y.ModelName {
			return -1
		}
		if x.ModelName > y.ModelName {
			return 1
		}
		return 0
	})
	common.ApiSuccess(c, out)
}
