import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { appName } from '../runtime/artifact.js'
import { artifactDocument } from '../runtime/document.js'
import { appData, checkOperation } from '../runtime/storage.js'

export function CodePreview({ snapshot, project, readOnly }) {
  const frame = useRef(null)
  const [error, setError] = useState('')
  const key = useMemo(() => crypto.randomUUID(), [snapshot.artifact, readOnly])
  const html = useMemo(
    () => artifactDocument(snapshot.artifact, { bridgeKey: key }),
    [snapshot.artifact, key, readOnly],
  )
  const store = project.data
  useLayoutEffect(() => {
    const windowRef = frame.current?.contentWindow
    if (!windowRef) return
    let port,
      active = true,
      inflight = 0
    let rateWindow = 0,
      count = 0
    const listen = (event) => {
      if (
        event.source !== windowRef ||
        event.origin !== 'null' ||
        event.data?.key !== key
      )
        return
      if (event.data.atomworks === 'runtime-error') {
        setError(
          typeof event.data.text === 'string'
            ? event.data.text.slice(0, 240)
            : '应用运行失败',
        )
        return
      }
      if (event.data.atomworks !== 'ready' || port) return
      const channel = new MessageChannel()
      port = channel.port1
      port.onmessage = async (event) => {
        const { id, method, name, value } = event.data || {}
        if (!Number.isSafeInteger(id) || !active) return
        const tick = Math.floor(Date.now() / 10000)
        if (tick !== rateWindow) {
          rateWindow = tick
          count = 0
        }
        if (inflight >= 6 || count >= 50) {
          port.postMessage({ id, ok: false, error: '应用数据操作过于频繁。' })
          return
        }
        if (readOnly && method !== 'get') {
          port.postMessage({
            id,
            ok: false,
            error: '对照中的应用不可写入数据。',
          })
          return
        }
        inflight++
        count++
        try {
          checkOperation(method, name)
          const result = await appData(
            {
              projectId: store?.key || project.id,
              cloudKey: store?.kind === 'cloud' ? store.key : null,
            },
            method,
            name,
            value,
          )
          if (active) port.postMessage({ id, ok: true, value: result })
        } catch (error) {
          if (active)
            port.postMessage({
              id,
              ok: false,
              error: String(error.message).slice(0, 150),
            })
        } finally {
          inflight--
        }
      }
      windowRef.postMessage({ atomworks: 'port', key }, '*', [channel.port2])
    }
    window.addEventListener('message', listen)
    return () => {
      active = false
      window.removeEventListener('message', listen)
      port?.close()
    }
  }, [key, project.id, store, readOnly])
  return (
    <>
      {(error || readOnly) && (
        <div className="preview-notice">
          {readOnly && (
            <p className="preview-readonly">
              只读对照 · 不会写入当前应用的数据
            </p>
          )}
          {error && (
            <p className="preview-error" role="alert">
              应用运行错误：{error}。可把错误描述发到项目聊天继续修复。
            </p>
          )}
        </div>
      )}
      <iframe
        ref={frame}
        title={`${appName(snapshot)} · v${snapshot.number}`}
        sandbox="allow-scripts allow-forms"
        srcDoc={html}
      />
    </>
  )
}
