/** 桌面设置中的版本与更新入口，实际操作由原生外壳处理。 */
import { createElement, Fragment, useState } from 'react'
import { Button, Toast } from '@deepseek-ai/dsh-client-ui-primitives'

/** @returns 兼容的桌面更新接口，未提供时返回 undefined。 */
export function resolveDesktopUpdates() {
  const updates = window.dshDesktop?.protocolVersion === 1 ? window.dshDesktop.updates : undefined
  return typeof updates?.open === 'function' ? updates : undefined
}

/**
 * @param props - 已安装版本及翻译函数。
 * @returns 通用设置中的版本信息。
 */
export function DesktopVersionRow({ t, version }) {
  return createElement('div', { className: 'zhengshuyun-current-version zhengshuyun-update-row-title' },
    t('general.currentVersion', { version }))
}

/**
 * @param props - 检查更新操作及翻译函数。
 * @returns 手动检查更新的入口。
 */
export function DesktopUpdateRow({ openUpdateCheck, t }) {
  const [checkError, setCheckError] = useState(0)
  const triggerCheck = () => {
    void openUpdateCheck().catch(() => { setCheckError(seq => seq + 1) })
  }
  return createElement(Fragment, null,
    createElement('div', { className: 'zhengshuyun-update-row' },
      createElement('div', { className: 'zhengshuyun-update-row-text' },
        createElement('div', { className: 'zhengshuyun-update-row-title' }, t('checkUpdates')),
        createElement('div', { className: 'zhengshuyun-update-row-description' }, t('checkUpdatesDescription')),
      ),
      createElement(Button, { variant: 'outline', onClick: triggerCheck }, t('checkUpdates')),
    ),
    checkError > 0 && createElement(Toast, {
      key: checkError, text: t('checkUpdatesFailed'), onDone: () => setCheckError(0),
    }),
  )
}
