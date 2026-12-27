/**
 * 沿用「发现」的更新规则，优先选择展示版本，其次选择可安装的最新稳定版。
 * @param entry - 按版本降序排列的索引条目，含 Host 校验结果和可选的默认版本。
 * @returns 可更新的版本，没有时返回 undefined。
 */
export function updateTarget({ versions, defaultVersion }) {
  const stable = item => !item.version.split('+')[0].includes('-')
  const eligible = item => item.update && (item.compatibility.compatible || item.compatibility.exempted)
  let presented = versions.find(item => item.version === defaultVersion)
  if (!presented) {
    // 直接读取公开清单时，按上游规则优先展示兼容的稳定版。豁免只影响能否安装。
    const hasStable = versions.some(stable)
    presented = versions.find(item => item.compatibility.compatible && (!hasStable || stable(item))) ?? versions[0]
  }
  return eligible(presented) ? presented : versions.find(item => eligible(item) && stable(item))
}
