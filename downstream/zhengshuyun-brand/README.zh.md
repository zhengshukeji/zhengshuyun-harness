# 整数云品牌插件

[English](README.md) | 中文

在 DeepSeek Harness 的 Web 和桌面工作区将侧栏替换为整数云图标和名称，空白首页标题为「今天想做什么？」。收起侧栏后保留展开按钮。桌面欢迎页、系统应用名和安装包由桌面外壳控制。浏览器标签页标题由 Web 构建配置控制。

「设置 → 通用设置 → 工作步骤展示」默认为「标准」，「工作步骤收起时机」默认为「下次有新消息时」。已有选择优先使用。

新会话默认开启「智能体团队协作」。已有会话沿用原设置。

侧栏保留「工具箱」入口，点击展开菜单可直达「技能市场」「无限画布」「模型榜单」和「全部工具」；「更多」菜单包含未固定的侧栏面板、「插件」及「定制服务」入口。桌面端使用默认浏览器打开链接，Web 端使用新标签页打开。

## 安装

品牌插件以 DeepSeek Harness `0.2.3-alpha.3` 为基线。桌面登录和模型设置使用本仓库构建的版本。在本目录运行 `pnpm pack` 可生成 `zhengshuyun-dsh-brand-0.1.0.tgz`。

在 Web 或桌面工作区打开「设置」→「插件管理」→「添加插件」，输入压缩包的绝对路径，安装后点「立即启用」。也可以用命令行安装。

```sh
dsh plugin --profile web add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
dsh plugin --profile desktop add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
```

安装到桌面端前，先启动桌面应用一次并完全退出。桌面应用菜单里的「管理 dsh 命令」可注册桌面自带的 `dsh`。安装完成后重新打开工作区。

## 插件保护

从设置打开「插件管理」。左侧栏的「更多」可以打开未固定的入口，或将它们固定回侧栏。

整数云分支将品牌插件作为内部组件运行，插件页隐藏该组件的卡片和详情，Host 继续保护其启用状态。启用品牌插件后，下游配置会停用随 DeepSeek 官方模型请求发送的 Session Log，并移除对应的设置入口。

下游停用会话反馈触发的日志上传和桌面产品统计，并移除反馈弹窗入口、`/feedback` 命令和左下角账号菜单的「意见反馈」。

## 在 IDEA 中运行 macOS 开发版

在 IDEA 里运行根目录 `package.json` 的 `dev:desktop`，项目 Node 版本使用 `24.22.3` 或仓库 `engines.node` 允许的其他版本。这个启动项直接打开 Electron 开发版。

欢迎页和 Dock 使用 `macos/` 中的整数云图片。macOS 开发版会自动加载本目录的插件，新建开发配置时可以直接进入欢迎页。

## 打包 Apple 芯片 Mac 桌面版

在仓库根目录构建本地安装验证用的应用目录。

```sh
DSH_DESKTOP_BRAND=zhengshuyun pnpm run package:desktop:mac:arm64:unsigned -- --dir
```

应用位于 `apps/desktop/.desktop-build/targets/mac-arm64-zhengshuyun/unsigned-artifacts/mac-arm64/整数云.app`，内置账号、钱包和模型插件。正式发布需配置整数云应用 ID、签名和公证凭据，在相同环境变量下运行 `package:desktop:mac:arm64`，通过 `--build-version` 指定整数云发版版本。各版本使用同一个应用 ID 和 Developer ID 团队。安装版默认将 Harness 配置和聊天记录保存在 `~/.zhengshuyun-harness` 下，启动时可通过 `DSH_HOME` 指定其他数据目录。

