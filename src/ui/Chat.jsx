import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Atom,
  ChevronRight,
  CircleAlert,
  Coffee,
  Coins,
  Timer,
  Package,
  Copy,
  FlaskConical,
  LayoutPanelLeft,
  ListChecks,
  ListOrdered,
  Pencil,
  Send,
  Sparkles,
  Square,
  Store,
  Terminal,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react'
import { starters } from '../engine/generator.js'
import { QUEUE_LIMIT } from '../engine/workspace.js'
const aiRecipe =
  '做一个叫「零钱账本」的个人记账工具。能新增、编辑和删除收支，录入类别、金额和日期，按类别筛选，统计本月收入、支出和结余。不要假数据，刷新后保留账目。'
const codeStarters = [
  { icon: 'coins', label: '零钱账本', prompt: aiRecipe },
  {
    icon: 'timer',
    label: '番茄钟',
    prompt:
      '做一个可操作的番茄钟：可设置专注与休息时长，开始、暂停、重置，统计完成次数与历史记录，刷新后保留设置与记录。',
  },
  {
    icon: 'package',
    label: '库存管理',
    prompt:
      '做一个库存管理应用：可以添加、编辑和删除商品，录入数量与补货阈值，筛选低库存，刷新后保留商品数据。',
  },
  {
    icon: 'layout',
    label: '任务看板',
    prompt:
      '做一个项目任务看板，可新增、编辑和删除任务，支持优先级、状态切换和按状态筛选，刷新后保留任务。',
  },
]
const starterIcons = {
  coins: Coins,
  timer: Timer,
  package: Package,
  coffee: Coffee,
  layout: LayoutPanelLeft,
  store: Store,
  check: ListChecks,
}

const splitText = (text) =>
  text.split(/(@Alex)/g).map((p, i) =>
    p === '@Alex' ? (
      <span className="mention" key={i}>
        {p}
      </span>
    ) : (
      p
    ),
  )

function Activities({ items, live = false }) {
  if (!items?.length) return null
  return (
    <details className="activity">
      <summary>
        <Terminal size={14} />
        <span>{live ? '构建活动' : `已处理 ${items.length} 个步骤`}</span>
        <ChevronRight size={14} className="fold" />
      </summary>
      <ol>
        {items.map((step) => (
          <li key={step.id}>
            <strong>{step.label}</strong>
            <p>{step.detail}</p>
          </li>
        ))}
      </ol>
    </details>
  )
}
function ChatMessage({ message: m, versions, copy, vote, showVersion }) {
  const v = versions.find((entry) => entry.id === m.versionId)
  if (m.role === 'user')
    return (
      <article className="user-message">
        <p>{m.text}</p>
      </article>
    )
  const engineer = m.agent === 'alex'
  return (
    <article className="agent-message">
      <span
        className={`avatar ${engineer ? 'engineer' : 'lead'}`}
        aria-hidden="true"
      >
        {engineer ? <Terminal /> : <Sparkles />}
      </span>
      <div className="message-body">
        <div className="agent-name">
          <strong>{engineer ? 'Alex' : 'Mike'}</strong>
          <span>{engineer ? '工程师' : '团队负责人'}</span>
        </div>
        <p>{splitText(m.text)}</p>
        <Activities items={m.activities} />
        {v && (
          <button
            type="button"
            className="build-card"
            onClick={() => showVersion(v.id)}
          >
            <span className="build-symbol">
              <Atom size={19} />
            </span>
            <span className="build-copy">
              <small>VERSION {String(v.number).padStart(2, '0')}</small>
              <strong>{v.title}</strong>
            </span>
            <ArrowUpRight size={16} />
          </button>
        )}
        <div className="message-actions" aria-label="消息操作">
          <button
            type="button"
            className="icon-btn"
            title="复制消息"
            aria-label="复制消息"
            onClick={() => copy(m.text, '已复制消息')}
          >
            <Copy />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="有帮助"
            aria-label="有帮助"
            aria-pressed={m.vote === 'up'}
            onClick={() => vote(m.id, 'up')}
          >
            <ThumbsUp />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="没帮助"
            aria-label="没帮助"
            aria-pressed={m.vote === 'down'}
            onClick={() => vote(m.id, 'down')}
          >
            <ThumbsDown />
          </button>
        </div>
      </div>
    </article>
  )
}

