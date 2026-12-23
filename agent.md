# agent.md — 仓库维护与模块导航指南（高内聚 · 低耦合）

本文档说明 **YunYi-API** 工作区的模块位置、依赖方向、维护入口与发布流程，目标是让每次改动都落在正确边界内，持续保持**高内聚、低耦合**。

> **与现有规范的关系**（不重复、不替换）：
> - 根目录 [AGENTS.md](./AGENTS.md)：Go/前端通用约定、OWASP 认证安全、三库兼容、JSON 包装、受保护标识（`new-api` / `QuantumNous`）与 Git 规范（**优先级最高，请勿修改或删除其中受保护信息**）。
> - 前端规范 [web/AGENTS.md](./web/AGENTS.md)：TypeScript、组件复用、Intl 格式化、错误处理与测试规范。
> - 计费改动前**必读** [.agents/rules/billing.md](./.agents/rules/billing.md)。
> - 插件改动前**必读** [pluginkit/v1.md](./pluginkit/v1.md)。
> - 本文件 [agent.md](./agent.md)：面向日常维护的**模块地图、边界约束与改动落点**。

---

## 1. 仓库全景与模块位置

### 1.1 后端（Go 根模块，`go.mod`）

| 模块 / 路径 | 职责（内聚边界） | 不应承担的职责 |
| :--- | :--- | :--- |
| `main.go` | 服务入口、`//go:embed web/dist` 嵌入前端产物、`plugin` CLI 子命令分发、初始化 DB/缓存/插件/路由与优雅停机 | 具体业务逻辑、HTTP 参数解析、SQL |
| `router/` | 路由注册与分组挂载：`api-router.go`（管理与公开 API）、`relay-router.go`（`/v1/*` 转发）、`channel-router.go`、`task-router.go`、`video-router.go`、`plugin-router.go`、`task-plugin-protocol-router.go`、`authz-router.go`、`web-router.go`（SPA 与静态资源兜底） | 业务判断、直接查库、协议字段转换 |
| `middleware/` | 横切关注点：认证与 Origin/Cookie 校验、AccessToken 范围、限流、审计日志、请求体限制、安全风控、CORS、Gzip、前端静态文件服务、插件拦截 | 核心业务结算、供应商协议细节 |
| `controller/` | HTTP / WebSocket 入口：参数绑定与校验、调用 `service/` 或 `model/`、返回标准 JSON 响应（`common.ApiErrorT` 等） | 跨请求复用逻辑、复杂 SQL、上游协议映射 |
| `service/` | 业务编排与领域服务：计费/结算（`quota.go`、`text_quota.go`、`image_billing.go`、`tiered_settle.go`、`task_billing.go`）、渠道选择与亲和（`channel_select.go`、`channel_affinity.go`）、认证会话与验证、Casbin 授权（`authz/`）、Passkey（`passkey/`）、任务轮询与产物存储、插件宿主、邮件绑定、Webhook 与通知 | 直接解析 Gin 路由注册、内嵌 HTML/前端逻辑 |
| `relay/` | 上游 AI 转发核心：各类请求处理器（`claude_handler.go`、`gemini_handler.go`、`responses_handler.go`、`image_handler.go`、`audio_handler.go`、`embedding_handler.go`、`rerank_handler.go`、`relay_task.go`、`websocket.go` 等）、公共助手（`helper/`、`common/`、`common_handler/`）、请求插件（`requestplugin/`）、以及 40+ 厂商适配器（`channel/<provider>/`） | 用户账户管理、控制台 CRUD、直接拼接数据库方言 SQL |
| `model/` | 数据持久化层（GORM v2）：表结构与迁移、缓存同步（`*_cache.go`）、行锁封装（`locking.go` 的 `lockForUpdate`）、用户/渠道/令牌/日志/定价/任务/会话模型。主库须同时兼容 **SQLite / MySQL / PostgreSQL**；独立日志库额外支持 **ClickHouse** | HTTP 上下文操作、上游协议转换、直接写死单一数据库方言 |
| `setting/` | 运行时配置与只读/热更选项：`system_setting/`、`billing_setting/`、`ratio_setting/`、`console_setting/`、`model_setting/`、`operation_setting/`、`rate_limit.go`、支付配置、`request_plugin_setting/`、`task_pricing_setting/`、`perf_metrics_setting/` | 反向依赖 `controller/` 或 `relay/` |
| `common/` | 跨层通用原语：`json.go`（统一 JSON 包装）、`account_password.go`（密码策略与 Argon2id）、`verification.go`（验证码/CSPRNG）、`email.go`（邮件发送与 HTML 模板）、`quota_math.go`（额度安全计算）、`ssrf_protection.go`、`rate-limit.go`、`log_text.go` 等 | 依赖 `model/` / `service/` / `controller/` 等高层业务 |
| `pkg/` | 聚焦的内部基础包：`billingexpr/`（计费表达式）、`cachex/`（缓存原语）、`ionet/`、`jsplugin/`（插件注册、路由与 CLI，重导出 `pluginkit`）、`perf_metrics/`、`requestpatch/`、`wsmanager/` | 耦合具体 HTTP 控制器 |
| `dto/`、`types/`、`constant/` | 跨层共享的数据传输对象、值类型（如 `PriceData`）与枚举/上下文键常量 | 可变全局业务状态、I/O 逻辑 |
| `i18n/`、`logger/`、`oauth/` | 后端三语种文案（en/zh-CN/zh-TW，用于 AI 客户端错误/邮件/通知）、日志输出、OAuth/OIDC 协议适配 | 前端界面渲染文案 |

