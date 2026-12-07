---
kind: upgrade-guide
description: "Integer Cloud Desktop uses account sign-in for its built-in model provider."
---

# Integer Cloud account models

English | [中文](guide.zh.md)

## Change

Integer Cloud Desktop removes the built-in API key option from Add model provider and ignores saved `zhengshuyun-manual` profiles. The app leaves the saved configuration and API key on disk.

## Migration

1. Sign in to Integer Cloud from the sidebar account menu. Confirm that Integer Cloud appears in the model picker.
2. If an existing chat still selects the retired provider, select a model from the signed-in Integer Cloud group.
