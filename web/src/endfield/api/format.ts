export function formatQuota(quota: number, quotaPerUnit = 500000): string {
  const usd = quota / (quotaPerUnit || 500000)
  const abs = Math.abs(usd)
  if (abs >= 1000) {
    return `$${usd.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`
  }
  return `$${usd.toFixed(abs >= 10 ? 2 : 4)}`
}

export function formatRmb(rmb: number): string {
  if (!Number.isFinite(rmb) || rmb <= 0) return '¥0.00'
  if (rmb < 0.01) return `¥${rmb.toFixed(4)}`
  if (rmb >= 1000) {
    return `¥${rmb.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`
  }
  return `¥${rmb.toFixed(2)}`
}

export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return Math.round(value).toLocaleString('en-US')
}

export function calcCostSavings(
  quota: number,
  quotaPerUnit = 500000,
  usdExchangeRate = 7.3
) {
  const usd = Math.max(0, quota / (quotaPerUnit || 500000))
  const fx = usdExchangeRate && usdExchangeRate > 1 ? usdExchangeRate : 7.3
  // 站点外模 ¥1 = $1 美元额度，对比官方美元原价按 fx 汇率折算
  const actualRmb = usd
  const officialRmb = usd * fx
  const savedRmb = Math.max(0, officialRmb - actualRmb)
  return { usd, fx, actualRmb, officialRmb, savedRmb }
}

export function formatTime(ts: number): string {
  if (!ts) return '—'
  const d = new Date(ts * 1000)
  return d.toLocaleString('zh-CN', { hour12: false })
}
