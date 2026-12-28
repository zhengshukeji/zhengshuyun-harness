---
kind: upgrade-guide
description: "Integer Cloud for macOS uses new Computer Use app identifiers, so users must grant Accessibility and Screen Recording again."
---

# Computer Use permissions in Integer Cloud for macOS

English | [中文](guide.zh.md)

## Change

The installed app now requests permissions for `整数云电脑控制` (`com.zhengshuyun.harness.computer-use`). The development app uses `整数云电脑控制（开发版）` (`com.zhengshuyun.harness.computer-use.dev`). Permissions granted to `DSH Computer Use` or `DSH Computer Use Dev` do not carry over.

## Migration

1. After upgrading, open **Plugins → Computer use** in Integer Cloud. For a source checkout, rebuild with `pnpm run dev:desktop` first.
2. Follow the guide to allow **Accessibility** and **Screen Recording** in **System Settings → Privacy & Security** for the app shown in the guide.
3. Return to the plugin and confirm that both permissions show **Allowed**. Leave the old entries in place if you still use an app that relies on them.
