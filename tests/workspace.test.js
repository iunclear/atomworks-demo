import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initialState,
  reducer,
  currentVersion,
  readState,
  STORE_KEY,
  QUEUE_LIMIT,
} from '../src/engine/workspace.js'
import { localGenerate } from '../src/engine/generator.js'
import { fieldsChanged } from '../src/engine/spec.js'
import { runJob } from '../src/engine/runner.js'

const transition = (s, a) => reducer(s, { pid: s.active, ...a })
const p = (s) => s.projects.find((p) => p.id === s.active)
const submit = (s, prompt) =>
  transition(s, { type: 'SUBMIT', prompt, mode: 'local' })
function complete(s) {
  const project = p(s),
    base = currentVersion(project)?.spec,
    run = project.run
  const result = localGenerate(run.prompt, base)
  return transition(s, {
    type: 'DONE',
    attempt: run.attempt,
    result,
    changes: result.spec ? fieldsChanged(base, result.spec) : [],
  })
}

test('queued messages can be edited, reordered and removed; each uses latest committed baseline', () => {
  let s = submit(initialState(), '主题改成紫色')
  s = submit(s, '标题改成「原始」')
  s = submit(s, '移除联系表单')
  s = submit(s, '主题改成橙色')
  const [first, second, last] = p(s).queue
  s = transition(s, {
    type: 'EDIT_QUEUE',
    job: first.id,
    prompt: '标题改成「修订」',
  })
  s = transition(s, { type: 'MOVE_QUEUE', job: second.id, delta: -1 })
  s = transition(s, { type: 'DROP_QUEUE', job: last.id })
  s = complete(s)
  assert.equal(p(s).run.prompt, '移除联系表单')
  assert.equal(p(s).run.baseId, p(s).head)
  s = complete(s)
  s = complete(s)
  const latest = currentVersion(p(s))
  assert.equal(latest.number, 4)
  assert.equal(latest.spec.theme, 'violet')
  assert.equal(latest.spec.contact, false)
  assert.equal(latest.spec.title, '修订')
  assert.equal(p(s).run, null)
})
test('paused and stale completions cannot commit; resume uses a new attempt', () => {
  let s = submit(initialState(), '主题改成紫色')
  const old = p(s).run.attempt
  s = transition(s, { type: 'PAUSE' })
  assert.equal(complete(s), s)
  s = transition(s, { type: 'RESUME', note: '主题改成蓝色' })
  assert.notEqual(p(s).run.attempt, old)
  const stale = transition(s, { type: 'FAIL', attempt: old, error: 'stale' })
  assert.equal(stale, s)
  s = complete(s)
  assert.equal(currentVersion(p(s)).spec.theme, 'ocean')
  assert.equal(p(s).versions.length, 2)
})
test('restore appends a new version and preserves existing snapshots', () => {
  let s = complete(submit(initialState(), '主题改成紫色'))
  const [original, edited] = p(s).versions
  s = transition(s, { type: 'RESTORE', versionId: original.id })
  assert.equal(p(s).versions.length, 3)
  assert.equal(p(s).versions[1].id, edited.id)
  assert.equal(currentVersion(p(s)).spec.theme, 'forest')
  assert.equal(currentVersion(p(s)).parent, edited.id)
})
test('refresh keeps projects, queue and saved versions; active work becomes resumable', () => {
  let s = submit(initialState(), '主题改成紫色')
  s = submit(s, '移除联系表单')
  const disk = new Map([[STORE_KEY, JSON.stringify(s)]])
  const hydrated = readState({ getItem: (key) => disk.get(key) })
  assert.equal(p(hydrated).run.state, 'paused')
  assert.equal(p(hydrated).queue.length, 1)
  assert.equal(currentVersion(p(hydrated)).spec.theme, 'forest')
  assert.equal(
    readState({ getItem: () => '{bad data' }).projects[0].name,
    '鹿野咖啡',
  )
})
test('queue has an explicit cap and recovery does not overwrite previous versions', () => {
  let s = submit(initialState(), '主题改成紫色')
  for (let i = 0; i < QUEUE_LIMIT + 2; i++)
    s = submit(s, `标题改成「第 ${i} 条」`)
  assert.equal(p(s).queue.length, QUEUE_LIMIT)
  s = transition(s, {
    type: 'FAIL',
    attempt: p(s).run.attempt,
    error: 'upstream',
  })
  assert.equal(p(s).run.state, 'error')
  assert.equal(p(s).versions.length, 1)
  s = transition(s, { type: 'DISMISS' })
  assert.equal(p(s).run.prompt, '标题改成「第 0 条」')
})
test('questions use no version and unrelated projects do not share state', () => {
  let s = initialState()
  const first = p(s).id
  s = transition(s, { type: 'CREATE' })
  assert.notEqual(p(s).id, first)
  s = complete(submit(s, '为什么还没有应用？'))
  assert.equal(p(s).versions.length, 0)
  assert.equal(p(s).messages.at(-1).agent, 'mike')
  assert.equal(s.projects.find((x) => x.id === first).versions.length, 1)
})
test('abort stops local generation before publication', async () => {
  const control = new AbortController()
  const stages = []
  const job = runJob(
    { mode: 'local', prompt: '给公司做落地页' },
    null,
    [],
    control.signal,
    (...a) => stages.push(a),
  )
  control.abort()
  await assert.rejects(job, { name: 'AbortError' })
  assert.deepEqual(stages, [])
})
