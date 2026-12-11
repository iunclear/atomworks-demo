import {
  kinds,
  limits,
  maxItems,
  palettes,
  parseModelOutput,
  sample,
  validateSpec,
} from '../engine/spec.js'

const SYSTEM = `你是 Atomworks 的应用构建智能体。只回复一个 JSON 对象，不输出 Markdown 或代码。
构建流程：给定用户请求和当前应用（可能为空），新应用/修改现有应用时返回 {"action":"build","summary":"给用户的简短中文变更总结","spec":{...}}。如果没有变化、请求不明确或超出支持范围，返回 {"action":"clarify","summary":"具体说明可执行的替代方式"}。解释性问题返回 {"action":"answer","summary":"基于当前应用和能力的直接回答"}，不要改项目。
支持以下类型：${JSON.stringify(kinds)}。支持以下主题：${JSON.stringify(Object.fromEntries(Object.entries(palettes).map(([key, v]) => [key, v.name])))}。art 只能是 abstract 或 coffee，非咖啡主题优先 abstract。页面交互由应用类型决定：landing 支持内容区、可选本地校验演示联系表单；tasks 支持新增与在待办/进行中/已完成列间移动；menu 支持分类筛选与增减清单；tracker 支持新增与本次预览内打卡。不能联网、发送邮件、接入数据库或执行任意代码，不承诺这些功能。
spec 必须包含 kind/theme/art、所有文案字段及其长度上限 ${JSON.stringify(limits)}、contact（布尔值）、items（1–${maxItems} 条，每条 title 1–48 字符、detail 0–120、tag 0–28；任务看板用 tag 指定列名）。secondary 可为空串，其余文案不能为空。保留用户明确给定的名称与文案；按用户语言生成可直接使用的内容。迭代时复制未请求修改的字段和条目，针对具体请求只改所需字段。暂停续作时，若用户输出包含补充说明，以补充为最新要求；继续以给出的当前应用为基线。示范结构：${JSON.stringify(sample)}`
export const makeMessages = (input) => [
  { role: 'system', content: SYSTEM },
  {
    role: 'user',
    content: JSON.stringify({
      request: input.prompt,
      current: input.base,
      recentMessages: input.history,
    }),
  },
]
const string = (maxLength, minLength = 0) => ({
  type: 'string',
  minLength,
  maxLength,
})
const specProperties = {
  kind: { type: 'string', enum: Object.keys(kinds) },
  theme: { type: 'string', enum: Object.keys(palettes) },
  art: { type: 'string', enum: ['abstract', 'coffee'] },
  ...Object.fromEntries(
    Object.entries(limits).map(([key, limit]) => [
      key,
      string(limit, key === 'secondary' ? 0 : 1),
    ]),
  ),
  contact: { type: 'boolean' },
  items: {
    type: 'array',
    minItems: 1,
    maxItems,
    items: {
      type: 'object',
      required: ['title', 'detail', 'tag'],
      additionalProperties: false,
      properties: {
        title: string(48, 1),
        detail: string(120),
        tag: string(28),
      },
    },
  },
}
export const outputSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['action', 'summary'],
  properties: {
    action: { type: 'string', enum: ['build', 'answer', 'clarify'] },
    summary: string(500, 1),
    spec: {
      type: 'object',
      additionalProperties: false,
      required: Object.keys(specProperties),
      properties: specProperties,
    },
  },
}
export const maxBody = 40000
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
    base = data.base == null ? null : validateSpec(data.base)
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
async function readJson(request) {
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
      if (bytes > maxBody) throw new Error('请求太长。')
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
export async function handleApi(request, { provider, label, checkLimit } = {}) {
  const url = new URL(request.url)
  if (url.pathname === '/api/capabilities' && request.method === 'GET')
    return json({ ai: Boolean(provider), label: label || null })
  if (url.pathname !== '/api/build')
    return json({ error: '找不到此接口。' }, 404)
  if (request.method !== 'POST') return json({ error: '请用 POST 提交。' }, 405)
  if (
    request.headers.get('Origin') &&
    request.headers.get('Origin') !== url.origin
  )
    return json({ error: '仅接受同源请求。' }, 403)
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get('Content-Type') || '',
    )
  )
    return json({ error: '请提交 JSON。' }, 415)
  if (!provider)
    return json({ error: '此环境未配置 AI。请切换到离线规则构建。' }, 503)
  let input
  try {
    input = checkInput(await readJson(request))
  } catch (error) {
    return json({ error: error.message }, 400)
  }
  try {
    if (checkLimit && !(await checkLimit()))
      return json({ error: 'AI 请求过于频繁。稍后重试，或改用离线模式。' }, 429)
    let raw
    try {
      raw = await provider(makeMessages(input), request.signal)
    } catch {
      return json(
        { error: 'AI 暂时无法响应。可以重试、补充说明或改用离线构建。' },
        502,
      )
    }
    try {
      return json(
        parseModelOutput(
          typeof raw === 'string' ? raw : JSON.stringify(raw ?? null),
        ),
      )
    } catch (error) {
      // Never expose or log model output; schema-field names are fixed by the app.
      const issue = error instanceof SyntaxError ? '无效 JSON' : error.message
      return json(
        {
          error: `AI 返回格式不符合要求（${issue}），未保存新版本。请重试或缩小需求范围。`,
        },
        422,
      )
    }
  } catch {
    return json({ error: 'AI 服务暂时不可用。' }, 503)
  }
}
