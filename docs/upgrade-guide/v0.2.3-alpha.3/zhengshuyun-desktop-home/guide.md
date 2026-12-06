---
kind: upgrade-guide
description: "Integer Cloud Desktop starts with a fresh profile in its new default data directory after upgrading."
---

# Integer Cloud Desktop data directory

English | [中文](guide.zh.md)

## Change

The Integer Cloud installer uses `~/.zhengshuyun-harness` in place of `~/.zhengshuyun-agent` as its default data directory. The upgraded app starts with a fresh profile. Configuration, credentials, and chat history in the previous directory stay there.

## Migration

1. Open the upgraded app with `DSH_HOME` unset. Check that `~/.zhengshuyun-harness/profiles/desktop` exists.
2. Sign in to Integer Cloud again and set your workspace preferences in the new profile.
