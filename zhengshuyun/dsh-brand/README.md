# Integer Cloud branding

English | [中文](README.zh.md)

The Web and desktop workspaces show the Integer Cloud name and logo in the sidebar. The empty home screen asks what you would like to do today. The sidebar toggle stays available when the sidebar is collapsed. The desktop shell controls the welcome screen, system app name, and installer. The Web build controls the browser tab title.

In the Windows system tray, both Open and Quit use the app name from the installed package.

Agent teamwork starts enabled in new conversations. Existing conversations keep their current setting.

The sidebar’s **Toolbox** links to **Skills marketplace**, **Infinite Canvas**, **Model leaderboard**, **All tools**, and **Custom services**. The **More** menu lists unpinned panels, **Browse other plugins**, and **Create your plugin**. External links open in the default browser on desktop and in a new tab on Web.

## Install

The branding bundle ships with Integer Cloud desktop updates. Its manifest sets no DeepSeek Harness version limit. Desktop sign-in and model settings require a build from this repository. Run `pnpm pack` in this directory to build `zhengshuyun-dsh-brand-0.1.0.tgz`.

In the Web or desktop workspace, open Plugins in the sidebar, select Add plugin, enter the archive's absolute path, and select Enable now. You can also install from the command line.

```sh
dsh plugin --profile web add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
dsh plugin --profile desktop add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
```

Before installing into the desktop profile, launch the application once and quit it completely. Use Manage dsh command in the application menu to register the bundled `dsh`. Open the workspace again after installation. The bundled command uses `.zhengshuyun-harness` under your home directory unless you set `DSH_HOME`.

## Plugin protection

**Plugins** stays pinned in the left sidebar. Use **More** to open other unpinned panels or pin them again.

