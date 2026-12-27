---
kind: upgrade-guide
description: "整数云桌面端要求明确声明接入端点，Anthropic 和 Gemini 协议按档位发送推理强度。"
---

# 更新整数云模型目录

[English](guide.md) | 中文

## 变更

旧版桌面端在缺少端点时默认使用 Chat Completions。新版只显示声明了接入端点的模型。所有模型都可以留空工具调用能力，明确不支持工具调用的模型会隐藏。Anthropic 和 Gemini 协议直接发送推理档位，旧版会将部分档位换算成 Token 预算。

## 迁移

1. 在整数云模型目录中核对桌面端模型的 `/v1/models` 返回值。`supported_endpoints` 应列出实际接入端点。仅在确认模型不支持工具调用时，将 `capabilities.supportsToolCall` 设为 `false`。若填写 `capabilities.inputModalities`，应包含 `text`。
2. 在 `capabilities.reasoningEfforts` 填写接入端点接受的档位。若端点只接受 Token 预算，请留空推理档位或改用支持档位的端点。
3. 在桌面端账号设置中点「重试连接」，确认各协议分组显示对应模型，推理菜单与配置一致。
