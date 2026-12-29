# 整数云品牌插件

[English](README.md) | 中文

Web 和桌面工作区的侧栏显示整数云标志和 HARNESS 标签。收起侧栏后保留展开按钮。空白首页标题为「今天想完成什么？」，输入框提示用户描述任务、用 `/` 调用指令或用 `@` 引用文件或对话。桌面欢迎页、系统应用名和安装包由桌面外壳控制。独立 Web 版的标签页标题由构建配置控制。通过局域网访问桌面端时，浏览器标签页和主屏幕快捷方式使用整数云名称和图标。打开已命名的会话后，标签页显示「会话标题 — 整数云」。

桌面端的内置插件文案、电脑控制提示和连接器授权页使用「整数云」。新注册的 OAuth 客户端也使用此名称。`dsh web` 等命令、包名和插件兼容性提示中的 DSH 内核版本保留原名。

macOS 安装版以「整数云电脑控制」申请辅助功能和屏幕录制权限，开发版显示「整数云电脑控制（开发版）」。两者都使用整数云 Dock 图标。升级后请[重新授权](../../docs/upgrade-guide/v0.4.0-rc.1/zhengshuyun-macos-computer-use/guide.zh.md)。

Windows 的「关于」弹窗、首次关闭窗口时的后台运行提示、托盘菜单、安装解压失败报告和卸载报告都使用安装包的应用名称。Office 预览不可用时，提示中显示客户端构建时设置的产品名称。

新会话默认使用「智能体模式」（`ptc`）并开启「智能体团队协作」。「显示代码工作视图」不影响默认模式。可在「设置 → 会话模式 → 高级设置」启用聊天模式和传统模式。已有会话和自定义默认模式的处理见[会话模式升级说明](../../docs/upgrade-guide/v0.4.1-alpha.1/session-modes/guide.zh.md)。

