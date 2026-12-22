export function formatQuota(quota: number, quotaPerUnit = 500000): string {
  const usd = quota / (quotaPerUnit || 500000)
  return `$${usd.toFixed(usd >= 10 ? 2 : 4)}`
}

export function formatRmb(rmb: number): string {
  if (!Number.isFinite(rmb) || rmb <= 0) return '¥0.00'
  if (rmb < 0.01) return `¥${rmb.toFixed(4)}`
  return `¥${rmb.toFixed(2)}`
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
