import { BookOpen, Code2, ExternalLink, KeyRound, Play, ZoomIn } from 'lucide-react'
import { useState } from 'react'

import { EndfieldModal } from '../EndfieldModal'
import { pick, type Lang } from '../i18n'

interface DocsTutorialSectionProps {
  lang: Lang
  onNavigate: (path: string) => void
  onSwitchToApiDocs: () => void
}

interface TutorialStep {
  num: string
  titleZh: string
  titleEn: string
  bodyZh: string[]
  bodyEn: string[]
  image: string
  alt: string
  compact?: boolean
  noteZh?: string
  noteEn?: string
}

const GROUP_GUIDE_ROWS = [
  {
    catZh: 'OpenAI',
    catEn: 'OpenAI',
    groups: 'GPT Plus / GPT企业分组',
    clients: 'Codex、OpenCode、Cherry Studio、ChatBox',
    noteZh: '写代码与日常对话首选（注意：Codex 不支持 Claude Key）',
    noteEn: 'Coding & daily chat (Note: Codex does not support Claude keys)',
  },
  {
    catZh: 'Anthropic',
    catEn: 'Anthropic',
    groups: '旗舰Claude / ccmax',
    clients: 'Claude Code、Claude Desktop、Cline、Roo Code',
    noteZh: '直连满血 / Claude Code 高稳通道，支持缓存折扣',
    noteEn: 'Direct flagship & high-stability Claude Code tiers',
  },
  {
    catZh: 'Gemini',
    catEn: 'Gemini',
    groups: 'Gemini Ultra 0.8x / Gemini Ultra按次调用',
    clients: 'Gemini CLI、Cherry Studio、OpenCode',
    noteZh: '高频短对话选 0.8x；超长上下文大任务选按次封顶',
    noteEn: '0.8x for frequent chat; per-call for huge-context tasks',
  },
  {
    catZh: '国产模型',
    catEn: 'Domestic',
    groups: 'DeepSeek / 国模分组 / 豆包号池',
    clients: 'DeepSeek Harness、MiniMax Code、Kimi Code、OpenCode',
    noteZh: '涵盖 DeepSeek V4、GLM 5.4、Kimi K3.1、MiniMax M4、豆包 2.x',
    noteEn: 'DeepSeek V4, GLM 5.4, Kimi K3.1, MiniMax M4 & Doubao 2.x',
  },
  {
    catZh: '生图模型',
    catEn: 'Image',
    groups: 'Image',
    clients: '站内「04 // 对话 → 云驿 生图」（免 Key 直扣）',
    noteZh: '按张计费：GPT Image 2K/4K、Nano Banana 3、混元生图',
    noteEn: 'Per-image billing: GPT Image 2K/4K, Nano Banana 3, Hunyuan',
  },
]

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    num: '01',
    titleZh: '进入「02 // 密钥」',
    titleEn: 'Open "02 // Keys"',
    bodyZh: ['登录控制台后，点击顶部导航栏的「02 // 密钥」（见图上红框 1）。'],
    bodyEn: ['After signing in, click "02 // Keys" in the top navigation bar (red box 1).'],
    image: '/tutorial/step_01.webp',
    alt: '步骤 1：进入 02 密钥',
  },
  {
    num: '02',
    titleZh: '点击「+ 签发新密钥」',
    titleEn: 'Click "+ New Key"',
    bodyZh: ['进入 API 密钥矩阵页后，点击右上角黄色「+ 签发新密钥」按钮（红框 1）。'],
    bodyEn: ['On the API Keys page, click the yellow "+ New Key" button at top right (red box 1).'],
    image: '/tutorial/step_02.webp',
    alt: '步骤 2：点击签发新密钥',
  },
  {
    num: '03',
    titleZh: '填写名称、选择板块与分组并签发',
    titleEn: 'Name Key, Pick Category & Group, Issue',
    bodyZh: [
      '红框 1：填写密钥名称（例如：Codex 开发）；',
      '红框 2：选择板块（本例选 OpenAI）；',
      '红框 3：选择具体令牌分组（如 GPT Plus / GPT企业分组，截图以历史分组作演示，必选）；',
      '额度默认「不限额（跟随账号余额）」，需要控费可关闭开关设置上限；',
      '红框 4：点击右下角「确认签发」。',
    ],
    bodyEn: [
      'Box 1: Enter a clear key name (e.g. Codex Dev);',
      'Box 2: Choose the provider category (OpenAI in this example);',
      'Box 3: Pick the exact token group (e.g. GPT Plus / Enterprise, required);',
      'Quota defaults to Unlimited (account balance); toggle off to cap USD;',
      'Box 4: Click "Issue Key".',
    ],
    image: '/tutorial/step_03.webp',
    alt: '步骤 3：创建 API 密钥抽屉',
    compact: true,
  },
  {
    num: '04',
    titleZh: '点击「一键导入 CC Switch」',
    titleEn: 'Click "Import to CC Switch"',
    bodyZh: [
      '弹窗提示签发成功后（图示 Key 已脱敏，请妥善保管自己的真实密钥）：',
      '手动接入其他客户端可复制 Base URL 与 API 密钥；使用 CC Switch 直接点底部「一键导入 CC Switch」（红框 1）。',
    ],
    bodyEn: [
      'Once issued (sample key is redacted—never share your real key):',
      'Copy Base URL & key for manual setup, or click "Import to CC Switch" (red box 1).',
    ],
    image: '/tutorial/step_04.webp',
    alt: '步骤 4：密钥签发成功弹窗',
    compact: true,
  },
  {
    num: '05',
    titleZh: '选择目标客户端并一键拉起',
    titleEn: 'Choose Target Client & Launch',
    bodyZh: [
      '红框 1：按上方分组速查表选择对应客户端（本例 GPT Pro 选 Codex）；',
      '红框 2：保持勾选「同时写入余额查询脚本」，即可在 CC Switch 内实时显示余额；',
      '红框 3：点击「一键拉起 CC SWITCH」。',
    ],
    bodyEn: [
      'Box 1: Pick the matching client from the table above (Codex for GPT Pro);',
      'Box 2: Keep balance query script enabled to view quota inside CC Switch;',
      'Box 3: Click "Launch CC Switch".',
    ],
    image: '/tutorial/step_05.webp',
    alt: '步骤 5：一键接入 CC Switch',
    compact: true,
  },
  {
    num: '06',
    titleZh: '在 CC Switch 中确认导入',
    titleEn: 'Confirm Import in CC Switch',
    bodyZh: ['拉起 CC Switch 后，核对应用类型、API 端点与用量查询状态，点击橙色「导入」（红框 1）。'],
    bodyEn: ['Verify client type, API endpoint, and usage script status, then click orange "Import" (red box 1).'],
    image: '/tutorial/step_06.webp',
    alt: '步骤 6：确认导入供应商配置',
  },
  {
    num: '07',
    titleZh: '启用导入的密钥（直连模式）',
    titleEn: 'Activate Imported Key (Direct Mode)',
    bodyZh: [
      '在 Codex 供应商列表中找到刚导入的卡片，点击右侧启用按钮 ▷（红框 1）。',
      '直连模式：启用后配置会写入本地客户端，日常关闭 CC Switch 也能正常调用。',
    ],
    bodyEn: [
      'Find the newly imported card in the list and click the play button ▷ (red box 1).',
      'Direct mode writes config into your client—you can close CC Switch afterwards.',
    ],
    image: '/tutorial/step_07.webp',
    alt: '步骤 7：点击启用按钮',
  },
  {
    num: '08',
    titleZh: '已启用；有官方订阅可切换「聚合」',
    titleEn: 'Active; Optional Aggregate Mode',
    bodyZh: [
      '启用后显示「使用中」（底部会话历史提示可忽略）。若同时有官方订阅想混用多渠道模型，点击上方「聚合」（红框 1）。',
      '注意：聚合模式走 CC Switch 本地转发，使用前必须保持 CC Switch 后台运行。',
    ],
    bodyEn: [
      'Status changes to Active. If you also have an official subscription, click "Aggregate" (red box 1).',
      'Note: Aggregate mode routes through CC Switch locally—keep CC Switch running while using it.',
    ],
    image: '/tutorial/step_08.webp',
    alt: '步骤 8：切换聚合模式',
  },
  {
    num: '09',
    titleZh: '聚合模式点击「+」加入模型列表',
    titleEn: 'Add to Aggregate List via "+"',
    bodyZh: ['在「可添加」列表找到对应密钥，点击右侧「+」号按钮（红框 1），即可将其加入聚合模型池。'],
    bodyEn: ['Locate the key under Available and click "+" (red box 1) to add it into the aggregate pool.'],
    image: '/tutorial/step_09.webp',
    alt: '步骤 9：点击加号添加',
  },
  {
    num: '10',
    titleZh: '完成！重启客户端即可生效',
    titleEn: 'Done! Restart Client to Apply',
    bodyZh: ['卡片进入「已添加」列表（红框 ✓）即配置完成。若客户端切换前已打开，请彻底退出后重启（macOS 桌面版需 ⌘Q 完全退出）。'],
    bodyEn: ['Once listed under Added (✓), fully restart your client (on macOS press ⌘Q) so changes take effect.'],
    image: '/tutorial/step_10.webp',
    alt: '步骤 10：添加完成',
    noteZh: '以上步骤以 CC Switch + Codex 作通用演示，Claude Code / Gemini CLI 等流程完全一致，只需在第 5 步切换对应客户端与分组。',
    noteEn: 'This walkthrough uses CC Switch + Codex as an example. Other clients follow the exact same steps—just pick the matching client & group in step 5.',
  },
]

