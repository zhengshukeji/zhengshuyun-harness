# 整数云联网

[English](README.md) | 中文

桌面端默认通过整数云提供 Harness 的 [`web_search` 和 `web_fetch`](../../packages/web/tool-web/README.zh.md)。每个搜索词和每次云端抓取各发起一次请求，使用[桌面账号](../dsh-brand/README.zh.md)当前选择的 API Key 按次计费。切换 Key 后，下一次请求使用新 Key。

在「插件 → 内置 → 网页搜索与获取」中分别选择搜索和抓取提供方。Harness 保存并应用你的选择。选择 HTTP 抓取后，`web_fetch` 也从本机访问网址。整数云联网没有独立的插件入口或密钥设置。

对于公开网页，工具说明引导模型先调用 `web_fetch`。工具不可用、调用失败或没有有效正文时，模型可以另行调用 `web_fetch_local`。插件不会自动重试。

用户指定本机或内网网址时，模型应直接使用 `web_fetch_local`。如果模型误用整数云抓取，插件会在发送请求前识别本机和内网 IP、单段主机名（如 `localhost`）以及以 `.localhost`、`.local`、`.lan` 或 `.internal` 结尾的域名，提示模型改用本机抓取。插件不查询 DNS，其他域名即使在本机解析到内网 IP，也会提交给整数云。

`web_fetch_local` 复用 Harness 的匿名 HTTP 抓取，不使用整数云 API Key 或浏览器 Cookie，也不产生整数云抓取费用。抓取到的内容会进入对话并发送给当前模型。

插件向 [`ctx.web`](../../packages/web/web/README.zh.md) 注册两个 ID 为 `zhengshuyun` 的提供方。搜索向整数云 `POST /v1/tools/search` 发送搜索词和结果数量，抓取向 `POST /v1/tools/fetch` 发送网址。插件不附加原始对话。搜索结果沿用来源卡片，抓取返回正文。

插件在每次使用分配的 Key 前核验授权，退出登录会取消进行中的云端请求。网关拒绝请求时，请检查当前 Key 的分组是否可用 `web-search` 和 `web-fetch`。
