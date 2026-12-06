# 整数云品牌插件

[English](README.md) | 中文

在 DeepSeek Harness 的 Web 和桌面工作区将侧栏替换为整数云图标和名称，空白首页标题为「今天想做什么？」。收起侧栏后保留展开按钮。桌面欢迎页、系统应用名和安装包由桌面外壳控制。浏览器标签页标题由 Web 构建配置控制。

## 安装

品牌插件以 DeepSeek Harness `0.2.3-alpha.3` 为基线。桌面登录和模型设置使用本仓库构建的版本。在本目录运行 `pnpm pack` 可生成 `zhengshuyun-dsh-brand-0.1.0.tgz`。

在 Web 或桌面工作区打开「插件」→「添加插件」，输入压缩包的绝对路径，安装后点「立即启用」。也可以用命令行安装。

```sh
dsh plugin --profile web add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
dsh plugin --profile desktop add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
```

安装到桌面端前，先启动桌面应用一次并完全退出。桌面应用菜单里的「管理 dsh 命令」可注册桌面自带的 `dsh`。安装完成后重新打开工作区。

## 插件保护

整数云分支将品牌插件作为内部组件运行，插件页隐藏该组件的卡片和详情，Host 继续保护其启用状态。启用品牌插件后，下游配置会停用随 DeepSeek 官方模型请求发送的 Session Log，并移除对应的设置入口。

下游停用会话反馈触发的日志上传和桌面产品统计，并移除反馈弹窗入口、`/feedback` 命令和左下角账号菜单的「意见反馈」。

## 在 IDEA 中运行 macOS 开发版

在 IDEA 里运行根目录 `package.json` 的 `dev:desktop`，项目 Node 版本使用 `24.22.3` 或仓库 `engines.node` 允许的其他版本。这个启动项直接打开 Electron 开发版。

欢迎页和 Dock 使用 `macos/` 中的整数云图片。macOS 开发版会自动加载本目录的插件，新建开发配置时可以直接进入欢迎页。

## 打包 macOS 桌面版

在仓库根目录构建本地安装验证用的应用目录。

```sh
DSH_DESKTOP_BRAND=zhengshuyun pnpm run package:desktop:mac:arm64:unsigned -- --dir
```

应用位于 `apps/desktop/.desktop-build/targets/mac-arm64-zhengshuyun/unsigned-artifacts/mac-arm64/整数云.app`，内置账号、钱包和模型插件。正式发布需配置整数云应用 ID、签名和公证凭据，在相同环境变量下运行对应架构的 `package:desktop:mac:arm64` 或 `package:desktop:mac:x64`。各版本使用同一个应用 ID 和 Developer ID 团队。安装版默认将 Harness 配置和聊天记录保存在 `~/.zhengshuyun-harness` 下，启动时可通过 `DSH_HOME` 指定其他数据目录。

