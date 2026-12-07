---
kind: upgrade-guide
description: "Model requests using the shared Harness User-Agent identify the product as zhengshuyun-harness."
---

# Harness User-Agent product name

English | [中文](guide.zh.md)

## Change

The shared model request `User-Agent` starts with `zhengshuyun-harness/<Harness package version>` and keeps the repository URL and profile suffix. This applies to third-party model providers too. Integer Cloud desktop model requests and direct model listings use the same header and take their version from the Harness package.

## Migration

1. Update gateway rules and reports that match the product token to accept `zhengshuyun-harness`. If releases coexist, continue accepting `deepseek-harness` and the older Integer Cloud token that uses the desktop version.
2. Send a model request and check the gateway's recorded `User-Agent`. Confirm the product token, Harness package version, and any profile suffix.
3. If a local plugin listened for `llm-pi-ai/request-user-agent` to reject redirects, use `llm-pi-ai/reject-redirects` and return `true` for matching destinations. The shared header supplies the product identifier.
