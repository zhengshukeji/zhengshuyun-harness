# Integer Cloud branding

English | [中文](README.zh.md)

The Web and desktop workspaces show the Integer Cloud logo and HARNESS badge in the sidebar. The sidebar toggle stays available when the sidebar is collapsed. The empty home screen asks “What would you like to accomplish today?” The input prompts you to describe a task, use `/` for commands, or use `@` to reference files or sessions. The desktop shell controls the welcome screen, system app name, and installer. The standalone Web build controls its tab title. When you connect to the desktop app over the LAN, browser tabs and home screen shortcuts use the 整数云 name and icon. Opening a named session changes the tab title to “Session title — 整数云”.

Desktop builds use 整数云 in built-in plugin messages, Computer Use prompts, and connector authorization pages. New OAuth registrations use the same display name. Commands such as `dsh web`, package names, and DSH runtime versions in plugin compatibility messages keep their original names.

On macOS, the installed app requests Accessibility and Screen Recording for `整数云电脑控制`. The development app uses `整数云电脑控制（开发版）`. Both use the Integer Cloud Dock icon. [Grant permissions again after upgrading](../../docs/upgrade-guide/v0.4.0-rc.1/zhengshuyun-macos-computer-use/guide.md).

On Windows, the About dialog, the background notice shown when you first close the window, the system tray menu, and the extraction failure and uninstall reports all use the packaged app name. When Office preview is unavailable, the message uses the product title set during the client build.

New conversations default to Agent Mode (`ptc`) with agent teamwork enabled. **Show coding view** does not affect the default mode. Enable Chat and Legacy modes in **Settings → Session modes → Advanced settings**. See the [session mode upgrade guide](../../docs/upgrade-guide/v0.4.1-alpha.1/session-modes/guide.md) for existing conversations and custom defaults.

