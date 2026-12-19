import { DATA_BYTES, DATA_KEYS, runtimeKey } from './artifact.js'
export const operations = ['get', 'set', 'remove']
const encoder = new TextEncoder()
export function encodeData(value) {
  const json = JSON.stringify(value)
  if (json === undefined) throw new Error('只支持保存 JSON 数据。')
  if (encoder.encode(json).byteLength > DATA_BYTES)
    throw new Error('单键数据超过 48 KB。')
  return json
}
export function checkOperation(method, name) {
  if (
    !operations.includes(method) ||
    typeof name !== 'string' ||
    !runtimeKey.test(name)
  )
    throw new Error('无效的应用数据请求。')
}

// App data is deliberately separate from workbench source/version storage.
let opening
function openDB() {
  if (opening) return opening
  opening = new Promise((resolve, reject) => {
    const request = indexedDB.open('atomworks-app-data', 1)
    request.onupgradeneeded = () =>
      request.result.createObjectStore('applications')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error('无法打开浏览器应用数据存储。'))
    request.onblocked = () =>
      reject(new Error('应用数据存储被另一个标签页占用。'))
  }).catch((error) => {
    opening = null
    throw error
  })
  return opening
}
export async function localData(project, method, name, value) {
  checkOperation(method, name)
  const json = method === 'set' ? encodeData(value) : null
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      'applications',
      method === 'get' ? 'readonly' : 'readwrite',
    )
    const store = tx.objectStore('applications')
    const request = store.get(project)
    let result = null,
      reason
    tx.oncomplete = () => resolve(result)
    tx.onabort = tx.onerror = () =>
      reject(reason || new Error('无法保存应用数据，请检查浏览器存储空间。'))
    request.onsuccess = () => {
      const data = new Map(request.result || [])
      if (method === 'get')
        result = data.has(name) ? JSON.parse(data.get(name)) : null
      else if (method === 'remove') {
        data.delete(name)
        store.put([...data], project)
      } else if (!data.has(name) && data.size >= DATA_KEYS) {
        reason = new Error('应用的数据键已达上限。')
        tx.abort()
      } else {
        data.set(name, json)
        store.put([...data], project)
      }
    }
  })
}

export async function appData({ projectId, cloudKey }, method, name, value) {
  if (!cloudKey) return localData(projectId, method, name, value)
  if (method !== 'clear') checkOperation(method, name)
  if (method === 'set') encodeData(value)
  const response = await fetch('/api/app-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ project: cloudKey, method, name, value }),
    signal: AbortSignal.timeout(5500),
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result)
    throw new Error(result?.error || '云端数据暂时不可用，未切换存储。')
  return result.value
}

export async function clearLocalApp(project) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('applications', 'readwrite')
    tx.objectStore('applications').delete(project)
    tx.oncomplete = resolve
    tx.onabort = tx.onerror = () => reject(new Error('无法删除本机应用数据。'))
  })
}
