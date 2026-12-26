---
kind: upgrade-guide
description: "Integer Cloud uses the standard sidebar and model settings slots and sends users of unofficial builds to the download page."
---

# Migrate Integer Cloud desktop extensions

English | [中文](guide.zh.md)

## Change

Toolbox now opens a dedicated page after Automation tasks in the default sidebar. Account-managed providers appear below Add model provider. The sidebar no longer declares `sidebar.panellist.shortcuts`, and `ui-settings-models` no longer accepts `providerCards`.

Checking for updates in an unsigned build or a Mac build that skipped notarization opens the [download page](https://zhengshuyun.com/harness). Official releases still update in the app through the stable channel.

## Migration

The bundled plugin already uses the new locations. If you maintain a custom plugin or profile, check these entries before restarting the app.

1. Register a dedicated page in `main` and its icon in `sidebar.panellist`. Use the same value for the page’s `key` and the icon’s `id`. Use `sidebar.footer.action` for actions that belong at the bottom of the sidebar.
2. Remove `config.providerCards` from the `ui-settings-models` patch. Disable unused providers in the profile. Use `settings.models.footer` to append a read-only list for providers your plugin manages. The slot cannot hide or lock cards owned by other plugins.
3. Replace calls to `updates.brand`, `/api/zhengshuyun/desktop-update` and `/api/zhengshuyun/desktop-update-download` with `window.dshDesktop.updates.open()` in the desktop client. The desktop app chooses the update method. Packaged builds expose `window.dshDesktop.updates.channels` for reading the current channel but reject channel changes and nightly unlock requests.

After restarting, open Toolbox with the sidebar collapsed, then check that your own providers remain editable under Settings → Models.
