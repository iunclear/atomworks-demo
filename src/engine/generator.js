import { fieldsChanged, kinds, palettes, sample } from './spec.js'

export const starters = [
  {
    icon: 'coffee',
    label: '品牌落地页',
    prompt:
      '为「鹿野咖啡」做一个森林绿的独立咖啡品牌落地页，展示三款咖啡和联系表单。',
  },
  {
    icon: 'layout',
    label: '任务看板',
    prompt:
      '做一个叫「冲刺计划」的紫色任务看板，包含待办、进行中、已完成三栏，可以新增和移动任务。',
  },
  {
    icon: 'store',
    label: '产品目录',
    prompt: '做一个「海岸面包房」的蓝色产品目录，可以筛选产品并加入清单。',
  },
  {
    icon: 'check',
    label: '习惯追踪',
    prompt: '做一个叫「今日小习惯」的橙色习惯追踪器，可以添加习惯、每日打卡。',
  },
]

const themeNames = {
  forest: /森林绿|墨绿|浅绿|绿色|绿系|green|forest/i,
  violet: /紫色|紫系|薰衣草|violet|purple/i,
  ocean: /深海蓝|蓝色|蓝系|ocean|blue/i,
  sunset: /橙色|橙系|落日|sunset|orange/i,
  rose: /玫瑰粉|粉色|粉系|rose|pink/i,
  midnight: /黑色|深灰|石墨|黑白|charcoal|black/i,
}
const kindNames = {
  tasks: /任务看板|看板|kanban|task board|todo/i,
  menu: /产品目录|目录|点单|菜单|catalog|menu/i,
  tracker: /习惯追踪|打卡|习惯|habit/i,
  landing: /落地页|主页|官网|landing|portfolio/i,
}
const pairs = Object.entries(kindNames)
export const isQuestion = (text) =>
  /^(为什么|如何|怎么|能否解释|解释一下|介绍一下|告诉我|你刚|请问|what|why|how\b)/i.test(
    text.trim(),
  )
