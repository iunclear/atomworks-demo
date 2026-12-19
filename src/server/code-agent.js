import { parse } from 'acorn'
import { simple } from 'acorn-walk'
import { parseFragment, serialize } from 'parse5'
import {
  artifactFormat,
  fileNames,
  validateArtifact,
} from '../runtime/artifact.js'

const system = `你是 Atomworks 中负责交付真正可操作的网页应用的前端工程师。按用户要求直接写代码，不要套用固定应用模板。只返回一个 JSON 对象，不要使用 Markdown。
新建/修改：{"action":"build","name":"应用名称（最多48字）","summary":"已实现功能和变更（最多500字）","files":{"index.html":"页面 body 的 HTML 片段","styles.css":"样式源码","app.js":"浏览器原生 JavaScript 源码"}}。
首次生成请给出三个文件。修改时仅返回变化的完整文件，不用重复未变的文件；保持用户没有要求改动的页面和功能，且不要改动已有数据键/结构，除非确需迁移。只回答问题时返回 {"action":"answer","summary":"具体回答"}；无法满足时返回 {"action":"clarify","summary":"明确说明不支持的部分及可用替代"}。
使用 HTML、CSS、原生 JS，无包、CDN、外链、内联 onclick、模块 import、script、meta、iframe。HTML 只写 body 里的元素，不要 DOCTYPE/header 里的 head 元素。JS 在 DOM 挂载后执行。用 addEventListener 绑定按钮、表单和键盘；提供合理空态、输入验证、响应式样式、可访问表单标签和清楚的成功/失败反馈。不要用假按钮或静态文字代替功能，也不要凭空加上示例记录，除非用户明确要求。
对于用户可编辑数据，使用全局 window.atomworks.data：await atomworks.data.get('有效英文键')，不存在返回 null；await atomworks.data.set('同一个键', JSON值)；可用 await atomworks.data.remove('键')。键只允许 ASCII 字母数字、_、-，长度 1-40。首屏异步恢复数据。更新前后处理异常，写入失败不要显示保存成功。绝不能直接访问 localStorage、IndexedDB、网络或依赖服务器的任意执行；数据桥通过宿主隔离存储。不要把数据用 innerHTML 拼接，使用 textContent。金额用整数分计算，相关状态从真实记录推导。
可生成组合式交互（如新增、编辑、删除、筛选、统计、计算器、计时、搜索、实验模拟），但不能联网、收款、发邮件、登录、多人协作或执行自定义服务端程序。只实现受支持的功能，不能假装完成不支持的功能。需要确认删除等操作时用 await atomworks.ui.confirm('确认提示') 或页面内对话框，结果是布尔值。沙箱禁用原生 confirm/alert/prompt，请勿调用。代码精炼，确保 JSON 完整。`
export const codeMessages = (input) => [
  { role: 'system', content: system },
  {
    role: 'user',
    content: JSON.stringify({
      request: input.prompt,
      current: input.base,
      recentMessages: input.history,
    }),
  },
]
const allowed = new Set(
  'a abbr article aside b blockquote br button canvas caption cite code col colgroup data dd del details div dialog dl dt em fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr i input ins kbd label legend li main mark meter nav ol optgroup option output p pre progress q s samp section select small span strong sub summary sup table tbody td textarea tfoot th thead time tr u ul var wbr'.split(
    ' ',
  ),
)
const filterAttrs = (attr) => {
  if (
    attr.namespace ||
    attr.prefix ||
    /^on/i.test(attr.name) ||
    [
      'autofocus',
      'ping',
      'target',
      'download',
      'formaction',
      'action',
      'src',
      'srcset',
      'srcdoc',
      'http-equiv',
      'contenteditable',
    ].includes(attr.name)
  )
    return false
  if (attr.name === 'href') return /^#[\w-]*$/.test(attr.value)
  if (
    attr.name === 'type' &&
    ['file', 'password', 'image'].includes(attr.value.toLowerCase())
  )
    return false
  return true
}
function clean(node) {
  if (!node.childNodes) return
  node.childNodes = node.childNodes.filter(
    (child) =>
      child.nodeName === '#text' ||
      (child.namespaceURI === 'http://www.w3.org/1999/xhtml' &&
        allowed.has(child.tagName)),
  )
  for (const child of node.childNodes) {
    if (child.attrs) child.attrs = child.attrs.filter(filterAttrs)
    clean(child)
  }
}

export function checkCode(input) {
  const validated = validateArtifact(input)
  const tree = parseFragment(validated.files['index.html'])
  clean(tree)
  if (!tree.childNodes.some((node) => node.tagName))
    throw new Error('index.html 未包含可预览页面。')
  validated.files['index.html'] = serialize(tree)
  let code = validated.files['app.js']
  let ast
  try {
    ast = parse(code, { ecmaVersion: 'latest', sourceType: 'script' })
  } catch (e) {
    throw new Error(`app.js 存在语法错误（第 ${e.loc?.line || 1} 行）。`)
  }
  const replacements = []
  simple(ast, {
    CallExpression(node) {
      const callee = node.callee
      const name =
        callee.type === 'Identifier'
          ? callee.name
          : callee.type === 'MemberExpression' &&
              !callee.computed &&
              ['window', 'self', 'globalThis'].includes(callee.object.name)
            ? callee.property.name
            : null
      if (name === 'confirm' || name === 'prompt')
        throw new Error(
          '请改用 await atomworks.ui.confirm() 或页面内输入表单。',
        )
      if (name === 'alert')
        replacements.push([
          callee.start,
          callee.end,
          'window.atomworks.ui.alert',
        ])
    },
  })
  for (const [start, end, text] of replacements.sort((a, b) => b[0] - a[0]))
    code = code.slice(0, start) + text + code.slice(end)
  validated.files['app.js'] = code
  return validateArtifact(validated)
}

export function parseCodeResult(raw, base) {
  const value =
    typeof raw === 'string'
      ? JSON.parse(
          raw
            .trim()
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/, ''),
        )
      : raw
  if (
    !value ||
    !['build', 'answer', 'clarify'].includes(value.action) ||
    typeof value.summary !== 'string' ||
    !value.summary.trim() ||
    value.summary.length > 500
  )
    throw new Error('模型返回结构无效。')
  const result = { action: value.action, summary: value.summary.trim() }
  if (value.action !== 'build') return result
  if (
    !value.files ||
    !Object.keys(value.files).length ||
    Object.keys(value.files).some((name) => !fileNames.includes(name))
  )
    throw new Error('仅可生成 index.html、styles.css 和 app.js。')
  return {
    ...result,
    artifact: checkCode({
      format: artifactFormat,
      name: value.name || base?.name,
      files: { ...base?.files, ...value.files },
    }),
  }
}
