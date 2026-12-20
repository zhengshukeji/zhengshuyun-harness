/** 桌面更新检查、下载和安装提示。 */
import { createElement, Fragment, useState } from 'react'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { Button, Modal, Toast, Tooltip, IconDownloadOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import { openExternal } from './ui.js'

const desktopUpdatePath = '/api/zhengshuyun/desktop-update'
const desktopDownloadPath = '/api/zhengshuyun/desktop-update-download'
const desktopUpdateIntervalMs = 10 * 60_000
const desktopDownloadPollMs = 250

/** @returns 兼容的桌面更新接口，未提供时返回 undefined。 */
export function resolveDesktopUpdates() {
  const updates = window.dshDesktop?.protocolVersion === 1 ? window.dshDesktop.updates : undefined
  return typeof updates?.open === 'function' ? updates : undefined
}

function desktopDownloadInProgress(phase) {
  return phase === 'installing' || phase === 'starting' || phase === 'downloading' || phase === 'cancelling' || phase === 'saving'
}

/**
 * @param view - 更新弹窗状态。
 * @param hint - 侧栏更新提示。
 * @param updates - 桌面主进程提供的签名更新接口。
 * @returns 订阅主进程状态并按清单标识操作的更新控制器。
 */
export function createSignedUpdateOperations(view, hint, updates) {
  const bridge = updates.brand
  const announced = createSnapshotStore(null, { persist: { name: 'zhengshuyun-desktop-update-announced' } })
  let disposed = false
  let received = false
  let unsubscribe
  let stopMenu
  let current
  let checking = false
  let busy = false

  function render(state, manual = false) {
    if (disposed) return
    current = state
    const { version, phase, release, invalidPackage } = state
    const id = release?.id
    const ready = phase === 'ready' || (state.failedOperation === 'install' && !invalidPackage)
    const open = view.getSnapshot()
    if (ready) {
      hint.set({ phase: 'saved', version, id, signed: true })
      if (manual || open?.phase !== 'saved') view.set({ phase: 'saved', version, id })
    } else if (phase === 'available' && release) {
      hint.set({ phase, version, id })
      if (state.cancelled && !manual) view.set({ phase: 'cancelled', version })
      else if (manual || open?.phase === 'available' || open?.phase === 'starting'
        || (!open && version !== announced.getSnapshot())) {
        announced.set(version)
        view.set({ phase, release: { version, releaseNotes: release.releaseNotes } })
      }
    } else if (phase === 'downloading' || phase === 'verifying') {
      hint.set(undefined)
      const total = release?.size
      const received = total * (state.percent ?? 0) / 100
      view.set({ phase: phase === 'verifying' ? 'saving' : phase, version, id, received, total })
    } else if (phase === 'installing') {
      hint.set(undefined)
      view.set({ phase, version })
    } else if (phase === 'error') {
      hint.set(undefined)
      if (manual || open || state.failedOperation === 'download' || state.failedOperation === 'install') {
        view.set({ phase: 'check-failed', invalidPackage, downloadFailed: state.failedOperation === 'download' })
      }
    } else if (phase === 'idle') {
      hint.set(undefined)
      if (manual || open?.phase === 'available' || open?.phase === 'starting') view.set({ phase: 'current' })
    }
  }

  async function run(action, pending) {
    if (disposed || busy) return
    busy = true
    if (pending) view.set(pending)
    try {
      await action()
    } catch (error) {
      if (!disposed) view.set({ phase: 'check-failed' })
      console.warn(error)
    } finally {
      busy = false
    }
  }

  function check() {
    if (busy || checking || desktopDownloadInProgress(view.getSnapshot()?.phase)) return
    checking = true
    view.set({ phase: 'checking' })
    return run(async () => {
      try {
        await bridge.check()
        const state = await updates.status()
        if (checking) render(state, true)
      } finally {
        checking = false
      }
    })
  }

  function download(version) {
    if (current?.version !== version || !current?.release) return check()
    const id = current.release.id
    // 传输期间必须能取消，不能等待下载 Promise 才释放按钮。
    return run(() => bridge.download(id), { phase: 'starting', version })
  }

  return {
    signed: true, dmg: bridge.dmg, check, download,
    cancelDownload: state => run(() => bridge.cancel(state.id), { ...state, phase: 'cancelling' }),
    install: state => run(() => bridge.requestInstall(state.id)),
    triggerShortcut() {
      if (hint.getSnapshot()?.phase === 'saved') render(current, true)
      else if (current) void download(current.version)
    },
    start() {
      stopMenu = bridge.onShow(check)
      unsubscribe = updates.subscribe(state => {
        received = true
        if (state.phase === 'downloading') busy = false
        render(state)
      })
      void updates.status().then(state => { if (!received) render(state) }).catch(error => console.warn(error))
    },
    dismiss() {
      if (desktopDownloadInProgress(view.getSnapshot()?.phase)) return
      checking = false
      view.set(undefined)
    },
    dispose() {
      disposed = true
      unsubscribe?.()
      stopMenu?.()
    },
  }
}

/**
 * @param view - 更新弹窗状态。
 * @param hint - 侧栏更新提示。
 * @param revealFile - 在文件管理器中定位已下载的安装包。
 * @returns 通过桌面 Host 检查更新和下载安装包的操作。
 */
export function createDesktopUpdateOperations(view, hint, revealFile) {
  const lifetime = new AbortController()
  const announced = createSnapshotStore(null, { persist: { name: 'zhengshuyun-desktop-update-announced' } })
  const dismissedDownload = createSnapshotStore(null, { persist: { name: 'zhengshuyun-desktop-download-dismissed' } })
  let timer
  let checking
  let manualCheck = false
  let progressTimer
  let progressRequest
  let downloadRevision = 0
  let changingDownload = false
  let checkedVersion
  let downloadState = null

  function sameHint(left, right) {
    if (left === right) return true
    if (left === undefined || right === undefined) return false
    return left.phase === right.phase && left.version === right.version
      && left.id === right.id && left.path === right.path
  }

  function syncHint() {
    let next
    if (checkedVersion === null) {
      next = undefined
    } else if (typeof checkedVersion === 'string') {
      if (downloadState?.phase === 'saved' && downloadState.version === checkedVersion) {
        next = { phase: 'saved', id: downloadState.id, version: downloadState.version, path: downloadState.path }
      } else if (downloadState?.phase === 'download-failed' && downloadState.obsolete && downloadState.version === checkedVersion) {
        next = undefined
      } else {
        next = { phase: 'available', version: checkedVersion }
      }
    } else if (downloadState?.phase === 'saved') {
      next = { phase: 'saved', id: downloadState.id, version: downloadState.version, path: downloadState.path }
    } else if (downloadState !== null && !(downloadState.phase === 'download-failed' && downloadState.obsolete)
      && downloadState.version !== undefined) {
      next = { phase: 'available', version: downloadState.version }
    }
    if (!sameHint(hint.getSnapshot(), next)) hint.set(next)
  }

  function showRelease(release) {
    announced.set(release.version)
    view.set({ phase: 'available', release })
  }

  function check(manual = false) {
    if (lifetime.signal.aborted) return
    if (manual) {
      const current = view.getSnapshot()
      if (desktopDownloadInProgress(current?.phase)) return
      if (current?.id !== undefined) dismissedDownload.set(current.id)
      manualCheck = true
      view.set({ phase: 'checking' })
    }
    if (checking !== undefined) return checking
    clearTimeout(timer)
    checking = (async () => {
      try {
        const response = await fetch(desktopUpdatePath, { signal: lifetime.signal, redirect: 'error', cache: 'no-store' })
        if (!response.ok) throw new Error(`整数云版本检查失败（${response.status}）`)
        const release = await response.json()
        if (lifetime.signal.aborted) return
        checkedVersion = release === null ? null : release.version
        syncHint()
        if (desktopDownloadInProgress(view.getSnapshot()?.phase)) return
        if (manualCheck) {
          if (release === null) view.set({ phase: 'current' })
          else showRelease(release)
        } else if (release !== null && release.version !== announced.getSnapshot() && view.getSnapshot() === undefined) {
          showRelease(release)
        }
      } catch (error) {
        if (lifetime.signal.aborted) return
        if (manualCheck && !desktopDownloadInProgress(view.getSnapshot()?.phase)) view.set({ phase: 'check-failed' })
        console.warn(error)
      } finally {
        checking = undefined
        manualCheck = false
        if (!lifetime.signal.aborted) timer = setTimeout(check, desktopUpdateIntervalMs)
      }
    })()
    return checking
  }

  async function requestDownload(command) {
    const init = {
      signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(5_000)]),
      redirect: 'error', cache: 'no-store',
    }
    if (command !== undefined) {
      init.method = 'POST'
      init.headers = { 'content-type': 'application/json' }
      init.body = JSON.stringify(command)
    }
    const response = await fetch(desktopDownloadPath, init)
    if (!response.ok) throw new Error(`整数云安装包请求失败（${response.status}）`)
    return response.json()
  }

  function showDownload(state) {
    downloadState = state
    syncHint()
    const previous = view.getSnapshot()
    if (state === null || state.id === dismissedDownload.getSnapshot()) {
      if (desktopDownloadInProgress(previous?.phase)) view.set({ phase: 'download-failed', version: previous.version })
      return
    }
    if (state.id === previous?.id && state.phase === previous.phase
      && !desktopDownloadInProgress(state.phase)) return
    view.set(state)
  }

  function scheduleProgress() {
    clearTimeout(progressTimer)
    if (!lifetime.signal.aborted && !document.hidden && desktopDownloadInProgress(view.getSnapshot()?.phase)) {
      progressTimer = setTimeout(refreshDownload, desktopDownloadPollMs)
    }
  }

  function refreshDownload() {
    if (lifetime.signal.aborted || changingDownload) return
    if (progressRequest !== undefined) return progressRequest
    const revision = downloadRevision
    progressRequest = (async () => {
      try {
        const state = await requestDownload()
        if (!lifetime.signal.aborted && revision === downloadRevision) showDownload(state)
      } catch (error) {
        const previous = view.getSnapshot()
        if (!lifetime.signal.aborted && revision === downloadRevision
          && desktopDownloadInProgress(previous?.phase) && !previous.progressUnavailable) {
          view.set({ ...previous, progressUnavailable: true })
          console.warn(error)
        }
      } finally {
        progressRequest = undefined
        scheduleProgress()
      }
    })()
    return progressRequest
  }

  function onVisibilityChange() {
    if (document.hidden) clearTimeout(progressTimer)
    else void refreshDownload()
  }

  async function changeDownload(command, pending, fallbackState, isRecovered) {
    if (changingDownload || lifetime.signal.aborted) return
    changingDownload = true
    downloadRevision += 1
    clearTimeout(progressTimer)
    view.set(pending)
    try {
      const state = await requestDownload(command)
      if (!lifetime.signal.aborted) showDownload(state)
    } catch (error) {
      if (lifetime.signal.aborted) return
      console.warn(error)
      let recovered = false
      try {
        const current = await requestDownload()
        if (lifetime.signal.aborted) return
        if (isRecovered(current)) {
          showDownload(current)
          recovered = true
        }
      } catch (probeError) {
        if (lifetime.signal.aborted) return
        console.warn(probeError)
      }
      // 探测不到对应下载状态时回到可操作状态，避免停留在无按钮且不可关闭的过渡态。
      if (!recovered) view.set(fallbackState)
    } finally {
      changingDownload = false
      scheduleProgress()
    }
  }

  function download(version) {
    const previous = view.getSnapshot()
    if (desktopDownloadInProgress(previous?.phase)) return
    if (previous?.id !== undefined) dismissedDownload.set(previous.id)
    const previousDownloadId = downloadState?.id
    return changeDownload(
      { action: 'start', version },
      { phase: 'starting', version },
      { phase: 'download-failed', version },
      current => current !== null && current.version === version
        && current.id !== previousDownloadId && current.id !== dismissedDownload.getSnapshot(),
    )
  }

  function cancelDownload(state) {
    return changeDownload(
      { action: 'cancel', id: state.id },
      { ...state, phase: 'cancelling' },
      { ...state, progressUnavailable: true },
      current => current !== null && current.id === state.id,
    )
  }

  async function reveal(saved) {
    try {
      await revealFile(saved.path)
    } catch (error) {
      if (!lifetime.signal.aborted && view.getSnapshot() === saved) view.set({ ...saved, revealFailed: true })
      console.warn(error)
    }
  }

  async function openSaved(saved) {
    try {
      await revealFile(saved.path)
    } catch (error) {
      if (!lifetime.signal.aborted) view.set({ ...saved, revealFailed: true })
      console.warn(error)
    }
  }

  function triggerShortcut() {
    const current = hint.getSnapshot()
    if (current === undefined || desktopDownloadInProgress(view.getSnapshot()?.phase)) return
    if (current.phase === 'saved') return openSaved(current)
    return download(current.version)
  }

  return {
    check, download, cancelDownload, reveal, triggerShortcut,
    start() {
      document.addEventListener('visibilitychange', onVisibilityChange)
      void Promise.resolve(refreshDownload()).then(() => check())
    },
    dismiss() {
      const current = view.getSnapshot()
      if (desktopDownloadInProgress(current?.phase)) return
      if (current?.id !== undefined) dismissedDownload.set(current.id)
      manualCheck = false
      view.set(undefined)
    },
    dispose() {
      lifetime.abort()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      clearTimeout(timer)
      clearTimeout(progressTimer)
    },
  }
}

