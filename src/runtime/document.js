import { escapeHtml } from '../engine/render.js'
import { validateArtifact } from './artifact.js'

// Wrangler/esbuild may inject __name calls for nested functions when bundling.
// The serialized browser scripts do not share the bundler's helper scope.
const source = (fn) => {
  const body = fn.toString()
  const injected = [
    ...new Set(
      [...body.matchAll(/\b(__name\d*)\s*\(/g)].map((match) => match[1]),
    ),
  ]
  return `${injected.map((name) => `const ${name}=(value)=>value;`).join('')}(${body})`
}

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
  const dialogs = []
  let showing = false
  const showNext = () => {
    const item = dialogs[0]
    if (showing || !item) return
    showing = true
    const modal = document.createElement('dialog')
    modal.setAttribute('aria-label', item.ask ? '确认应用操作' : '应用消息')
    modal.style.cssText =
      'background:#fff;color:#231d30;border:1px solid #e5dcef;border-radius:12px;padding:20px;width:min(360px,calc(100% - 28px));font:14px/1.6 system-ui;box-shadow:0 12px 44px #21162d36'
    const prompt = document.createElement('p')
    prompt.style.margin = '0 0 16px'
    prompt.style.overflowWrap = 'anywhere'
    prompt.textContent = item.message
    const actions = document.createElement('div')
    actions.style.cssText = 'display:flex;justify-content:flex-end;gap:8px'
    const button = (label, value) => {
      const el = document.createElement('button')
      el.type = 'button'
      el.textContent = label
      el.style.cssText =
        'border:1px solid #cfc3e0;border-radius:6px;padding:5px 11px;cursor:pointer;background:white;color:#282037;font:inherit'
      el.addEventListener('click', () => modal.close(value ? 'yes' : 'no'))
      return el
    }
    if (item.ask) actions.append(button('取消', false))
    actions.append(button('确认', true))
    modal.append(prompt, actions)
    modal.addEventListener(
      'close',
      () => {
        modal.remove()
        dialogs.shift()
        showing = false
        item.resolve(modal.returnValue === 'yes')
        showNext()
      },
      { once: true },
    )
    document.body.append(modal)
    modal.showModal()
  }
  const ask = (message, confirmation) =>
    new Promise((resolve) => {
      if (dialogs.length >= 4) {
        resolve(false)
        return
      }
      dialogs.push({
        message: String(message).slice(0, 360),
        ask: confirmation,
        resolve,
      })
      showNext()
    })
  Object.defineProperty(window, 'atomworks', {
    value: Object.freeze({
      ui: Object.freeze({
        confirm: (message) => ask(message, true),
        alert: (message) => ask(message, false),
      }),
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
  const hostCode = `${source(installBridge)}(${JSON.stringify(bridgeKey)});`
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
export function exportArtifact(
  artifact,
  namespace,
  { published = false, nonce = crypto.randomUUID() } = {},
) {
  const key = crypto.randomUUID()
  const options = JSON.stringify({
    html: artifactDocument(artifact, { bridgeKey: key, nonce }),
    key,
    namespace: namespace || key,
  }).replaceAll('<', '\\u003c')
  const banner = published
    ? '<header><a href="/">Atomworks 发布的应用</a><span>数据保存在此浏览器</span></header>'
    : ''
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src about:; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><title>${escapeHtml(artifact.name)}</title><style>html,body{margin:0;width:100%;height:100%;}body{display:grid;grid-template-rows:${published ? 'auto ' : ''}minmax(0,1fr)}iframe{display:block;width:100%;height:100%;border:0}header{display:flex;justify-content:space-between;gap:10px;padding:8px 14px;background:#f5f0ff;color:#4d3f65;border-bottom:1px solid #e9e1f3;font:12px system-ui}header a{color:inherit;font-weight:600}</style></head><body>${banner}<script nonce="${nonce}">${source(startExport)}(${options});</script></body></html>`
}
