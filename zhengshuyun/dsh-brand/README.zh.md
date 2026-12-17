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

正式签名并公证的版本在应用菜单提供「检查更新」，下载和安装都由用户确认。未签名或未公证的包可通过应用菜单检查版本并打开[整数云桌面端下载页](https://zhengshuyun.com/harness)。

将 `<target>` 替换为 `mac-arm64` 或 `mac-x64`。在 `apps/desktop/.desktop-build/targets/<target>-zhengshuyun/artifacts/` 找到带版本号的 DMG、ZIP、ZIP 的 blockmap 和 `stable-mac.yml`。保留原文件名，上传到 `assets.zhengshuyun.com` 上的 `zhengshuyun-harness/<target>/`。把同目录的 `latest.dmg` 更新为新 DMG，供官网下载。确认带版本号的文件可访问后再发布 `stable-mac.yml`，并刷新 `stable-mac.yml` 和 `latest.dmg` 的 CDN 缓存。历史版本按原文件名保留。

## 打包 Windows x64 桌面端

在 Windows x64 打包机上，在 `apps/desktop/.env.windows` 配置整数云专用的 `DSH_DESKTOP_APP_ID` 和代码签名凭据。各版本使用同一个应用 ID 及签名证书发布者身份。按现有流程准备 Windows 签名工具。[Windows 签名配置](../../apps/desktop/windows-signing/README.zh.md)

```powershell
$env:DSH_DESKTOP_BRAND = 'zhengshuyun'
pnpm run package:desktop:win:x64 -- --build-version 1.2.0
```

在 `apps/desktop/.desktop-build/targets/win-x64-zhengshuyun/artifacts/` 找到带版本号的 EXE、对应的 blockmap 和 `stable.yml`。保留 EXE 和 blockmap 的原文件名，上传到 `assets.zhengshuyun.com` 的 `zhengshuyun-harness/win-x64/`。把同目录的 `latest.exe` 更新为新 EXE，供官网下载。确认带版本号的文件可访问后再发布 `stable.yml`，并刷新 `stable.yml` 和 `latest.exe` 的 CDN 缓存。

应用和快捷方式显示为「整数云」，安装目录和更新缓存独立。Harness 配置和聊天记录默认存放在 `%USERPROFILE%\.zhengshuyun-harness`。未签名版可通过应用菜单检查版本并打开官网下载页。

## 发布供手动下载安装的版本

各架构完成安装包打包后，产物目录会生成 `version.json`，内容为本次安装包的版本号。未签名的安装包通过对应的 `package:desktop:*:unsigned` 命令生成，产物位于 `unsigned-artifacts/`。先把对应架构的安装包上传并更新 `latest.dmg` 或 `latest.exe`，确认下载可用后再把 `version.json` 上传到同一 OSS 目录并刷新 CDN 缓存。签名版的应用内更新继续使用 `stable-mac.yml` 或 `stable.yml`。

打发布标签前先更新[变更日志](../../CHANGELOG.md)。[标签打包工作流](../../.github/workflows/zhengshuyun-desktop-package.yml)只接受 `vX.Y.Z` 正式版标签。应用菜单和工作区也跳过预发布版本。内置 Harness 使用工作区的包版本。手动构建安装包时，通过 `--build-version` 指定发版版本。Apple 芯片 Mac、Intel Mac 和 Windows x64 各自构建并发布。[打包任务](../../.github/workflows/zhengshuyun-desktop-target.yml)检查包内的 `dsh`、默认目录、自定义目录及账号服务。[发布脚本](publish-unsigned.mjs) 将带版本号的安装包和官网的 `latest` 文件按 8 MiB 分片上传，每次最多并发上传 4 片。脚本用 `ossutil hash crc64` 计算本地安装包的 CRC64，向官网下载地址发送 `HEAD` 请求，核对文件名、大小和 OSS 返回的整包 CRC64，无需重新下载安装包。带版本号的安装包校验通过后才更新 `latest`，对 `latest` 做同样的校验，通过后才发布 `version.json`。同一版本只允许重试相同内容。工作区下载使用带版本号的地址，拒绝分段响应。下载时浏览器按 `Content-Disposition` 保存带版本号的文件名。仓库变量 `ALIYUN_OIDC_PROVIDER_ARN` 和 `ALIYUN_OSS_ROLE_ARN` 指定上传使用的身份提供商和角色。

标签打包时，[更新日志脚本](write-release-notes.mjs) 读取 `CHANGELOG.md` 中对应 `## vX.Y.Z` 下的每条 `- ` 列表项，按原顺序写入 `version.json` 的 `releaseNotes` 字符串数组。工作区的「发现新版本」弹窗逐条显示纯文本，内容过长时可滚动查看。旧清单或空列表不显示「本次更新」。

## 桌面登录

欢迎页和设置中的「账号」使用整数云 Logto，账号、钱包和模型请求发往 `https://zhengshuyun.com`。欢迎页选择「稍后配置」可直接进入工作区。整数云登录服务未启动时，安装版会显示启动错误。

Logto 原生应用登记 `http://127.0.0.1/oauth/callback`，不填端口。每次登录由系统分配空闲端口，桌面端用同一个带端口的回调地址发起授权和换取令牌。开发时可在 `dev:desktop` 设置 `ZHENGSHUYUN_LOGTO_CLIENT_ID` 指定公开 App ID。

通过浏览器授予 `offline_access` 后，整数云插件将续期令牌保存在 Harness 的本地凭据库。Host 重启时可识别已保存的授权，需要访问整数云时由插件续期。访问令牌保留在 Host 内存中。授权失效时需重新登录一次。

从桌面欢迎页登录成功后，整数云自动将工作区带到前台。登录成功的回调页会尝试唤起桌面端，安装版使用 `zhengshuyun-harness://open`，开发版使用 `dsh://open`。浏览器可能显示确认框或拦截自动唤起，回调页保留「打开应用」按钮。

左下角菜单和「账号」页共用整数云登录状态。从欢迎页或账号菜单登录后，侧栏会自动显示头像和昵称，折叠时只显示头像。打开菜单会刷新账号，选择「登录」会打开浏览器。账号资料来自 `/api/v1/me/detail`。「账号」页同时读取 `/api/v1/me/wallet/detail`，余额加载失败时仍显示账号。

「设置 → 通用设置 → 版本与更新」显示已安装的整数云桌面端版本。Apple 芯片 Mac、Intel Mac 和 Windows x64 的手动安装版默认在工作区启动时向 `assets.zhengshuyun.com` 查询本机架构的 `version.json`，每次检查结束后隔 10 分钟再查，每个新版本只提醒一次。发现新版本后，侧栏左下角会保留更新入口，可直接开始下载，下载完成后点击可打开所在文件夹。也可在通用设置或左下角菜单点「检查更新」。安装包默认保存到系统的「下载」文件夹。Windows 的下载目录为 UNC 共享路径（如 Parallels 的 `\\Mac\Home\Downloads`）时，安装包保存在 `%LOCALAPPDATA%\zhengshuyun-harness\Downloads`，以便写入 Windows 下载来源标记。下载完成后，弹窗显示完整路径。弹窗显示实际下载量，下载完成、失败或确认取消前会一直保留。确认「取消下载」后会清理未完成的文件。应用窗口最小化或隐藏时继续下载。下载完成后可选「打开所在文件夹」或「稍后安装」，安装仍由用户手动完成。

使用 v1.2.8 及更早版本的 Intel Mac 用户，请先在应用菜单点「检查更新」，到官网下载 Intel 版并手动安装一次。之后，工作区会自动提醒新版本。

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
