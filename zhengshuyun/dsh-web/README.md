# Integer Cloud web access

English | [中文](README.zh.md)

Desktop uses Integer Cloud by default for the Harness [`web_search` and `web_fetch` tools](../../packages/web/tool-web/README.md). Each query and each cloud fetch makes one billable request using the API key selected in your [desktop account](../dsh-brand/README.md). Switching keys takes effect on the next request.

Choose providers separately under **Plugins → Built-in → Web search and fetch**. Harness saves and applies your selections. Choosing HTTP fetch makes `web_fetch` load URLs from your computer as well. Integer Cloud web access has no separate plugin entry or key setting.

For public pages, the tool description directs the model to try `web_fetch` first. If the tool is unavailable, fails, or returns no usable content, the model can call `web_fetch_local` separately. The plugin never retries automatically.

For local and intranet URLs you request, the model should use `web_fetch_local` directly. If it tries Integer Cloud first, the plugin stops the request and directs the model to local fetch for local or private IP addresses, single-label hosts such as `localhost`, and names ending in `.localhost`, `.local`, `.lan`, or `.internal`. The plugin skips DNS lookups, so it sends other names to Integer Cloud even if they resolve to private addresses on your computer.

`web_fetch_local` uses the anonymous Harness HTTP provider without your Integer Cloud API key or browser cookies. It incurs no Integer Cloud fetch charge. Page content enters the conversation and goes to the current model.

The plugin registers search and fetch providers with [`ctx.web`](../../packages/web/web/README.md), both under the ID `zhengshuyun`. Search sends the query and result count to Integer Cloud at `POST /v1/tools/search`. Fetch sends the URL to `POST /v1/tools/fetch`. Neither adds the conversation. Search uses the existing source cards and fetch returns page text.

Each call with an assigned key checks the assignment. Signing out cancels cloud requests in progress. If the gateway denies access, check whether the key's groups allow `web-search` and `web-fetch`.
