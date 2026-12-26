---
name: yunyi-announcement
description: >-
  Standard announcement template and publishing workflow for YunYi API (云驿 API).
  Use whenever drafting, polishing, or publishing any announcement — 公告, 群公告,
  站内公告, 模型上架通知, 更新公告, 调价通知, 维护通知, or 朋友圈宣发. Ensures
  consistent structure, fixed closing line, fixed team sign-off and date, live
  pricing verification, and safe zero-restart publishing.
---

# YunYi API 固定公告模板与发布规范

Canonical read paths (keep in sync across updates):
- 站内直读 URL：`https://yunyi.silvite.cn/ops/announcement-template.md`
- 服务器本地路径：`/etc/relay-station/announcement-template.md`
- 仓库路径：`.agents/skills/yunyi-announcement/SKILL.md`

---

## 1. 微信群公告固定模板

内容部分按每次主题自由替换，**标题栏格式、结尾引导句、落款与日期固定不变**：

```text
【云驿 API <公告类型>｜YYYY-MM-DD】

各位好，<一句话说明本次核心事项（如模型上架 / 功能更新 / 调价 / 维护等）>。

<正文标题，如：本次更新内容如下 / 本次上线模型及站内折算单价>：

1. <条目一标题>
· <要点 1>
· <要点 2>
· <要点 3>

2. <条目二标题>
· <要点 1>
· <要点 2>

（注：<可选补充说明，如结算汇率、兼容分组、推荐接入客户端、生效时间等>）

站点地址：https://yunyi.silvite.cn
如遇调用问题欢迎随时在群内反馈或提交站内工单。

YUNYI API 团队
YYYY年MM月DD日
```

---

## 2. 站内公告固定模板（严格 `<= 500` 字）

```markdown
**<公告标题>**

各位好，<一句话说明本次核心事项>。

1. **<条目一>**：<精简要点 / 站内折算单价>
2. **<条目二>**：<精简要点 / 站内折算单价>

<可选补充说明一句话>

如遇调用问题欢迎随时在群内反馈或提交站内工单。

YUNYI API 团队
YYYY年MM月DD日
```

---

## 3. 硬性规范与发布检查清单

1. **先核对实时价格与分组**：凡涉及模型 ID、分组名、倍率或单价，发布前必须先请求 `https://yunyi.silvite.cn/api/pricing` 核对实时折算价，禁止凭记忆填写。
2. **语气克制、正式**：不夸大、不刷屏、不使用夸张营销词或表情包堆砌。
3. **保密红线**：严禁出现任何上游供应商名称、中转源站域名、原始 API Key 或未确认的内部采购价。
4. **固定结尾与落款（必带）**：
   - 结尾句：`如遇调用问题欢迎随时在群内反馈或提交站内工单。`
   - 落款：`YUNYI API 团队` + 当天日期 `YYYY年MM月DD日`
5. **站内发布方式（零重启热更）**：
   - 严格校验 `len(content) <= 500`（否则后端 `PUT /api/option/` 会校验失败）。
   - 通过管理员 HTTP API 读取当前 `console_setting.announcements` JSON 数组，在开头插入新公告（`id = max(id) + 1`，`type` 取 `success` / `ongoing` / `warning` / `default`，`publishDate` 用 ISO-8601 `+08:00`），`PUT /api/option/` 热更新。
   - 发布后请求 `https://yunyi.silvite.cn/api/status` 确认 `announcements[0].id` 已置顶生效。