const updateMegabytes = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })

function DesktopDownloadProgress({ state, operations, t }) {
  const [confirming, setConfirming] = useState(false)
  const active = state.phase === 'downloading'
  const confirm = active && confirming
  const titleKeys = {
    starting: 'updateDownloadPreparing', downloading: 'updateDownloading',
    cancelling: 'updateCancelling', saving: operations.signed ? 'updateVerifying' : 'updateSaving',
    installing: 'updatePreparingInstall',
  }
  const title = t(confirm ? 'updateCancelTitle' : titleKeys[state.phase])
  const rendered = state.received ?? 0
  const received = updateMegabytes.format(rendered / 1_000_000)
  const total = state.total
  const percent = total == null ? undefined : Math.min(100, Math.floor(rendered * 100 / total))
  const amount = percent === undefined ? t('updateReceived', { received })
    : t('updateTransferred', { received, total: updateMegabytes.format(total / 1_000_000) })
  return createElement(Modal, {
    open: true, headless: true, title, onClose: operations.dismiss, className: 'zhengshuyun-update-progress-modal',
  },
  createElement('div', { className: 'zhengshuyun-update-progress-heading' },
    createElement('h2', { className: 'zhengshuyun-update-progress-title' }, title),
    createElement('p', { className: 'zhengshuyun-update-detail' },
      t(confirm ? 'updateCancelHint' : 'updateAvailable', { version: state.version })),
  ),
  state.phase !== 'installing' && createElement('div', { className: 'zhengshuyun-update-progress-info' },
    createElement('progress', {
      className: 'zhengshuyun-update-progress-bar', max: 100, value: percent, 'aria-label': t('updateProgress'),
    }),
    createElement('div', { className: 'zhengshuyun-update-detail zhengshuyun-update-progress-meta' },
      createElement('span', null, amount),
      percent !== undefined && createElement('span', null, `${percent}%`),
    ),
    state.progressUnavailable && createElement('p', { className: 'zhengshuyun-update-detail', role: 'status' },
      t('updateProgressUnavailable')),
  ),
  active && createElement('div', { className: 'zhengshuyun-update-progress-actions' },
    createElement(Button, { variant: 'outline', 'data-modal-autofocus': true, onClick: () => setConfirming(!confirming) },
      t(confirm ? 'updateContinueDownload' : 'updateCancelDownload')),
    confirm && createElement(Button, {
      variant: 'outline', className: 'zhengshuyun-account-danger',
      onClick: () => {
        setConfirming(false)
        void operations.cancelDownload(state)
      },
    }, t('updateConfirmCancelDownload')),
  ))
}

