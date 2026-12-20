import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { localPublications } from '../src/server/local-publications.js'
import { publicApp } from '../src/server/publications.js'
import { handleApi } from '../src/server/agent.js'
import { publicationIdentity } from '../src/runtime/publication-client.js'

const base = 'https://atomworks.test'
const setup =
  (db) =>
  (data, origin = base) =>
    handleApi(
      new Request(`${base}/api/publications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: origin },
        body: JSON.stringify(data),
      }),
      { publications: db },
    )
const makeVersion = (number, name) => ({
  id: crypto.randomUUID(),
  number,
  artifact: {
    format: 'code-v1',
    name,
    files: {
      'index.html': '<h1>公开网页</h1>',
      'styles.css': 'body {padding:1rem}',
      'app.js': 'document.querySelector("h1").dataset.ready = "yes"',
    },
  },
})

test('publish persists to disk, update keeps the URL, unpublish removes public access', async () => {
  const dir = mkdtempSync(resolve(tmpdir(), 'atomworks-release-'))
  const path = resolve(dir, 'publish.sqlite')
  let db = localPublications(path)
  try {
    let api = setup(db)
    const access = publicationIdentity(),
      publicUrl = `${base}/apps/${access.id}`
    const initial = makeVersion(1, '独立账本 · 初版'),
      next = makeVersion(2, '独立账本 · 新版')
    const request = () => new Request(publicUrl)
    const operate = (action, data) => api({ ...access, action, ...data })
    assert.equal((await publicApp(request(), db)).status, 404)
    assert.equal((await operate('status')).status, 200)
    const first = await (
      await operate('publish', { expected: 0, version: initial })
    ).json()
    assert.equal(first.online, true)
    assert.equal(first.revision, 1)
    const reply = await publicApp(request(), db)
    assert.equal(reply.status, 200)
    assert.equal(reply.headers.get('Cache-Control'), 'no-store')
    assert.match(
      reply.headers.get('Content-Security-Policy'),
      /frame-ancestors 'none'/,
    )
    const html = await reply.text()
    assert.match(html, /独立账本 · 初版/)
    assert.ok(!html.includes(access.token))
    const [, nonce] = reply.headers
      .get('Content-Security-Policy')
      .match(/script-src 'nonce-([^']+)'/)
    assert.ok(html.includes(`nonce="${nonce}"`))
    const same = await (
      await operate('publish', { expected: 0, version: initial })
    ).json()
    assert.equal(same.revision, 1)
    assert.equal(
      (await operate('publish', { expected: 0, version: next })).status,
      409,
    )
    assert.equal(
      (await operate('publish', { expected: 1, version: next })).status,
      200,
    )
    db.close()
    db = localPublications(path)
    api = setup(db)
    assert.match(
      await (await publicApp(request(), db)).text(),
      /独立账本 · 新版/,
    )
    assert.equal(
      (await publicApp(new Request(publicUrl, { method: 'HEAD' }), db)).status,
      200,
    )
    assert.equal(
      (
        await api({
          ...access,
          action: 'unpublish',
          expected: 2,
          token: publicationIdentity().token,
        })
      ).status,
      404,
    )
    assert.equal((await publicApp(request(), db)).status, 200)
    const down = await (await operate('unpublish', { expected: 2 })).json()
    assert.equal(down.online, false)
    assert.equal((await publicApp(request(), db)).status, 404)
    assert.equal(
      (await operate('publish', { expected: 3, version: next })).status,
      200,
    )
    assert.equal((await publicApp(request(), db)).status, 200)
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('publication validates code, prevents overwrites by other visitors, and requires same-origin management', async () => {
  const db = localPublications(':memory:')
  try {
    const api = setup(db)
    const owner = publicationIdentity(),
      version = makeVersion(1, '发布')
    const operation = { ...owner, action: 'publish', expected: 0, version }
    assert.equal((await api(operation, 'https://elsewhere.test')).status, 403)
    assert.equal(
      (
        await api({
          ...operation,
          version: {
            ...version,
            artifact: {
              ...version.artifact,
              files: { ...version.artifact.files, 'app.js': 'let let let' },
            },
          },
        })
      ).status,
      422,
    )
    assert.equal((await api(operation)).status, 200)
    assert.equal(
      (
        await api({
          ...operation,
          token: publicationIdentity().token,
          version: makeVersion(2, '更换'),
        })
      ).status,
      409,
    )
    const response = await publicApp(
      new Request(`${base}/apps/${owner.id}`, { method: 'POST' }),
      db,
    )
    assert.equal(response.status, 405)
    assert.equal(
      (await publicApp(new Request(`${base}/apps/bad`), db)).status,
      404,
    )
  } finally {
    db.close()
  }
})
