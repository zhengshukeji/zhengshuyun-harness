---
kind: upgrade-guide
description: "整数云图片工具 0.2.0 更换了包名和插件标识，不继承旧版开关状态。"
---

# 整数云图片工具升级

[English](guide.md) | 中文

## 变更

包名从 `@zhengshuyun/dsh-tool-image` 改为 `@zhengshuyun/dsh-image`，插件标识从 `tool-image` 改为 `dsh-image`。即使之前停用了旧版，整数云桌面端首次内置新版时也会默认启用。

## 迁移

1. 升级前，打开「设置 → 插件管理」。请停用旧版内置插件，手动安装的旧版请先卸载。
2. 如果自行维护桌面配置，请将 `package.json` 的 `dsh.profile.bundles` 中引用的旧包名改为新包名，并将 `cordis.patch.yml` 中引用的旧插件标识改为新标识。
3. 升级后，确认「插件管理」中只有一个「整数云图片工具」。如果想继续停用，请关闭新版插件。