function Queue({ items, onEdit, onMove, onDrop }) {
  if (!items.length) return null
  return (
    <div className="queue-panel">
      <details>
        <summary>
          <ListOrdered size={15} /> 等待队列 <span>{items.length}</span>
        </summary>
        <ol>
          {items.map((q, i) => (
            <li key={q.id}>
              <span title={q.prompt}>{q.prompt}</span>
              <div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`编辑第 ${i + 1} 条排队消息`}
                  onClick={() => onEdit(q)}
                >
                  <Pencil />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={i === 0}
                  aria-label={`前移第 ${i + 1} 条排队消息`}
                  onClick={() => onMove(q.id, -1)}
                >
                  <ArrowUp />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={i === items.length - 1}
                  aria-label={`后移第 ${i + 1} 条排队消息`}
                  onClick={() => onMove(q.id, 1)}
                >
                  <ArrowDown />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`删除第 ${i + 1} 条排队消息`}
                  onClick={() => onDrop(q.id)}
                >
                  <Trash2 />
                </button>
              </div>
            </li>
          ))}
        </ol>
      </details>
    </div>
  )
}
const phases = {
  plan: 'Mike 正在整理需求',
  draft: 'Alex 正在生成应用',
  verify: 'Alex 正在校验代码',
}
function LiveTask({ run, resume, retryLocal, dismiss }) {
  if (!run) return null
  if (run.state === 'running')
    return (
      <div className="live-task" role="status">
        <span className="spinner" />
        <div>
          <strong>{phases[run.phase]}</strong>
          <p>
            {run.mode === 'ai'
              ? 'AI 构建 · 等待本轮结果'
              : '离线构建 · 无需模型服务'}
          </p>
        </div>
        <Activities items={run.activities} live />
      </div>
    )
  const failed = run.state === 'error'
  return (
    <div
      className={`live-task interrupted ${failed ? 'problem' : ''}`}
      role={failed ? 'alert' : 'status'}
    >
      <CircleAlert size={18} />
      <div>
        <strong>{failed ? '构建未完成' : '本轮已暂停'}</strong>
        <p>{run.error || '已保存的版本不受影响。可以补充要求后再继续。'}</p>
        <div className="recovery-actions">
          <button type="button" className="subtle-btn" onClick={resume}>
            {failed ? '重试' : '继续'}
          </button>
          {failed && run.mode === 'ai' && retryLocal && (
            <button type="button" className="text-btn" onClick={retryLocal}>
              改用离线
            </button>
          )}
          <button type="button" className="text-btn" onClick={dismiss}>
            放弃本轮
          </button>
        </div>
        <Activities items={run.activities} live />
      </div>
    </div>
  )
}
export function Chat({
  project,
  mode,
  setMode,
  ai,
  checkingAI,
  submit,
  pause,
  resume,
  retryLocal,
  dismiss,
  vote,
  copy,
  showVersion,
  onEdit,
  onMove,
  onDrop,
}) {
  const [text, setText] = useState('')
  const thread = useRef(null),
    input = useRef(null),
    followBottom = useRef(true)
  const { messages, queue, run } = project
  const liveVersion = project.versions.find((v) => v.id === project.head)
  const codeProject = Boolean(liveVersion?.artifact)
  const interrupted = run?.state === 'error' || run?.state === 'paused'
  const full = queue.length >= QUEUE_LIMIT && !interrupted
  const send = () => {
    if (!text.trim() || full || checkingAI) return
    if (interrupted) resume(text)
    else submit(text)
    setText('')
    followBottom.current = true
  }
  const scrollEnd = () => {
    const box = thread.current
    if (box) box.scrollTop = box.scrollHeight
  }
  useEffect(() => {
    if (followBottom.current) scrollEnd()
  }, [messages, run?.state, run?.phase, queue.length])
  const pill = (value) => setText(value)
  return (
    <section className="chat-pane" aria-label="项目聊天">
      <div className="chat-top">
        <div className="chat-title-mark">
          <Sparkles size={16} />
        </div>
        <div>
          <h2>项目聊天</h2>
          <p>与你的构建团队一起工作</p>
        </div>
        <span className="chat-label">BUILD STUDIO</span>
      </div>
      <div
        className="thread"
        ref={thread}
        onScroll={() => {
          const box = thread.current
          if (box)
            followBottom.current =
              box.scrollHeight - box.scrollTop - box.clientHeight < 85
        }}
      >
        {messages.length ? (
          <>
            <div className="thread-divider">
              <span /> 构建会话 <span />
            </div>
            {messages.map((m) => (
              <ChatMessage
                key={m.id}
                message={m}
                versions={project.versions}
                showVersion={showVersion}
                vote={vote}
                copy={copy}
              />
            ))}
          </>
        ) : (
          <div className="start-chat">
            <div className="empty-orbits">
              <Sparkles />
            </div>
            <h2>你想做一个什么应用？</h2>
            <p>
              用一句话描述需求，Mike 会整理简报，Alex 会生成代码和交互预览。
            </p>
            <div className="starters">
              {(checkingAI
                ? []
                : ai && mode === 'ai'
                  ? codeStarters
                  : starters
              ).map(({ icon, label, prompt }) => {
                const Icon = starterIcons[icon]
                return (
                  <button
                    className="subtle-btn"
                    type="button"
                    key={label}
                    onClick={() => {
                      pill(prompt)
                      input.current?.focus()
                    }}
                  >
                    <Icon size={15} />
                    {label}
                    <ArrowUpRight size={14} />
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <LiveTask
          run={run}
          resume={() => {
            resume(text)
            setText('')
          }}
          retryLocal={
            codeProject
              ? undefined
              : () => {
                  retryLocal(text)
                  setText('')
                }
          }
          dismiss={dismiss}
        />
      </div>
      <div className="composer-wrap">
        <Queue items={queue} onEdit={onEdit} onMove={onMove} onDrop={onDrop} />
        {project.head &&
          !run &&
          !text &&
          (() => {
            const spec = liveVersion?.spec
            if (!spec) return null
            const theme = spec.theme === 'violet' ? '蓝色' : '紫色'
            const titles = {
              landing: `欢迎来到${spec.name}`,
              tasks: '本周工作计划',
              menu: '看看本周上新',
              tracker: '从今天的小习惯开始',
            }
            const suggest = (value) => {
              pill(value)
              input.current?.focus()
            }
            return (
              <div className="suggestions" aria-label="快捷修改">
                <button
                  type="button"
                  onClick={() => suggest(`把主题改成${theme}`)}
                >
                  <Sparkles size={13} /> 改成{theme}
                </button>
                <button
                  type="button"
                  onClick={() => suggest(`标题改成「${titles[spec.kind]}」`)}
                >
                  试试新标题
                </button>
              </div>
            )
          })()}
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <label className="sr-only" htmlFor="prompt">
            {interrupted ? '补充要求' : '输入构建要求'}
          </label>
          <textarea
            id="prompt"
            ref={input}
            rows={2}
            maxLength={1400}
            value={text}
            placeholder={
              interrupted
                ? '补充要求，继续刚才的构建…'
                : '告诉团队你想构建或修改什么…'
            }
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                e.keyCode !== 229
              ) {
                e.preventDefault()
                send()
              }
            }}
          />
          <div className="composer-bar">
            <label
              className="mode-select"
              title={
                ai ? '切换构建模式' : '此环境没有 AI 服务，只能使用离线模板'
              }
            >
              {mode === 'ai' ? <Sparkles /> : <FlaskConical />}
              <span className="sr-only">构建模式</span>
              <select
                value={mode}
                disabled={checkingAI}
                onChange={(e) => setMode(e.target.value)}
              >
                <option value="local">离线模板</option>
                {ai && <option value="ai">AI 构建</option>}
              </select>
            </label>
            <div>
              {run?.state === 'running' && (
                <button
                  type="button"
                  className="subtle-btn pause"
                  onClick={pause}
                  title="暂停当前任务"
                >
                  <Square size={13} /> 暂停
                </button>
              )}
              <button
                type="submit"
                className="send"
                disabled={!text.trim() || full || checkingAI}
                title={
                  interrupted ? '补充并继续' : run ? '加入队列' : '发送请求'
                }
                aria-label={
                  interrupted ? '补充并继续' : run ? '加入队列' : '发送请求'
                }
              >
                {interrupted ? <ArrowUp size={18} /> : <Send size={17} />}
              </button>
            </div>
          </div>
        </form>
        <div className="composer-foot">
          <span>
            {full
              ? '队列已满，请先移除一条。'
              : 'Enter 发送 · Shift + Enter 换行'}
          </span>
          <span>
            {run?.state === 'running'
              ? '新消息会加入队列'
              : `${text.length || ''}${text.length ? ' / 1400' : '成果保存在此浏览器'}`}
          </span>
        </div>
      </div>
    </section>
  )
}
