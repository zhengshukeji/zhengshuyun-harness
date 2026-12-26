---
kind: upgrade-guide
description: "Integer Cloud removes two custom extension points and limits in-app updates to release builds."
---

# Migrate Integer Cloud desktop extensions

English | [中文](guide.zh.md)

## Change

Toolbox follows Automation tasks in the default sidebar and opens in the system browser. Account-managed providers appear below Add model provider. The sidebar no longer declares `sidebar.panellist.shortcuts`, and `ui-settings-models` no longer accepts `providerCards`.

Only release builds with a stable feed offer in-app updates. Development builds and packages without a feed hide update commands.

## Migration

The bundled plugin already uses the new locations. If you maintain a custom plugin or profile, check these entries before restarting the app.

1. Register a dedicated page in `main` and its icon in `sidebar.panellist`. Use the same value for the page’s `key` and the icon’s `id`. Use `sidebar.footer.action` for actions that belong at the bottom of the sidebar.
2. Remove `config.providerCards` from the `ui-settings-models` patch. Disable unused providers in the profile. Use `settings.models.footer` to append a read-only list for providers your plugin manages. The slot cannot hide or lock cards owned by other plugins.
3. Replace calls to `updates.brand`, `/api/zhengshuyun/desktop-update` and `/api/zhengshuyun/desktop-update-download` with `window.dshDesktop.updates.open()` in the desktop client. Without a feed, this call returns without opening a dialog or browser. Packaged builds expose `window.dshDesktop.updates.channels` for reading the current channel but reject channel changes and nightly unlock requests.

After restarting, open Toolbox with the sidebar collapsed, then check that your own providers remain editable under Settings → Models.
