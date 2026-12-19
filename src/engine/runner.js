import { fieldsChanged, validateSpec } from './spec.js'
import { planFor, localGenerate } from './generator.js'
import { validateArtifact, changedFiles } from '../runtime/artifact.js'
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
  const plan = ai
    ? {
        action: 'build',
        text: base?.format
          ? '读取当前源码与需求，更新对应文件并保留未要求修改的功能。'
          : '根据请求设计页面和交互，直接生成应用代码。',
      }
    : planFor(job.prompt, base?.format ? null : base)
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
      signal: AbortSignal.any([signal, AbortSignal.timeout(125000)]),
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok)
      throw new Error(payload.error || 'AI 请求未完成，请重试。')
    result = payload
  } else {
    if (base?.format)
      return {
        result: {
          action: 'clarify',
          summary:
            '此项目使用 AI 生成的源码。请在 AI 构建模式下继续修改，离线模板不会替换此项目。',
        },
        changes: [],
      }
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
  if (ai && result.artifact) {
    const artifact = validateArtifact(result.artifact)
    const changes = changedFiles(base?.format ? base : null, artifact)
    if (!changes.length && base?.name === artifact.name)
      return {
        result: {
          action: 'answer',
          summary: '此次未产生源码差异，没有保存新版本。',
        },
        changes: [],
      }
    progress('verify', {
      id: 'draft',
      label: '生成应用源码',
      detail: `本轮修改：${changes.join('、') || '应用名称'}。`,
    })
    await sleep(200, signal)
    progress('verify', {
      id: 'verify',
      label: '检查源码并交给预览',
      detail:
        '服务端已检查 HTML 结构和 JavaScript 语法。请在预览里实际操作，确认业务流程。',
    })
    return { result: { ...result, artifact }, changes }
  }
  if (ai) throw new Error('服务没有返回应用源码，请重试；不会替换为离线模板。')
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
