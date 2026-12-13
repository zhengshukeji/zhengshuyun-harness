---
kind: upgrade-guide
description: "Integer Cloud AI Image 0.2.0 changes the package name and plugin ID, and the desktop app migrates existing settings automatically."
---

# Integer Cloud AI Image plugin upgrade

English | [中文](guide.zh.md)

## Change

Integer Cloud Desktop changes the image package name from `@zhengshuyun/dsh-tool-image` to `@zhengshuyun/dsh-image` and the plugin ID from `tool-image` to `dsh-image`. The app automatically switches both bundled and manually installed copies to the new version. Disabled copies stay disabled. The tool is enabled by default on first use.

## Migration

1. Start the desktop app as usual after upgrading. You can leave the old plugin installed and keep its current settings. Before loading plugins, the app updates the desktop profile’s `package.json` and `cordis.patch.yml` and removes the old dependency declaration. Migration works offline.
2. To check the result, open Settings → Plugin Management and look for “整数云 AI 图片”. Only one entry for the new version should appear. If the new version already has an enablement setting, it takes precedence.
