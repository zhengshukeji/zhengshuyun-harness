---
kind: upgrade-guide
description: "整数云桌面端停止发布旧版更新清单，1.3.2 及更早版本需要手动安装一次签名版。"
---

# 整数云桌面端切换到签名更新

[English](guide.md) | 中文

## 变更

整数云桌面端 1.3.2 及更早版本使用的 `version.json` 不再更新。旧客户端可能显示已是最新版。签名版使用 `stable.yml`（Windows）和 `stable-mac.yml`（macOS）。

## 迁移

1. 首个签名版发布后，从[整数云官网](https://zhengshuyun.com/harness)下载适合这台电脑的安装包。Mac 需区分 Apple 芯片和 Intel 芯片。
2. 等待任务结束并退出整数云。Windows 运行下载的 EXE。Mac 打开 DMG，将整数云拖入「应用程序」并替换旧版。保留原来的 `DSH_HOME` 设置和数据目录。
3. 重新打开整数云，在「设置 → 通用设置 → 版本与更新」确认版本已高于 1.3.2。检查已有会话并运行「检查更新」，确认可以连接到新通道。
