---
description: "在整数云桌面端生成、编辑和找回图片，以及维护内置图片工具。"
kind: "package-bundle"
---

# 整数云 AI 图片

[English](README.md) | 中文

## 概要

在整数云桌面端的对话里生成新图，或编辑已有图片并另存一份。桌面端内置图片工具，首次默认启用。你可以在「设置 → 插件管理」中关闭或重新开启。

## 目录

- [使用图片工具](#use-this-package)
- [内置方式](#understand-the-implementation)
- [模型行为](#model-experience)
- [使用限制](#known-limitations-and-deferred-work)
- [维护说明](#dev-note)

<a id="use-this-package"></a>
## 使用图片工具

桌面端[自动迁移旧版设置](../../docs/upgrade-guide/v0.2.3-alpha.4/zhengshuyun-dsh-image/guide.zh.md)，无需卸载或重装。登录整数云，选择有图片模型权限的 API Key，直接在对话中提出要求。

- 生图（`generate_image`）可以说「画一张竖版咖啡店海报，浅米色背景，阳光照在一杯冰美式上，顶部写『今天慢一点』」。
- 改图（`edit_image`）可以说「把会话目录里的咖啡.png 改成水彩风格，保留杯子上的标志和原来的构图」。

**选好模型并提交后，按所选模型生成一张并计费。** 跳过选择或点击「刷新模型列表」都不会生成图片。生图和改图按 Key 共享 10 分钟的模型缓存。选择期间切换 Key 会要求重新选择模型。

图片会保存到会话目录并显示在聊天中。目录写入失败时，可以从聊天附件另存。等待中断或没有拿到文件时，请先查看[创作记录](https://zhengshuyun.com/console/ai/creation-tasks)，在生成后 24 小时内下载原图。重新生成会另行计费。

<a id="understand-the-implementation"></a>
## 内置方式

<details>
<summary>查看加载与请求流程</summary>

[品牌构建配置](../dsh-brand/desktop-build.mjs)指定本目录。[开发版](../../apps/desktop/scripts/development-project.ts)直接链接此目录，打包时按[包清单](package.json)的 `files` 复制运行文件。[桌面启动逻辑](../../apps/desktop/src/project-manager.ts)记录首次启用状态，后续保留用户的开关选择。[插件补丁](cordis.patch.yml)加载 `dsh-image`。

[工具入口](index.js)负责选择模型和保存图片。[请求模块](image-request.js)优先异步提交，每 5 秒按任务号查询一次。提交时网络中断会复用原 Key、接口、请求内容和幂等键重试一次。查单或下载失败不会重新生成。

</details>

<a id="model-experience"></a>
## 模型行为

工具说明要求助手把文字和布局写进提示词，原样交付生成结果。只有用户明确要求时，助手才继续加工图片。

<a id="known-limitations-and-deferred-work"></a>
## 使用限制

- 每张输入图最多 25 MiB。局部编辑需提供透明 PNG 遮罩，透明区域为修改范围。带遮罩时只列出支持同步改图的模型，所选模型还需支持遮罩。
- 默认最多等待生成 10 分钟。停止等待或超时后，平台仍可能完成任务并计费。排查时请保留提示中的任务号和请求 ID。

<a id="dev-note"></a>
## 维护说明

只在本仓库的 `zhengshuyun/dsh-image/` 维护源码，随整数云桌面端发布。新增运行文件时更新 `package.json` 的 `files`。从仓库根目录运行 `node zhengshuyun/dsh-image/check.mjs` 可离线检查插件。检查脚本和文档不随安装包分发。