### 1.2 独立 Go 子模块（硬隔离边界）

这三个目录拥有各自独立的 `go.mod`，**必须保持可脱离根模块独立编译**（`GOWORK=off go build ./...`）：

| 目录 | 职责 | 依赖限制 |
| :--- | :--- | :--- |
| `relaykit/` | 协议 DTO 与跨协议转换（`dto/`、`relayconvert/`、`reasonmap/`、`types/`） | **禁止**导入根模块；JSON 统一走 `relaykit/relayconvert/kitutil/json.go` |
| `tokenkit/` | 文本与图片 Token 计数与估算 | **禁止**导入根模块和 `relaykit/` |
| `pluginkit/` | 插件 API v1 契约（`v1.md` / `v1.schema.json` / `v1.d.ts`）、工具库与 moejs 执行层 | **禁止**导入根模块（宿主配置经 `pluginkit.Configure` 注入）；可依赖 `relaykit/`；JSON 走 `pluginkit/json.go` |

### 1.3 插件、桌面端与辅助目录

- `plugins/tasks/`：内建 JS 任务与请求插件（`alibaba`、`doubao`、`google`、`hailuo`、`jimeng`、`kling`、`sora`、`sunoapi`、`vertex-ai`、`vidu`、`xai`、`auto-reasoning`、`content-moderation`、`image-compress`、`param-override`、`request-filter`、`request-redact` 等），经 `pluginkit/` 和 `pkg/jsplugin/` 驱动。
- `electron/`：Electron 桌面壳封装。
- `e2e/`：端到端测试。
- `assets/`、`bin/`、`docs/`：静态资源、脚本与历史文档（**未经明确要求，勿在 `docs/` 或 `plugins/tasks/<name>/` 下新建文档**）。
- `.agents/`：仓库级代理规则与技能（`rules/billing.md`、`skills/{i18n-translate,shadcn-ui,vercel-react-best-practices}`、`.agents/github/`）。

### 1.4 前端（`web/`）

> **重要提示**：当前线上实际入口是 **`web/src/main.tsx` → `web/src/endfield/App.tsx` + `endfield.css`**。修改控制台页面时务必先改 `web/src/endfield/`，不要误改上游遗留的 `web/src/routes/` / `web/src/features/`。

