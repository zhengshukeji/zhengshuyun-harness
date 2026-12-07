---
kind: upgrade-guide
description: "Integer Cloud desktop model requests identify the installed application version in User-Agent."
---

# Harness User-Agent product name

English | [中文](guide.zh.md)

## Change

Installed Integer Cloud desktop builds identify model requests and direct model listings with `zhengshuyun-harness/<installed app version>` in the `User-Agent`. If the version is unavailable, the product token is `zhengshuyun-harness`. Gemini requests also include the Google SDK's own identifier. Earlier builds could include the embedded Harness version, repository URL, and profile suffix.

## Migration

1. Update gateway rules and reports to match the Integer Cloud token in the header, including when the Google SDK identifier is present or the installed app version is unavailable.
2. Send a model request and check the gateway's recorded `User-Agent` against the version shown by the installed app.
3. If a local plugin listened for `llm-pi-ai/request-user-agent` to reject redirects, use `llm-pi-ai/reject-redirects` and return `true` for matching destinations.
