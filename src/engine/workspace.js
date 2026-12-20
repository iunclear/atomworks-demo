import { appName, validateArtifact } from '../runtime/artifact.js'
import { kinds, palettes, sample, validateSpec } from './spec.js'

export const STORE_KEY = ['atomworks', 'workspace', 'v1'].join(':')
export const PROJECT_LIMIT = 10
export const QUEUE_LIMIT = 8
export const VERSION_LIMIT = 16
export const MESSAGE_LIMIT = 72
const now = () => Date.now()
const id = () => crypto.randomUUID()
export const makeProject = (name = '未命名项目') => ({
  id: id(),
  name,
  updated: now(),
  messages: [],
  versions: [],
  head: null,
  queue: [],
  run: null,
})
const promptText =
  '为鹿野咖啡创建一个独立品牌落地页。希望有森林绿主题、咖啡产品介绍和联系表单。'
export function initialState() {
  const project = makeProject(sample.name)
  project.id = 'deer-coffee'
  const version = {
    id: id(),
    number: 1,
    parent: null,
    spec: structuredClone(sample),
    title: '品牌落地页初版',
    created: now(),
    summary: '森林绿主题、三款咖啡、可校验的演示联系表单。',
    mode: 'local',
  }
  const activities = [
    {
      id: 'plan',
      label: '制定页面简报',
      detail: '从请求提取品牌、主题、产品介绍和联系表单。',
    },
    {
      id: 'draft',
      label: '生成应用文件',
      detail: '将落地页内容与交互转换为 HTML、CSS 和 JavaScript。',
    },
    {
      id: 'verify',
      label: '校验并载入预览',
      detail: '通过结构与字段检查，使用隔离 iframe 加载。',
    },
  ]
  project.head = version.id
  project.versions = [version]
  project.messages = [
    { id: id(), role: 'user', text: promptText, created: now() },
    {
      id: id(),
      role: 'assistant',
      agent: 'mike',
      text: '我会把需求整理成品牌落地页：用森林绿建立调性，展示三款代表咖啡，并保留联系入口。交给 @Alex 生成并检查。',
      created: now(),
    },
    {
      id: id(),
      role: 'assistant',
      agent: 'alex',
      text: '鹿野咖啡的第一版已就绪。右侧可以浏览页面、查看源码，或继续提出修改。',
      activities,
      versionId: version.id,
      created: now(),
    },
  ]
  return { active: project.id, projects: [project] }
}
export function readState(storage) {
  try {
    const raw = storage.getItem(STORE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (
        !Array.isArray(parsed.projects) ||
        !parsed.projects.length ||
        !parsed.projects.some((p) => p.id === parsed.active)
      )
        throw new Error('无效工作台')
      for (const p of parsed.projects) {
        if (
          ![p.messages, p.versions, p.queue].every(Array.isArray) ||
          (p.head && !p.versions.some((v) => v.id === p.head))
        )
          throw new Error('无效项目')
        p.versions = p.versions.map((v) => ({
          ...v,
          ...(v.artifact
            ? { artifact: validateArtifact(v.artifact) }
            : { spec: validateSpec(v.spec) }),
        }))
        if (p.run?.state === 'running')
          p.run = {
            ...p.run,
            state: 'paused',
            error: '页面重新载入，任务未提交结果。可继续构建或放弃本次任务。',
          }
      }
      return parsed
    }
  } catch {
    /* browsers can disable storage; the UI will report write failure */
  }
  return initialState()
}
const entry = (prompt, mode) => ({ id: id(), prompt, mode, created: now() })
const activeRun = (job, head, initial = false) => ({
  ...job,
  attempt: id(),
  baseId: head,
  initial,
  state: 'running',
  phase: 'plan',
  activities: [],
  error: null,
})
const trimMessages = (messages) => messages.slice(-MESSAGE_LIMIT)
const message = (role, text, rest = {}) => ({
  id: id(),
  role,
  text,
  created: now(),
  ...rest,
})
export const currentVersion = (p) =>
  p.versions.find((v) => v.id === p.head) || null
export const versionTitle = (before, after, changes) => {
  if (!before || before.kind !== after.kind) return `${kinds[after.kind]}初版`
  if (changes.length === 1 && changes[0] === 'theme')
    return `切换为${palettes[after.theme].name}`
  if (changes.length === 1 && changes[0] === 'title') return '更新主标题'
  if (changes.includes('items')) return '更新内容与条目'
  return '更新应用内容'
}
function start(p, job, resumed = false) {
  const run = activeRun(job, p.head, !p.head)
  const messages = resumed
    ? p.messages
    : trimMessages([...p.messages, message('user', job.prompt)])
  return { ...p, run, messages }
}
const goNext = (p) =>
  p.queue.length
    ? start({ ...p, queue: p.queue.slice(1) }, p.queue[0])
    : { ...p, run: null }
const withProject = (s, pid, fn) => {
  const p = s.projects.find((p) => p.id === pid)
  if (!p) return s
  const result = fn(p)
  if (result === p) return s
  return {
    ...s,
    projects: s.projects.map((old) =>
      old === p ? { ...result, updated: now() } : old,
    ),
  }
}
const versionList = (p, version) =>
  [...p.versions, version].slice(-VERSION_LIMIT)

