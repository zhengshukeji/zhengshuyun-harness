---
kind: upgrade-guide
description: "整数云移除两个自定义扩展点，仅正式版提供应用内更新。"
---

# 迁移整数云桌面端扩展

[English](guide.md) | 中文

## 变更

「工具箱」默认排在侧栏「自动化任务」之后，点击后在系统默认浏览器中打开。账号托管的提供商列在「添加模型提供商」下方。侧栏移除了 `sidebar.panellist.shortcuts` 插槽，`ui-settings-models` 移除了 `providerCards` 配置。

只有配置了稳定更新源的正式版提供应用内更新。开发版和没有更新源的安装包隐藏更新入口。

## 迁移

内置插件已完成迁移。使用自定义插件或配置的用户请在重启前检查以下内容。

1. 独立页面注册到 `main`，再将对应图标注册到 `sidebar.panellist`。图标的 `id` 与页面的 `key` 必须一致。仅需在侧栏底部显示的操作可注册到 `sidebar.footer.action`。
2. 删除 `ui-settings-models` 补丁中的 `config.providerCards`。在配置中停用不用的提供商。如需展示插件自行托管的提供商，可用 `settings.models.footer` 追加只读列表。该插槽无法隐藏或锁定其他插件的卡片。
3. 桌面客户端原来调用 `updates.brand`、`/api/zhengshuyun/desktop-update` 或 `/api/zhengshuyun/desktop-update-download` 的地方改用 `window.dshDesktop.updates.open()`。没有更新源时，调用会直接返回，不会打开弹窗或浏览器。安装包可通过 `window.dshDesktop.updates.channels` 读取当前通道，主进程会拒绝切换通道和解锁每夜版的请求。

重启后，收起侧栏并打开「工具箱」，再到「设置 → 模型」确认自己添加的提供商仍可编辑。
