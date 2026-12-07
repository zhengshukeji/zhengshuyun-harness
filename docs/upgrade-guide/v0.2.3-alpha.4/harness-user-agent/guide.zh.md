---
kind: upgrade-guide
description: "整数云桌面端的模型请求使用上游 Harness 的 User-Agent。"
---

# Harness User-Agent 产品名

[English](guide.md) | 中文

## 变更

整数云桌面端的模型请求和直连模型目录使用上游 Harness 的 `User-Agent`，以 `deepseek-harness/<Harness 包版本>` 开头，带上游仓库地址和 `dsh-profile/desktop` 后缀。旧版整数云桌面端可能发送 `zhengshuyun-harness`。

## 迁移

1. 更新按产品标识匹配的网关规则和报表，使其识别 `deepseek-harness`。旧版桌面端仍在使用时，继续识别 `zhengshuyun-harness`。
2. 发送一次模型请求，检查网关记录的 `User-Agent`，核对产品标识、Harness 包版本和已有的 profile 后缀。
3. 如果本地插件通过监听 `llm-pi-ai/request-user-agent` 拒绝重定向，改用 `llm-pi-ai/reject-redirects`，对匹配的目标返回 `true`。产品标识由公共请求头提供。