| 路径 | 职责 |
| :--- | :--- |
| `web/src/endfield/App.tsx` | 应用外壳、导航栏、视图切换、全局悬浮按钮（工单/公告）与右键菜单挂载 |
| `web/src/endfield/api.ts` + `api/` | 前端 API 层：`api.ts` 为统一 re-export barrel；子模块按域拆分：`types.ts`、`format.ts`、`auth.ts`、`relay.ts`、`admin.ts` |
| `web/src/endfield/pages/` | 主业务页面：`LandingPage`、`AuthPage`、`OverviewPage`、`KeysPage`、`PricingPage`、`PlaygroundPage`、`LogsPage`、`WalletProfilePage`、`DocsPage`、`QualityReportPage`、`AdminPage` |
| `web/src/endfield/pages/*.ts` / 辅助组件 | 与页面内聚的纯逻辑/配置/子弹窗：`pricingMeta.ts`、`overviewTelemetry.ts`、`quality-report-lib.ts`、`docsData.ts`、`TokenIssuedModal.tsx` |
| `web/src/endfield/pages/admin/` | 后台各管理 Tab：`AdminChannelsTab`、`AdminUsersTab`、`AdminPricingTab`、`AdminRedemptionsTab`、`AdminOptionsTab` 与纯状态/序列化助手 `channelFormState.ts` |
| `web/src/endfield/*.tsx` | 共享 UI 与通用弹层：`EndfieldModal`（所有弹窗统一基座，portal/Esc/z-index/响应式）、`EndfieldSelect`（主题化下拉框，禁止回退原生 `<select>`）、`ConfirmModal`、`ContactAdminCard`、`ContextMenu`、`TicketModal`、`AnnouncementsModal`、`NoticeModal`、`CCSwitchModal`、`TwoFASection`、`ProviderIcon`、`EndfieldBackdrop` |
| `web/src/endfield/i18n.ts` | Endfield 内置中英双语字典及后端 `SiteTexts` 动态文案覆盖入口 |
| `web/src/endfield/__tests__/`、`pages/__tests__/` | Endfield 单元与组件回归测试（Vitest + React Testing Library） |
| `web/src/i18n/locales/{en,zh,zh-TW,fr,ja,ru,vi}.json` | **7 语种扁平 JSON**：后端 `common.ApiErrorT` / `common.NewMessage` 返回的英文 key 需在此补全翻译 |
| `web/src/{routes,features,components,stores,hooks,lib}/` | 上游 `new-api` 保留目录（供组件/工具参考及 i18n/脚本兼容，当前未由 `main.tsx` 直接挂载） |

---

## 2. 依赖方向与高内聚低耦合约束

```mermaid
flowchart TD
  Main["main.go"] --> Router["router/"]
  Router --> Middleware["middleware/"]
  Router --> Controller["controller/"]
  Controller --> Service["service/"]
  Controller --> Relay["relay/"]
  Relay --> Service
  Relay --> RelayKit["relaykit/ (独立模块)"]
  Relay --> TokenKit["tokenkit/ (独立模块)"]
  Service --> PluginKit["pluginkit/ (独立模块)"]
  Service --> Model["model/"]
  Relay --> Model
  Model --> Setting["setting/"]
  Service --> Setting
  Controller --> Common["common/ + dto/ + types/ + constant/"]
  Service --> Common
  Model --> Common
  PluginKit --> RelayKit
```

**强制边界规则**：
1. **单向依赖，禁止回流**：`controller` 不被 `service`/`model` 反向导入；`common`/`constant`/`dto`/`types` 保持无业务依赖；`relaykit`/`tokenkit`/`pluginkit` 严禁依赖根模块。
2. **协议、计费、存储分离**：
   - 协议字段转换进 `relaykit/` 或 `relay/channel/<provider>/`，不在 `controller/` 手拼上游 payload。
   - 计费计算与扣费结算集中在 `service/` 计费文件与 `pkg/billingexpr/`，先读 `.agents/rules/billing.md`。
   - 数据查询、缓存失效与事务锁（`lockForUpdate(tx)`）集中在 `model/`，跨三库兼容。
3. **统一出口，避免分散耦合**：
   - JSON 编解码：根模块只用 `common.*`；`relaykit/` 只用 `kitutil.*`；`pluginkit/` 只用 `pluginkit/json.go`。
   - 密码校验：统一走 `common.ValidateNewAccountPassword` / `common.HashAccountPassword`，不在业务接口里另写长度或哈希逻辑。
   - 前端接口请求：页面只从 `web/src/endfield/api`（或其按域子模块）调用，不在组件内散落拼接 URL 或重写鉴权错误解析。
   - 前端弹窗与下拉框：统一复用 `EndfieldModal`、`EndfieldSelect`、`ConfirmModal`，避免重复实现遮罩、Esc、层级与滚动锁。
4. **拆分克制，拒绝碎片化与巨石文件**：
   - **避免巨石**：单个页面出现独立领域逻辑（如数据聚合、表单 DTO 序列化、独立子弹窗）时，抽离到同级 `.ts` / `.tsx`（参照 `pricingMeta.ts`、`overviewTelemetry.ts`、`channelFormState.ts`、`TokenIssuedModal.tsx`）。
   - **避免过度抽象**：只有单一调用点且不代表稳定业务概念的机械 helper 直接内联，不为“看起来短”强行拆出跨文件跳转。
   - **集中测试**：小改动优先扩展已有测试文件，不要按调用链每层新建一个重复测试文件。

