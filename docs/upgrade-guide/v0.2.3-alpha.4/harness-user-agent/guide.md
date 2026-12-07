---
kind: upgrade-guide
description: "Integer Cloud desktop model requests use the upstream Harness User-Agent."
---

# Harness User-Agent product name

English | [中文](guide.zh.md)

## Change

Integer Cloud desktop model requests and direct model listings send the upstream Harness `User-Agent`. It starts with `deepseek-harness/<Harness package version>` and includes the upstream repository URL and the `dsh-profile/desktop` suffix. Earlier Integer Cloud desktop builds can send `zhengshuyun-harness`.

## Migration

1. Update gateway rules and reports that match the product token to accept `deepseek-harness`. Continue accepting `zhengshuyun-harness` while older desktop builds are in use.
2. Send a model request and check the gateway's recorded `User-Agent`. Confirm the product token, Harness package version, and any profile suffix.
3. If a local plugin listened for `llm-pi-ai/request-user-agent` to reject redirects, use `llm-pi-ai/reject-redirects` and return `true` for matching destinations. The shared header supplies the product identifier.
