# Integer Cloud branding

English | [中文](README.zh.md)

The Web and desktop workspaces show the Integer Cloud name and logo in the sidebar and on the empty home screen. The sidebar toggle stays available when the sidebar is collapsed. The desktop shell controls the welcome screen, system app name, and installer. The Web build controls the browser tab title.

## Install

The bundle targets DeepSeek Harness `0.2.3-alpha.3`. Desktop sign-in and model settings use a build from this repository. Run `pnpm pack` in this directory to build `zhengshuyun-dsh-brand-0.1.0.tgz`.

In the Web or desktop workspace, open Plugins, select Add plugin, enter the archive's absolute path, and select Enable now. You can also install from the command line.

```sh
dsh plugin --profile web add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
dsh plugin --profile desktop add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
```

Before installing into the desktop profile, launch the application once and quit it completely. Use Manage dsh command in the application menu to register the bundled `dsh`. Open the workspace again after installation.

## Plugin protection

The Integer Cloud branch treats branding as a built-in component. The Plugins page hides its card and details, and the Host protects its enabled state. The bundle disables Session Log attachments to official DeepSeek model requests and removes the corresponding settings entry.

The bundle disables feedback-triggered log uploads and desktop product analytics. It removes the feedback dialog entry, the `/feedback` command, and the feedback action from the account menu.

## Run the macOS development app in IDEA

Run `dev:desktop` from the root `package.json` in IDEA with Node `24.22.3` or another version allowed by `engines.node`. This opens the Electron development app.

The welcome screen and Dock use the Integer Cloud images in `macos/`. The macOS development app loads the bundle from this directory, so a fresh development profile can open the welcome screen directly.

## Package the macOS desktop app

Build an unpacked application for local installation checks from the repository root.

```sh
DSH_DESKTOP_BRAND=zhengshuyun pnpm run package:desktop:mac:arm64:unsigned -- --dir
```

The app is at `apps/desktop/.desktop-build/targets/mac-arm64-zhengshuyun/unsigned-artifacts/mac-arm64/整数云.app` and bundles the account, wallet, and model integration. For signing, configure an Integer Cloud application ID and signing credentials, then run `package:desktop:mac:arm64` or `package:desktop:mac:x64` with the same environment variable. Distribute the Integer Cloud installer separately. Users update by downloading a new installer. The installed app stores Harness data in its own user data directory by default. Set `DSH_HOME` at launch to use an existing data directory.

Set `appDownloadUrl` in `identity.mjs` to the HTTPS download page before building to add Integer Cloud downloads to the application menu. Without a download page, the menu has no update item.

## Desktop sign-in

The welcome screen and Account and balance use Integer Cloud Logto. Account, wallet, and model requests go to `https://zhengshuyun.com`. Choose Set up later to enter the workspace, then add an Integer Cloud API key in Settings, Models. The installed app reports a startup error if the Integer Cloud sign-in service is unavailable.

Register `http://127.0.0.1/oauth/callback` without a port in the native Logto application. The system allocates a free port for each sign-in. The desktop app sends the same port-bearing redirect URI when requesting authorization and exchanging the code. Set `ZHENGSHUYUN_LOGTO_CLIENT_ID` in `dev:desktop` to use another public App ID during development.

After the browser grants `offline_access`, the plugin stores the refresh token in the local Harness credential store. The Host detects saved authorization on restart and refreshes it when Integer Cloud access is needed. The access token stays in Host memory. Sign in again if authorization expires.

Successful sign-in from the welcome screen brings the workspace to the front. The Open app button on the local callback page uses `zhengshuyun-harness://open` for the installed app. The development app uses `dsh://open`.

The sidebar account menu and Account and balance share the sign-in state. The expanded sidebar displays More or Signed in. The collapsed sidebar retains the icon. The menu opens Settings and Account and balance. Settings remains available if the account request fails, and Account and balance offers a retry. The settings page reads the account and wallet from `/api/v1/me/detail` and `/api/v1/me/wallet/detail`. If loading the balance fails, the page still shows the account. The Host returns only the data the page displays.

Models hides the upstream account and API cards. The connected Integer Cloud gateway appears as a read-only provider. Users can add other model providers.

On sign-in or session restore, the Host provisions a desktop key at `/api/v1/me/desktop-api-keys/provision` and stores it in the Harness credential store. Every ten minutes the Host reads `/v1/models` with the stored key, or retries provisioning if it failed earlier. The model picker updates when the catalog changes. The session's reasoning settings follow the Integer Cloud catalog. Each model uses and displays its highest supported effort by default, and explicit selections keep their settings. A failed listing leaves the last successful catalog available and records a Host log. Chat errors display the HTTP status and gateway message. If capability data is missing, the catalog can include `deepseek-flash`, which Harness already supports. An existing upstream DeepSeek Flash default switches to the Integer Cloud model of the same name when available. Integer Cloud handles inference and billing.

To use your own API key, open Settings, Models, Add model provider, then select Integer Cloud, the first item in the list. After entering the key, Get available models queries `https://zhengshuyun.com/v1/models` by default. If you select no model, the provider uses `deepseek-flash`. Models with declared reasoning efforts default to their highest effort on the default gateway. An explicit provider or session choice takes priority. The credential store keeps the manual key and the key provisioned at sign-in separately.

With approval to use a local Integer Cloud backend, set `ZHENGSHUYUN_API_ORIGIN=http://127.0.0.1:10022` in the IDEA `dev:desktop` configuration. Logto still uses the production authorization endpoint and audience.

Desktop inference and model list requests to the production Integer Cloud gateway send `User-Agent: zhengshuyun-harness/<desktop application version>`.