---

## 3. 日常维护速查（改什么去哪改）

| 维护场景 | 首选修改位置 | 配套检查 |
| :--- | :--- | :--- |
| 新增 / 修改管理 API | `router/api-router.go` → `controller/<domain>.go` → `service/` → `model/` | 错误文案用英文 `common.ApiErrorT` 并同步 7 个 `web/src/i18n/locales/*.json` |
| 新增 / 调整上游渠道 | `relay/channel/<provider>/`、`constant/channel.go`、`relay/relay_adaptor.go` | 可选请求标量用指针 `*T` + `omitempty` 保留显式零值；确认是否加入 `streamSupportedChannels` |
| 认证 / 密码 / 邮件 / 会话 | `controller/{misc,auth_session,twofa,passkey,oauth,email_binding}.go`、`service/{auth_session,email_binding,twofa}.go`、`common/{account_password,verification,email}.go` | 严格遵循 OWASP ASVS（防枚举、单次过期令牌、重置轮换 `AuthVersion`、响应与日志不回显凭据） |
| 控制台 UI / 新页面 / 弹窗 | `web/src/endfield/`（`pages/`、`api/<domain>.ts`、复用 `EndfieldModal` / `EndfieldSelect`） | 确保窄屏与竖屏可用、`min-w-0` 防溢出、不引入浏览器原生 `<select>`、不绕过触屏降级逻辑 |
| 文案调整 | 动态运营文案优先在后台 `AdminOptionsTab` 的 `SITE_TEXTS` 配置（后端 `/api/status` 下发 `site_texts`）；静态文案改 `web/src/endfield/i18n.ts` 与 `web/src/i18n/locales/*.json` | 确认 `zh` / `en` 等对应一致 |
| 计费 / 价格 / 用量解析 | 先读 [.agents/rules/billing.md](./.agents/rules/billing.md)，再改 `service/` 计费文件、`relay/helper/price.go` 或 `model/pricing*.go` | 覆盖零值、倍率、失败退款与日志账目一致性 |
| 数据库字段 / 索引 / 迁移 | `model/` 对应模型与 `model/main.go` | 避免 `gorm:"default:true"`；迁移与锁必须同时兼容 SQLite / MySQL / PostgreSQL，改动需三库实测 |
| JS 任务 / 请求插件 | 先读 [pluginkit/v1.md](./pluginkit/v1.md)，再改 `plugins/tasks/<name>/` | `usageSchema` 数字字段描述遵循「计费主体 + 单价」规范；跑 `bun run lint:plugins` |
| 质量报告展示页 | 前端 `web/src/endfield/pages/QualityReportPage.tsx` + `quality-report-lib.ts`（运行时拉取 `/test-results/ymqa-report.json`，数据由服务器侧编排脚本 `ymqa.py` 基于 `ccfingerprint` + `Dubias` 生成，不打包进 Go 仓库） | 改数据结构时同步确认前后端契约与降级显示 |

---

## 4. 本地验证与发布流程

### 4.1 本地验证命令

- **后端（根模块）**：
  - `gofmt -w <modified files>`
  - `go vet ./<affected pkgs>`
  - `go test ./<affected pkgs> -count=1`
  - 若涉及 Windows 本地 Conda Go 环境，先激活对应环境的 `go_env.ps1` 以复用 `GOROOT` / `GOPATH` / `GOCACHE`。
- **独立子模块**（只要改动了其中任一目录或公开 API）：
  - `cd relaykit && GOWORK=off go build ./... && GOWORK=off go test ./...`
  - `cd tokenkit && GOWORK=off go build ./... && GOWORK=off go test ./...`
  - `cd pluginkit && GOWORK=off go build ./... && GOWORK=off go test ./...`
- **前端（`web/` 下使用 `bun`）**：
  - `bun run --silent typecheck`（关注 `src/endfield` 改动无类型错误）
  - `bun run test -- src/endfield`（或受影响测试文件）
  - `bun run lint` / `bun run build`（**嵌入二进制前必须先执行 `bun run build`**，确保 `web/dist` 为最新）
- **插件**：在 `web/` 下运行 `bun run lint:plugins`、`bun run format:plugins:check`。

