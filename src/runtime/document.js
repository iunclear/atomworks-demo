import { escapeHtml } from '../engine/render.js'
import { validateArtifact } from './artifact.js'

// Executed inside the credential-free sandbox. The code below is authored by the
// host; only the fixed get/set/remove RPC protocol crosses the frame boundary.
function installBridge(key) {
  const waiting = new Map()
  let sequence = 0
  const port = new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('应用数据服务未连接。')),
      4000,
    )
    const accept = (event) => {
      if (
        event.source !== parent ||
        event.data?.atomworks !== 'port' ||
        event.data.key !== key ||
        !event.ports[0]
      )
        return
      removeEventListener('message', accept)
      clearTimeout(timer)
      const channel = event.ports[0]
      channel.onmessage = (event) => {
        const request = waiting.get(event.data?.id)
        if (!request) return
        waiting.delete(event.data.id)
        event.data.ok
          ? request.resolve(event.data.value)
          : request.reject(new Error(event.data.error || '无法操作应用数据。'))
      }
      resolve(channel)
    }
    addEventListener('message', accept)
    parent.postMessage({ atomworks: 'ready', key }, '*')
  })
  port.catch(() => {})
  const send = async (method, name, value) => {
    const channel = await port
    return new Promise((resolve, reject) => {
      const id = ++sequence
      const timer = setTimeout(() => {
        waiting.delete(id)
        reject(new Error('应用数据请求超时。'))
      }, 7000)
      waiting.set(id, {
        resolve: (value) => {
          clearTimeout(timer)
          resolve(value)
        },
        reject: (error) => {
          clearTimeout(timer)
          reject(error)
        },
      })
      try {
        channel.postMessage({ id, method, name, value })
      } catch (e) {
        clearTimeout(timer)
        waiting.delete(id)
        reject(e)
      }
    })
  }
  Object.defineProperty(window, 'atomworks', {
    value: Object.freeze({
      data: Object.freeze({
        get: (name) => send('get', name),
        set: (name, value) => send('set', name, value),
        remove: (name) => send('remove', name),
      }),
    }),
  })
  const report = (event) =>
    parent.postMessage(
      {
        atomworks: 'runtime-error',
        key,
        text: String(
          event.message || event.reason?.message || '应用发生运行错误',
        ).slice(0, 240),
      },
      '*',
    )
  addEventListener('error', report)
  addEventListener('unhandledrejection', report)
}

export function artifactDocument(
  input,
  { bridgeKey, nonce = crypto.randomUUID() },
) {
  const { name, files } = validateArtifact(input)
  const csp = `default-src 'none'; base-uri 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; connect-src 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'`
  const hostCode = `(${installBridge.toString()})(${JSON.stringify(bridgeKey)});`
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(name)}</title><style>${files['styles.css']}</style></head><body>${files['index.html']}\n<script nonce="${nonce}">${hostCode}</script><script nonce="${nonce}">${files['app.js']}</script></body></html>`
}

// The downloaded shell also keeps model code in an opaque sandbox. It uses its
// own local data, not the browser workbench's data or any server credentials.
function startExport({ html, key, namespace }) {
  const frame = document.createElement('iframe')
  frame.title = document.title
  frame.setAttribute('sandbox', 'allow-scripts allow-forms')
  let port
  addEventListener('message', (event) => {
    if (
      event.origin !== 'null' ||
      event.source !== frame.contentWindow ||
      event.data?.key !== key ||
      event.data.atomworks !== 'ready' ||
      port
    )
      return
    const channel = new MessageChannel()
    port = channel.port1
    port.onmessage = (event) => {
      const { id, method, name, value } = event.data || {}
      try {
        if (
          !Number.isSafeInteger(id) ||
          typeof name !== 'string' ||
          !/^[a-zA-Z0-9_-]{1,40}$/.test(name)
        )
          throw new Error()
        const storageKey = `atomworks-export:${namespace}:${name}`
        let result = null
        if (method === 'get')
          result = JSON.parse(localStorage.getItem(storageKey) || 'null')
        else if (method === 'remove') localStorage.removeItem(storageKey)
        else if (method === 'set') {
          const payload = JSON.stringify(value)
          if (!payload || new TextEncoder().encode(payload).byteLength > 49152)
            throw new Error()
          localStorage.setItem(storageKey, payload)
        } else throw new Error()
        port.postMessage({ id, ok: true, value: result })
      } catch {
        port.postMessage({
          id,
          ok: false,
          error: '此浏览器未能保存或读取导出的应用数据。',
        })
      }
    }
    frame.contentWindow.postMessage({ atomworks: 'port', key }, '*', [
      channel.port2,
    ])
  })
  frame.srcdoc = html
  document.body.append(frame)
}
export function exportArtifact(artifact, namespace) {
  const nonce = crypto.randomUUID()
  const key = crypto.randomUUID()
  const options = JSON.stringify({
    html: artifactDocument(artifact, { bridgeKey: key, nonce }),
    key,
    namespace: namespace || key,
  }).replaceAll('<', '\\u003c')
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src about:; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><title>${escapeHtml(artifact.name)}</title><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style></head><body><script nonce="${nonce}">(${startExport.toString()})(${options});</script></body></html>`
}
