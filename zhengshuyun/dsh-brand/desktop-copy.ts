/** 整数云桌面端内置插件的产品文案。 */
import { relative, resolve, sep } from 'node:path'
import { Rolldown, type TsdownHooks, type TsdownPlugin } from 'tsdown'
import type { Node } from 'typescript'
import { desktopProductText, resolveDesktopBrand } from './desktop-build.mjs'

const packages = resolve(import.meta.dirname, '../../packages')

// 仅处理内置插件中已核对的文案模块，避开模型指令、会话协议及第三方插件。
const copyModules = new Set([
  'account/deepseek-chat-import/client/locales',
  'client/remote-connection/client/locales',
  'client/ui-action-cards/client/locales',
  'client/ui-agent-preset/client/guide-locales',
  'client/ui-agent-preset/client/locales',
  'client/ui-chat/client/conversation-nodes/turn-error',
  'client/ui-chat/client/locale',
  'client/ui-conversation/client/locales',
  'client/ui-creation-recommendations/client/locales',
  'client/ui-entry-customization/client/locales',
  'client/ui-model-selection/client/locales',
  'client/ui-plugin-manager/client/locales',
  'client/ui-plugin-market/client/locales',
  'client/ui-plugin-recommendations/client/locales',
  'client/ui-schedule/client/recommendation-locales',
  'client/ui-settings-models/client/locales',
  'client/ui-sidebar-browser/client/locales',
  'client/ui-workspace/client/locales',
  'computer-use/cua/client/locales',
  'computer-use/cua/system-input-locales',
  'computer-use/cua-animations/locales',
  'connector/feishu/locales',
  'connector/linear/locales',
  'connector/notion/locales',
  'connector/tencent-docs/locales',
  'experimental/client-ui-connectors/client/locales',
  'experimental/client-ui-connectors/index',
  'experimental/client-ui-connectors/server-copy',
  'experimental/client-ui-voice-input/client/locales',
  'experimental/liveshare/client/locales',
  'mcp/mcp-account/locales',
  'mcp/mcp-client/oauth',
])

/**
 * @param env 桌面打包或开发构建传入的环境变量。
 * @returns 主机和界面的品牌构建钩子，普通构建不启用。
 */
export function desktopCopyHooks(env: NodeJS.ProcessEnv): Partial<TsdownHooks> {
  if (!resolveDesktopBrand(env)) return {}
  const plugin: TsdownPlugin = {
    name: 'zhengshuyun-desktop-copy',
    transform: {
      filter: { id: /[/\\]lib[/\\]types[/\\].*\.js$/, code: /DeepSeek Harness|DSH/ },
      async handler(code, id) {
        const path = relative(packages, id).split(sep).join('/').replace('/lib/types/', '/').slice(0, -3)
        if (!copyModules.has(path) && !/^client\/locale\/locales\/[a-z]{2}$/u.test(path)) return null

        const ts = await import('typescript')
        const source = ts.createSourceFile(id, code, ts.ScriptTarget.Latest)
        const output = new Rolldown.RolldownMagicString(code)
        const visit = (node: Node): void => {
          // 官方插件更新比较和共享设备版本列使用 DSH 内核版本。
          if (ts.isPropertyAssignment(node) && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name))
            && (node.name.text === 'installUpgradeNotice' || node.name.text === 'viewer.picker.version')) return
          if (!ts.isStringLiteral(node)) return ts.forEachChild(node, visit)
          if (node.text.includes('{runtime}')) return
          const text = desktopProductText(node.text)
          if (text !== node.text) output.overwrite(node.getStart(source), node.end, JSON.stringify(text))
        }
        visit(source)
        return output.hasChanged() ? { code: output } : null
      },
    },
  }
  // 工作区包可覆盖根配置的 plugins 数组，等各包配置合并后再添加。
  return {
    'build:before'({ buildOptions }) {
      buildOptions.plugins = [plugin, buildOptions.plugins]
    },
  }
}