/**
 * @param props - 当前版本、更新状态和可用操作。
 * @returns 当前阶段的更新弹窗，无待处理更新时为空。
 */
export function DesktopUpdateDialog({ t, version, operations, useUpdate }) {
  const state = useUpdate(value => value)
  if (state === undefined) return null
  if (desktopDownloadInProgress(state.phase)) {
    return createElement(DesktopDownloadProgress, { state, operations, t })
  }
  const currentVersion = t('updateCurrentVersion', { version })
  const notes = state.phase === 'available' ? state.release.releaseNotes : undefined
  const hasNotes = notes?.length > 0
  let title
  let description
  let detail
  let error
  let action
  let dismissLabel = t('close')
  switch (state.phase) {
    case 'checking':
      title = t('updateChecking')
      break
    case 'current':
      title = t('updateCurrent')
      description = currentVersion
      break
    case 'check-failed': {
      title = t(state.downloadFailed ? 'updateDownload' : 'checkUpdates')
      const failed = state.downloadFailed ? 'updateDownloadFailed' : 'checkUpdatesFailed'
      error = t(state.invalidPackage ? 'updateInvalid' : failed)
      action = { label: t('retry'), run: () => { void operations.check(true) } }
      break
    }
    case 'available':
      dismissLabel = t('updateLater')
      title = t('updateAvailable', { version: state.release.version })
      description = currentVersion
      detail = operations.signed ? t(operations.dmg ? 'updateDmgHint' : 'updateRestartHint') : t('updateDownloadHint')
      action = { label: t('updateDownload'), run: () => { void operations.download(state.release.version) } }
      break
    case 'download-failed':
      title = t('updateAvailable', { version: state.version })
      if (state.obsolete) error = t('updateDownloadObsolete')
      else if (state.step === 'mark') error = t('updateMarkFailed')
      else if (state.step === 'save') error = t('updateSaveFailed')
      else error = t('updateDownloadFailed')
      if (state.code) error += ` (${state.code})`
      action = state.obsolete ? { label: t('checkUpdates'), run: () => { void operations.check(true) } }
        : { label: t('retry'), run: () => { void operations.download(state.version) } }
      break
    case 'cancelled':
      title = t('updateDownloadCancelled')
      action = { label: t('updateDownloadAgain'), run: () => { void operations.download(state.version) } }
      break
    case 'saved':
      dismissLabel = t('updateInstallLater')
      title = t('updateDownloaded')
      if (operations.signed) {
        detail = t(operations.dmg ? 'updateDmgHint' : 'updateRestartHint')
        action = { label: t('updateContinueInstall'), run: () => { void operations.install(state) } }
        break
      }
      detail = state.path
      if (state.revealFailed) error = t('updateRevealFailed')
      action = { label: t('updateReveal'), run: () => { void operations.reveal(state) } }
      break
  }
  return createElement(Modal, {
    open: true, title, description, closeLabel: t('close'), onClose: operations.dismiss,
    className: hasNotes ? 'zhengshuyun-release-modal' : undefined,
    contentClassName: hasNotes ? 'zhengshuyun-release-content' : undefined,
    footer: createElement(Fragment, null,
      createElement(Button, { variant: 'outline', 'data-modal-autofocus': true, onClick: operations.dismiss },
        dismissLabel),
      ((state.phase === 'download-failed' && !state.obsolete) || (operations.signed && state.phase === 'check-failed')) && createElement(Button, {
        variant: 'outline', onClick: () => openExternal('https://zhengshuyun.com/harness'),
      }, t('updateBrowserDownload')),
      action && createElement(Button, { variant: 'primary', onClick: action.run }, action.label),
    ),
  }, hasNotes && createElement('section', { className: 'zhengshuyun-release-notes' },
    createElement('h3', null, t('updateReleaseNotes')),
    createElement('ul', null, notes.map(note => createElement('li', { key: note }, note))),
  ),
  detail && createElement('p', { className: 'zhengshuyun-update-detail' }, detail),
  error && createElement('p', { className: 'zhengshuyun-update-detail zhengshuyun-update-error', role: 'alert' }, error))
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

/**
 * @param props - 更新提示、侧栏布局及点击操作。
 * @returns 当前版本对应的更新按钮。
 */
export function DesktopUpdateShortcut({ hint, rail, onTrigger, t }) {
  if (hint === undefined) return null
  const saved = hint.phase === 'saved'
  const label = t(saved ? 'updateShortcutInstall' : 'updateShortcutDownload')
  const installHint = hint.signed ? 'updateReadyHint' : 'updateShortcutInstallHint'
  const tooltip = t(saved ? installHint : 'updateShortcutDownloadHint', { version: hint.version })
  return createElement(Tooltip, { label: tooltip, side: rail ? 'right' : 'top', portal: true },
    createElement('button', {
      type: 'button',
      className: 'zhengshuyun-update-shortcut',
      'data-rail': rail || undefined,
      'aria-label': tooltip,
      onClick: () => { void onTrigger() },
    },
    createElement(IconDownloadOutlineRegular, { size: rail ? 16 : 14 }),
    !rail && createElement('span', null, label)))
}

/**
 * @param props - 侧栏展开状态和更新提示。
 * @returns 收起侧栏时的更新入口，无提示时为空。
 */
export function DesktopUpdateRailShortcut({ wide, useUpdateHint, onTrigger, t }) {
  const hint = useUpdateHint(value => value)
  if (wide || hint === undefined) return null
  return createElement(DesktopUpdateShortcut, { hint, rail: true, onTrigger, t })
}
