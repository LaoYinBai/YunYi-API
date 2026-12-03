<div align="center">

<img src="/web/public/logo.png" alt="云驿 · YunYi API" width="96" height="96" />

# 云驿 · YunYi API

**统一多模型 AI API 网关与中转控制台**

</div>

---

## 项目简介

**云驿 · YunYi API** 是一个面向个人开发者、团队与企业私有部署的统一大模型接口分发与管理平台。支持将多个上游大模型渠道聚合为标准协议端点对外提供服务，并提供基于工业科幻（Endfield）风格的独立管理控制台。

### 核心能力

- **统一协议适配与上游聚合**：兼容 OpenAI（Chat / Responses / Embeddings / Images / Audio）、Anthropic Claude、Google Gemini、Azure OpenAI、AWS Bedrock、Vertex AI、DeepSeek、Qwen、Sub2API、上游通用中转站等数十种渠道。
- **精细化计费与省钱对比分析**：支持分组倍率、模型倍率、Cache 读写倍率与按次计费，并在总览及请求日志中直观呈现「实付费用 vs 官方原价」对比统计。
- **API 密钥矩阵与 CC Switch 一键导入**：签发密钥后支持弹窗快捷复制请求地址与密钥，并支持生成 `ccswitch://` 深链实现 Claude Code / Codex / Gemini 一键导入与用量同步。
- **在线调试、模型广场与运营工具**：内置多协议在线测试台、模型价格广场、令牌活动热力图（小时 / 天 / 周）、兑换码、推广返利、在线充值及站长微信福利引流配置。
- **高可用调度与安全认证**：支持渠道权重与优先级重试、速率限制、审计日志、2FA / Passkey 登录认证以及 Redis 分布式会话同步。

---

## 快速开始

### 1. Docker Compose 部署

```bash
git clone https://github.com/LaoYinBai/YunYi-API.git
cd YunYi-API
# 请在启动前修改 docker-compose.yml 中的数据库与 Redis 默认密码，以及 SESSION_SECRET
docker compose up -d --build
```

启动后访问 `http://localhost:3000`。

### 2. 本地源码编译运行

前置依赖：Go 1.26+、Bun 1.4+。

```bash
# 1. 构建前端控制台
cd web
bun install --frozen-lockfile
bun run build
cd ..

# 2. 编译后端可执行文件（嵌入 web/dist）
go build -ldflags "-s -w" -o yunyi-api .

# 3. 启动服务
./yunyi-api --port 3000 --log-dir ./logs
```

Windows PowerShell：

```powershell
cd web
bun install --frozen-lockfile
bun run build
cd ..
go build -ldflags "-s -w" -o yunyi-api.exe .
.\yunyi-api.exe
```

### 3. 前端开发模式

```bash
# 终端 1：启动后端服务（默认监听 :3000）
go run .

# 终端 2：启动前端 Rsbuild 热更新服务（代理至 :3000）
cd web
bun run dev
```

---

## 常用环境变量

更多可配置项请参考 [.env.example](./.env.example)。

| 变量名 | 说明 | 示例 / 默认值 |
| --- | --- | --- |
| `PORT` | HTTP 服务监听端口 | `3000` |
| `SQL_DSN` | 主数据库连接串（不配置则使用本地 SQLite） | `postgresql://user:pass@host:5432/yunyi-api` |
| `LOG_SQL_DSN` | 独立日志库连接串（支持 PostgreSQL / MySQL / ClickHouse） | 留空复用主库 |
| `REDIS_CONN_STRING` | Redis 连接串（多节点部署建议配置） | `redis://:pass@127.0.0.1:6379` |
| `SESSION_SECRET` | 会话签名密钥（生产环境务必设为随机强密钥） | 随机字符串 |
| `DEFAULT_LANGUAGE` | 默认日志与通知语言 | `en` / `zh-CN` / `zh-TW` |

---

## 开源协议与致谢

本项目基于 [GNU Affero General Public License v3.0 (AGPL-3.0)](./LICENSE) 开源发布，并在 [NOTICE](./NOTICE) 与 [THIRD-PARTY-LICENSES.md](./THIRD-PARTY-LICENSES.md) 中保留了完整的上游及第三方组件版权声明。