In Chinese, the sidebar and **More** menu use **自动化** for the **自动化任务** page. [Toolbox](https://zhengshuyun.com/tools) follows **Automation tasks** in the default sidebar. If you unpin it, use **More** to open or pin it again. Desktop opens the toolbox in the default browser. Web opens it in a new tab.

On desktop, **Remote connection** appears below **Toolbox** by default. Select it to open **Settings → Remote connection**. A green dot appears beside the shortcut while **LAN access** is on. If you unpin the shortcut, use **More** to open or pin it again.

To connect another device, select a local address if several are available and turn on **LAN access**. Only devices on the same private IPv4 subnet can connect. Use a trusted network only. HTTP is unencrypted and signed-in browsers have full owner access. Open the plain address and approve the matching code on the desktop, or scan a single-use QR code valid for two minutes. After sign-in, the browser opens the workspace without the preview notice. Turning access off disconnects browsers and cancels pending invitations. If the status is unknown, the desktop app checks again automatically. You can also select **Turn off access**. To revoke a login, sign the device out in device management. Access starts off each time the desktop Host starts.

## Install

The branding bundle ships with Integer Cloud desktop updates. Its manifest sets no DeepSeek Harness version limit. Desktop sign-in and model settings require a build from this repository. Run `pnpm pack` in this directory to build `zhengshuyun-dsh-brand-0.1.0.tgz`.

The [client.js](client.js) entry registers features. [client/](client/) contains the components, styles, and translations. After installing the repository dependencies, run `pnpm run build` in this directory to generate `lib/client.js` on its own. Desktop development startup, desktop packaging, and `pnpm pack` build this file automatically.

In the Web or desktop workspace, open Plugins in the sidebar, select Add plugin, enter the archive's absolute path, and select Enable now. You can also install from the command line.

```sh
dsh plugin --profile web add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
dsh plugin --profile desktop add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
```

Before installing into the desktop profile, launch the application once and quit it completely. Use Manage dsh command in the application menu to register the bundled `dsh`. Open the workspace again after installation. The bundled command uses `.zhengshuyun-harness` under your home directory unless you set `DSH_HOME`.

## Plugin protection

**Plugins** stays pinned in the left sidebar. Use **More** to open other unpinned panels or pin them again.

The desktop app enables **Office read-only preview**, **Session auto-resume**, **Connectors**, **Session search**, **Voice input**, and **Timeline** when you create a profile or first upgrade an existing one. This includes plugins you disabled before the upgrade. If you then disable a plugin in **Plugins**, it stays off across restarts and future upgrades.

To use [Voice input](../../packages/experimental/voice-input-bundle/README.md), click the microphone in the composer to set up dictation or record. Review the transcript in the composer before sending it. The default **Auto** mode prefers cloud recognition when a DeepSeek account or API key is available. DeepSeek receives the recording. Otherwise, supported devices prompt you to download the local SenseVoice model. Choose a provider or disable the plugin in **Plugins → Voice input**.

With [Session search](../../packages/experimental/session-search/README.md) enabled, the assistant can search and read earlier sessions with the same working directory. When it uses these tools, the current model provider receives the retrieved content, which can include messages, reasoning, and tool activity. The built-in Chat preset excludes these tools. Disable or re-enable the plugin under **Plugins → Experimental → Session search**. You can still search in the sidebar when the plugin is disabled.

With [Session auto-resume](../../packages/experimental/session-auto-resume/README.md) enabled, the app automatically starts a new turn for each interrupted session on restart. If the app closed soon after starting or resuming a session, it asks which sessions to continue. Tasks you stopped stay stopped. You can disable this in **Plugins → Session auto-resume**.

With **Connectors** enabled, you still need to add or authorize the services you want to use.

The first time each profile loads this version of the branding plugin, it enables **Custom plugin indexes** and appends the [Integer Cloud extension market](https://zhengshuyun.com/api/v1/public/market/dsh/index.json) to the existing sources. You can disable the plugin or remove the source. Your choice persists across restarts.

On desktop, opening **Plugins** → **My plugins** checks the configured plugin indexes. If you disable **Custom plugin indexes** or remove the Integer Cloud market, the app still reads the public Integer Cloud version list for installed `@zhengshuyun/` Git plugins. The request carries no account credentials or list of installed plugins. For other Git plugins, the app checks only configured indexes.

A blue dot next to a plugin indicates an available update. Each source follows the **Discover** rules for the same Git repository and directory. It offers the displayed version if it can update the plugin, or the latest eligible stable version otherwise. The details show the highest version these sources recommend. The first configured index offering that version wins a tie. Select **Update to** with the target version and confirm.

Indexes stay cached for 10 minutes by default. **Refresh** in **My plugins** checks all indexes again. Update indicators stay visible during the check if the installed version and source are unchanged. If any checks fail, the page shows one notice and keeps the results from the other indexes. Select **Refresh** to retry. **Discover** refreshes only the selected index.

The Integer Cloud branch runs branding and web access as internal components. The Plugins page hides their cards and details, and the Host protects their enabled state. The branding bundle disables Session Log attachments to official DeepSeek model requests and removes the corresponding settings entry.

The bundle disables feedback-triggered log uploads and desktop product analytics. It removes the feedback dialog entry, the `/feedback` command, and the feedback action from the account menu.

## Run the macOS development app in IDEA

Run `dev:desktop` from the root `package.json` in IDEA with Node `24.22.3` or another version allowed by `engines.node`. This rebuilds the client with 整数云 as the default browser title and opens the Electron development app. The `start:desktop` command reuses the title from the last build.

The native welcome screen uses the [Integer Cloud logo for light and dark themes](../../apps/desktop/renderer/assets/zhengshuyun.svg). The Dock icon and browser sign-in logo are in `macos/`. The macOS development app loads the bundle from this directory, so a fresh development profile can open the welcome screen directly.

## Package the Mac desktop app

From the repository root, run the first command for Apple silicon or the second for Intel. Testing the Intel build on Apple silicon requires Rosetta. Unsigned builds use Xcode Command Line Tools to compile and ad hoc sign the Computer Use helper app.

```sh
DSH_DESKTOP_BRAND=zhengshuyun pnpm run package:desktop:mac:arm64:unsigned -- --dir
DSH_DESKTOP_BRAND=zhengshuyun pnpm run package:desktop:mac:x64:unsigned -- --dir
```

Under `apps/desktop/.desktop-build/targets/`, the Apple silicon build is at `mac-arm64-zhengshuyun/unsigned-artifacts/mac-arm64/整数云.app` and the Intel build is at `mac-x64-zhengshuyun/unsigned-artifacts/mac/整数云.app`. Both bundle the account, wallet, and model integration. For a release, configure an Integer Cloud application ID and signing and notarization credentials. Run `package:desktop:mac:arm64` or `package:desktop:mac:x64` with the same environment variable and pass the Integer Cloud release version with `--build-version`. Keep the application ID and Developer ID team consistent across releases. The installed app stores its Harness configuration and chat history under `~/.zhengshuyun-harness` by default. Set `DSH_HOME` at launch to use a different data directory.

The [Apple silicon workflow](../../.github/workflows/zhengshuyun-desktop-mac-arm64.yml) runs on `macos-26` and the [Intel workflow](../../.github/workflows/zhengshuyun-desktop-mac-x64.yml) on `macos-26-intel`. Both use the same [packaging steps](../../.github/actions/zhengshuyun-mac-package/action.yml). Each builds, signs and notarizes its own native Computer Use helper and checks the architecture of both the executable and its screen capture companion before archiving and again after extraction. Each job signs `com.zhengshuyun.harness` and verifies Apple notarization, stapled tickets and Gatekeeper acceptance for the app and DMG.

Restrict the GitHub environment `zhengshuyun-macos-signing` to release tags. Configure secrets `MACOS_P12_BASE64`, `MACOS_P12_PASSWORD`, and `MACOS_P8_BASE64` with the Base64 certificate archive, its password, and the Base64 team API key. Set environment variables `DSH_DESKTOP_MACOS_SIGNING_IDENTITY` (omit the `Developer ID Application: ` prefix), `DSH_DESKTOP_MACOS_TEAM_ID`, `APPLE_API_KEY_ID`, and `APPLE_API_ISSUER`. The [signing step](package-macos.sh) removes its private configuration directory on exit.

## Package the Windows x64 desktop app

Release tags run the [Windows packaging script](package-windows.ps1) with Jsign 7.7 and SimplySign. The `zhengshuyun-windows-signing` GitHub environment accepts numeric release tags with up to two major digits and three digits each for minor and patch. Set `CERTUM_USERNAME` and `CERTUM_TOTP_SEED` as environment secrets. The seed generates login codes. Replace it if reactivation changes it. The job verifies the JAR’s SHA-256, reads the publisher from the only valid cloud certificate, signs a probe, runtimes, the app and the NSIS installer, and timestamps signatures with SignTool. Failed verification stops publication. Windows and both macOS release builds use `com.zhengshuyun.harness` from the [brand configuration](desktop-build.mjs). Windows releases pin the NSIS GUID from 1.3.2 to reuse its uninstall entry.

For local SafeNet signing, set `DSH_DESKTOP_APP_ID` to `com.zhengshuyun.harness` and the Integer Cloud code-signing identity in `apps/desktop/.env.windows`. Keep the App ID and the signing certificate's publisher identity consistent across releases. Prepare the existing Windows signing toolchain. [Windows signing setup](../../apps/desktop/windows-signing/README.md)

```powershell
$env:DSH_DESKTOP_BRAND = 'zhengshuyun'
pnpm run package:desktop:win:x64 -- --build-version 1.2.0
```

Find the versioned EXE, its blockmap, and `stable.yml` in `apps/desktop/.desktop-build/targets/win-x64-zhengshuyun/artifacts/`. Upload the EXE and blockmap to `zhengshuyun-harness/win-x64/` on `assets.zhengshuyun.com`. Keep their versioned filenames and update the website's `latest.exe` with the new EXE. Publish `stable.yml` after the versioned files are reachable, then refresh the CDN entries for `stable.yml` and `latest.exe`.

The installed application and shortcut are named 整数云. The Windows installer uses its own installation directory and update cache. Harness configuration and chats use `%USERPROFILE%\.zhengshuyun-harness` by default.

## Publish updates signed by Integer Cloud

Windows publishes a signed EXE, its blockmap and `stable.yml`. Each Mac architecture publishes a notarized DMG, a ZIP with the notarized app, its blockmap and `stable-mac.yml`. The website uses the corresponding `latest.exe` or `latest.dmg`. Releases no longer publish `version.json` or copies named with `-unsigned`. Existing files remain available.

Before pushing a release tag `vX.Y.Z`, write one matching `## vX.Y.Z` section in the [changelog](../../CHANGELOG.md). Each line starting with `- ` provides one user-facing note. The same tag starts independent workflows for [Windows x64](../../.github/workflows/zhengshuyun-desktop-win-x64.yml) and each Mac architecture. Each workflow runs the [update checker](check-desktop-update.mjs) with `--prepare` to strip inline code delimiters, retain link text and write one line per item into the YAML `releaseNotes` field. Missing, duplicate or empty sections stop the release. Signing jobs read credentials directly from their platform environments. Only signed artifacts pass to the [upload workflow](../../.github/workflows/zhengshuyun-desktop-target.yml), which rechecks the version, filename, size, SHA-512, blockmap presence and notes.

The [retry workflow](../../.github/workflows/zhengshuyun-desktop-retry.yml) retries a job up to twice only when GitHub reports that no hosted runner acquired it and no steps ran. Manual cancellations and signing, notarization or verification failures require human review. If an upload fails, rerun only that platform’s upload job to reuse its signed artifacts.

The [publisher](publish-release.mjs) obtains temporary credentials through the repository variables `ALIYUN_OIDC_PROVIDER_ARN` and `ALIYUN_OSS_ROLE_ARN`. Each target publishes independently and serializes its own uploads. The publisher rejects downgrades against the live stable channel. On a rerun it reuses versioned files only if their filenames, sizes and OSS CRC64 values match the local files.

The publisher uploads files up to 8 MiB in one request. It splits larger files into 8 MiB parts and starts another part whenever one of the four upload slots becomes free. If an ossutil process exceeds 45 seconds, the publisher retries that part up to twice. On final failure it waits for active uploads, attempts to discard the unmerged parts and stops publication.

Once all versioned files pass public verification, the publisher copies the installer within OSS to the website's `latest` file, conditional on the source ETag. The [release role policy](zhengshuyun-harness-oss-upload.json) grants `oss:GetObject` only for versioned DMG and EXE files. If the ETag is missing or the role cannot read the source metadata, the publisher uploads the local installer instead. A failed copy or a mismatch in the public filename, size or CRC64 stops publication before the stable YAML changes. After publishing the YAML, the publisher reads it back over the public URL and compares it with the local file.

Uploads use the public Hangzhou OSS endpoint by default. To use paid transfer acceleration, enable it on the bucket first. Once it takes effect, set the repository variable `ALIYUN_OSS_TRANSFER_ACCELERATION` to `true`. Remove the variable or set it to `false` to restore the standard endpoint.

## Desktop sign-in

The welcome screen and the Account page in Settings use Integer Cloud Logto. Account, wallet, and model requests go to `https://zhengshuyun.com`. Choose Set up later to enter the workspace. The installed app reports a startup error if the Integer Cloud sign-in service is unavailable.

Register `http://127.0.0.1/oauth/callback` without a port in the native Logto application. The system allocates a free port for each sign-in. The desktop app sends the same port-bearing redirect URI when requesting authorization and exchanging the code. Set `ZHENGSHUYUN_LOGTO_CLIENT_ID` in `dev:desktop` to use another public App ID during development. Installed builds ignore development overrides for the API origin and Logto client ID.

After the browser grants `offline_access`, the plugin stores the refresh token in the local Harness credential store. The Host detects saved authorization on restart and refreshes it when Integer Cloud access is needed. The access token stays in Host memory. If authorization expires, select **Sign in again** in the workspace notice.

If the welcome screen loses its connection to the local Host while waiting for browser authorization, it reconnects and follows the same sign-in attempt until the original deadline. Successful sign-in brings the workspace to the front. The success page attempts to open the desktop app with `zhengshuyun-harness://open`, or `dsh://open` in development. The browser may show a confirmation or block the attempt. The page provides an Open app button as a fallback.

The sidebar account menu and the Account page share the sign-in state. Signing in from the welcome screen or the account menu updates the sidebar avatar and nickname automatically. The collapsed sidebar shows the avatar. Opening the menu refreshes the account, and choosing Sign in opens the browser. The account profile comes from `/api/v1/me/detail`. The Account page also reads `/api/v1/me/wallet/detail` and displays the account while the balance is unavailable.

**Settings → General → Version and updates** shows the current version. The plugin hides the channel selector, and packaged builds reject channel changes in the main process. Only release builds with a stable feed show **Check for updates** and run automatic checks through `electron-updater`. The native download and installation dialogs show a scrollable list of plain-text changes for the selected version. If the release has no notes, the dialogs omit the list. Before installing, the app checks for active tasks and stops the Host.

Users on 1.3.2 or earlier need to install the signed app once from the [website](https://zhengshuyun.com/harness). See the [upgrade guide](../../docs/upgrade-guide/v0.3.0-rc.4/zhengshuyun-signed-updates/guide.md). Official releases then update in the app.

**Referral rewards**, **Documentation**, **Contact support**, and **About us** in the sidebar menu open the [referral page](https://zhengshuyun.com/console/referral), [documentation](https://zhengshuyun.com/docs), [Integer Cloud support page](https://zhengshuyun.com/contact), and [about page](https://zhengshuyun.com/about) in the default browser. These shortcuts and update checks work while signed out.

The sidebar menu and the Account page both offer **Sign out**. The Account page also offers **Switch account**. Before asking for confirmation, the desktop app checks for running tasks that use this account and warns you if it cannot check. Signing out stops running tasks whose latest request used an Integer Cloud managed model, keeps queued messages, and removes the local authorization, key selection, and stored Integer Cloud key. Switching accounts signs you out before starting Logto sign-in. Cancelling the new sign-in leaves the desktop app signed out.

Desktop disables the built-in DeepSeek account and API connections and the official search and fetch services. After sign-in, the plugin lists read-only providers managed by your account below **Add model provider**. Use Add model provider for third-party services or your own DeepSeek configuration. [Integer Cloud web access](../dsh-web/README.md) uses the API key selected in your account. The model can also request a local HTTP fetch. Web retains its account and model settings. See the [upgrade guide](../../docs/upgrade-guide/v0.2.3-alpha.4/zhengshuyun-desktop-routes/guide.md).

Select **API key** in the composer’s model menu to sign in to Integer Cloud in your browser. If the composer opens the model list directly, sign in from the account menu in the sidebar or **Settings → Account**. After sign-in, the **API key** row shows the active key name. Select it to view quotas and switch keys for all conversations. You can also use **Settings → Account → API key → Switch key**. Both menus offer the default desktop key, your own model keys, and keys assigned to you. **Manage keys** opens the Integer Cloud console in your browser. The card shows the selected key's remaining quota or **Unlimited** for keys without a quota limit. The menu shows key names, groups assigned keys by the person who assigned them, and refreshes the list each time it opens. After the Host verifies that the chosen key has an available chat model, subsequent Integer Cloud model requests in every conversation use it. The app keeps the selection across restarts. If switching fails, the app keeps the previous key and catalog. The card briefly displays the server's error message when available. **Retry** is available after a timeout. Choose **Sign in again** if your authorization expires or **Retry sign-out** if local credentials remain. If a conversation's model is unavailable with the selected key, select another model.

The Host obtains the default key from `/api/v1/me/desktop-api-keys/provision` and keeps the active secret in the Harness credential store. The Host checks `/v1/models` every ten minutes and refreshes the current selection when you choose **Retry connection**. If you use an assigned key, the Host checks its assignment and access to the requested model before each call. When the assignment cannot be verified, the call stops and asks you to retry or switch keys. To return to the desktop key, select **Default key** under **My keys**. If a key or its models are unavailable, restore access and choose **Retry connection**. The balance stays visible when model loading fails. Model request error records retain the HTTP status and request ID and hide credentials.

When an Integer Cloud model request returns HTTP 401, the desktop app prompts you to switch keys in the conversation. For HTTP 402, it also shows a notice through `shell.quota-notice`. For a low wallet balance, **Top up** opens the Integer Cloud wallet in your browser. For an exhausted key quota, **Switch key** opens **Settings → Account**.

The signed-in model picker shows `整数云「Chat 协议」`, `整数云「Responses 协议」`, `整数云「Messages 协议」`, and `整数云「Gemini 协议」` in that order. The first group uses Chat Completions. The groups share the selected key. Models join the groups listed in `supported_endpoints`. The tool support filter excludes a model only when `capabilities.supportsToolCall` is explicitly `false`. The app treats a missing `inputModalities` as text only and hides models whose declared input types exclude `text`. The Gemini group uses the native streaming endpoint `/v1beta/models/{model}:streamGenerateContent`. The picker omits empty groups. When the default route for new conversations becomes unavailable, the app looks for the same model ID in that order. Choose a model manually if no match exists. Existing conversations and third-party defaults keep their selections.

All protocols offer the reasoning levels that Integer Cloud lists in `capabilities.reasoningEfforts`. Manual choices take precedence. The picker shows `none` as `off`. Without a manual choice, the app uses the first listed level in this order of preference — `high`, `xhigh`, `max`, `medium`, `low`, `minimal`. If the catalog lists no concrete level, the app leaves reasoning effort unset.

Chat Completions sends `reasoning_effort`, Responses sends `reasoning.effort`, Anthropic Messages uses adaptive thinking with `output_config.effort`, and Gemini sends `thinkingLevel`. The current Gemini SDK rejects `max` before sending the request. If you encounter this error, choose another level or protocol.

The desktop app uses the catalog’s `maxOutputTokens` as the default output limit. At dispatch, Harness can lower the limit for that request to fit the remaining context window after accounting for the input.

With approval to use a local Integer Cloud backend, set `ZHENGSHUYUN_API_ORIGIN=http://127.0.0.1:10022` in the IDEA `dev:desktop` configuration. Logto still uses the production authorization endpoint and audience.

Installed Integer Cloud desktop builds identify model requests and direct model listings with `zhengshuyun-harness/<installed app version>` in the `User-Agent`. When the installed app version is unavailable, the product token is `zhengshuyun-harness`. Gemini requests also include the Google SDK's own identifier. Direct model listings reject redirects.
