export const kinds = {
  landing: '品牌落地页',
  tasks: '任务看板',
  menu: '产品目录',
  tracker: '习惯追踪',
}
export const palettes = {
  forest: {
    name: '森林绿',
    ink: '#153326',
    paper: '#f9f5e9',
    accent: '#446e50',
    tint: '#e6eddb',
    soft: '#aec1a0',
  },
  violet: {
    name: '暮光紫',
    ink: '#221a40',
    paper: '#fbf8ff',
    accent: '#6342bd',
    tint: '#ece3f9',
    soft: '#cab7e7',
  },
  ocean: {
    name: '深海蓝',
    ink: '#122f4d',
    paper: '#f5f9fd',
    accent: '#245f9c',
    tint: '#dcebf6',
    soft: '#a8c8e2',
  },
  sunset: {
    name: '落日橙',
    ink: '#482518',
    paper: '#fff8ef',
    accent: '#a24020',
    tint: '#f8e1d0',
    soft: '#e6aa85',
  },
  rose: {
    name: '玫瑰粉',
    ink: '#401c31',
    paper: '#fff7fb',
    accent: '#a23968',
    tint: '#f6e0ea',
    soft: '#e7afc8',
  },
  midnight: {
    name: '石墨黑',
    ink: '#222730',
    paper: '#f6f7f8',
    accent: '#404b5a',
    tint: '#e4e7ea',
    soft: '#adb9c1',
  },
}

export const sample = {
  kind: 'landing',
  theme: 'forest',
  art: 'coffee',
  name: '鹿野咖啡',
  label: '独立烘焙 · EST. 2022',
  title: '慢一点，\n喝杯好咖啡。',
  description:
    '源自山野的风味，在城市里慢慢展开。用新鲜烘焙的咖啡，留住日常里值得停顿的几分钟。',
  cta: '探索我们的咖啡',
  secondary: '认识鹿野',
  section: '从一颗豆子开始',
  contact: true,
  items: [
    {
      title: '山野拼配',
      detail: '可可、烤榛果与一缕橘皮，温柔而扎实。',
      tag: '日常款',
    },
    {
      title: '日晒耶加',
      detail: '草莓果酱与茉莉，明亮而干净。',
      tag: '限量单品',
    },
    { title: '晨间冷萃', detail: '慢萃十二小时，清爽回甘。', tag: '店内限定' },
  ],
}

export const limits = {
  name: 36,
  label: 52,
  title: 70,
  description: 320,
  cta: 22,
  secondary: 22,
  section: 44,
}
export const maxItems = 8
const has = (obj, key) => Object.hasOwn(obj, key)
const readText = (obj, key, max, optional = false) => {
  const value = obj[key]
  if (
    typeof value !== 'string' ||
    (optional ? false : !value.trim()) ||
    value.length > max
  )
    throw new Error(`无效内容字段：${key}`)
  return value.trim()
}
export function validateSpec(source) {
  if (!source || typeof source !== 'object' || Array.isArray(source))
    throw new Error('模型没有返回应用对象')
  if (
    !has(kinds, source.kind) ||
    !has(palettes, source.theme) ||
    !['abstract', 'coffee'].includes(source.art)
  )
    throw new Error('未知的应用类型、主题或插图')
  if (
    !Array.isArray(source.items) ||
    !source.items.length ||
    source.items.length > maxItems
  )
    throw new Error('生成内容需包含 1–8 个条目')
  if (typeof source.contact !== 'boolean') throw new Error('无效的联系表单开关')
  return {
    kind: source.kind,
    theme: source.theme,
    art: source.art,
    ...Object.fromEntries(
      Object.entries(limits).map(([key, max]) => [
        key,
        readText(source, key, max, key === 'secondary'),
      ]),
    ),
    contact: source.contact,
    items: source.items.map((item) => {
      if (!item || typeof item !== 'object') throw new Error('无效条目')
      return {
        title: readText(item, 'title', 48),
        detail: readText(item, 'detail', 120, true),
        tag: readText(item, 'tag', 28, true),
      }
    }),
  }
}

export function parseModelOutput(text) {
  if (typeof text !== 'string') throw new Error('模型未返回可读文本')
  const clean = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
  const result = JSON.parse(clean)
  if (result?.action === 'answer' || result?.action === 'clarify') {
    return { action: result.action, summary: readText(result, 'summary', 500) }
  }
  return {
    action: 'build',
    spec: validateSpec(result?.spec),
    summary: readText(result, 'summary', 500),
  }
}

export function fieldsChanged(before, after) {
  if (!before || !after) return []
  return Object.keys(after).filter(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  )
}
