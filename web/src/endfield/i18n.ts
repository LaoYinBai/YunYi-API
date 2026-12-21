export type Lang = 'zh' | 'en'

const dict = {
  // Nav
  portal: { zh: '门户', en: 'PORTAL' },
  models: { zh: '模型广场', en: 'MODELS' },
  overview: { zh: '总览', en: 'OVERVIEW' },
  keys: { zh: '密钥', en: 'KEYS' },
  modelShort: { zh: '模型', en: 'MODELS' },
  playground: { zh: '调试', en: 'TEST' },
  logs: { zh: '日志', en: 'LOGS' },
  wallet: { zh: '钱包', en: 'WALLET' },
  dispatch: { zh: '调度', en: 'DISPATCH' },
  signIn: { zh: '登录', en: 'SIGN IN' },
  signOut: { zh: '退出登录', en: 'Sign out' },
  toLight: { zh: '切换纸面亮色', en: 'Switch to light theme' },
  toDark: { zh: '切换石墨暗色', en: 'Switch to dark theme' },
  toLang: { zh: '切换为英文', en: 'Switch to Chinese' },

  // Landing
  landingHero1: { zh: '统一协议调度，', en: 'UNIFIED PROTOCOL,' },
  landingHero2: { zh: '接入全栈大模型。', en: 'EVERY AI MODEL.' },
  landingSub: {
    zh: '多模型协议统一接入与分发网关。集中管理密钥配额、实时观测调用消耗与节点状态。',
    en: 'Unified API protocol gateway for multi-model access. Manage keys, meter quotas, and monitor node status in real time.',
  },
  enterConsole: { zh: '进入控制台', en: 'Open Console' },
  registerGetKey: { zh: '注册并获取密钥', en: 'Register & Get Key' },
  accountLogin: { zh: '账号登录', en: 'Sign In' },
  modelPricing: { zh: '模型价格矩阵', en: 'Model Pricing' },

  // Auth
  authLogin: { zh: '身份验证', en: 'Sign In' },
  authRegister: { zh: '注册账号', en: 'Create Account' },
  authSetup: { zh: '初始化系统', en: 'System Setup' },
  authSub: {
    zh: '多模型协议统一接入与分发网关。',
    en: 'Unified multi-protocol API gateway & dispatch terminal.',
  },
  backHome: { zh: '返回首页', en: 'Home' },
  username: { zh: '用户名', en: 'Username' },
  email: { zh: '邮箱', en: 'Email' },
  verificationCode: { zh: '验证码', en: 'Verification Code' },
  sendCode: { zh: '发送验证码', en: 'Send Code' },
  password: { zh: '密码', en: 'Password' },
  confirmPassword: { zh: '确认密码', en: 'Confirm Password' },
  processing: { zh: '处理中...', en: 'PROCESSING...' },
  registerBtn: { zh: '注册', en: 'Register' },
  setupBtn: { zh: '完成初始化', en: 'Initialize' },
  noAccount: { zh: '还没有账号？', en: 'No account yet?' },
  registerNow: { zh: '立即注册', en: 'Register' },
  hasAccount: { zh: '已有账号？', en: 'Already have an account?' },
  backLogin: { zh: '返回登录', en: 'Sign in' },

  // Overview
  overviewTitle: { zh: '控制台总览', en: 'Gateway Overview' },
  refreshTelemetry: { zh: '刷新遥测', en: 'Refresh' },
  issueKey: { zh: '签发密钥', en: 'Issue Key' },
  remainPct: { zh: '剩余比例', en: 'Remaining' },
  totalRequests: { zh: '累计请求次数：', en: 'Total requests: ' },
  manageKeys: { zh: '管理密钥矩阵', en: 'Manage Keys' },
  copyBaseUrl: { zh: '复制 Base URL', en: 'Copy Base URL' },
  copiedBaseUrl: { zh: '已复制端点', en: 'Copied' },
  allLink: { zh: '全部 →', en: 'All →' },
  fullLogs: { zh: '完整流水 →', en: 'All Logs →' },
  noKeys: { zh: '暂无 API 密钥', en: 'No API keys yet' },
  createNow: { zh: '立即创建', en: 'Create Key' },
  noLogs: { zh: '暂无调用记录', en: 'No dispatch logs yet' },
  heatmapTitle: { zh: '// MODEL_CALL_HEATMAP', en: '// MODEL_CALL_HEATMAP' },
  colModel: { zh: '模型', en: 'Model' },
  colCost: { zh: '消耗', en: 'Cost' },
  colTime: { zh: '时间', en: 'Time' },
  colDuration: { zh: '耗时', en: 'Latency' },

  // Keys
  keysTitle: { zh: 'API 密钥矩阵', en: 'API Key Matrix' },
  newKeyBtn: { zh: '签发新密钥', en: 'New Key' },
  collapseForm: { zh: '收起表单', en: 'Close' },
  colName: { zh: '名称', en: 'Name' },
  colStatus: { zh: '状态', en: 'Status' },
  colQuota: { zh: '已用 / 剩余', en: 'Used / Remain' },
  colKey: { zh: '密钥', en: 'Key' },
  colCreated: { zh: '创建时间', en: 'Created' },
  colActions: { zh: '操作', en: 'Actions' },

  // Pricing
  pricingTitle: { zh: '模型价格矩阵', en: 'Model Catalog' },
  searchModelPh: {
    zh: '搜索模型 ID（如 gpt-4o / claude / gemini）...',
    en: 'Search model ID...',
  },

  // Logs
  logsTitle: { zh: '调用与审计日志', en: 'Telemetry & Audit Logs' },
  tabUsageLogs: { zh: '调用流水', en: 'Usage Logs' },
  tabAuditLogs: { zh: '审计日志', en: 'Audit Logs' },
  filterUserPh: { zh: '按用户名过滤...', en: 'Filter by username...' },
  filterModelPh: { zh: '按模型名过滤...', en: 'Filter by model...' },
  searchBtn: { zh: '查询', en: 'Search' },
  prevPage: { zh: '上一页', en: 'Prev' },
  nextPage: { zh: '下一页', en: 'Next' },

  // Wallet
  walletTitle: { zh: '钱包与账号设置', en: 'Wallet & Account' },
  tabWallet: { zh: '额度钱包', en: 'Wallet' },
  tabProfile: { zh: '资料与安全', en: 'Profile & Security' },
  redeemBtn: { zh: '立即兑换', en: 'Redeem' },
  saveChanges: { zh: '保存变更', en: 'Save Changes' },

  // Admin
  adminTitle: { zh: '网关调度与管理', en: 'Admin Dispatch' },
  tabChannels: { zh: '渠道矩阵', en: 'Channels' },
  tabUsers: { zh: '用户管理', en: 'Users' },
  tabRedemptions: { zh: '兑换码', en: 'Redemptions' },
  tabOptions: { zh: '系统参数', en: 'System Options' },
} as const

export type TextKey = keyof typeof dict

export const DEFAULT_TEXT_DICT = dict

export type SiteTextOverrides = Record<string, { zh?: string; en?: string }>

let runtimeOverrides: SiteTextOverrides = {}

export function parseSiteTextOverrides(
  raw?: string | SiteTextOverrides | null
): SiteTextOverrides {
  if (!raw) return {}
  if (typeof raw === 'object') return raw
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as SiteTextOverrides
    }
  } catch {
    // Ignore malformed JSON in option storage.
  }
  return {}
}

export function setSiteTextOverrides(raw?: string | SiteTextOverrides | null) {
  runtimeOverrides = parseSiteTextOverrides(raw)
}

export function tr(lang: Lang, key: TextKey): string {
  const override = runtimeOverrides[key]?.[lang]
  if (typeof override === 'string' && override.length > 0) {
    return override
  }
  return dict[key][lang]
}

export function pick(lang: Lang, zh: string, en: string): string {
  const override = runtimeOverrides[`pick:${zh}`]?.[lang] ?? runtimeOverrides[zh]?.[lang]
  if (typeof override === 'string' && override.length > 0) {
    return override
  }
  return lang === 'zh' ? zh : en
}
