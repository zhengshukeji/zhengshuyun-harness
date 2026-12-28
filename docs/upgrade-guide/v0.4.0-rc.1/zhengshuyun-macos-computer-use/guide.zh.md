---
kind: upgrade-guide
description: "整数云 macOS 版更换了电脑控制辅助应用的标识，需要重新授予辅助功能和屏幕录制权限。"
---

# 整数云 macOS 版的电脑控制权限

[English](guide.md) | 中文

## 变更

安装版使用「整数云电脑控制」（`com.zhengshuyun.harness.computer-use`）申请权限，开发版使用「整数云电脑控制（开发版）」（`com.zhengshuyun.harness.computer-use.dev`）。原来授予 `DSH Computer Use` 或 `DSH Computer Use Dev` 的权限无法沿用。

## 迁移

1. 升级后，在整数云中打开「插件 → 自动电脑操作」。使用源码开发版时，先运行 `pnpm run dev:desktop` 重新构建。
2. 按照引导，在「系统设置 → 隐私与安全性」中，为引导中显示的应用开启「辅助功能」和「屏幕录制」权限。
3. 回到插件页面，确认两项权限都显示「已允许」。如果还有其他应用使用旧授权，请保留旧条目。
