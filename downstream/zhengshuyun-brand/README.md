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

## 停用

在工作区的「插件」页停用整个 `@zhengshuyun/dsh-brand` 组合包，即可恢复该配置原有的品牌。也可以用与安装时相同的 `--profile` 执行 `dsh plugin --profile web remove @zhengshuyun/dsh-brand` 卸载，桌面端将 `web` 换成 `desktop`。

## 在 IDEA 中运行 macOS 开发版

在 IDEA 里运行根目录 `package.json` 的 `dev:desktop`，项目 Node 版本使用 `24.22.3` 或仓库 `engines.node` 允许的其他版本。这个启动项直接打开 Electron 开发版。

欢迎页和 Dock 使用 `macos/` 中的整数云图片。工作区通过品牌插件显示整数云，换用新开发配置时可在插件页添加 `link:` 加本目录的绝对路径并启用。
