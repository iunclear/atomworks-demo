import { checkCode } from './code-agent.js'
import { escapeHtml } from '../engine/render.js'
import { exportArtifact } from '../runtime/document.js'

export const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const ownerKey = /^[0-9a-f]{64}$/
const utf8 = new TextEncoder()
const fail = (message, status) => Object.assign(new Error(message), { status })
export const publicationRoute = /^\/apps\/([0-9a-f-]{36})\/?$/
const noCache = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
}
const operationKinds = new Set(['status', 'publish', 'unpublish'])
const report = (row) => ({
  online: Boolean(row?.online),
  revision: row?.revision || 0,
  versionId: row?.version_id || null,
  versionNumber: row?.version_number || null,
  updatedAt: row?.updated_at || null,
})
const ownerHash = async (key) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', utf8.encode(key))),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('')

export async function operatePublication(db, input) {
  const { id, token, action, expected, version } = input ?? {}
  if (
    typeof id !== 'string' ||
    !uuid.test(id) ||
    typeof token !== 'string' ||
    !ownerKey.test(token) ||
    !operationKinds.has(action)
  )
    throw fail('发布请求无效。', 400)
  const owner = await ownerHash(token)
  const read = () =>
    db
      .prepare(
        'SELECT version_id,version_number,revision,online,updated_at FROM publications WHERE id = ? AND owner = ?',
      )
      .bind(id, owner)
      .first()
  let row = await read()
  if (action === 'status') return report(row)
  if (!Number.isSafeInteger(expected) || expected < 0)
    throw fail('发布版本状态无效。', 400)
  if (action === 'unpublish') {
    if (!row) throw fail('没有可管理的发布记录。', 404)
    if (!row.online) return report(row)
    if (row.revision !== expected)
      throw fail('发布状态已变化，请刷新后重试。', 409)
    const result = await db
      .prepare(
        'UPDATE publications SET online = 0, artifact = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND owner = ? AND revision = ?',
      )
      .bind('', Date.now(), id, owner, expected)
      .run()
    if (!result.meta.changes) throw fail('发布状态已变化，请刷新后重试。', 409)
    return report(await read())
  }
  if (
    !version ||
    typeof version.id !== 'string' ||
    !uuid.test(version.id) ||
    !Number.isSafeInteger(version.number) ||
    version.number < 1
  )
    throw fail('请选择有效的应用版本。', 400)
  if (row?.online && row.version_id === version.id) return report(row)
  if ((row?.revision || 0) !== expected)
    throw fail('发布状态已变化，请刷新后重试。', 409)
  let artifact
  try {
    artifact = JSON.stringify(checkCode(version.artifact))
  } catch (error) {
    throw fail(`未发布：${error.message}`, 422)
  }
  const result = row
    ? await db
        .prepare(
          'UPDATE publications SET version_id=?,version_number=?,artifact=?,revision=revision+1,online=1,updated_at=? WHERE id=? AND owner=? AND revision=?',
        )
        .bind(
          version.id,
          version.number,
          artifact,
          Date.now(),
          id,
          owner,
          expected,
        )
        .run()
    : await db
        .prepare(
          'INSERT OR IGNORE INTO publications(id,owner,version_id,version_number,artifact,updated_at) SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM publications) < 500',
        )
        .bind(id, owner, version.id, version.number, artifact, Date.now())
        .run()
  if (!result.meta.changes)
    throw fail(
      row
        ? '发布状态已变化，请刷新后重试。'
        : '此地址无法发布，或演示环境的发布名额已满。',
      409,
    )
  row = await read()
  if (!row) throw fail('发布状态尚未确认，请刷新后检查。', 503)
  return report(row)
}

const publicCsp = (nonce) =>
  `default-src 'none'; frame-src about:; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
export async function publicApp(request, database) {
  const pathname = new URL(request.url).pathname
  const id = pathname.match(publicationRoute)?.[1]
  const nonce = crypto.randomUUID()
  const headers = {
    ...noCache,
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': publicCsp(nonce),
    'X-Robots-Tag': 'noindex, nofollow',
  }
  const message = (status, title, detail) =>
    new Response(
      request.method === 'HEAD'
        ? null
        : `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><body style="margin:12vh auto;padding:24px;max-width:490px;font:16px system-ui;background:#f7f5fc;color:#251e36"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(detail)}</p><a href="/">返回 Atomworks 工作台</a></body></html>`,
      { status, headers },
    )
  if (!['GET', 'HEAD'].includes(request.method))
    return message(405, '不支持此请求', '请在浏览器中打开应用链接。')
  if (!database) return message(503, '发布服务未配置', '请联系应用发布者。')
  if (!id || !uuid.test(id))
    return message(404, '应用不存在', '请检查分享链接。')
  try {
    const row = await database
      .prepare('SELECT artifact FROM publications WHERE id = ? AND online = 1')
      .bind(id)
      .first()
    if (!row)
      return message(404, '应用未发布或已下线', '请向发布者获取可用链接。')
    const code =
      request.method === 'HEAD'
        ? null
        : exportArtifact(JSON.parse(row.artifact), `published:${id}`, {
            published: true,
            nonce,
          })
    return new Response(code, { headers })
  } catch {
    return message(503, '应用暂时无法打开', '请稍后再试。')
  }
}