正式签名并公证的版本在应用菜单提供「检查更新」，下载和安装都由用户确认。未签名或未公证的包可通过应用菜单检查版本并打开[整数云桌面端下载页](https://zhengshuyun.com/harness)。

在 `apps/desktop/.desktop-build/targets/mac-arm64-zhengshuyun/artifacts/` 找到带版本号的 DMG、ZIP、ZIP 的 blockmap 和 `stable-mac.yml`。保留原文件名，上传到 `assets.zhengshuyun.com` 上的 `zhengshuyun-harness/mac-arm64/`。把同目录的 `latest.dmg` 更新为新 DMG，供官网下载。确认带版本号的文件可访问后再发布 `stable-mac.yml`，并刷新 `stable-mac.yml` 和 `latest.dmg` 的 CDN 缓存。历史版本按原文件名保留。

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

打发布标签前先更新[变更日志](../../CHANGELOG.md)。[标签打包工作流](../../.github/workflows/zhengshuyun-desktop-package.yml)从 `v<版本号>` 标签读取桌面端版本。内置 Harness 使用工作区的包版本。手动构建安装包时，通过 `--build-version` 指定发版版本。Apple 芯片 Mac 和 Windows x64 各自构建并发布。每个架构的安装包检查通过后，[发布任务](../../.github/workflows/zhengshuyun-desktop-target.yml)用临时凭据先上传该架构的最新版安装包，再更新其 `version.json`。下载时浏览器按 `Content-Disposition` 保存带版本号的文件名。仓库变量 `ALIYUN_OIDC_PROVIDER_ARN` 和 `ALIYUN_OSS_ROLE_ARN` 指定上传使用的身份提供商和角色。

## 桌面登录

欢迎页和设置中的「账号」使用整数云 Logto，账号、钱包和模型请求发往 `https://zhengshuyun.com`。欢迎页选择「稍后配置」可直接进入工作区。整数云登录服务未启动时，安装版会显示启动错误。

Logto 原生应用登记 `http://127.0.0.1/oauth/callback`，不填端口。每次登录由系统分配空闲端口，桌面端用同一个带端口的回调地址发起授权和换取令牌。开发时可在 `dev:desktop` 设置 `ZHENGSHUYUN_LOGTO_CLIENT_ID` 指定公开 App ID。

通过浏览器授予 `offline_access` 后，整数云插件将续期令牌保存在 Harness 的本地凭据库。Host 重启时可识别已保存的授权，需要访问整数云时由插件续期。访问令牌保留在 Host 内存中。授权失效时需重新登录一次。

从桌面欢迎页登录成功后，整数云自动将工作区带到前台。登录成功的回调页会尝试唤起桌面端，安装版使用 `zhengshuyun-harness://open`，开发版使用 `dsh://open`。浏览器可能显示确认框或拦截自动唤起，回调页保留「打开应用」按钮。

左下角菜单和「账号」页共用整数云登录状态。从欢迎页或账号菜单登录后，侧栏会自动显示头像和昵称，折叠时只显示头像。打开菜单会刷新账号，选择「登录」会打开浏览器。账号资料来自 `/api/v1/me/detail`。「账号」页同时读取 `/api/v1/me/wallet/detail`，余额加载失败时仍显示账号。

「设置 → 通用设置 → 版本与更新」显示已安装的整数云桌面端版本。Apple 芯片 Mac 和 Windows x64 的手动安装版在工作区启动时检查一次，每次检查结束后隔 10 分钟再查，每个新版本只提醒一次。也可在通用设置或左下角菜单点「检查更新」。点「下载更新」会将安装包保存到系统的「下载」文件夹。弹窗显示实际下载量，下载完成、失败或确认取消前会一直保留。确认「取消下载」后会清理未完成的文件。应用窗口最小化或隐藏时继续下载。下载完成后可选「打开所在文件夹」或「稍后安装」，安装仍由用户手动完成。

左下角菜单的「邀请奖励」「帮助文档」「联系客服」「关于我们」分别在系统浏览器打开[邀请奖励页](https://zhengshuyun.com/console/referral)、[帮助文档](https://zhengshuyun.com/docs)、[整数云客服页](https://zhengshuyun.com/contact)和[关于我们](https://zhengshuyun.com/about)。这些入口和更新检查在未登录时也可使用。

左下角菜单和「账号」页都提供退出登录，确认后清除本机授权、Key 选择和已存储的整数云 Key。「账号」页也可切换账号，确认后先退出，再通过 Logto 重新登录。取消新账号登录后，桌面端处于未登录状态。

「模型」设置隐藏原版账号和 API 卡片。登录后，整数云显示为只读提供商。通过「添加模型提供商」配置第三方提供商。

在「设置 → 账号 → API 密钥」可以选择默认桌面端 Key、自有模型 Key 和被分配的 Key。密钥卡片显示当前密钥的剩余额度，无额度上限时显示「不限额」。菜单显示 Key 名称，被分配的 Key 按分配方名称分组，每次打开都会刷新列表。Host 确认所选 Key 有支持工具调用的模型后，所有会话之后发起的整数云模型请求都会使用它。重启后恢复上次选择。切换失败时继续使用原 Key 和模型目录。服务端返回的报错会短暂显示在密钥卡片里，超时时可直接重试。登录失效时弹窗提供「重新登录」。如果当前会话的模型在所选 Key 下不可用，请重新选择模型。

Host 从 `/api/v1/me/desktop-api-keys/provision` 领取默认 Key，将当前使用的完整 Key 存入 Harness 凭据库。Host 每十分钟查询 `/v1/models`，点击「重试连接」会刷新当前选择。使用被分配的 Key 时，Host 在每次模型调用前检查分配关系。无法确认授权时停止本次调用，并提示重试或切换 Key。需要恢复默认 Key 时，在「我的密钥」中选择「默认密钥」。聊天错误会在有 HTTP 状态码和网关提示时一并显示。

登录后的模型选择器依次显示 `整数云`、`整数云 [Responses 协议]`、`整数云 [Anthropic 协议]`、`整数云 [Gemini 协议]`。第一组使用 Chat Completions。各组共用所选 Key，模型按 `supported_endpoints` 声明的端点进入对应分组。Gemini 分组要求模型支持原生流式端点 `/v1beta/models/{model}:streamGenerateContent`。`supported_endpoints` 缺失时进入 `整数云`，返回空数组时不入组。空组隐藏。默认仍为上游的 DeepSeek Flash 时，切换到首个可用组，组内优先选择同名模型。

会话里的推理深度取自整数云模型目录。未手动选档时，菜单按 `high`、`xhigh`、`max`、`medium`、`low`、`minimal` 的顺序显示并使用模型支持的第一个档位。手动选择优先，包括支持的 `off`。目录未填写能力时，沿用 Harness 已支持的 `deepseek-flash`。推理与扣费由整数云网关处理。

经确认可使用本机整数云服务时，在 IDEA 的 `dev:desktop` 启动项设置 `ZHENGSHUYUN_API_ORIGIN=http://127.0.0.1:10022`。Logto 仍使用整数云的线上授权地址及受众。

整数云桌面安装版在模型请求和直连模型目录的 `User-Agent` 中使用 `zhengshuyun-harness/<已安装版本>`。版本不可用时，产品标识为 `zhengshuyun-harness`。Gemini 请求还会带上 Google SDK 自己的标识。直连模型目录拒绝重定向。
