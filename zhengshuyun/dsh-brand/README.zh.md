# 整数云品牌插件

[English](README.md) | 中文

在 DeepSeek Harness 的 Web 和桌面工作区将侧栏替换为整数云图标和名称，空白首页标题为「今天想做什么？」。收起侧栏后保留展开按钮。桌面欢迎页、系统应用名和安装包由桌面外壳控制。浏览器标签页标题由 Web 构建配置控制。

Windows 托盘菜单中的「打开」和「退出」均使用安装包的应用名称。

新会话默认开启「智能体团队协作」。已有会话沿用原设置。

侧栏的「工具箱」可直达「技能市场」「无限画布」「模型榜单」「全部工具」和「定制服务」。「更多」菜单包含未固定的侧栏面板、「浏览更多插件」和「创建你的插件」。外部链接在桌面端用默认浏览器打开，在 Web 端用新标签页打开。

## 安装

品牌插件随整数云桌面端更新，安装清单不限制 DeepSeek Harness 版本。桌面登录和模型设置依赖本仓库构建的客户端。在本目录运行 `pnpm pack` 可生成 `zhengshuyun-dsh-brand-0.1.0.tgz`。

在 Web 或桌面工作区打开侧栏「插件」→「添加插件」，输入压缩包的绝对路径，安装后点「立即启用」。也可以用命令行安装。

```sh
dsh plugin --profile web add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
dsh plugin --profile desktop add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
```

安装到桌面端前，先启动桌面应用一次并完全退出。桌面应用菜单里的「管理 dsh 命令」可注册桌面自带的 `dsh`。安装完成后重新打开工作区。整数云安装包内的命令默认使用用户主目录下的 `.zhengshuyun-harness`，已设置 `DSH_HOME` 时沿用指定目录。

## 插件保护

「插件」固定显示在左侧栏。通过「更多」可以打开其他未固定的面板，或将它们重新固定到侧栏。