### 4.2 构建与线上发布原则

1. 先通过本地验证并提交到 Git，再构建发布包（避免脏工作树产物上线）。
2. 先 `cd web && bun run build`，再执行静态 Linux amd64 交叉编译：
   `CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags "-s -w" -o <out> .`
3. 线上涉及数据库、配置或二进制变更前**先留备份**，再原子替换并重启服务（`relay-station`）。
   - **避免无谓重启**：仅涉及公告、模型简介、倍率、渠道等数据库配置变更时，**必须通过后台管理 API（使用仅存放在服务器受限环境文件中的最小权限 `ops-hot-reload` 个人访问令牌）热更新内存缓存**，严禁直接改库后 `systemctl restart relay-station`（进程优雅关机排水期间会关闭新连接入口，造成数十秒 `502`）；仅更换二进制或环境变量时才重启服务。
4. 发布后至少验证服务状态为 `active`，以及关键端点（`/api/status`、变更涉及的页面与 API）返回符合预期。
5. **严禁**把 API Key、SMTP 密码、Cookie、会话令牌或私有备份提交进仓库或直接输出到聊天记录。

### 4.3 运行日志与 7 天滚动保留（脱敏说明）

生产环境统一采用三层日志分离与 **7 天滚动保留**策略（本文档仅记录规范与读取方式，**不包含任何服务器地址、主机名、账号凭据或宿主机绝对路径**）：

| 日志层级 | 载体与格式 | 滚动 / 保留策略 | 常见读取方式（在运维会话内执行） |
| :--- | :--- | :--- | :--- |
| **应用运行日志** | `systemd-journald`（stdout/stderr，按服务名归集） | 按日切分，`MaxRetentionSec=7day`，容量上限 `512M` | `journalctl -u <service> --since "1 hour ago" --no-pager`；实时跟踪加 `-f`；按错误过滤加 `-p err` |
| **反向代理访问日志** | 独立 JSON 访问日志文件（与业务日志分离） | 原生平滑轮转：`50MB` 切分、最多保留 `14` 份、最长 `168h`（7 天） | `tail -n 100 <access-log-file>`；排查状态码或延迟可用 `jq 'select(.status >= 400)' <access-log-file>` |
| **业务明细日志** | 数据库 `logs` 表（与独立审计/财务记录同表分 `type`） | 每日定时任务批量清理超过 **7 天**的高频运行明细（`type` 不在 `1/3/6/7` 内）；**保留**充值（`1`）、管理操作审计（`3`）、退款（`6`）、登录安全审计（`7`）用于对账与溯源 | 优先通过管理员控制台「日志」页筛选导出；需查定时清理执行记录时使用 `journalctl -u <prune-service> -n 20 --no-pager` |

- **脱敏要求**：分享日志截图、工单或提交 Issue 前，务必脱敏用户邮箱、IP、Token/API Key、Cookie、`Authorization` 请求头及上游返回正文；禁止在代码、仓库文档或日志输出中记录明文凭据。
- **排障优先级**：接口 5xx / 启动异常先看应用运行日志 → 请求未到达应用或 TLS/延迟问题看反向代理访问日志 → 计费、模型与用户调用明细看控制台「日志」页（`logs` 表）。

---

## 5. 改动完成前自检清单

- [ ] 改动是否落在正确分层，没有跨层直连（例如 `controller` 拼 SQL、`model` 引 `service`、组件直调裸 axios）？
- [ ] 是否保持 `relaykit/`、`tokenkit/`、`pluginkit/` 零根模块依赖，且修改后单独执行过 `GOWORK=off go build ./...`？
- [ ] 新增代码是否高内聚（无巨石函数/文件，也无只有一次调用的机械 helper）？
- [ ] JSON 编解码、密码校验、数据库锁、前端弹窗/下拉框是否都复用了现有统一入口？
- [ ] 涉及数据库时是否兼容 SQLite / MySQL / PostgreSQL，并说明了实测范围或阻塞项？
- [ ] 涉及认证安全时是否符合 OWASP 要求并补充了失败/过期/重放回归测试？
- [ ] 新增用户可见错误 key 或文案是否已同步到对应 locale / `i18n.ts`？
- [ ] 是否在未破坏 `AGENTS.md` 受保护项目信息、且未在 `docs/` 或 `plugins/` 误增文档的前提下完成了全部验证？
