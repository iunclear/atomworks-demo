import test from 'node:test'
import assert from 'node:assert/strict'
import { handleApi, maxBody } from '../src/server/agent.js'
import { aiProvider, softLimit } from '../src/server/cloudflare-ai.js'
import { sample } from '../src/engine/spec.js'

const api = 'https://example.test/api/'
function build(data, opts = {}) {
  return new Request(`${api}build`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...opts },
    body: typeof data === 'string' ? data : JSON.stringify(data),
  })
}
test('capabilities report AI only when a provider is available', async () => {
  const req = new Request(`${api}capabilities`)
  assert.deepEqual(await (await handleApi(req)).json(), {
    ai: false,
    label: null,
    storage: 'browser',
    publishing: false,
  })
  assert.deepEqual(
    await (await handleApi(req, { provider: () => {}, label: 'test' })).json(),
    { ai: true, label: 'test', storage: 'browser', publishing: false },
  )
})
test('provider gets current state and returns checked structured output', async () => {
  const response = await handleApi(
    build({
      prompt: '主题改成蓝色',
      base: sample,
      history: [{ role: 'user', text: '谢谢' }],
    }),
    {
      provider: async (messages) => {
        assert.equal(messages[0].role, 'system')
        assert.equal(JSON.parse(messages[1].content).current.theme, 'forest')
        return {
          action: 'build',
          name: '鹿野咖啡',
          files: {
            'index.html': '<button id=next>继续</button>',
            'styles.css': 'button{color:blue}',
            'app.js':
              "document.querySelector('button').addEventListener('click',e=>e.currentTarget.textContent='已完成')",
          },
          summary: '主题已更新。',
        }
      },
    },
  )
  assert.equal(response.status, 200)
  assert.equal(
    (await response.json()).artifact.files['styles.css'],
    'button{color:blue}',
  )
})
test('request validation runs before invoking AI', async () => {
  const provider = () => assert.fail('provider should not be called')
  assert.equal(
    (await handleApi(build({ prompt: '' }), { provider })).status,
    400,
  )
  assert.equal(
    (await handleApi(build('x'.repeat(maxBody + 1)), { provider })).status,
    400,
  )
  assert.equal(
    (
      await handleApi(
        build({ prompt: 'ok' }, { Origin: 'https://other.test' }),
        { provider },
      )
    ).status,
    403,
  )
  assert.equal(
    (
      await handleApi(
        build({ prompt: 'ok' }, { 'Content-Type': 'text/plain' }),
        { provider },
      )
    ).status,
    415,
  )
  assert.equal(
    (
      await handleApi(build({ prompt: 'ok' }), {
        provider,
        checkLimit: () => false,
      })
    ).status,
    429,
  )
})
test('upstream failure and malformed output return explicit error states', async () => {
  const req = () => build({ prompt: '生成应用' })
  assert.equal((await handleApi(req())).status, 503)
  assert.equal(
    (
      await handleApi(req(), {
        provider: () => {
          throw new Error('private diagnostic')
        },
      })
    ).status,
    502,
  )
  assert.equal(
    (await handleApi(req(), { provider: () => '{"wrong":true}' })).status,
    422,
  )
})
test('Cloudflare adapter accepts object response and soft limiter resets per window', async () => {
  const provider = aiProvider({
    AI: {
      run: async () => ({ response: { action: 'answer', summary: 'ok' } }),
    },
  })
  assert.equal((await provider([])).action, 'answer')
  for (let i = 0; i < 5; i++) assert.equal(softLimit('x', 2 * 60000), true)
  assert.equal(softLimit('x', 2 * 60000), false)
  assert.equal(softLimit('x', 3 * 60000), true)
})
