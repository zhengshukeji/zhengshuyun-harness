/** 复用仓库的客户端打包配置，将整数云界面和样式合成一个插件入口。 */
import { build } from 'tsdown'
import { clientBundle } from '../../packages/client/tsdown.client.ts'

const [, client] = clientBundle(import.meta.dirname, [])({})
await build({
  ...client, config: false, cwd: import.meta.dirname,
  entry: { client: 'client.js' }, sourcemap: false,
})