export function reducer(s, a) {
  if (a.type === 'CREATE') {
    if (s.projects.length >= PROJECT_LIMIT) return s
    const p = makeProject()
    return { active: p.id, projects: [p, ...s.projects] }
  }
  if (a.type === 'SELECT')
    return s.projects.some((p) => p.id === a.pid) ? { ...s, active: a.pid } : s
  if (a.type === 'DELETE_PROJECT') {
    const selected = s.projects.find((p) => p.id === a.pid)
    if (!selected || selected.run?.state === 'running') return s
    const projects = s.projects.filter((p) => p !== selected)
    if (!projects.length) projects.push(makeProject())
    return { projects, active: s.active === a.pid ? projects[0].id : s.active }
  }
  return withProject(s, a.pid, (p) => {
    const run = p.run
    switch (a.type) {
      case 'INIT_PUBLICATION':
        return p.publication ? p : { ...p, publication: a.identity }
      case 'PUBLICATION_STATUS':
        return p.publication?.id === a.id
          ? { ...p, publication: { ...p.publication, info: a.info } }
          : p
      case 'SUBMIT': {
        const prompt = typeof a.prompt === 'string' ? a.prompt.trim() : ''
        if (
          !prompt ||
          prompt.length > 1400 ||
          (run && p.queue.length >= QUEUE_LIMIT)
        )
          return p
        const job = entry(prompt, a.mode === 'ai' ? 'ai' : 'local')
        return run ? { ...p, queue: [...p.queue, job] } : start(p, job)
      }
      case 'EDIT_QUEUE': {
        const prompt = a.prompt.trim()
        if (!prompt || prompt.length > 1400) return p
        return {
          ...p,
          queue: p.queue.map((q) => (q.id === a.job ? { ...q, prompt } : q)),
        }
      }
      case 'MOVE_QUEUE': {
        const from = p.queue.findIndex((q) => q.id === a.job),
          to = from + a.delta
        if (from < 0 || to < 0 || to >= p.queue.length) return p
        const q = p.queue.slice()
        ;[q[from], q[to]] = [q[to], q[from]]
        return { ...p, queue: q }
      }
      case 'DROP_QUEUE':
        return { ...p, queue: p.queue.filter((q) => q.id !== a.job) }
      case 'PAUSE':
        return run?.state === 'running'
          ? { ...p, run: { ...run, state: 'paused' } }
          : p
      case 'RESUME': {
        if (!run || !['paused', 'error'].includes(run.state)) return p
        const note = a.note?.trim()?.slice(0, 1400)
        const job = {
          ...run,
          prompt: note
            ? `${run.prompt.slice(0, 1800)}\n\n补充要求：${note}`
            : run.prompt,
          mode: a.mode === 'local' || a.mode === 'ai' ? a.mode : run.mode,
        }
        const prior = note
          ? {
              ...p,
              messages: trimMessages([...p.messages, message('user', note)]),
            }
          : p
        return start(prior, job, true)
      }
      case 'DISMISS':
        return run && run.state !== 'running' ? goNext(p) : p
      case 'PROGRESS': {
        if (run?.attempt !== a.attempt || run.state !== 'running') return p
        const extra =
          a.brief && !p.messages.some((m) => m.planId === run.id)
            ? [message('assistant', a.brief, { agent: 'mike', planId: run.id })]
            : []
        return {
          ...p,
          messages: trimMessages([...p.messages, ...extra]),
          run: {
            ...run,
            phase: a.phase,
            activities: [...run.activities, a.activity],
          },
        }
      }
      case 'FAIL':
        return run?.attempt === a.attempt && run.state === 'running'
          ? { ...p, run: { ...run, state: 'error', error: a.error } }
          : p
      case 'DONE': {
        if (
          run?.attempt !== a.attempt ||
          run.state !== 'running' ||
          run.baseId !== p.head
        )
          return p
        const build = a.result.action === 'build'
        const head = currentVersion(p)
        const version = build
          ? {
              id: id(),
              number: (p.versions.at(-1)?.number ?? 0) + 1,
              parent: p.head,
              ...(a.result.artifact
                ? { artifact: a.result.artifact }
                : { spec: a.result.spec }),
              title: a.result.artifact
                ? head?.artifact
                  ? '更新应用源码'
                  : `${a.result.artifact.name}初版`
                : versionTitle(head?.spec, a.result.spec, a.changes),
              summary: a.result.summary,
              created: now(),
              mode: run.mode,
            }
          : null
        const reply = message('assistant', a.result.summary, {
          agent: build ? 'alex' : 'mike',
          activities: run.activities,
          versionId: version?.id,
        })
        return goNext({
          ...p,
          name: version ? appName(version) : p.name,
          data:
            p.data ||
            (a.result.artifact
              ? {
                  kind: a.storageMode === 'cloud' ? 'cloud' : 'browser',
                  key: a.storageMode === 'cloud' ? `${id()}.${id()}` : id(),
                }
              : undefined),
          head: version?.id || p.head,
          versions: version ? versionList(p, version) : p.versions,
          messages: trimMessages([...p.messages, reply]),
        })
      }
      case 'RESTORE': {
        if (run?.state === 'running' || a.versionId === p.head) return p
        const target = p.versions.find((v) => v.id === a.versionId)
        if (!target) return p
        const summary = `已从 v${target.number} 恢复「${target.title}」。其他版本仍保留。`
        const v = {
          ...target,
          id: id(),
          parent: p.head,
          number: (p.versions.at(-1)?.number ?? 0) + 1,
          created: now(),
          title: `恢复至 v${target.number}`,
          summary,
          mode: 'restore',
        }
        return {
          ...p,
          name: appName(v),
          head: v.id,
          versions: versionList(p, v),
          messages: trimMessages([
            ...p.messages,
            message('assistant', summary, { agent: 'alex', versionId: v.id }),
          ]),
        }
      }
      case 'VOTE':
        return {
          ...p,
          messages: p.messages.map((m) =>
            m.id === a.mid
              ? { ...m, vote: m.vote === a.vote ? null : a.vote }
              : m,
          ),
        }
      default:
        return p
    }
  })
}
