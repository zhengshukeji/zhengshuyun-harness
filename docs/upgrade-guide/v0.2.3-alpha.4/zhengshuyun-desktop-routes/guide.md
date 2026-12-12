---
kind: upgrade-guide
description: "Integer Cloud Desktop disables the built-in DeepSeek routes and official web services."
---

# Model and web services in Integer Cloud Desktop

English | [中文](guide.zh.md)

## Change

Integer Cloud Desktop previously hid the DeepSeek cards but could still use a saved official key. It now disables the built-in `deepseek-official` and `deepseek-account` routes, `web-search-deepseek`, and `web-deepseek-api`. Web settings and the HTTP fetch provider remain available. The bundled `dsh` command uses the desktop data directory by default.

## Migration

1. Open **Settings → Account** and sign in or select an API key. For a direct connection, add your own provider under **Models**. If an existing custom provider uses a reserved ID, rename its entry under `llm-pi-ai.config.providers` in the desktop profile’s `cordis.patch.yml`. The IDs `deepseek-official`, `deepseek-account`, `zhengshuyun-manual`, `zhengshuyun`, `zhengshuyun-responses`, `zhengshuyun-messages`, and `zhengshuyun-gemini` are reserved.
2. Check the provider and model in a new conversation. The app keeps the same model ID where possible. Select a replacement if the ID is unavailable. In existing conversations, switch away from disabled routes manually.
3. Configure another search provider if you need web search. Without one, you can still fetch a known URL over HTTP.
4. The bundled command defaults to `~/.zhengshuyun-harness`. Set `DSH_HOME` to your previous directory to keep using a different profile. Existing files stay in place.
