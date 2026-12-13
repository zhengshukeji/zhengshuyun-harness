---
kind: upgrade-guide
description: "整数云 AI 图片 0.2.0 更换包名和插件标识，桌面端自动迁移旧版设置。"
---

# 整数云 AI 图片升级指南

[English](guide.md) | 中文

## 变更

整数云桌面端将图片工具的包名从 `@zhengshuyun/dsh-tool-image` 改为 `@zhengshuyun/dsh-image`，插件标识从 `tool-image` 改为 `dsh-image`。旧版内置插件和手动安装的旧版都自动切换到新版，原来关闭的仍然关闭。首次使用默认启用。

## 迁移

1. 升级后照常启动桌面端，无需先停用或卸载旧版。桌面端在加载插件前更新桌面配置的 `package.json` 和 `cordis.patch.yml`，移除旧包的依赖声明。迁移不需要联网。
2. 如需核对，可在「设置 → 插件管理」中查看「整数云 AI 图片」。列表中只应有一个新版条目。已有新版开关设置时，以新版设置为准。
