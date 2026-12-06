---
kind: upgrade-guide
description: "整数云桌面版升级后会在新的默认数据目录中创建全新的 profile。"
---

# 整数云桌面版数据目录

[English](guide.md) | 中文

## 变更

整数云安装版的默认数据目录从 `~/.zhengshuyun-agent` 改为 `~/.zhengshuyun-harness`。升级后的应用使用全新的 profile 启动。之前的配置、凭据和聊天记录留在原目录。

## 迁移

1. 在未设置 `DSH_HOME` 的情况下打开升级后的应用，确认 `~/.zhengshuyun-harness/profiles/desktop` 已创建。
2. 重新登录整数云，在新 profile 中设置工作区偏好。