The first time each profile loads this version of the branding plugin, it enables **Custom plugin indexes** and appends the [Integer Cloud extension market](https://zhengshuyun.com/api/v1/public/market/dsh/index.json) to the existing sources. You can disable the plugin or remove the source. Your choice persists across restarts. **Plugins** → **Discover** caches the index for 10 minutes by default. Refresh to check immediately. Updates to Git-installed plugins require your confirmation.

The Integer Cloud branch treats branding as a built-in component. The Plugins page hides its card and details, and the Host protects its enabled state. The bundle disables Session Log attachments to official DeepSeek model requests and removes the corresponding settings entry.

The bundle disables feedback-triggered log uploads and desktop product analytics. It removes the feedback dialog entry, the `/feedback` command, and the feedback action from the account menu.

## Run the macOS development app in IDEA

Run `dev:desktop` from the root `package.json` in IDEA with Node `24.22.3` or another version allowed by `engines.node`. This opens the Electron development app.

The welcome screen and Dock use the Integer Cloud images in `macos/`. The macOS development app loads the bundle from this directory, so a fresh development profile can open the welcome screen directly.

## Package the Mac desktop app

From the repository root, run the first command for Apple silicon or the second for Intel. Testing the Intel build on Apple silicon requires Rosetta. Unsigned builds use Xcode Command Line Tools to compile and ad hoc sign the Computer Use helper app.

```sh
DSH_DESKTOP_BRAND=zhengshuyun pnpm run package:desktop:mac:arm64:unsigned -- --dir
DSH_DESKTOP_BRAND=zhengshuyun pnpm run package:desktop:mac:x64:unsigned -- --dir
```

Under `apps/desktop/.desktop-build/targets/`, the Apple silicon build is at `mac-arm64-zhengshuyun/unsigned-artifacts/mac-arm64/整数云.app` and the Intel build is at `mac-x64-zhengshuyun/unsigned-artifacts/mac/整数云.app`. Both bundle the account, wallet, and model integration. For a release, configure an Integer Cloud application ID and signing and notarization credentials. Run `package:desktop:mac:arm64` or `package:desktop:mac:x64` with the same environment variable and pass the Integer Cloud release version with `--build-version`. Keep the application ID and Developer ID team consistent across releases. The installed app stores its Harness configuration and chat history under `~/.zhengshuyun-harness` by default. Set `DSH_HOME` at launch to use a different data directory.

The [tag workflow](../../.github/workflows/zhengshuyun-desktop-package.yml) signs and notarizes both Computer Use helpers once. The Apple silicon and Intel jobs share that artifact and build on `macos-26` and `macos-26-intel` respectively. Each job checks the native architecture, signs `com.zhengshuyun.harness`, and verifies Apple notarization, stapled tickets, and Gatekeeper acceptance for the app and DMG. A failure blocks publication for the affected target.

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

All platforms upload signed installers, `version.json` and update files from `artifacts/`. Windows ships an EXE, its blockmap and `stable.yml`. Mac ships a DMG, ZIP, ZIP blockmap and `stable-mac.yml`. The release job [signs the manifest](sign-release.mjs) with `ZHENGSHUYUN_UPDATE_PRIVATE_KEY` (Ed25519, PKCS#8 PEM) for older clients. Legacy URLs retain the `-unsigned.exe` or `-unsigned.dmg` suffix and serve the same signed installers as the website. Publishing stops if the signature fails against the [embedded public key](../../apps/desktop/src/updates/release-manifest.ts) or the payload fails verification. Before rotating keys, ship a transition release that trusts the new public key.

Update the [changelog](../../CHANGELOG.md) before tagging a release. The [tag packaging workflow](../../.github/workflows/zhengshuyun-desktop-package.yml) accepts stable `vX.Y.Z` tags only. The application menu and workspace also skip prereleases. The bundled Harness uses the workspace package version. When packaging an installer manually, pass the release version with `--build-version`. Apple silicon Mac, Intel Mac, and Windows x64 builds publish independently. The [packaging job](../../.github/workflows/zhengshuyun-desktop-target.yml) checks the bundled `dsh`, the default and custom home directories, and the account service. The [publish script](publish-release.mjs) uploads both the versioned installer and the website’s `latest` file in 8 MiB parts, up to four at a time. It runs `ossutil hash crc64` on the local installer and uses a `HEAD` request to the public download URL to verify the filename, size, and whole-file CRC64 reported by OSS without downloading the installer again. It checks the versioned installer before updating `latest` and repeats the checks on `latest` before publishing `version.json`. A retry for the same version must use identical content. The workspace downloads the versioned file and rejects partial responses. The browser saves the versioned filename from the `Content-Disposition` header. The `ALIYUN_OIDC_PROVIDER_ARN` and `ALIYUN_OSS_ROLE_ARN` repository variables select the provider and role for uploads. The job [checks each payload against its metadata](check-desktop-update.mjs) and publishes the platform’s stable YAML file only after verifying the uploads, including the blockmap.

For tagged builds, the [release notes script](write-release-notes.mjs) reads the `- ` list items under the matching `## vX.Y.Z` heading in `CHANGELOG.md` and writes them in order to the `releaseNotes` string array in `version.json`. The workspace update dialog shows each item as plain text and scrolls for long lists. It hides the section for empty lists.

## Desktop sign-in

The welcome screen and the Account page in Settings use Integer Cloud Logto. Account, wallet, and model requests go to `https://zhengshuyun.com`. Choose Set up later to enter the workspace. The installed app reports a startup error if the Integer Cloud sign-in service is unavailable.

Register `http://127.0.0.1/oauth/callback` without a port in the native Logto application. The system allocates a free port for each sign-in. The desktop app sends the same port-bearing redirect URI when requesting authorization and exchanging the code. Set `ZHENGSHUYUN_LOGTO_CLIENT_ID` in `dev:desktop` to use another public App ID during development. Installed builds ignore development overrides for the API origin and Logto client ID.

After the browser grants `offline_access`, the plugin stores the refresh token in the local Harness credential store. The Host detects saved authorization on restart and refreshes it when Integer Cloud access is needed. The access token stays in Host memory. Sign in again if authorization expires.

Successful sign-in from the welcome screen brings the workspace to the front. The success page attempts to open the desktop app with `zhengshuyun-harness://open`, or `dsh://open` in development. The browser may show a confirmation or block the attempt. The page provides an Open app button as a fallback.

The sidebar account menu and the Account page share the sign-in state. Signing in from the welcome screen or the account menu updates the sidebar avatar and nickname automatically. The collapsed sidebar shows the avatar. Opening the menu refreshes the account, and choosing Sign in opens the browser. The account profile comes from `/api/v1/me/detail`. The Account page also reads `/api/v1/me/wallet/detail` and displays the account while the balance is unavailable.

**Settings → General → Version and updates** shows the installed version. Signed Windows and Mac apps use `stable.yml` and `stable-mac.yml` respectively. The following steps apply to older clients that use `version.json`. The workspace announces each new version once. You can also check from the application menu, General settings, or the lower-left sidebar. Downloads run in the background and can be cancelled. Windows caches the full installer using `electron-updater`. macOS saves a quarantined DMG to Downloads. Choose **Continue installation…** to open the confirmation dialog or **Install later** to return to it from the sidebar. Quitting normally never installs an update.

The app checks file digests after download, on cache hits, and before handing the file to the system. If verification fails, check again or [download from the website](https://zhengshuyun.com/harness). Installation warns about active tasks and stops if the Host cannot shut down cleanly. On Windows, **Install and restart** runs a silent NSIS update and relaunches the app. On Mac, choose **Quit and open installer**, drag the app to Applications, replace the previous version, and reopen it. System security prompts may still appear. Users on 1.3.1 and earlier must manually install a release with signed manifest support once.

**Referral rewards**, **Documentation**, **Contact support**, and **About us** in the sidebar menu open the [referral page](https://zhengshuyun.com/console/referral), [documentation](https://zhengshuyun.com/docs), [Integer Cloud support page](https://zhengshuyun.com/contact), and [about page](https://zhengshuyun.com/about) in the default browser. These shortcuts and update checks work while signed out.

The sidebar menu and the Account page both offer Sign out, which removes the local authorization, key selection, and stored Integer Cloud key after confirmation. The Account page also offers Switch account, which asks for confirmation before signing out and starting Logto sign-in. Cancelling the new sign-in leaves the desktop app signed out.

Desktop disables the built-in DeepSeek account and API connections and the official search and fetch services. Sign in to connect Integer Cloud as a read-only provider. Use Add model provider for third-party services or your own DeepSeek configuration. HTTP fetch remains available. Search requires a separate provider. Web retains its account and model settings. See the [upgrade guide](../../docs/upgrade-guide/v0.2.3-alpha.4/zhengshuyun-desktop-routes/guide.md).

In **Settings → Account → API key**, you can choose the default desktop key, one of your own model keys, or a key assigned to you. The card shows the selected key's remaining quota or **Unlimited** for keys without a quota limit. The menu shows key names, groups assigned keys by the person who assigned them, and refreshes the list each time it opens. After the Host verifies that the chosen key has a model with tool support, subsequent Integer Cloud model requests in every conversation use it. The app keeps the selection across restarts. If switching fails, the app keeps the previous key and catalog. The card briefly displays the server's error message when available. **Retry** is available after a timeout. Choose **Sign in again** if your authorization expires or **Retry sign-out** if local credentials remain. If a conversation's model is unavailable with the selected key, select another model.

The Host obtains the default key from `/api/v1/me/desktop-api-keys/provision` and keeps the active secret in the Harness credential store. The Host checks `/v1/models` every ten minutes and refreshes the current selection when you choose **Retry connection**. If you use an assigned key, the Host checks its assignment and access to the requested model before each call. When the assignment cannot be verified, the call stops and asks you to retry or switch keys. To return to the desktop key, select **Default key** under **My keys**. If a key or its models are unavailable, restore access and choose **Retry connection**. The app distinguishes wallet balance from key quota and keeps the balance visible when model loading fails. Chat errors retain the HTTP status and request ID and hide credentials.

The signed-in model picker shows `整数云`, `整数云 [Responses 协议]`, `整数云 [Anthropic 协议]`, and `整数云 [Gemini 协议]` in that order. The first group uses Chat Completions. The groups share the selected key. A model joins each group whose endpoint appears in `supported_endpoints`. The Gemini group requires the native streaming endpoint `/v1beta/models/{model}:streamGenerateContent`. If `supported_endpoints` is absent, the model joins `整数云`. An empty array gives the model no group. The picker omits empty groups. When the default route for new conversations becomes unavailable, the app looks for the same model ID in that order. Choose a model manually if no match exists. Existing conversations and third-party defaults keep their selections.

The session offers reasoning levels supported by both the Integer Cloud catalog and the selected protocol. Each model uses and displays the first supported effort in this order: `high`, `xhigh`, `max`, `medium`, `low`, `minimal`. Explicit selections, including `off` where offered, take precedence. If capability data is missing, the catalog can include `deepseek-flash`, which Harness already supports. Integer Cloud handles inference and billing.

When reserving the maximum output leaves too little room for the default compaction policy, the desktop app reduces the per-request output limit. For a 131,072-token window and a 65,536-token maximum output, it reserves 32,768 tokens for output. Smaller windows may still lack room for the default 65,536 tokens of compaction headroom. Set `modelPolicies[].headroomTokens` for the affected provider and model using the [per-model compaction settings](../../packages/compaction/compaction-basic/README.md). Other models keep their existing settings.

With approval to use a local Integer Cloud backend, set `ZHENGSHUYUN_API_ORIGIN=http://127.0.0.1:10022` in the IDEA `dev:desktop` configuration. Logto still uses the production authorization endpoint and audience.

Installed Integer Cloud desktop builds identify model requests and direct model listings with `zhengshuyun-harness/<installed app version>` in the `User-Agent`. When the installed app version is unavailable, the product token is `zhengshuyun-harness`. Gemini requests also include the Google SDK's own identifier. Direct model listings reject redirects.
