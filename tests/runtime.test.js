import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { handleApi } from '../src/server/agent.js'
import { checkCode, parseCodeResult } from '../src/server/code-agent.js'
import { validateArtifact } from '../src/runtime/artifact.js'
import { exportArtifact, artifactDocument } from '../src/runtime/document.js'

const files = {
  'index.html': '<main><button>开始</button></main>',
  'styles.css': 'button {color: blue}',
  'app.js':
    'document.querySelector("button").onclick = e => e.currentTarget.textContent = "已执行"',
}
const baseline = { format: 'code-v1', name: '自由应用', files }

test('model supplies actual JavaScript; changed files merge without modifying other source', () => {
  const result = parseCodeResult(
    {
      action: 'build',
      summary: '局部更新',
      files: { 'styles.css': 'button{color:red}' },
    },
    baseline,
  )
  assert.deepEqual(result.artifact.files, {
    ...files,
    'styles.css': 'button{color:red}',
  })
  assert.throws(
    () =>
      parseCodeResult(
        {
          action: 'build',
          summary: '缺少 JS',
          name: '测试',
          files: { 'index.html': '<h1>x</h1>' },
        },
        null,
      ),
    /styles.css/,
  )
  assert.throws(
    () =>
      parseCodeResult(
        {
          action: 'build',
          summary: '无效',
          files: { 'backend.js': 'module.exports={}' },
        },
        baseline,
      ),
    /仅可生成/,
  )
  assert.throws(
    () =>
      checkCode({ ...baseline, files: { ...files, 'app.js': 'const = 2' } }),
    /语法错误/,
  )
})
test('HTML restrictions are applied before preview; inline dangerous markup is not retained', () => {
  const artifact = checkCode({
    ...baseline,
    files: {
      ...files,
      'index.html':
        '<main><meta http-equiv=refresh><iframe src=x></iframe><input type=hidden id=edit><button onclick=x()>保存</button><a href="https://other.test">链接</a></main>',
    },
  })
  assert.equal(
    artifact.files['index.html'],
    '<main><input type="hidden" id="edit"><button>保存</button><a>链接</a></main>',
  )
  assert.throws(
    () =>
      validateArtifact({
        ...baseline,
        files: { ...files, 'app.js': 'const mark="</script>"' },
      }),
    /结束标签/,
  )
  const doc = artifactDocument(artifact, { bridgeKey: 'test' })
  assert.match(doc, /connect-src 'none'; frame-src 'none'/)
  assert.match(doc, /script-src 'nonce-/)
  const html = exportArtifact(artifact, 'test')
  assert.equal((html.match(/<script /g) || []).length, 1)
  assert.match(html, /allow-scripts allow-forms/)
})

test('cloud data adapter persists, scopes by project, binds parameters, limits keys and only allows same-origin requests', async () => {
  const sql = new DatabaseSync(':memory:')
  sql.exec(
    readFileSync(
      new URL('../migrations/0001_app_data.sql', import.meta.url),
      'utf8',
    ),
  )
  const database = {
    prepare(query) {
      const stmt = sql.prepare(query)
      return {
        bind(...args) {
          return {
            first: () => stmt.get(...args),
            run: () => ({ meta: stmt.run(...args) }),
          }
        },
      }
    },
  }
  const p1 = `${crypto.randomUUID()}.${crypto.randomUUID()}`
  const p2 = `${crypto.randomUUID()}.${crypto.randomUUID()}`
  const api = async (input, origin = 'https://demo.test') =>
    handleApi(
      new Request('https://demo.test/api/app-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: origin },
        body: JSON.stringify(input),
      }),
      { database },
    )
  const req = (method, name, value, project = p1) =>
    api({ method, name, value, project })
  assert.equal(
    (await req('set', 'rows', [{ title: "sample ' text", price: 25 }])).status,
    200,
  )
  assert.deepEqual((await (await req('get', 'rows')).json()).value, [
    { title: "sample ' text", price: 25 },
  ])
  assert.equal(
    (await (await req('get', 'rows', undefined, p2)).json()).value,
    null,
  )
  for (let i = 0; i < 15; i++)
    assert.equal((await req('set', `key${i}`, i)).status, 200)
  assert.equal((await req('set', 'too_many', 0)).status, 400)
  assert.equal((await req('set', 'rows', [])).status, 200)
  assert.equal((await req('remove', 'rows')).status, 200)
  assert.equal((await req('set', 'one_more', {})).status, 200)
  assert.equal((await req('get', 'not valid')).status, 400)
  assert.equal(
    (await api({ method: 'get', name: 'rows', project: p1 }, 'null')).status,
    403,
  )
  sql.close()
})

test('native blocking dialogs are rejected or bridged, and the model gets the validation error once', async () => {
  assert.throws(
    () =>
      checkCode({
        ...baseline,
        files: {
          ...files,
          'app.js': "if (window.confirm('删除？')) doSomething()",
        },
      }),
    /atomworks\.ui\.confirm/,
  )
  assert.match(
    checkCode({
      ...baseline,
      files: { ...files, 'app.js': "alert('操作完成')" },
    }).files['app.js'],
    /window\.atomworks\.ui\.alert/,
  )
  let calls = 0
  const request = new Request('https://demo.test/api/build', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: '做一个支持确认删除的清单' }),
  })
  const result = await handleApi(request, {
    provider: async (messages) => {
      if (++calls === 1)
        return {
          action: 'build',
          name: '清单',
          summary: '删除',
          files: { ...files, 'app.js': 'confirm("删除？")' },
        }
      assert.match(messages.at(-1).content, /await atomworks\.ui\.confirm/)
      return {
        action: 'build',
        name: '清单',
        summary: '删除',
        files: {
          ...files,
          'app.js':
            'async function remove(){ return await atomworks.ui.confirm("删除？"); }',
        },
      }
    },
  })
  assert.equal(result.status, 200)
  assert.equal(calls, 2)
})
