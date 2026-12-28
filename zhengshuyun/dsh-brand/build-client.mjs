/** 复用仓库的客户端打包配置，将指定插件的界面和样式合成一个入口。 */
import { resolve } from 'node:path'
import { build } from 'tsdown'
import { clientBundle } from '../../packages/client/tsdown.client.ts'

const cwd = resolve(process.argv[2] ?? import.meta.dirname)
const [, client] = clientBundle(cwd, [])({})
await build({
  ...client, config: false, cwd,
  entry: { client: 'client.js' }, sourcemap: false,
})
