---
kind: upgrade-guide
description: "使用公共 Harness User-Agent 的模型请求以 zhengshuyun-harness 作为产品名。"
---

# Harness User-Agent 产品名

[English](guide.md) | 中文

## 变更

公共模型请求的 `User-Agent` 以 `zhengshuyun-harness/<Harness 包版本>` 开头，保留仓库地址和 profile 后缀。第三方模型供应商也使用这一标识。整数云桌面端的模型请求和直连模型目录使用同一个请求头，版本取自 Harness 包。

## 迁移

1. 更新按产品标识匹配的网关规则和报表，使其识别 `zhengshuyun-harness`。多个版本并行使用时，继续识别 `deepseek-harness` 和旧版携带桌面应用版本的整数云标识。
2. 发送一次模型请求，检查网关记录的 `User-Agent`，核对产品标识、Harness 包版本和已有的 profile 后缀。
3. 如果本地插件通过监听 `llm-pi-ai/request-user-agent` 拒绝重定向，改用 `llm-pi-ai/reject-redirects`，对匹配的目标返回 `true`。产品标识由公共请求头提供。