正式签名并公证的版本在应用菜单提供「检查更新」，下载和安装都由用户确认。未签名或未公证的包可手动检查版本，发现新版时可打开[整数云桌面端下载页](https://zhengshuyun.com/harness)。

在 `apps/desktop/.desktop-build/targets/mac-<架构>-zhengshuyun/artifacts/` 找到带版本号的 DMG、ZIP、ZIP 的 blockmap 和 `stable-mac.yml`。保留原文件名，上传到 `assets.zhengshuyun.com` 对应的 `zhengshuyun-harness/mac-arm64/` 或 `zhengshuyun-harness/mac-x64/`。把同目录的 `latest.dmg` 更新为新 DMG，供官网下载。确认带版本号的文件可访问后再发布 `stable-mac.yml`，并刷新 `stable-mac.yml` 和 `latest.dmg` 的 CDN 缓存。历史版本按原文件名保留。

## 打包 Windows x64 桌面端

在 Windows x64 打包机上，在 `apps/desktop/.env.windows` 配置整数云专用的 `DSH_DESKTOP_APP_ID` 和代码签名凭据。各版本使用同一个应用 ID 及签名证书发布者身份。按现有流程准备 Windows 签名工具。[Windows 签名配置](../../apps/desktop/windows-signing/README.zh.md)

```powershell
$env:DSH_DESKTOP_BRAND = 'zhengshuyun'
pnpm run package:desktop:win:x64
```

在 `apps/desktop/.desktop-build/targets/win-x64-zhengshuyun/artifacts/` 找到带版本号的 EXE、对应的 blockmap 和 `stable.yml`。保留 EXE 和 blockmap 的原文件名，上传到 `assets.zhengshuyun.com` 的 `zhengshuyun-harness/win-x64/`。把同目录的 `latest.exe` 更新为新 EXE，供官网下载。确认带版本号的文件可访问后再发布 `stable.yml`，并刷新 `stable.yml` 和 `latest.exe` 的 CDN 缓存。

应用和快捷方式显示为「整数云」，安装目录和更新缓存独立。Harness 配置和聊天记录默认存放在 `%USERPROFILE%\.zhengshuyun-harness`。未签名版也能手动检查版本，并在发现新版时打开官网下载页。

## 发布供手动下载安装的版本

各架构完成安装包打包后，产物目录会生成 `version.json`，内容为本次安装包的版本号。未签名的安装包通过对应的 `package:desktop:*:unsigned` 命令生成，产物位于 `unsigned-artifacts/`。先把对应架构的安装包上传并更新 `latest.dmg` 或 `latest.exe`，确认下载可用后再把 `version.json` 上传到同一 OSS 目录并刷新 CDN 缓存。签名版的应用内更新继续使用 `stable-mac.yml` 或 `stable.yml`。

[标签打包工作流](../../.github/workflows/zhengshuyun-desktop-package.yml)要求标签版本与桌面端版本一致。OSS 任务从 Actions 取三个平台的无签名安装包，先按带版本号的文件名上传，再更新各平台下载入口，最后写入版本清单。它读取仓库变量 `ALIYUN_OIDC_PROVIDER_ARN` 和 `ALIYUN_OSS_ROLE_ARN`，用指定的身份提供商和角色获取临时上传凭据。

## 桌面登录

欢迎页和「账号与余额」使用整数云 Logto，账号、钱包和模型请求发往 `https://zhengshuyun.com`。欢迎页选择「稍后配置」可直接进入工作区。整数云登录服务未启动时，安装版会显示启动错误。

Logto 原生应用登记 `http://127.0.0.1/oauth/callback`，不填端口。每次登录由系统分配空闲端口，桌面端用同一个带端口的回调地址发起授权和换取令牌。开发时可在 `dev:desktop` 设置 `ZHENGSHUYUN_LOGTO_CLIENT_ID` 指定公开 App ID。

通过浏览器授予 `offline_access` 后，整数云插件将续期令牌保存在 Harness 的本地凭据库。Host 重启时可识别已保存的授权，需要访问整数云时由插件续期。访问令牌保留在 Host 内存中。授权失效时需重新登录一次。

从桌面欢迎页登录成功后，整数云自动将工作区带到前台。登录成功的回调页会尝试唤起桌面端，安装版使用 `zhengshuyun-harness://open`，开发版使用 `dsh://open`。浏览器可能显示确认框或拦截自动唤起，回调页保留「打开应用」按钮。

左下角菜单和「账号与余额」共用整数云登录状态。未登录时，菜单中的「登录」直接打开浏览器。登录后，侧栏显示账号头像和昵称，折叠时保留头像入口。账号资料来自 `/api/v1/me/detail`；「账号与余额」同时读取 `/api/v1/me/wallet/detail`，余额加载失败时仍显示账号。

左下角菜单的「联系客服」在系统浏览器打开[整数云客服页](https://zhengshuyun.com/contact)。桌面端和浏览器均可在未登录时使用。

左下角菜单和「账号与余额」都提供退出登录，确认后清除本机授权和对应的桌面端专用 Key。「账号与余额」也可切换账号，确认后先退出，再通过 Logto 重新登录。取消新账号登录后，桌面端处于未登录状态。手填的 API Key 独立存放，仍可使用。

「模型」设置通过下游配置隐藏原版账号和 API 卡片。整数云网关连接后显示为只读提供商。模型选择器区分登录账号和手填 API Key，用户仍可添加其他提供商。

登录或恢复会话时，Host 从 `/api/v1/me/desktop-api-keys/provision` 领取桌面端专用 Key，存入 Harness 凭据库。Host 每十分钟用已有 Key 读取 `/v1/models`。网关拒绝 Key 时重新领取一次。模型同步失败时保留上一次成功的目录和本机 Key，新 Key 通过目录查询后才用于同步。需要处理连接或 Key 故障时，「账号与余额」的余额卡片提供重试或管理密钥入口。聊天错误卡片显示 HTTP 状态码和网关提示。

登录后的模型选择器依次显示 `整数云`、`整数云 [Responses 协议]`、`整数云 [Anthropic 协议]`、`整数云 [Gemini 协议]`。第一组使用 Chat Completions。各组共用桌面端专用 Key，模型按 `supported_endpoints` 声明的端点进入对应分组。Gemini 分组要求模型支持原生流式端点 `/v1beta/models/{model}:streamGenerateContent`。`supported_endpoints` 缺失时进入 `整数云`，返回空数组时不入组。空组隐藏。默认仍为上游的 DeepSeek Flash 时，切换到首个可用组，组内优先选择同名模型。

会话里的推理深度取自整数云模型目录。未手动选档时，菜单直接显示并使用该模型支持的最高档，已有显式选择继续生效。目录未填写能力时，沿用 Harness 已支持的 `deepseek-flash`。推理与扣费由整数云网关处理。

也可在「设置 → 模型 → 添加模型提供商」选择下拉首项「整数云」，手填自己的 API Key。填好 Key 后可在保存前点击「获取可用模型」，默认从 `https://zhengshuyun.com/v1/models` 查询。未选择模型时默认使用 `deepseek-flash`。使用默认网关时，已声明推理档位的模型默认使用最高档。提供商配置或会话中明确选定的档位仍然生效。保存后，手填的 Key 与账号登录领取的专用 Key 在 Harness 凭据库中分开存放。

经确认可使用本机整数云服务时，在 IDEA 的 `dev:desktop` 启动项设置 `ZHENGSHUYUN_API_ORIGIN=http://127.0.0.1:10022`。Logto 仍使用整数云的线上授权地址及受众。

桌面应用发往整数云线上模型网关的 Chat、Responses 和模型列表请求携带 `User-Agent: zhengshuyun-harness/<桌面应用版本>`。Messages 请求使用适配器的 Harness 标识。
