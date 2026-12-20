import { useEffect, useState } from 'react'
import { Check, ExternalLink, Globe2, Link2, RefreshCcw } from 'lucide-react'
import { appName } from '../runtime/artifact.js'
import { publicationRequest, publicUrl } from '../runtime/publication-client.js'

export function PublishApp({
  identity,
  version,
  enabled,
  close,
  copy,
  onStatus,
}) {
  const [info, setInfo] = useState(null)
  const [action, setAction] = useState('')
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState(false)
  const [reload, setReload] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const control = new AbortController()
    setAction('loading')
    setError('')
    publicationRequest(identity, 'status', { signal: control.signal })
      .then((info) => {
        if (!control.signal.aborted) {
          setInfo(info)
          onStatus(info)
        }
      })
      .catch((err) => {
        if (!control.signal.aborted) {
          setInfo(null)
          setError(err.message)
        }
      })
      .finally(() => {
        if (!control.signal.aborted) setAction('')
      })
    return () => control.abort()
  }, [enabled, identity, reload])
  const perform = async (kind) => {
    if (!info || action) return
    setAction(kind)
    setError('')
    try {
      const next = await publicationRequest(identity, kind, {
        expected: info.revision,
        version: kind === 'publish' ? version : undefined,
      })
      setInfo(next)
      onStatus(next)
      setConfirmation(false)
    } catch (err) {
      setInfo(null)
      setConfirmation(false)
      setError(err.message)
    } finally {
      setAction('')
    }
  }
  const current = info?.online && info.versionId === version.id
  const url = info?.online ? publicUrl(identity.id) : ''
  const primaryText = info?.online ? `更新为 v${version.number}` : '确认发布'
  return (
    <section className="publish-dialog" aria-busy={Boolean(action)}>
      <div className="eyebrow">
        <Globe2 size={15} /> PUBLIC RELEASE
      </div>
      <h2>发布「{appName(version)}」</h2>
      <p>
        选中的版本：<strong>v{version.number}</strong>
        。任何拿到链接的人都能直接打开应用，无需账号或回到工作台。
      </p>
      <p className="release-note">
        只公开应用代码，不公开聊天、草稿或预览中输入的记录。访客的数据保存在各自的浏览器，不和其他人同步。
      </p>
      {!enabled && (
        <p role="alert" className="publish-error">
          此实例尚未接通发布存储，未创建任何公开链接。仍可使用「导出 HTML」。
        </p>
      )}
      {info?.online && (
        <div className="release-link">
          <strong>
            <Check size={15} /> 已发布 v{info.versionNumber}
          </strong>
          <input
            aria-label="应用公开链接"
            readOnly
            value={url}
            onFocus={(event) => event.target.select()}
          />
          <div>
            <a
              className="subtle-btn"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink /> 打开应用
            </a>
            <button
              type="button"
              className="subtle-btn"
              onClick={() => copy(url, '已复制应用链接')}
            >
              <Link2 /> 复制链接
            </button>
          </div>
        </div>
      )}
      {info && !info.online && info.revision > 0 && (
        <p>此应用已下线。再次发布会恢复原链接。</p>
      )}
      {error && (
        <p role="alert" className="publish-error">
          {error}
        </p>
      )}
      {action === 'loading' && <p role="status">正在查询线上状态…</p>}
      {confirmation && info?.online && (
        <p role="status">
          下线后旧链接将不可访问。访客设备上已保存的数据不会被清除。
        </p>
      )}
      <div className="modal-actions">
        {info?.online && !confirmation && (
          <button
            type="button"
            className="text-btn publish-unpublish"
            disabled={Boolean(action)}
            onClick={() => setConfirmation(true)}
          >
            下线应用
          </button>
        )}
        {error && (
          <button
            type="button"
            className="subtle-btn"
            disabled={Boolean(action)}
            onClick={() => setReload((n) => n + 1)}
          >
            <RefreshCcw /> 重新检查
          </button>
        )}
        <button
          type="button"
          className="subtle-btn"
          onClick={confirmation ? () => setConfirmation(false) : close}
        >
          {confirmation ? '取消' : '关闭'}
        </button>
        {confirmation ? (
          <button
            type="button"
            className="primary-btn danger"
            disabled={Boolean(action)}
            onClick={() => perform('unpublish')}
          >
            {action === 'unpublish' ? '正在下线…' : '确认下线'}
          </button>
        ) : (
          enabled &&
          !current && (
            <button
              type="button"
              className="primary-btn"
              disabled={!info || Boolean(action)}
              onClick={() => perform('publish')}
            >
              {action === 'publish' ? '正在发布…' : primaryText}
            </button>
          )
        )}
      </div>
    </section>
  )
}
