---
kind: upgrade-guide
description: "Integer Cloud Image 0.2.0 uses a new package name and plugin ID and does not import the old enablement setting."
---

# Integer Cloud Image plugin upgrade

English | [中文](guide.zh.md)

## Change

The package name changes from `@zhengshuyun/dsh-tool-image` to `@zhengshuyun/dsh-image`. The plugin ID changes from `tool-image` to `dsh-image`. Integer Cloud Desktop enables the new bundled plugin on first use, even if you disabled the previous version.

## Migration

1. Before upgrading, open Settings → Plugin Management. Disable the old bundled plugin or uninstall the old plugin if you installed it manually.
2. If you maintain a custom desktop profile, replace the old package name in `package.json` under `dsh.profile.bundles` and the old plugin ID in `cordis.patch.yml` wherever you refer to the image plugin.
3. After upgrading, check that Plugin Management lists only one copy of the image plugin. Turn it off if you want to keep it disabled.
