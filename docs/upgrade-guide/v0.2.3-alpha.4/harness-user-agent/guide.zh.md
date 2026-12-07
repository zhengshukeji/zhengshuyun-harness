---
kind: upgrade-guide
description: "整数云桌面端的模型请求通过 User-Agent 标明安装版本。"
---

# Harness User-Agent 产品名

[English](guide.md) | 中文

## 变更

整数云桌面安装版在模型请求和直连模型目录的 `User-Agent` 中使用 `zhengshuyun-harness/<已安装版本>`。版本不可用时，产品标识为 `zhengshuyun-harness`。Gemini 请求还会带上 Google SDK 自己的标识。旧版可能带有内置 Harness 版本、仓库地址和 profile 后缀。

## 迁移

1. 更新网关规则和报表，使其在请求头带有 Google SDK 标识或缺少安装版本时，仍能匹配整数云的产品标识。
2. 发送一次模型请求，核对网关记录的 `User-Agent` 和应用显示的安装版本。
3. 如果本地插件通过监听 `llm-pi-ai/request-user-agent` 拒绝重定向，改用 `llm-pi-ai/reject-redirects`，对匹配的目标返回 `true`。