中文侧栏和「更多」中的「自动化」打开「自动化任务」页面。侧栏默认在「自动化」下方显示[工具箱](https://zhengshuyun.com/tools)。取消固定后可从「更多」打开或重新固定。点击工具箱后，桌面端在系统默认浏览器中打开，Web 端在新标签页中打开。

桌面端侧栏的「远程连接」默认排在「工具箱」下方，点击可打开「设置 → 远程连接」。开启「局域网访问」后，入口右侧显示绿点。取消固定后，仍可从「更多」打开或重新固定。

局域网访问仅允许同一私有 IPv4 子网内的设备连接。有多个地址时，先选择另一台设备能访问的网卡。HTTP 传输未加密，登录后浏览器拥有完整操作权限，请只在可信网络中开启。另一台设备可打开不含凭据的地址申请配对，在桌面核对配对码并批准，也可扫描两分钟内有效的一次性二维码。登录后，浏览器直接进入工作区，跳过「预览版说明」。关闭开关会断开连接并取消待处理的邀请。状态未知时，桌面端会自动复查，也可点击「关闭访问」。要撤销登录，请在设备管理中让该设备退出登录。桌面服务每次启动时默认关闭局域网访问。

## 安装

品牌插件随整数云桌面端更新，安装清单不限制 DeepSeek Harness 版本。桌面登录和模型设置依赖本仓库构建的客户端。在本目录运行 `pnpm pack` 可生成 `zhengshuyun-dsh-brand-0.1.0.tgz`。

客户端入口 [client.js](client.js) 注册各功能，组件、样式和多语言文案放在 [client/](client/) 下。安装仓库依赖后，在本目录运行 `pnpm run build` 可单独生成 `lib/client.js`。桌面开发版启动、桌面打包和 `pnpm pack` 都会自动构建这个文件。

在 Web 或桌面工作区打开侧栏「插件」→「添加插件」，输入压缩包的绝对路径，安装后点「立即启用」。也可以用命令行安装。

```sh
dsh plugin --profile web add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
dsh plugin --profile desktop add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
```

安装到桌面端前，先启动桌面应用一次并完全退出。桌面应用菜单里的「管理 dsh 命令」可注册桌面自带的 `dsh`。安装完成后重新打开工作区。整数云安装包内的命令默认使用用户主目录下的 `.zhengshuyun-harness`，已设置 `DSH_HOME` 时沿用指定目录。

## 插件保护

「插件」固定显示在左侧栏。通过「更多」可以打开其他未固定的面板，或将它们重新固定到侧栏。

桌面端在新建配置或旧配置首次升级时，自动开启「Office 只读预览」「会话续跑」「连接器」「会话搜索」「语音输入」和「时间线」。升级前停用的插件也会开启一次。此后在「插件」中手动停用，重启或再次升级都不会重新开启。

使用[语音输入](../../packages/experimental/voice-input-bundle/README.zh.md)时，点击输入框的麦克风开始设置或录音，转写文字会先填入输入框，由你确认后发送。默认的「自动」模式在有可用的 DeepSeek 账号或 API Key 时优先使用云端识别，录音会发送给 DeepSeek 。否则，支持本地识别的设备会提示下载 SenseVoice 模型。可在「插件 → 语音输入」中选择识别服务或停用插件。

启用[会话搜索](../../packages/experimental/session-search/README.zh.md)后，AI 可按需搜索和读取同一工作目录下的历史会话。调用这些工具时，检索结果会发送给当前模型服务，可能包含消息、思考过程和工具调用记录。内置「聊天」模式不提供这些工具。可在「插件 → 实验性 → 会话搜索」中停用或重新启用。停用后仍可在侧栏手动搜索。

启用[会话续跑](../../packages/experimental/session-auto-resume/README.zh.md)后，客户端会在重启时自动继续被中断的会话，每个会话会发起一轮新的模型调用。如果上次启动或恢复会话后很快就退出，客户端会先询问要继续哪些会话。你主动停止的任务不会自动继续。可在「插件 → 会话续跑」中停用。

启用「连接器」后，仍需自行添加或授权所需的服务。

每个工作区配置首次加载这个版本的品牌插件时，默认开启「自定义插件索引」，在已有来源末尾加入[整数云扩展市场](https://zhengshuyun.com/api/v1/public/market/dsh/index.json)。之后可以关闭插件或移除来源，重启后保留选择。

桌面端打开「插件」→「我的」时会检查已配置的插件索引。如果已关闭「自定义插件索引」或移除了整数云扩展市场，桌面端仍会为已安装的 `@zhengshuyun/` Git 插件读取整数云公开版本清单。请求不携带账号凭据或已安装插件列表。其他 Git 插件只检查已配置的索引。

有可用更新时，插件名称右侧显示蓝点。每个来源都按「发现」的规则选择同一 Git 仓库和目录下的更新，优先采用展示版本，否则选择可安装的最新稳定版。详情页显示各来源推荐版本中最高的一个。同版本优先采用排在前面的已配置索引。点击「更新到」并确认即可更新。

索引默认缓存 10 分钟。「我的」页的「刷新」会重新检查所有索引，检查期间保留版本和安装来源未变的插件提示。检查失败时页面只提示一次，其他索引的结果仍可用。点击「刷新」可重试。「发现」页只刷新当前选中的索引。

整数云分支将品牌和联网插件作为内部组件运行，插件页隐藏它们的卡片和详情，Host 保护其启用状态。启用品牌插件后，下游配置会停用随 DeepSeek 官方模型请求发送的 Session Log，并移除对应的设置入口。

下游停用会话反馈触发的日志上传和桌面产品统计，并移除反馈弹窗入口、`/feedback` 命令和左下角账号菜单的「意见反馈」。

## 在 IDEA 中运行 macOS 开发版

在 IDEA 里运行根目录 `package.json` 的 `dev:desktop`，项目 Node 版本使用 `24.22.3` 或仓库 `engines.node` 允许的其他版本。该命令默认将浏览器标题设为「整数云」，重新构建后打开 Electron 开发版。`start:desktop` 会沿用上一次构建的标题。

原生欢迎页使用[支持深浅色的整数云标志](../../apps/desktop/renderer/assets/zhengshuyun.svg)。Dock 图标和浏览器登录页标志位于 `macos/`。macOS 开发版会自动加载本目录的插件，新建开发配置时可以直接进入欢迎页。

## 打包 Mac 桌面版

在仓库根目录按目标架构选择命令。第一条构建 Apple 芯片版，第二条构建 Intel 版。在 Apple 芯片 Mac 上验证 Intel 版需要 Rosetta。无签名安装包使用 Xcode 命令行工具编译自动电脑操作辅助应用并进行临时签名。

```sh
DSH_DESKTOP_BRAND=zhengshuyun pnpm run package:desktop:mac:arm64:unsigned -- --dir
DSH_DESKTOP_BRAND=zhengshuyun pnpm run package:desktop:mac:x64:unsigned -- --dir
```

在 `apps/desktop/.desktop-build/targets/` 下，Apple 芯片版位于 `mac-arm64-zhengshuyun/unsigned-artifacts/mac-arm64/整数云.app`，Intel 版位于 `mac-x64-zhengshuyun/unsigned-artifacts/mac/整数云.app`。两者都内置账号、钱包和模型插件。正式发布需配置整数云应用 ID、签名和公证凭据，在相同环境变量下运行 `package:desktop:mac:arm64` 或 `package:desktop:mac:x64`，通过 `--build-version` 指定整数云发版版本。各版本使用同一个应用 ID 和 Developer ID 团队。安装版默认将 Harness 配置和聊天记录保存在 `~/.zhengshuyun-harness` 下，启动时可通过 `DSH_HOME` 指定其他数据目录。

[Apple 芯片版](../../.github/workflows/zhengshuyun-desktop-mac-arm64.yml)和 [Intel 版](../../.github/workflows/zhengshuyun-desktop-mac-x64.yml)分别在 `macos-26` 和 `macos-26-intel` 上构建。两者共用[打包步骤](../../.github/actions/zhengshuyun-mac-package/action.yml)，各自在本机构建、签名并公证当前架构的电脑操作辅助程序。归档前和解压后均核对电脑操作主程序与投屏程序的架构。各任务为 `com.zhengshuyun.harness` 签名，检查应用和 DMG 的 Apple 公证结果、装订票据及 Gatekeeper 放行状态。

GitHub 环境 `zhengshuyun-macos-signing` 只允许发布标签使用。将 Base64 编码的证书包、证书密码和 Base64 编码的团队 API 私钥分别存入环境机密 `MACOS_P12_BASE64`、`MACOS_P12_PASSWORD` 和 `MACOS_P8_BASE64`。配置环境变量 `DSH_DESKTOP_MACOS_SIGNING_IDENTITY`（省略 `Developer ID Application: ` 前缀）、`DSH_DESKTOP_MACOS_TEAM_ID`、`APPLE_API_KEY_ID` 和 `APPLE_API_ISSUER`。[签名步骤](package-macos.sh)退出时清理临时凭据目录。

## 打包 Windows x64 桌面端

正式标签通过 [Windows 打包脚本](package-windows.ps1) 调用 Jsign 7.7 和 SimplySign。GitHub 环境 `zhengshuyun-windows-signing` 只允许数字正式标签（主版本最多两位，次版本和修订号各最多三位），配置 `CERTUM_USERNAME` 和 `CERTUM_TOTP_SEED` 两项机密。种子能生成登录验证码，重新激活后如有变更需同步替换。签名任务核对 JAR 的 SHA-256，从唯一的有效云证书读取发布者，签署探针、运行时、应用和 NSIS 安装包，再用 SignTool 加时间戳。验证失败时停止发布。Windows 和两种架构的 macOS 正式包统一使用[品牌配置](desktop-build.mjs)中的应用 ID `com.zhengshuyun.harness`。Windows 正式包固定使用 1.3.2 的 NSIS GUID，沿用原卸载记录。

本机使用 SafeNet 时，在 `apps/desktop/.env.windows` 配置 `DSH_DESKTOP_APP_ID=com.zhengshuyun.harness` 和代码签名凭据。各版本使用同一个应用 ID 及签名证书发布者身份。按现有流程准备 Windows 签名工具。[Windows 签名配置](../../apps/desktop/windows-signing/README.zh.md)

```powershell
$env:DSH_DESKTOP_BRAND = 'zhengshuyun'
pnpm run package:desktop:win:x64 -- --build-version 1.2.0
```

在 `apps/desktop/.desktop-build/targets/win-x64-zhengshuyun/artifacts/` 找到带版本号的 EXE、对应的 blockmap 和 `stable.yml`。保留 EXE 和 blockmap 的原文件名，上传到 `assets.zhengshuyun.com` 的 `zhengshuyun-harness/win-x64/`。把同目录的 `latest.exe` 更新为新 EXE，供官网下载。确认带版本号的文件可访问后再发布 `stable.yml`，并刷新 `stable.yml` 和 `latest.exe` 的 CDN 缓存。

应用和快捷方式显示为「整数云」，安装目录和更新缓存独立。Harness 配置和聊天记录默认存放在 `%USERPROFILE%\.zhengshuyun-harness`。

## 发布整数云签名更新

Windows 发布签名 EXE、对应的 blockmap 和 `stable.yml`。两种 Mac 架构分别发布已公证的 DMG、ZIP、ZIP 的 blockmap 和 `stable-mac.yml`。官网使用各自的 `latest.exe` 或 `latest.dmg`。正式版不再发布 `version.json` 或文件名含 `-unsigned` 的副本。保留已发布的历史文件。

推送正式标签 `vX.Y.Z` 前，先在[变更日志](../../CHANGELOG.md)中写入唯一的 `## vX.Y.Z` 章节。以 `- ` 开头的每一行对应一条面向用户的说明。同一个标签分别触发 [Windows x64](../../.github/workflows/zhengshuyun-desktop-win-x64.yml) 和两种 Mac 架构的独立工作流。每条工作流调用[更新检查脚本](check-desktop-update.mjs)的 `--prepare` 模式，去除行内代码标记并保留链接文字，按行写入 YAML 的 `releaseNotes`。缺少章节、章节重复或没有有效条目时中止。签名任务直接读取各平台专用环境中的凭据。[上传工作流](../../.github/workflows/zhengshuyun-desktop-target.yml)只接收签名产物，发布前再次核对版本、文件名、大小、SHA-512、分块索引是否存在和更新说明。

[自动补跑](../../.github/workflows/zhengshuyun-desktop-retry.yml)只处理 GitHub 明确报告未分配到托管构建机、且未执行任何步骤的任务，最多补跑两次。人工取消、签名、公证或校验失败均需人工处理。上传失败时，只重跑对应平台的上传任务，复用已签名的产物。

[发布任务](publish-release.mjs)通过仓库变量 `ALIYUN_OIDC_PROVIDER_ARN` 和 `ALIYUN_OSS_ROLE_ARN` 获取临时身份。各平台独立发布，同一平台串行执行。任务拒绝回退线上稳定版本，重跑时仅复用文件名、大小和 OSS CRC64 都与本地一致的版本文件。

不超过 8 MiB 的文件直接上传。大文件按 8 MiB 分片，最多同时上传 4 片，每完成一片就补一片。单片的 ossutil 进程超过 45 秒时，任务最多重试两次。最终失败时，任务等待在传分片结束，尝试清理未合并的分片并停止发布。

所有版本文件通过公网校验后，任务按源文件的 ETag 在 OSS 内复制安装包，更新官网的 `latest` 文件。[发布角色权限模板](zhengshuyun-harness-oss-upload.json)仅为带版本号的 DMG 和 EXE 增加 `oss:GetObject`。缺少 ETag 或角色无法读取源文件元数据时，任务从本地上传官网安装包。复制失败或官网文件名、大小、CRC64 校验失败时，任务停止，不更新稳定版 YAML。发布 YAML 后，任务从公网回读并比对内容。

默认使用杭州 OSS 公网端点。如需付费传输加速，先在存储桶开启该功能，生效后将仓库变量 `ALIYUN_OSS_TRANSFER_ACCELERATION` 设为 `true`。删除该变量或设为 `false` 即可恢复普通端点。

## 桌面登录

欢迎页和设置中的「账号」使用整数云 Logto，账号、钱包和模型请求发往 `https://zhengshuyun.com`。欢迎页选择「稍后配置」可直接进入工作区。整数云登录服务未启动时，安装版会显示启动错误。

Logto 原生应用登记 `http://127.0.0.1/oauth/callback`，不填端口。每次登录由系统分配空闲端口，桌面端用同一个带端口的回调地址发起授权和换取令牌。开发时可在 `dev:desktop` 设置 `ZHENGSHUYUN_LOGTO_CLIENT_ID` 指定公开 App ID。

通过浏览器授予 `offline_access` 后，整数云插件将续期令牌保存在 Harness 的本地凭据库。Host 重启时可识别已保存的授权，需要访问整数云时由插件续期。访问令牌保留在 Host 内存中。授权失效时，可在工作区的提示中点击「重新登录」。

欢迎页等待浏览器授权时，如果与本机 Host 的连接中断，会在本次登录的等待期限内自动重连，继续读取同一次登录的进度。登录成功后，整数云自动将工作区带到前台。登录成功的回调页会尝试唤起桌面端，安装版使用 `zhengshuyun-harness://open`，开发版使用 `dsh://open`。浏览器可能显示确认框或拦截自动唤起，回调页保留「打开应用」按钮。

左下角菜单和「账号」页共用整数云登录状态。从欢迎页或账号菜单登录后，侧栏会自动显示头像和昵称，折叠时只显示头像。打开菜单会刷新账号，选择「登录」会打开浏览器。账号资料来自 `/api/v1/me/detail`。「账号」页同时读取 `/api/v1/me/wallet/detail`，余额加载失败时仍显示账号。

「设置 → 通用设置 → 版本与更新」显示当前版本。品牌插件隐藏通道选择，安装包的主进程拒绝切换通道。只有配置了稳定更新源的正式版才显示「检查更新」并通过 `electron-updater` 自动检查。原生下载和安装确认弹窗以纯文本逐条显示目标版本的「本次更新」，长列表可滚动。没有说明时隐藏该区域。安装前，应用检查运行中的任务并停止 Host。

1.3.2 及更早版本需从[官网](https://zhengshuyun.com/harness)手动安装一次签名版。详见[升级指南](../../docs/upgrade-guide/v0.3.0-rc.4/zhengshuyun-signed-updates/guide.zh.md)。安装正式版后即可在应用内更新。

左下角菜单的「邀请奖励」「帮助文档」「联系客服」「关于我们」分别在系统浏览器打开[邀请奖励页](https://zhengshuyun.com/console/referral)、[帮助文档](https://zhengshuyun.com/docs)、[整数云客服页](https://zhengshuyun.com/contact)和[关于我们](https://zhengshuyun.com/about)。这些入口和更新检查在未登录时也可使用。

左下角菜单和「账号」页都提供退出登录。「账号」页也可切换账号。确认前，桌面端会检查是否有运行中的任务使用当前账号，无法确认时会提示风险。退出时会停止最近一次请求使用整数云托管模型的运行中任务，保留排队消息，并清除本机授权、Key 选择和已存储的整数云 Key。切换账号会先退出，再通过 Logto 重新登录。取消新账号登录后，桌面端处于未登录状态。

桌面端停用内置的 DeepSeek 账号和 API 直连、官方搜索及抓取服务。登录后，品牌插件在「添加模型提供商」下方列出账号托管的只读提供商。通过「添加模型提供商」配置第三方服务，仍可自行配置 DeepSeek。[整数云联网](../dsh-web/README.zh.md)跟随账号当前选择的 API Key，模型还可以单独调用本机 HTTP 抓取。Web 端保留原有账号和模型设置。详见[升级指南](../../docs/upgrade-guide/v0.2.3-alpha.4/zhengshuyun-desktop-routes/guide.zh.md)。

未登录时，点击输入框模型菜单中的「API 密钥」可在浏览器登录整数云。如果输入框直接显示模型列表，可从左下角的账号菜单或「设置 → 账号」登录。登录后，「API 密钥」显示当前密钥名称，点击可查看额度并为所有会话切换密钥。也可在「设置 → 账号 → API 密钥」点击「切换密钥」。两处均可选择默认桌面端 Key、自有模型 Key 或被分配的 Key。点击「管理密钥」可在浏览器中打开整数云控制台。密钥卡片显示当前密钥的剩余额度，无额度上限时显示「不限额」。菜单显示 Key 名称，被分配的 Key 按分配方名称分组，每次打开都会刷新列表。Host 确认所选 Key 有可用的对话模型后，所有会话之后发起的整数云模型请求都会使用它。重启后恢复上次选择。切换失败时继续使用原 Key 和模型目录。服务端返回的报错会短暂显示在密钥卡片里，超时时可直接重试。授权过期后可「重新登录」，本机凭据未清理完成时可「重试退出」。如果当前会话的模型在所选 Key 下不可用，请重新选择模型。

Host 从 `/api/v1/me/desktop-api-keys/provision` 领取默认 Key，将当前使用的完整 Key 存入 Harness 凭据库。Host 每十分钟查询 `/v1/models`，点击「重试连接」会刷新当前选择。使用被分配的 Key 时，Host 在每次调用前确认分配关系和当前模型权限。无法确认授权时停止本次调用，并提示重试或切换 Key。需要恢复默认 Key 时，在「我的密钥」中选择「默认密钥」。密钥不可用或没有可用模型时，恢复授权后点「重试连接」。模型加载失败时仍可查看钱包。模型请求的错误记录保留 HTTP 状态和请求 ID，隐藏凭据。

整数云模型请求返回 401 时，桌面端对话会提示切换密钥。返回 402 时，桌面端还会通过 `shell.quota-notice` 显示提示。钱包余额不足时，点击「充值」在浏览器打开整数云钱包。密钥额度不足时，点击「切换密钥」打开「设置 → 账号」。

登录后的模型选择器依次显示 `整数云「Chat 协议」`、`整数云「Responses 协议」`、`整数云「Messages 协议」`、`整数云「Gemini 协议」`。第一组使用 Chat Completions。各组共用所选 Key。模型按 `supported_endpoints` 进入对应分组。工具调用能力（`capabilities.supportsToolCall`）为 `false` 时隐藏模型，为 `true` 或未配置时正常显示。未声明 `inputModalities` 时按纯文本接入，已声明的输入类型不含 `text` 时不显示该模型。Gemini 分组使用原生流式端点 `/v1beta/models/{model}:streamGenerateContent`。空组隐藏。新会话的默认路由失效时，按上述顺序匹配同名模型。没有同名模型时需手动选择。已有会话和第三方默认值保持原样。

各协议共用整数云 `capabilities.reasoningEfforts` 声明的推理档位。手动选择优先，`none` 对应菜单中的 `off`。未手动选择时，按 `high`、`xhigh`、`max`、`medium`、`low`、`minimal` 的顺序使用目录中第一个可用档位。目录没有具体档位时，客户端不指定推理强度。

Chat Completions 用 `reasoning_effort` 发送推理强度，Responses 用 `reasoning.effort`，Anthropic Messages 用自适应思考和 `output_config.effort`，Gemini 用 `thinkingLevel`。当前 Gemini SDK 在发送 `max` 档位前会报错。遇到此错误时，请切换档位或协议。

桌面端直接使用整数云下发的 `maxOutputTokens` 作为默认输出上限。发送请求时，Harness 会根据当前输入和上下文窗口的剩余空间调整本次输出上限。

经确认可使用本机整数云服务时，在 IDEA 的 `dev:desktop` 启动项设置 `ZHENGSHUYUN_API_ORIGIN=http://127.0.0.1:10022`。Logto 仍使用整数云的线上授权地址及受众。安装版忽略开发环境对接口地址和 Logto 客户端标识的覆盖。

整数云桌面安装版在模型请求和直连模型目录的 `User-Agent` 中使用 `zhengshuyun-harness/<已安装版本>`。版本不可用时，产品标识为 `zhengshuyun-harness`。Gemini 请求还会带上 Google SDK 自己的标识。直连模型目录拒绝重定向。
