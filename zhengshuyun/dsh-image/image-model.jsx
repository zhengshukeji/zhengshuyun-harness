/** 图片模型选择沿用原生问答样式，点选后直接答复当前问题。 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  Button, IconCloseOutlineRegular, IconEditOutlineRegular, IconRefreshOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import css from '../../packages/client/ui-user-questions/src/client/QuestionComposer.module.css'

/**
 * @param props - 会话输入区匹配到的图片问题和本地化函数。
 * @returns 按问题重置输入内容的选模卡片。
 */
export function ImageModel({ matched, t }) {
  return <ModelQuestion key={matched.key} pending={matched} t={t} />
}

function ModelQuestion({ pending, t }) {
  const [question] = pending.questions
  const { autoReject, channel } = useSyncExternalStore(pending.subscribe, pending.getSnapshot)
  const [custom, setCustom] = useState('')
  const [error, setError] = useState(false)
  const disabled = channel === 'none'
  const replying = custom.trim() !== ''
  const locked = disabled || replying
  // 刷新项固定追加在模型列表末尾，标签可能因模型重名而变化。
  const models = question.options.slice(0, -1)
  const refresh = question.options.at(-1)
  // 卡片可能先于倒计时到达，保留用户已经开始操作的状态。
  const [interacted, setInteracted] = useState(false)
  const hold = () => setInteracted(true)
  useEffect(() => {
    if (interacted) autoReject?.hold()
  }, [interacted, autoReject])
  const holdEvents = { onPointerDown: hold, onFocus: hold }
  const answer = value => pending.answer({ answers: [{ id: question.id, ...value }] }).catch(() => setError(true))
  const cancel = () => pending.dismiss().catch(() => setError(true))
  const send = event => {
    event.preventDefault()
    if (replying) void answer({ selected: [], custom })
  }

  return (
    <div className={css.frame} data-question-key={pending.key}>
      <form className={css.card} onSubmit={send} aria-label={question.question}>
        <header className={css.header}>
          <div className={css.headerActions}>
            <button type="button" className={css.iconButton} title={t('refresh')} aria-label={t('refresh')}
              disabled={locked} onClick={() => answer({ selected: [refresh.label] })}>
              <IconRefreshOutlineRegular size={15} />
            </button>
            <button type="button" className={css.iconButton} title={t('cancel')} aria-label={t('cancel')}
              disabled={disabled} onClick={cancel}>
              <IconCloseOutlineRegular size={15} />
            </button>
          </div>
        </header>
        <div className={css.body} data-question-scroll>
          <div className={css.questionTitle}>
            <h2 className={css.title}>{question.question} <small className={css.waitStatus}>{t('billing')}</small></h2>
          </div>
          <div className={css.options} role="group" aria-label={question.question}>
            {models.map(({ label, description }, index) => (
              <div key={label} className={locked ? css.optionRow : `${css.optionRow} ${css.optionRowInteractive}`} data-option-row>
                <button {...holdEvents} type="button" className={css.option} disabled={locked}
                  title={description} onClick={() => answer({ selected: [label] })}>
                  <span className={css.number} aria-hidden="true">{index + 1}</span>
                  <span className={css.optionLabel} style={{ overflowWrap: 'anywhere' }}>{label}</span>
                  {/* 按下时停止计时，保留倒计时宽度，避免长模型名换行导致选项移位。 */}
                  {index === 0 && (
                    <span className={css.waitStatus} style={{ minWidth: '5ch' }}>
                      {autoReject && t('countdown', { seconds: Math.ceil(autoReject.remainingMs / 1000) })}
                    </span>
                  )}
                </button>
              </div>
            ))}
            <label className={css.customRow} {...holdEvents}>
              <span className={css.number} aria-hidden="true"><IconEditOutlineRegular size={12} /></span>
              <span className={`${css.field} ${css.customInline}`}>
                <input className={css.fieldInput} value={custom} disabled={disabled} placeholder={t('placeholder')}
                  onChange={event => { hold(); setCustom(event.target.value) }} />
              </span>
            </label>
          </div>
        </div>
        <footer className={css.footer}>
          <div className={css.feedback} role="status">{error && t('unavailable')}</div>
          <div className={css.footerActions}>
            <Button variant="outline" disabled={disabled} onClick={cancel}>{t('cancel')}</Button>
            {replying && <Button variant="primary" type="submit" disabled={disabled}>{t('send')}</Button>}
          </div>
        </footer>
      </form>
    </div>
  )
}
