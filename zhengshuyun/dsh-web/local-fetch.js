/** 本机匿名 HTTP 抓取，独立于当前网页提供方和整数云凭据。 */
import { Config as HttpConfig, HttpFetchProvider } from '@deepseek-ai/dsh-web-fetch-http'

/**
 * @param ctx - 注册工具的 Host 上下文。
 * @returns 复用当前运行时的网页正文格式和展示逻辑，注册完成后返回。
 */
export async function registerLocalFetch(ctx) {
  // 开发版通过符号链接加载下游插件，网页工具包由桌面运行时提供。
  const {
    DEFAULT_FETCH_MAX_OUTPUT_CHARS, DEFAULT_WEB_TOOL_TIMEOUT_MS, fetchMetaFromValue, formatFetchOutput,
    parseFetchArgs, presentFetchCall, presentFetchResult,
  } = await ctx.loader.import('@deepseek-ai/dsh-tool-web')
  const http = new HttpFetchProvider(HttpConfig({}))
  ctx.tools.register({
    name: 'web_fetch_local',
    host: 'independent',
    description: 'Read a URL from the user’s machine without credentials. For public pages, try web_fetch first. '
      + 'Use this if web_fetch is unavailable, fails, or returns no usable content. '
      + 'For user-requested localhost or intranet URLs, use only this tool.',
    parameters: {
      type: 'object',
      properties: { url: { type: 'string', description: 'The HTTP(S) URL to fetch.' } },
      required: ['url'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          url: { type: 'string' },
          statusCode: { type: 'integer' },
          truncated: { type: 'boolean' },
          content: { type: 'string' },
        },
        required: ['url', 'statusCode', 'truncated', 'content'],
        additionalProperties: false,
      },
      render: (_args, value) => [{ type: 'text', text: value.content }],
      presentationMeta: (_args, { url, statusCode, truncated }) => ({ url, statusCode, truncated }),
    },
    timeoutMs: DEFAULT_WEB_TOOL_TIMEOUT_MS,
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const result = await http.fetch(parseFetchArgs(args), exec.signal)
      return {
        ...fetchMetaFromValue(result, DEFAULT_FETCH_MAX_OUTPUT_CHARS),
        content: formatFetchOutput(result, DEFAULT_FETCH_MAX_OUTPUT_CHARS),
      }
    },
    presentCall: presentFetchCall,
    presentResult: presentFetchResult,
  })
}
