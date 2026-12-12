---
kind: upgrade-guide
description: "整数云桌面端停用内置的 DeepSeek 直连和官方联网服务。"
---

# 整数云桌面端模型和联网服务

[English](guide.md) | 中文

## 变更

整数云桌面端过去隐藏了 DeepSeek 卡片，仍可能用到已保存的官方密钥。现在停用内置的 `deepseek-official`、`deepseek-account`、`web-search-deepseek` 和 `web-deepseek-api`。Web 设置和普通 HTTP 抓取仍可用。安装包自带的 `dsh` 命令默认使用桌面端数据目录。

## 迁移

1. 打开「设置 → 账号」登录或选择 API 密钥。如需直连，在「模型」中自行添加提供商。如果原有自定义提供商占用了保留名，请在桌面配置文件 `cordis.patch.yml` 的 `llm-pi-ai` 项下，修改 `config.providers` 中对应的名称。保留名包括 `deepseek-official`、`deepseek-account`、`zhengshuyun-manual`、`zhengshuyun`、`zhengshuyun-responses`、`zhengshuyun-messages` 和 `zhengshuyun-gemini`。
2. 新建对话，核对当前提供商和模型。应用会优先保留同名模型，找不到时需手动选择。已有对话仍使用已停用的路由时，请手动切换。
3. 如需联网搜索，另行配置搜索提供商。未配置时仍可通过 HTTP 抓取已知网址。
4. 安装包自带的命令默认使用 `~/.zhengshuyun-harness`。如果仍想使用其他目录下的配置，将 `DSH_HOME` 指向原目录即可。已有文件保留在原处。
