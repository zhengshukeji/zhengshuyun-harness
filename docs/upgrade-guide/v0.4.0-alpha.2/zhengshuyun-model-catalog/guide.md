---
kind: upgrade-guide
description: "The Integer Cloud desktop app requires explicit model endpoints and sends named reasoning levels on Anthropic and Gemini routes."
---

# Update the Integer Cloud model catalog

English | [中文](guide.zh.md)

## Change

The desktop app previously assumed Chat Completions when endpoints were missing. The picker now requires explicit endpoints. It accepts models with unspecified tool support and hides those that explicitly lack it. Anthropic and Gemini routes send named reasoning levels instead of converting some levels into token budgets.

## Migration

1. In the Integer Cloud catalog, check that each desktop model’s `/v1/models` entry lists its routes in `supported_endpoints`. Set `capabilities.supportsToolCall` to `false` only for models known to lack tool support. If you specify `capabilities.inputModalities`, include `text`.
2. List the levels the routes accept in `capabilities.reasoningEfforts`. If a route only accepts token budgets, omit named levels or use a route that accepts them.
3. Choose **Retry connection** in the desktop account settings. Confirm the model appears under its protocols and the reasoning picker offers the configured levels.
