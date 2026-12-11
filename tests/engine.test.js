import test from 'node:test'
import assert from 'node:assert/strict'
import {
  sample,
  fieldsChanged,
  parseModelOutput,
  validateSpec,
} from '../src/engine/spec.js'
import { compileApp } from '../src/engine/render.js'
import { localGenerate, starters } from '../src/engine/generator.js'

for (const [i, kind] of ['landing', 'tasks', 'menu', 'tracker'].entries()) {
  test(`starter produces a valid, exportable ${kind} app`, () => {
    const result = localGenerate(starters[i].prompt, null)
    assert.equal(result.action, 'build')
    assert.equal(result.spec.kind, kind)
    const { html, files } = compileApp(result.spec)
    assert.match(html, /^<!doctype html>/)
    assert.match(html, /connect-src 'none'/)
    assert.deepEqual(Object.keys(files), ['index.html', 'styles.css', 'app.js'])
    assert.doesNotThrow(() => new Function(files['app.js']))
  })
}
test('a theme-only edit leaves every other field unchanged', () => {
  const result = localGenerate('把主题改成紫色', sample)
  assert.deepEqual(fieldsChanged(sample, result.spec), ['theme'])
  assert.equal(result.spec.theme, 'violet')
})
test('resume applies the newer conflicting theme, title and contact request', () => {
  const text =
    '主题改成绿色，标题改成「初稿」，移除联系表单\n补充要求：主题改成紫色，标题改成「定稿」，添加联系表单'
  const { spec } = localGenerate(text, sample)
  assert.equal(spec.theme, 'violet')
  assert.equal(spec.title, '定稿')
  assert.equal(spec.contact, true)
})
test('questions, unrecognized edits and no-op edits do not produce versions', () => {
  assert.equal(localGenerate('为什么要使用绿色？', sample).action, 'answer')
  assert.equal(localGenerate('主题改成绿色', sample).action, 'clarify')
  assert.equal(localGenerate('连上我的在线支付接口', sample).action, 'clarify')
})
test('model payload must use enumerated choices and bounded structures', () => {
  assert.throws(() => validateSpec({ ...sample, theme: 'constructor' }), /未知/)
  assert.throws(
    () => validateSpec({ ...sample, title: '长'.repeat(100) }),
    /title/,
  )
  assert.throws(
    () => parseModelOutput('{"action":"build","spec":{},"summary":"done"}'),
    /未知/,
  )
  assert.deepEqual(
    parseModelOutput(
      '```json\n{"action":"answer","summary":"不需要构建。"}\n```',
    ),
    { action: 'answer', summary: '不需要构建。' },
  )
})
test('untrusted text stays text in HTML and in the interactive data template', () => {
  const marker = '</template><img test-marker=example>'
  const html = compileApp({
    ...sample,
    kind: 'tasks',
    title: marker,
    items: [{ title: marker, tag: '', detail: '&"' }],
  }).html
  assert.ok(html.includes('&lt;/template&gt;&lt;img test-marker=example&gt;'))
  assert.ok(!html.includes(marker))
  assert.equal((html.match(/<script>/g) || []).length, 1)
})
test('split export restricts resources to its local script and stylesheet', () => {
  const html = compileApp(sample).files['index.html']
  assert.match(html, /style-src 'self'; script-src 'self'/)
  assert.match(html, /<script src="app.js"><\/script>/)
})
