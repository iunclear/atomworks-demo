import { validateSpec } from '../engine/spec.js'
import { validateArtifact } from '../runtime/artifact.js'
import { codeMessages, parseCodeResult } from './code-agent.js'
import { operatePublication } from './publications.js'
import { applicationBodyLimit, operateAppData } from './app-data.js'

export const maxBody = 280000
export function checkInput(data) {
  if (
    !data ||
    typeof data.prompt !== 'string' ||
    !data.prompt.trim() ||
    data.prompt.length > 3600
  )
    throw new Error('请输入 1–3600 字的构建请求。')
  let base
  try {
    base =
      data.base == null
        ? null
        : data.base.format
          ? validateArtifact(data.base)
          : validateSpec(data.base)
  } catch {
    throw new Error('当前版本的数据格式不正确。')
  }
  const history = Array.isArray(data.history)
    ? data.history
        .slice(-6)
        .filter(
          (x) =>
            ['user', 'assistant'].includes(x?.role) &&
            typeof x.text === 'string',
        )
        .map((x) => ({ role: x.role, text: x.text.slice(0, 700) }))
    : []
  return { prompt: data.prompt.trim(), base, history }
}
async function readJson(request, maxBytes = maxBody) {
  if (!request.body) throw new Error('缺少请求内容。')
  const reader = request.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0,
    text = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > maxBytes) throw new Error('请求太长。')
      text += decoder.decode(value, { stream: true })
    }
    return JSON.parse(text + decoder.decode())
  } catch (error) {
    await reader.cancel().catch(() => {})
    throw error instanceof SyntaxError || error instanceof TypeError
      ? new Error('请求不是有效的 JSON。')
      : error
  } finally {
    reader.releaseLock()
  }
}
function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
export async function handleApi(
  request,
  { provider, label, checkLimit, database, publications } = {},
) {
  const url = new URL(request.url)
  if (url.pathname === '/api/capabilities' && request.method === 'GET')
    return json({
      ai: Boolean(provider),
      label: label || null,
      storage: database ? 'cloud' : 'browser',
      publishing: Boolean(publications),
    })
  if (
    !['/api/build', '/api/app-data', '/api/publications'].includes(url.pathname)
  )
    return json({ error: '找不到此接口。' }, 404)
  if (request.method !== 'POST') return json({ error: '请用 POST 提交。' }, 405)
  const origin = request.headers.get('Origin')
  if (
    (origin && origin !== url.origin) ||
    (url.pathname !== '/api/build' && origin !== url.origin)
  )
    return json({ error: '仅接受同源请求。' }, 403)
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get('Content-Type') || '',
    )
  )
    return json({ error: '请提交 JSON。' }, 415)
  if (url.pathname === '/api/publications') {
    if (!publications) return json({ error: '此实例尚未配置发布服务。' }, 503)
    let input
    try {
      input = await readJson(request)
    } catch (error) {
      return json({ error: error.message }, 400)
    }
    try {
      if (
        checkLimit &&
        !(await checkLimit(
          input?.action === 'status' ? 'publication-read' : 'publication-write',
        ))
      )
        return json({ error: '发布请求过于频繁，请稍后再试。' }, 429)
      return json(await operatePublication(publications, input))
    } catch (error) {
      return json(
        {
          error: error.status
            ? error.message
            : '发布服务暂时不可用，请查看状态后再试。',
        },
        error.status || 503,
      )
    }
  }
  if (url.pathname === '/api/app-data') {
    if (!database) return json({ error: '云端数据存储未配置。' }, 503)
    try {
      if (checkLimit && !(await checkLimit('data')))
        return json({ error: '数据请求过于频繁。' }, 429)
      const input = await readJson(request, applicationBodyLimit)
      return json({ value: await operateAppData(database, input) })
    } catch (error) {
      const message =
        typeof error.message === 'string' &&
        !/D1_|SQLITE|SQL |binding|database/i.test(error.message)
          ? error.message
          : '云端暂时无法读写应用数据。'
      return json({ error: message }, 400)
    }
  }
  if (!provider)
    return json({ error: '此环境未配置 AI，请检查构建服务。' }, 503)
  let input
  try {
    input = checkInput(await readJson(request))
  } catch (error) {
    return json({ error: error.message }, 400)
  }
  try {
    if (checkLimit && !(await checkLimit('build')))
      return json({ error: 'AI 请求过于频繁，请稍后重试。' }, 429)
    const messages = codeMessages(input)
    let raw, issue
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        raw = await provider(messages, request.signal)
      } catch {
        return json(
          { error: 'AI 暂时无法响应。可以重试或缩小这次的修改范围。' },
          502,
        )
      }
      try {
        return json(
          parseCodeResult(raw, input.base?.format ? input.base : null),
        )
      } catch (error) {
        issue =
          error instanceof SyntaxError ? 'JSON 不完整或无效' : error.message
        if (attempt === 0 && !request.signal.aborted) {
          const output =
            typeof raw === 'string' ? raw : JSON.stringify(raw ?? null)
          messages.push(
            { role: 'assistant', content: output.slice(0, 75000) },
            {
              role: 'user',
              content: `上一份结果未通过检查：${issue}。请返回修复后的完整 JSON 结果，保持原有需求和功能。`,
            },
          )
        }
      }
    }
    return json(
      {
        error: `AI 生成的代码未通过检查（${issue}），未保存新版本。请重试或缩小需求范围。`,
      },
      422,
    )
  } catch {
    return json({ error: 'AI 服务暂时不可用。' }, 503)
  }
}