每个工作区配置首次加载这个版本的品牌插件时，默认开启「自定义插件索引」，在已有来源末尾加入[整数云扩展市场](https://zhengshuyun.com/api/v1/public/market/dsh/index.json)。之后可以关闭插件或移除来源，重启后保留选择。「插件」→「发现」默认缓存索引 10 分钟，点刷新可立即检查新版。更新已安装的 Git 插件需要手动确认。

整数云分支将品牌插件作为内部组件运行，插件页隐藏该组件的卡片和详情，Host 继续保护其启用状态。启用品牌插件后，下游配置会停用随 DeepSeek 官方模型请求发送的 Session Log，并移除对应的设置入口。

下游停用会话反馈触发的日志上传和桌面产品统计，并移除反馈弹窗入口、`/feedback` 命令和左下角账号菜单的「意见反馈」。

## 在 IDEA 中运行 macOS 开发版

在 IDEA 里运行根目录 `package.json` 的 `dev:desktop`，项目 Node 版本使用 `24.22.3` 或仓库 `engines.node` 允许的其他版本。这个启动项直接打开 Electron 开发版。

欢迎页和 Dock 使用 `macos/` 中的整数云图片。macOS 开发版会自动加载本目录的插件，新建开发配置时可以直接进入欢迎页。

## 打包 Mac 桌面版

在仓库根目录按目标架构选择命令。第一条构建 Apple 芯片版，第二条构建 Intel 版。在 Apple 芯片 Mac 上验证 Intel 版需要 Rosetta。无签名安装包使用 Xcode 命令行工具编译自动电脑操作辅助应用并进行临时签名。

```sh
DSH_DESKTOP_BRAND=zhengshuyun pnpm run package:desktop:mac:arm64:unsigned -- --dir
DSH_DESKTOP_BRAND=zhengshuyun pnpm run package:desktop:mac:x64:unsigned -- --dir
```

在 `apps/desktop/.desktop-build/targets/` 下，Apple 芯片版位于 `mac-arm64-zhengshuyun/unsigned-artifacts/mac-arm64/整数云.app`，Intel 版位于 `mac-x64-zhengshuyun/unsigned-artifacts/mac/整数云.app`。两者都内置账号、钱包和模型插件。正式发布需配置整数云应用 ID、签名和公证凭据，在相同环境变量下运行 `package:desktop:mac:arm64` 或 `package:desktop:mac:x64`，通过 `--build-version` 指定整数云发版版本。各版本使用同一个应用 ID 和 Developer ID 团队。安装版默认将 Harness 配置和聊天记录保存在 `~/.zhengshuyun-harness` 下，启动时可通过 `DSH_HOME` 指定其他数据目录。

[标签工作流](../../.github/workflows/zhengshuyun-desktop-package.yml)统一签名并公证两种架构的电脑操作辅助程序。Apple 芯片版和 Intel 版复用同一份辅助程序产物，分别在 `macos-26` 和 `macos-26-intel` 上构建。各任务核对原生架构，为 `com.zhengshuyun.harness` 签名，检查应用和 DMG 的 Apple 公证结果、装订票据及 Gatekeeper 放行状态。任一检查失败都会阻止对应平台发布。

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

各平台从 `artifacts/` 上传签名安装包、`version.json` 和更新文件。Windows 使用 EXE、对应的 blockmap 和 `stable.yml`，Mac 使用 DMG、ZIP、ZIP 的 blockmap 和 `stable-mac.yml`。发布任务用 `ZHENGSHUYUN_UPDATE_PRIVATE_KEY`（Ed25519，PKCS#8 PEM）为旧版客户端[签署清单](sign-release.mjs)。兼容地址保留 `-unsigned.exe` 或 `-unsigned.dmg` 文件名，文件内容与官网的签名包相同。[内置公钥](../../apps/desktop/src/updates/release-manifest.ts)验签或文件校验失败会阻止发布。轮换密钥时先发布能识别新公钥的过渡版。

打发布标签前先更新[变更日志](../../CHANGELOG.md)。[标签打包工作流](../../.github/workflows/zhengshuyun-desktop-package.yml)只接受 `vX.Y.Z` 正式版标签。应用菜单和工作区也跳过预发布版本。内置 Harness 使用工作区的包版本。手动构建安装包时，通过 `--build-version` 指定发版版本。Apple 芯片 Mac、Intel Mac 和 Windows x64 各自构建并发布。[打包任务](../../.github/workflows/zhengshuyun-desktop-target.yml)检查包内的 `dsh`、默认目录、自定义目录及账号服务。[发布脚本](publish-release.mjs) 将带版本号的安装包和官网的 `latest` 文件按 8 MiB 分片上传，每次最多并发上传 4 片。脚本用 `ossutil hash crc64` 计算本地安装包的 CRC64，向官网下载地址发送 `HEAD` 请求，核对文件名、大小和 OSS 返回的整包 CRC64，无需重新下载安装包。带版本号的安装包校验通过后才更新 `latest`，对 `latest` 做同样的校验，通过后才发布 `version.json`。同一版本只允许重试相同内容。工作区下载使用带版本号的地址，拒绝分段响应。下载时浏览器按 `Content-Disposition` 保存带版本号的文件名。仓库变量 `ALIYUN_OIDC_PROVIDER_ARN` 和 `ALIYUN_OSS_ROLE_ARN` 指定上传使用的身份提供商和角色。发布前会[核对更新文件和清单](check-desktop-update.mjs)，分块索引等文件全部上传并校验通过后才发布对应的稳定版 YAML 清单。

标签打包时，[更新日志脚本](write-release-notes.mjs) 读取 `CHANGELOG.md` 中对应 `## vX.Y.Z` 下的每条 `- ` 列表项，按原顺序写入 `version.json` 的 `releaseNotes` 字符串数组。工作区的「发现新版本」弹窗逐条显示纯文本，内容过长时可滚动查看。空列表不显示「本次更新」。

## 桌面登录

欢迎页和设置中的「账号」使用整数云 Logto，账号、钱包和模型请求发往 `https://zhengshuyun.com`。欢迎页选择「稍后配置」可直接进入工作区。整数云登录服务未启动时，安装版会显示启动错误。

Logto 原生应用登记 `http://127.0.0.1/oauth/callback`，不填端口。每次登录由系统分配空闲端口，桌面端用同一个带端口的回调地址发起授权和换取令牌。开发时可在 `dev:desktop` 设置 `ZHENGSHUYUN_LOGTO_CLIENT_ID` 指定公开 App ID。

通过浏览器授予 `offline_access` 后，整数云插件将续期令牌保存在 Harness 的本地凭据库。Host 重启时可识别已保存的授权，需要访问整数云时由插件续期。访问令牌保留在 Host 内存中。授权失效时需重新登录一次。

从桌面欢迎页登录成功后，整数云自动将工作区带到前台。登录成功的回调页会尝试唤起桌面端，安装版使用 `zhengshuyun-harness://open`，开发版使用 `dsh://open`。浏览器可能显示确认框或拦截自动唤起，回调页保留「打开应用」按钮。

左下角菜单和「账号」页共用整数云登录状态。从欢迎页或账号菜单登录后，侧栏会自动显示头像和昵称，折叠时只显示头像。打开菜单会刷新账号，选择「登录」会打开浏览器。账号资料来自 `/api/v1/me/detail`。「账号」页同时读取 `/api/v1/me/wallet/detail`，余额加载失败时仍显示账号。

「设置 → 通用设置 → 版本与更新」显示已安装版本。已签名的 Windows 和 Mac 客户端分别通过 `stable.yml` 和 `stable-mac.yml` 获取更新。以下安装流程适用于使用 `version.json` 的旧版客户端。更新弹窗每个新版提醒一次，也可从应用菜单、通用设置或侧栏左下角检查更新。下载支持取消和后台运行。Windows 通过 `electron-updater` 缓存完整安装包，macOS 将带隔离标记的 DMG 存入下载目录。下载完成后，选择「继续安装…」进入系统确认窗口，或选择「稍后安装」，之后从侧栏入口继续。正常退出不会安装。

下载完成、命中缓存及交给系统安装前都会核对文件摘要。校验失败时可重新检查或前往[官网下载](https://zhengshuyun.com/harness)。安装前会提示任务中断风险，后台服务未正常停止时中止安装。Windows 选择「安装并重启」后由 NSIS 静默更新并重启。Mac 选择「退出并打开安装包」后请将应用拖入「应用程序」文件夹替换旧版，再手动打开。系统仍可能显示安全提示。使用 1.3.1 及更早版本的用户需先手动安装一次支持签名清单的新版。

左下角菜单的「邀请奖励」「帮助文档」「联系客服」「关于我们」分别在系统浏览器打开[邀请奖励页](https://zhengshuyun.com/console/referral)、[帮助文档](https://zhengshuyun.com/docs)、[整数云客服页](https://zhengshuyun.com/contact)和[关于我们](https://zhengshuyun.com/about)。这些入口和更新检查在未登录时也可使用。

左下角菜单和「账号」页都提供退出登录，确认后清除本机授权、Key 选择和已存储的整数云 Key。「账号」页也可切换账号，确认后先退出，再通过 Logto 重新登录。取消新账号登录后，桌面端处于未登录状态。

桌面端停用内置的 DeepSeek 账号和 API 直连、官方搜索及抓取服务。登录后，整数云显示为只读提供商。通过「添加模型提供商」配置第三方服务，仍可自行配置 DeepSeek。普通 HTTP 抓取继续可用，搜索需要另配提供商。Web 端保留原有账号和模型设置。详见[升级指南](../../docs/upgrade-guide/v0.2.3-alpha.4/zhengshuyun-desktop-routes/guide.zh.md)。

在「设置 → 账号 → API 密钥」可以选择默认桌面端 Key、自有模型 Key 和被分配的 Key。密钥卡片显示当前密钥的剩余额度，无额度上限时显示「不限额」。菜单显示 Key 名称，被分配的 Key 按分配方名称分组，每次打开都会刷新列表。Host 确认所选 Key 有支持工具调用的模型后，所有会话之后发起的整数云模型请求都会使用它。重启后恢复上次选择。切换失败时继续使用原 Key 和模型目录。服务端返回的报错会短暂显示在密钥卡片里，超时时可直接重试。授权过期后可「重新登录」，本机凭据未清理完成时可「重试退出」。如果当前会话的模型在所选 Key 下不可用，请重新选择模型。

Host 从 `/api/v1/me/desktop-api-keys/provision` 领取默认 Key，将当前使用的完整 Key 存入 Harness 凭据库。Host 每十分钟查询 `/v1/models`，点击「重试连接」会刷新当前选择。使用被分配的 Key 时，Host 在每次调用前确认分配关系和当前模型权限。无法确认授权时停止本次调用，并提示重试或切换 Key。需要恢复默认 Key 时，在「我的密钥」中选择「默认密钥」。密钥不可用或没有可用模型时，恢复授权后点「重试连接」。钱包余额和密钥额度分开提示，模型加载失败时仍可查看钱包。聊天错误保留 HTTP 状态和请求 ID，隐藏凭据。

登录后的模型选择器依次显示 `整数云`、`整数云 [Responses 协议]`、`整数云 [Anthropic 协议]`、`整数云 [Gemini 协议]`。第一组使用 Chat Completions。各组共用所选 Key，模型按 `supported_endpoints` 声明的端点进入对应分组。Gemini 分组要求模型支持原生流式端点 `/v1beta/models/{model}:streamGenerateContent`。`supported_endpoints` 缺失时进入 `整数云`，返回空数组时不入组。空组隐藏。新会话的默认路由失效时，按上述顺序匹配同名模型。没有同名模型时需手动选择。已有会话和第三方默认值保持原样。

会话里的推理深度取整数云模型目录和当前协议支持的交集。未手动选档时，菜单按 `high`、`xhigh`、`max`、`medium`、`low`、`minimal` 的顺序显示并使用模型支持的第一个档位。手动选择优先，包括支持的 `off`。目录未填写能力时，沿用 Harness 已支持的 `deepseek-flash`。推理与扣费由整数云网关处理。

如果按模型的最大输出量预留空间会导致默认压缩策略失效，桌面端会降低单次请求的输出上限。例如上下文为 131072、最大输出为 65536 时，默认预留 32768。小窗口模型即使降低输出上限也可能放不下默认的 65536 个压缩预留 token。此时可按[逐模型压缩配置](../../packages/compaction/compaction-basic/README.zh.md)为对应的提供商和模型设置 `modelPolicies[].headroomTokens`，其他模型仍用原配置。

经确认可使用本机整数云服务时，在 IDEA 的 `dev:desktop` 启动项设置 `ZHENGSHUYUN_API_ORIGIN=http://127.0.0.1:10022`。Logto 仍使用整数云的线上授权地址及受众。安装版忽略开发环境对接口地址和 Logto 客户端标识的覆盖。

整数云桌面安装版在模型请求和直连模型目录的 `User-Agent` 中使用 `zhengshuyun-harness/<已安装版本>`。版本不可用时，产品标识为 `zhengshuyun-harness`。Gemini 请求还会带上 Google SDK 自己的标识。直连模型目录拒绝重定向。