export function DocsTutorialSection({
  lang,
  onNavigate,
  onSwitchToApiDocs,
}: DocsTutorialSectionProps) {
  const [zoomImg, setZoomImg] = useState<{ src: string; title: string } | null>(null)

  return (
    <div className='space-y-6'>
      {/* Priority Top Banner: Quick actions & Core Rule */}
      <div className='ef-panel ef-corner-box space-y-4 p-5 sm:p-6'>
        <div className='flex flex-wrap items-start justify-between gap-4'>
          <div className='space-y-1.5'>
            <div className='ef-eyebrow'>// START_HERE · VISUAL_GUIDE</div>
            <h2 className='text-xl font-extrabold tracking-tight sm:text-2xl'>
              {pick(lang, '3 分钟图解快速上手（CC Switch 一键导入）', '3-Minute Visual Quickstart (CC Switch)')}
            </h2>
            <p className='text-xs leading-relaxed text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '核心原则：一把 API Key 只绑定一个分组，什么分组只能调对应分组的模型。选对分组即可一键接入主流 AI 编码客户端；如果只是临时问问题或少量生图，可直接用站内「04 // 对话」免 Key 余额直扣。',
                'Core rule: each API key is bound to one group and only calls models in that group. For quick chat or image generation, use "04 // Chat" with direct balance billing (no key needed).'
              )}
            </p>
          </div>
          <div className='flex flex-wrap items-center gap-2'>
            <button
              type='button'
              onClick={() => onNavigate('/keys?create=1')}
              className='ef-btn-signal ef-cut-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold'
            >
              <KeyRound className='size-3.5' />
              <span>{pick(lang, '去创建密钥', 'Issue Key')}</span>
            </button>
            <button
              type='button'
              onClick={() => onNavigate('/playground')}
              className='ef-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold'
            >
              <Play className='size-3.5' />
              <span>{pick(lang, '在线对话 / 生图', 'Chat & Image')}</span>
            </button>
            <button
              type='button'
              onClick={onSwitchToApiDocs}
              className='ef-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold'
            >
              <Code2 className='size-3.5' />
              <span>{pick(lang, '查看 API 文档', 'API Reference')}</span>
            </button>
          </div>
        </div>

        {/* Mobile Group -> Recommended Client Cards */}
        <div className='space-y-2.5 md:hidden'>
          {GROUP_GUIDE_ROWS.map((row) => (
            <div key={row.catEn} className='space-y-1.5 border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/40 p-3 text-xs'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <span className='ef-mono font-extrabold text-[var(--ef-ink)]'>
                  {pick(lang, row.catZh, row.catEn)}
                </span>
                <span className='ef-mono border border-[var(--ef-signal)]/50 bg-[var(--ef-signal)]/15 px-2 py-0.5 text-[11px] font-bold text-[var(--ef-signal)]'>
                  {row.clients}
                </span>
              </div>
              <div className='ef-mono text-[11px] text-[var(--ef-ink)]'>{row.groups}</div>
              <div className='text-[11px] text-[var(--ef-ink-2)]'>{pick(lang, row.noteZh, row.noteEn)}</div>
            </div>
          ))}
        </div>

        {/* Desktop Group -> Recommended Client Cheat Sheet */}
        <div className='hidden overflow-x-auto border border-[var(--ef-rule)] md:block'>
          <table className='w-full min-w-[520px] text-left text-xs'>
            <thead>
              <tr className='border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]'>
                <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '板块', 'Category')}</th>
                <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '对应分组', 'Groups')}</th>
                <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '推荐客户端', 'Recommended Clients')}</th>
                <th className='ef-eyebrow px-3 py-2.5'>{pick(lang, '适用说明', 'Notes')}</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-[var(--ef-rule)]'>
              {GROUP_GUIDE_ROWS.map((row) => (
                <tr key={row.catEn} className='hover:bg-[var(--ef-panel-muted)]/40'>
                  <td className='ef-mono px-3 py-2.5 font-extrabold whitespace-nowrap'>
                    {pick(lang, row.catZh, row.catEn)}
                  </td>
                  <td className='ef-mono px-3 py-2.5 text-[11px] text-[var(--ef-ink)]'>
                    {row.groups}
                  </td>
                  <td className='px-3 py-2.5 text-[11px] font-bold text-[var(--ef-signal)]'>
                    {row.clients}
                  </td>
                  <td className='px-3 py-2.5 text-[11px] text-[var(--ef-ink-2)]'>
                    {pick(lang, row.noteZh, row.noteEn)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Step-by-Step Visual Walkthrough */}
      <div className='space-y-5'>
        {TUTORIAL_STEPS.map((step) => {
          const title = pick(lang, step.titleZh, step.titleEn)
          const bodies = lang === 'zh' ? step.bodyZh : step.bodyEn
          return (
            <article key={step.num} className='ef-panel overflow-hidden border border-[var(--ef-rule)]'>
              <div className='flex items-center gap-3 border-b border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/60 px-5 py-3'>
                <span className='ef-mono ef-cut-sm bg-[var(--ef-signal)] px-2 py-0.5 text-xs font-extrabold text-[var(--ef-on-signal)]'>
                  {`STEP ${step.num}`}
                </span>
                <h3 className='text-sm font-extrabold sm:text-base'>{title}</h3>
              </div>

              <div className='space-y-4 p-5'>
                <ul className='space-y-1.5 text-xs leading-relaxed text-[var(--ef-ink-2)] sm:text-sm'>
                  {bodies.map((line) => (
                    <li key={`${step.num}-${line}`} className='flex items-start gap-2'>
                      <span className='mt-1.5 size-1.5 shrink-0 bg-[var(--ef-signal)]' />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type='button'
                  onClick={() => setZoomImg({ src: step.image, title: `STEP ${step.num} · ${title}` })}
                  className={`group relative block overflow-hidden border border-[var(--ef-rule)] bg-black/40 text-left transition-colors hover:border-[var(--ef-signal)] ${
                    step.compact ? 'mx-auto w-full max-w-lg' : 'w-full'
                  }`}
                  title={pick(lang, '点击查看大图', 'Click to zoom')}
                >
                  <img
                    src={step.image}
                    alt={step.alt}
                    loading={step.num === '01' || step.num === '02' ? 'eager' : 'lazy'}
                    className='h-auto w-full object-contain'
                  />
                  <span className='ef-mono pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 border border-white/20 bg-black/75 px-2 py-1 text-[10px] font-bold text-white opacity-80 transition-opacity group-hover:opacity-100'>
                    <ZoomIn className='size-3' />
                    <span>{pick(lang, '放大查看', 'ZOOM')}</span>
                  </span>
                </button>

                {step.noteZh && (
                  <div className='border-l-2 border-[var(--ef-signal)] bg-[var(--ef-panel-muted)]/60 px-3.5 py-2.5 text-xs text-[var(--ef-ink-2)]'>
                    {pick(lang, step.noteZh, step.noteEn || step.noteZh)}
                  </div>
                )}
              </div>
            </article>
          )
        })}
      </div>

      {/* Daily Usage Callout: Direct vs Aggregate & Auto-start */}
      <div className='ef-panel border-l-4 border-l-[var(--ef-signal)] p-5'>
        <div className='ef-eyebrow'>// DAILY_TIP · CC_SWITCH</div>
        <h3 className='mt-0.5 text-base font-extrabold text-[var(--ef-ink)]'>
          {pick(
            lang,
            '日常使用前，需要一直开着 CC Switch 吗？',
            'Do I need to keep CC Switch running every time?'
          )}
        </h3>
        <div className='mt-3 grid grid-cols-1 gap-3 text-xs leading-relaxed sm:grid-cols-3'>
          <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/50 p-3'>
            <div className='font-extrabold text-[var(--ef-ink)]'>
              {pick(lang, '直连模式（步骤 07）', 'Direct Mode (Step 07)')}
            </div>
            <p className='mt-1 text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '点 ▷ 启用后配置已写入客户端，关闭 CC Switch 也能正常调用，只在换分组时再打开。',
                'Once activated via ▷, config is written to your client. You may close CC Switch afterward.'
              )}
            </p>
          </div>
          <div className='border border-[var(--ef-rule)] bg-[var(--ef-panel-muted)]/50 p-3'>
            <div className='font-extrabold text-[var(--ef-red)]'>
              {pick(lang, '聚合模式（步骤 08–10）', 'Aggregate Mode (Steps 08–10)')}
            </div>
            <p className='mt-1 text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '请求需要经过 CC Switch 本地转发，使用前必须保持 CC Switch 运行，关掉会报连接失败。',
                'Requests route through CC Switch locally. You MUST keep it running or calls will fail.'
              )}
            </p>
          </div>
          <div className='border border-[var(--ef-signal)]/60 bg-[var(--ef-signal)]/10 p-3'>
            <div className='font-extrabold text-[var(--ef-ink)]'>
              {pick(lang, '推荐设置（最省心）', 'Recommended Setup')}
            </div>
            <p className='mt-1 text-[var(--ef-ink-2)]'>
              {pick(
                lang,
                '如果忘了自己选的是直连还是聚合，直接打开 CC Switch 设置，开启「开机自启」和「静默启动」。常驻后台占用极小，开箱即用。',
                'Not sure which mode you picked? Enable "Launch at startup" and "Start minimized" in CC Switch settings—minimal RAM usage, always ready.'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Next-Step Bar */}
      <div className='ef-panel flex flex-wrap items-center justify-between gap-3 p-5'>
        <div className='flex items-center gap-2 text-xs text-[var(--ef-ink-2)]'>
          <BookOpen className='size-4 shrink-0 text-[var(--ef-signal)]' />
          <span>
            {pick(
              lang,
              '需要 SDK 代码示例、接口协议参数或错误码排查？切换到「API 接入文档」查看完整参考。',
              'Need SDK snippets, protocol endpoints, or error code troubleshooting? Switch to API Reference.'
            )}
          </span>
        </div>
        <button
          type='button'
          onClick={onSwitchToApiDocs}
          className='ef-btn-signal ef-cut-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold'
        >
          <span>{pick(lang, '打开 API 接入文档', 'Open API Reference')}</span>
          <ExternalLink className='size-3.5' />
        </button>
      </div>

      {/* Lightbox Zoom Modal */}
      {zoomImg && (
        <EndfieldModal
          open={Boolean(zoomImg)}
          title={zoomImg.title}
          onClose={() => setZoomImg(null)}
          panelClassName='max-w-6xl'
        >
          <div className='overflow-auto bg-black/50 p-2'>
            <img
              src={zoomImg.src}
              alt={zoomImg.title}
              className='mx-auto max-h-[82vh] w-auto object-contain'
            />
          </div>
        </EndfieldModal>
      )}
    </div>
  )
}
