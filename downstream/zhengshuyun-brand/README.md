# 整数云品牌插件

在 DeepSeek Harness 的 Web 和桌面工作区将侧栏替换为整数云图标和名称，空白首页显示「整数云」。收起侧栏后保留展开按钮。桌面欢迎页、系统应用名和安装包由桌面外壳控制。浏览器标签页标题由 Web 构建配置控制。

## 安装

需要 DeepSeek Harness `0.2.3-alpha.3` 或更新的 `0.2.x`。在本目录运行 `pnpm pack` 生成 `zhengshuyun-dsh-brand-0.1.0.tgz`。

在 Web 或桌面工作区打开「插件」→「添加插件」，输入压缩包的绝对路径，安装后点「立即启用」。也可以用命令行安装。

```sh
dsh plugin --profile web add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
dsh plugin --profile desktop add /path/to/zhengshuyun-dsh-brand-0.1.0.tgz
```

安装到桌面端前，先启动桌面应用一次并完全退出。桌面应用菜单里的「管理 dsh 命令」可注册桌面自带的 `dsh`。安装完成后重新打开工作区。

## 插件保护

整数云分支将品牌插件作为内部组件运行，插件页隐藏该组件的卡片和详情，Host 继续保护其启用状态。启用品牌插件后，下游配置会停用随 DeepSeek 官方模型请求发送的 Session Log，并移除对应的设置入口。

下游停用会话反馈触发的日志上传，并移除反馈弹窗入口、`/feedback` 命令和左下角账号菜单的「意见反馈」。

## 在 IDEA 中运行 macOS 开发版

在 IDEA 里运行根目录 `package.json` 的 `dev:desktop`，项目 Node 版本使用 `24.22.3` 或仓库 `engines.node` 允许的其他版本。这个启动项直接打开 Electron 开发版。

欢迎页和 Dock 使用 `macos/` 中的整数云图片。macOS 开发版的窗口标题、应用菜单、关于面板、退出确认和启动失败提示使用整数云名称。工作区通过品牌插件显示整数云，换用新开发配置时可在插件页添加 `link:` 加本目录的绝对路径，在安装完成的弹窗中点「立即启用」。

## 桌面登录

内置品牌插件的安装版启动时启用插件。欢迎页和「账号与余额」使用整数云 Logto，账号、钱包和模型请求发往 `https://zhengshuyun.com`。整数云登录服务未启动时，安装版会显示启动错误。

Logto 原生应用登记 `http://127.0.0.1/oauth/callback`，不填端口。每次登录由系统分配空闲端口，桌面端用同一个带端口的回调地址发起授权和换取令牌。开发时可在 `dev:desktop` 设置 `ZHENGSHUYUN_LOGTO_CLIENT_ID` 指定公开 App ID。

通过浏览器授予 `offline_access` 后，整数云插件将续期令牌保存在 Harness 的本地凭据库。Host 重启时可识别已保存的授权，需要访问整数云时由插件续期。访问令牌保留在 Host 内存中。授权失效时需重新登录一次。

从桌面欢迎页登录成功后，整数云自动将工作区带到前台。本机回调页的「打开应用」按钮也可以通过 `dsh://open` 回到桌面端。

左下角菜单和「账号与余额」共用整数云登录状态。侧栏展开时显示「更多」或「已登录」，折叠时保留图标入口。菜单可打开「设置」和「账号与余额」。账号请求失败时仍可打开设置，并在「账号与余额」重试。设置页分别通过平台的 `/api/v1/me/detail` 和 `/api/v1/me/wallet/detail` 读取账号和钱包。余额加载失败时仍显示账号，设置页只收到用于显示的数据。

「模型」设置通过下游配置隐藏原版账号和 API 卡片。整数云网关连接后显示为只读提供商，用户仍可添加其他模型提供商。

登录或恢复会话时，Host 从 `/api/v1/me/desktop-api-keys/provision` 领取一次桌面端专用 Key，存入 Harness 凭据库。Host 每十分钟用已有 Key 读取 `/v1/models`，目录变化时才更新模型选择器。会话里的推理深度取自整数云模型目录声明。读取失败时保留上一次成功的目录，并记录 Host 日志。聊天错误卡片以「HTTP 状态码 - 后端原文」显示服务端提示。目录未填写能力时，沿用 Harness 已支持的 `deepseek-flash`。默认仍为上游的 DeepSeek Flash 时，优先选整数云的同名模型。推理与扣费由整数云网关处理。

也可在「设置 → 模型 → 添加模型提供商」选择下拉首项「整数云」，手填自己的 API Key。填好 Key 后可在保存前点击「获取可用模型」，默认从 `https://zhengshuyun.com/v1/models` 查询。未选择模型时默认使用 `deepseek-flash`。保存后，手填的 Key 与账号登录领取的专用 Key 在 Harness 凭据库中分开存放。

经确认可使用本机整数云服务时，在 IDEA 的 `dev:desktop` 启动项设置 `ZHENGSHUYUN_API_ORIGIN=http://127.0.0.1:10022`。Logto 仍使用整数云的线上授权地址及受众。
