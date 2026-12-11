import { fieldsChanged, validateSpec } from './spec.js'
import { planFor, localGenerate } from './generator.js'
import { compileApp } from './render.js'

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, ms)
    function abort() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', abort, { once: true })
  })
export async function runJob(job, base, history, signal, progress) {
  const ai = job.mode === 'ai'
  const plan = planFor(job.prompt, base)
  await sleep(220, signal)
  progress(
    'draft',
    { id: 'plan', label: '整理构建简报', detail: plan.text },
    `${plan.text}${plan.action === 'build' ? ' 交给 @Alex 执行。' : ''}`,
  )
  let result
  if (ai) {
    const response = await fetch('/api/build', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: job.prompt, base, history }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(90000)]),
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok)
      throw new Error(payload.error || 'AI 请求未完成，请重试。')
    result = payload
  } else {
    await sleep(780, signal)
    result = localGenerate(job.prompt, base)
  }
  if (result.action !== 'build') {
    if (
      !['answer', 'clarify'].includes(result.action) ||
      typeof result.summary !== 'string'
    )
      throw new Error('返回内容无法识别。')
    return { result, changes: [] }
  }
  const spec = validateSpec(result.spec)
  const changes = fieldsChanged(base, spec)
  if (base && !changes.length)
    return {
      result: {
        action: 'answer',
        summary: '此次未产生应用差异，没有保存新版本。',
      },
      changes: [],
    }
  progress('verify', {
    id: 'draft',
    label: ai ? '获得 AI 构建方案' : '生成应用配置',
    detail: ai
      ? '模型返回结构化方案。保留本轮不需要修改的基线作为对比。'
      : '规则引擎已根据请求更新应用类型、主题或指定文案。',
  })
  const compiled = compileApp(spec)
  if (
    !compiled.html.startsWith('<!doctype html>') ||
    Object.keys(compiled.files).length !== 3
  )
    throw new Error('代码生成不完整。')
  await sleep(470, signal)
  progress('verify', {
    id: 'verify',
    label: '编译并校验应用',
    detail:
      '应用配置通过校验，产出 index.html、styles.css 与 app.js，随后交给隔离预览。',
  })
  await sleep(140, signal)
  return { result: { ...result, spec }, changes }
}