const capture = (text, pattern) => text.match(pattern)?.[1]?.trim()
const quoted = /[「『“"《]([^」』”"》\n]+)[」』”"》]/
const changedField = (text, names) =>
  [
    ...text.matchAll(
      new RegExp(
        `(?:${names})\\s*(?:设为|改成|改为|换成|修改为|是|[:：=])\\s*[「『“"《]([^」』”"》]+)[」』”"》]`,
        'gi',
      ),
    ),
  ]
    .at(-1)?.[1]
    ?.trim()
const kindFor = (text) => pairs.find(([, pattern]) => pattern.test(text))?.[0]
const lastChoice = (text, dictionary) =>
  Object.entries(dictionary)
    .flatMap(([key, pattern]) =>
      [...text.matchAll(new RegExp(pattern.source, `${pattern.flags}g`))].map(
        (match) => [key, match.index],
      ),
    )
    .sort((a, b) => b[1] - a[1])[0]?.[0]
const colorFor = (text) => lastChoice(text, themeNames)

function create(text, kind) {
  const subject = (
    capture(
      text,
      /(?:为|给|叫(?:做)?|名为|名称是|取名为)\s*[「『“"《]([^」』”"》]+)[」』”"》]/,
    ) ||
    capture(text, quoted) ||
    capture(text, /为(.{2,20}?)(?:做|建|制作|创建|设计|生成)/) ||
    ''
  ).slice(0, 30)
  const isCoffee = /咖啡|coffee/i.test(text)
  const theme = colorFor(text)
  if (kind === 'landing' && isCoffee)
    return {
      ...structuredClone(sample),
      name: subject || sample.name,
      theme: theme || 'forest',
    }
  if (kind === 'tasks')
    return {
      kind,
      theme: theme || 'violet',
      art: 'abstract',
      name: subject || '协作任务',
      label: 'PROJECT BOARD',
      title: '把计划变成进度',
      description:
        '记录任务，理清优先级。在三个阶段之间移动任务，跟踪每一项进展。',
      cta: '新增任务',
      secondary: '',
      section: '项目看板',
      contact: false,
      items: [
        {
          title: '确定本次目标',
          detail: '列清要交付的结果和截止时间',
          tag: '待办',
        },
        {
          title: '整理初版方案',
          detail: '把当前进展写成简短说明',
          tag: '进行中',
        },
        { title: '创建项目', detail: '与团队对齐协作入口', tag: '已完成' },
      ],
    }
  if (kind === 'tracker')
    return {
      kind,
      theme: theme || 'sunset',
      art: 'abstract',
      name: subject || '每日习惯',
      label: 'A LITTLE BETTER',
      title: '把今天做好一点',
      description: '从小事开始。记录每天完成的动作，给自己一个持续向前的理由。',
      cta: '添加习惯',
      secondary: '',
      section: '今日清单',
      contact: false,
      items: [
        { title: '喝一杯水', detail: '从醒来后的第一杯开始', tag: '健康' },
        { title: '读十页书', detail: '给自己留一段安静时间', tag: '阅读' },
        { title: '散步十分钟', detail: '活动一下，放松肩膀', tag: '运动' },
      ],
    }
  if (kind === 'menu') {
    const bakery = /面包|烘焙|甜品|bread|bakery/i.test(text)
    const items = bakery
      ? [
          {
            title: '海盐可颂',
            detail: '层层酥脆，带一点温和的海盐风味。',
            tag: '经典',
          },
          {
            title: '蓝莓贝果',
            detail: '酸甜蓝莓与有嚼劲的手工面团。',
            tag: '鲜果',
          },
          {
            title: '肉桂小卷',
            detail: '刚出炉时，暖暖的肉桂香最明显。',
            tag: '经典',
          },
          {
            title: '青柠柚子气泡',
            detail: '清新柚香，是面包的好搭档。',
            tag: '饮品',
          },
        ]
      : [
          {
            title: '品牌精选',
            detail: '了解品牌的当季主打产品。',
            tag: '精选',
          },
          {
            title: '日常系列',
            detail: '查看更适合每天使用的产品。',
            tag: '常规',
          },
          { title: '限定款', detail: '查看本期特别推出的产品。', tag: '限量' },
        ]
    return {
      kind,
      theme: theme || 'ocean',
      art: 'abstract',
      name: subject || '好物目录',
      label: 'THE COLLECTION',
      title: '今天想挑点什么？',
      description: '按分类浏览，把喜欢的产品加入清单。',
      cta: '加入清单',
      secondary: '',
      section: '浏览全部产品',
      contact: false,
      items,
    }
  }
  const name = subject || '我的品牌'
  return {
    kind: 'landing',
    theme: theme || 'violet',
    art: 'abstract',
    name,
    label: 'INDEPENDENT STUDIO',
    title: `认识${name}`,
    description: `从这里了解${name}的服务、作品和联系方式。`,
    cta: '了解更多',
    secondary: '联系我们',
    section: '我们能为你做什么',
    contact: true,
    items: [
      {
        title: '了解服务',
        detail: `浏览${name}的主要业务和服务。`,
        tag: '服务',
      },
      {
        title: '查看案例',
        detail: '看看从想法到交付的实际过程。',
        tag: '案例',
      },
      {
        title: '开始沟通',
        detail: '留下你的需求，我们可以从一段对话开始。',
        tag: '联系',
      },
    ],
  }
}

export function planFor(prompt, base) {
  if (isQuestion(prompt))
    return {
      action: 'answer',
      text: '查看当前项目的应用类型、交互与版本能力；如果只是提问，不生成新版本。',
    }
  const kind = kindFor(prompt) || base?.kind || 'landing'
  return {
    action: 'build',
    text: base
      ? `以「${base.name}」当前版本为基线，识别本轮要修改的内容，保留未要求变更的部分，并检查生成结果。`
      : `把需求组织成「${kinds[kind]}」的页面内容与交互，生成可检查的网页代码并载入预览。`,
  }
}

export function localGenerate(prompt, base) {
  if (isQuestion(prompt))
    return {
      action: 'answer',
      summary: base
        ? `当前项目「${base.name}」是${kinds[base.kind]}，使用${palettes[base.theme].name}。在「代码」里可查看生成文件，在「版本」里可并排预览、对比差异或恢复历史版本。规则引擎支持主题色、标题、文案和联系表单的明确修改；开放式需求可使用 AI 构建。`
        : '现在还没有应用。选择一条示例，或者描述要做的落地页、任务看板、产品目录或习惯追踪器。',
    }
  const kind = kindFor(prompt)
  const fresh =
    !base ||
    Boolean(
      kind &&
      kind !== base.kind &&
      /创建|新建|做一个|改成|改做|生成|build|switch/i.test(prompt),
    )
  if (
    fresh &&
    !kind &&
    !/咖啡|品牌|工作室|建站|网页|页面|website/i.test(prompt)
  )
    return {
      action: 'clarify',
      summary:
        '规则模式需要一个明确的应用类型：品牌落地页、任务看板、产品目录或习惯追踪。请选一种，或者使用 AI 构建。',
    }
  const next = fresh ? create(prompt, kind || 'landing') : structuredClone(base)
  const theme = colorFor(prompt)
  if (theme) next.theme = theme
  for (const [key, aliases, max] of [
    ['name', '项目名|品牌名|站点名|应用名|名称', 36],
    ['title', '主标题|标题|headline', 70],
    ['description', '描述|副标题|介绍|文案', 320],
    ['cta', '主按钮|按钮文字|按钮|CTA', 22],
    ['section', '内容标题|列表标题|栏目标题', 44],
  ]) {
    const value = changedField(prompt, aliases)
    if (value) next[key] = value.slice(0, max)
  }
  const contact = lastChoice(prompt, {
    hide: /(?:移除|删掉|去掉|不要|隐藏).{0,8}(?:联系|预约|表单)/i,
    show: /(?:添加|加入|需要|显示|增加).{0,8}(?:联系|预约|表单)/i,
  })
  if (next.kind === 'landing' && contact) next.contact = contact === 'show'
  if (
    next.kind === 'landing' &&
    /(?:无|移除|去掉|删掉).{0,5}(?:副按钮|第二按钮)/.test(prompt)
  )
    next.secondary = ''
  if (base && !fieldsChanged(base, next).length)
    return {
      action: 'clarify',
      summary:
        '这一条没有产生可识别的变化。可以试试「主题改成紫色」或「标题改成『今天想做什么』」。规则模式只会在实际修改了应用时保存新版本。',
    }
  return {
    action: 'build',
    spec: next,
    summary: fresh
      ? `生成了「${next.name}」${kinds[next.kind]}，已载入可交互预览。`
      : `已更新「${next.name}」。${theme && theme !== base.theme ? `主题换成${palettes[next.theme].name}。` : ''}变更已经保存，可在版本中与上一次结果对比。`,
  }
}
