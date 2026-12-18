---
kind: upgrade-guide
description: "Integer Cloud desktop stops publishing the old update manifest, so users on 1.3.2 or earlier must install a signed release manually once."
---

# Move Integer Cloud desktop to signed updates

English | [中文](guide.zh.md)

## Change

Integer Cloud desktop versions through 1.3.2 read `version.json`, which no longer receives releases. These apps may report that they are current. Signed releases use `stable.yml` on Windows and `stable-mac.yml` on macOS.

## Migration

1. Once the first signed release ships, download the installer for your computer from the [Integer Cloud website](https://zhengshuyun.com/harness). On Mac, choose Apple silicon or Intel.
2. Let running tasks finish and quit Integer Cloud. On Windows, run the downloaded EXE. On Mac, open the DMG and drag the app to Applications to replace the old copy. Keep the same `DSH_HOME` setting and data directory.
3. Reopen the app and confirm that **Settings → General → Version and updates** shows a version newer than 1.3.2. Check your existing sessions and use **Check for updates** to verify that the new channel responds.
