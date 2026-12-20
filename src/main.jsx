import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Atom,
  AudioLines,
  BookOpen,
  Boxes,
  ChevronDown,
  CircleHelp,
  FlaskConical,
  Folder,
  Menu,
  MessageSquare,
  Monitor,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import {
  currentVersion,
  PROJECT_LIMIT,
  readState,
  reducer,
  STORE_KEY,
} from './engine/workspace.js'
import { runJob } from './engine/runner.js'
import { appName } from './runtime/artifact.js'
import { appData, clearLocalApp } from './runtime/storage.js'
import { Chat } from './ui/Chat.jsx'
import { PublishApp } from './ui/PublishApp.jsx'
import {
  publicationIdentity,
  publicationRequest,
} from './runtime/publication-client.js'
import { PreviewFrame, Workspace } from './ui/Workspace.jsx'
import './style.css'

function Dialog({ children, label, dismiss, className = '' }) {
  const dialog = useRef(null)
  useEffect(() => {
    const previouslyFocused = document.activeElement
    const element = dialog.current
    element.showModal()
    return () => {
      if (element.open) element.close()
      previouslyFocused?.focus()
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      className={`modal ${className}`}
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss()
      }}
    >
      <div className="modal-body">
        <button
          type="button"
          className="icon-btn dialog-close"
          aria-label="关闭对话框"
          onClick={dismiss}
        >
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}
function EditDialog({ job, dismiss, save }) {
  const [text, setText] = useState(job.prompt)
  return (
    <Dialog label="编辑排队消息" dismiss={dismiss}>
      <h2>编辑排队消息</h2>
      <p>任务开始前，可以调整请求内容。</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) save(text)
        }}
      >
        <label className="sr-only" htmlFor="queue-prompt">
          排队消息内容
        </label>
        <textarea
          id="queue-prompt"
          autoFocus
          rows="4"
          maxLength={1400}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="modal-actions">
          <button type="button" className="subtle-btn" onClick={dismiss}>
            取消
          </button>
          <button type="submit" className="primary-btn" disabled={!text.trim()}>
            保存
          </button>
        </div>
      </form>
    </Dialog>
  )
}
function Sidebar({ state, choose, create, open, setOpen, help, remove }) {
  return (
    <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label="项目导航">
      <div className="brandbar">
        <img src="/mark.svg" alt="" width="34" height="34" />
        <div>
          <strong>
            atomworks<span>.</span>
          </strong>
          <small>AI 应用工作台</small>
        </div>
        <button
          type="button"
          className="icon-btn mobile-close"
          aria-label="关闭项目导航"
          onClick={() => setOpen(false)}
        >
          <X />
        </button>
      </div>
      <div className="side-inner">
        <button
          type="button"
          className="new-project"
          disabled={state.projects.length >= PROJECT_LIMIT}
          onClick={create}
        >
          <Plus size={18} /> 新建项目
        </button>
        <div className="side-heading">
          <span>我的项目</span>
          <span>{String(state.projects.length).padStart(2, '0')}</span>
        </div>
        <div className="project-list" aria-label="项目列表">
          {state.projects.map((p) => (
            <div
              className={`project-row ${p.id === state.active ? 'selected' : ''}`}
              key={p.id}
            >
              <button
                type="button"
                className="project-link"
                aria-current={p.id === state.active ? 'page' : undefined}
                onClick={() => choose(p.id)}
                title={p.name}
              >
                <Folder size={16} />
                <span>{p.name}</span>
                {p.run?.state === 'running' && (
                  <span className="project-running" title="构建中" />
                )}
              </button>
              <button
                type="button"
                className="icon-btn remove-project"
                disabled={p.run?.state === 'running'}
                aria-label={`删除项目 ${p.name}`}
                title="删除项目"
                onClick={() => remove(p)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
      <div className="sidebar-bottom">
        <button type="button" className="help-link" onClick={help}>
          <CircleHelp size={16} /> 使用说明
        </button>
        <div className="space-card">
          <span className="space-icon">
            <Boxes size={16} />
          </span>
          <span>
            <strong>我的工作空间</strong>
            <small>浏览器本地存储</small>
          </span>
        </div>
      </div>
    </aside>
  )
}

function App() {
  const [state, dispatch] = useReducer(reducer, null, () =>
    readState(window.localStorage),
  )
  const [tab, setTab] = useState('preview')
  const [selected, setSelected] = useState(null)
  const [ai, setAI] = useState(false)
  const [checkingAI, setCheckingAI] = useState(true)
  const [publishing, setPublishing] = useState(false)
  const [storageMode, setStorageMode] = useState('browser')
  const [mode, setMode] = useState('local')
  const [mobileView, setMobileView] = useState('chat')
  const [nav, setNav] = useState(false)
  const [modal, setModal] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState('')
  const [storageError, setStorageError] = useState(false)
  const controllers = useRef(new Map())
  const project = state.projects.find((p) => p.id === state.active)
  const head = currentVersion(project)
  const version = project.versions.find((v) => v.id === selected) || head
  const send = (action) => dispatch({ pid: project.id, ...action })
  const showToast = useCallback((message) => setToast(message), [])
  useEffect(() => {
    if (!toast) return
    const timeout = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(timeout)
  }, [toast])
  useEffect(() => {
    let open = true
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15000)
    fetch('/api/capabilities', { signal: controller.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => {
        if (open && r) setPublishing(r.publishing === true)
        if (open && r?.ai) {
          setAI(true)
          setStorageMode(r.storage === 'cloud' ? 'cloud' : 'browser')
          setMode('ai')
        }
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer)
        if (open) setCheckingAI(false)
      })
    return () => {
      open = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [])
  useEffect(() => {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(state))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }, [state])
  useEffect(() => {
    const active = new Set(
      state.projects
        .filter((p) => p.run?.state === 'running')
        .map((p) => p.run.attempt),
    )
    for (const [attempt, control] of controllers.current)
      if (!active.has(attempt)) {
        control.abort()
        controllers.current.delete(attempt)
      }
    for (const p of state.projects) {
      const job = p.run
      if (job?.state !== 'running' || controllers.current.has(job.attempt))
        continue
      const controller = new AbortController()
      controllers.current.set(job.attempt, controller)
      const meta = { pid: p.id, attempt: job.attempt }
      const history = p.messages
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text.slice(0, 700) }))
      const baseline = currentVersion(p)
      runJob(
        job,
        baseline?.artifact || baseline?.spec || null,
        history,
        controller.signal,
        (phase, activity, brief) =>
          dispatch({ type: 'PROGRESS', ...meta, phase, activity, brief }),
      )
        .then((out) => {
          if (!controller.signal.aborted)
            dispatch({ type: 'DONE', ...meta, ...out, storageMode })
        })
        .catch((error) => {
          if (!controller.signal.aborted)
            dispatch({
              type: 'FAIL',
              ...meta,
              error:
                error.name === 'TimeoutError'
                  ? 'AI 响应超时。可以重试或缩小这次的修改范围。'
                  : error.message || '构建失败。',
            })
        })
    }
  }, [state, storageMode])
  useEffect(
    () => () => {
      for (const controller of controllers.current.values()) controller.abort()
      controllers.current.clear()
    },
    [],
  )
  const copy = async (text, ok) => {
    try {
      await navigator.clipboard.writeText(text)
      showToast(ok)
    } catch {
      showToast('浏览器未允许复制，可以手动选中这段内容。')
    }
  }
  const changeProject = (kind, pid) => {
    dispatch({ type: kind, pid })
    setTab('preview')
    setSelected(null)
    setMobileView('chat')
    setNav(false)
  }
  const submit = (prompt) => {
    setSelected(null)
    setTab('preview')
    send({ type: 'SUBMIT', prompt, mode })
  }
  const resume = (note, preferred) => {
    setSelected(null)
    send({ type: 'RESUME', note, mode: preferred || mode })
  }
  const viewVersion = (id) => {
    setSelected(id)
    setTab('versions')
    setMobileView('workspace')
  }
  const dismissModal = () => {
    if (!deleting) setModal(null)
  }
  const openPublish = (snapshot) => {
    if (!snapshot?.artifact) return
    let identity = project.publication && {
      id: project.publication.id,
      token: project.publication.token,
    }
    if (!identity && publishing) {
      identity = publicationIdentity()
      const projects = state.projects.map((p) =>
        p.id === project.id ? { ...p, publication: identity } : p,
      )
      try {
        window.localStorage.setItem(
          STORE_KEY,
          JSON.stringify({ ...state, projects }),
        )
      } catch {
        showToast('浏览器无法保存发布管理信息，未创建公开链接。')
        return
      }
      send({ type: 'INIT_PUBLICATION', identity })
    }
    setModal({ type: 'publish', snapshot, identity, projectId: project.id })
  }
  const removeProject = async (target) => {
    if (
      deleting ||
      state.projects.find((p) => p.id === target.id)?.run?.state === 'running'
    )
      return
    setDeleting(true)
    try {
      if (target.publication) {
        if (!publishing) throw new Error('无法确认公开应用的状态，未删除项目。')
        const info = await publicationRequest(target.publication, 'status')
        if (info.online)
          await publicationRequest(target.publication, 'unpublish', {
            expected: info.revision,
          })
      }
      if (target.data?.kind === 'cloud')
        await appData({ cloudKey: target.data.key }, 'clear')
      else if (target.data) await clearLocalApp(target.data.key || target.id)
      dispatch({ type: 'DELETE_PROJECT', pid: target.id })
      if (target.id === project.id) {
        setSelected(null)
        setTab('preview')
      }
      setModal(null)
    } catch (error) {
      showToast(error.message || '应用数据未删除，请重试。')
    } finally {
      setDeleting(false)
    }
  }
  return (
    <div className="app-shell">
      {nav && (
        <button
          type="button"
          className="nav-overlay"
          aria-label="关闭导航"
          onClick={() => setNav(false)}
        />
      )}
      <Sidebar
        state={state}
        choose={(pid) => changeProject('SELECT', pid)}
        create={() => changeProject('CREATE')}
        open={nav}
        setOpen={setNav}
        help={() => setModal({ type: 'help' })}
        remove={(p) => setModal({ type: 'remove', project: p })}
      />
      <div className="app-main">
        <header className="topbar">
          <div className="crumb">
            <button
              type="button"
              className="icon-btn nav-trigger"
              aria-label="打开项目导航"
              onClick={() => setNav(true)}
            >
              <Menu />
            </button>
            <span className="crumb-icon">
              <Folder size={16} />
            </span>
            <span className="crumb-label">工作空间</span>
            <span className="slash">/</span>
            <strong>{project.name}</strong>
            {head && <span className="top-version">v{head.number}</span>}
          </div>
          <div className="top-right">
            <span className="runtime">
              {mode === 'ai' ? (
                <Sparkles size={14} />
              ) : (
                <FlaskConical size={14} />
              )}
              <span>
                {checkingAI
                  ? '正在连接 AI…'
                  : mode === 'ai'
                    ? 'AI 已连接'
                    : '离线模式'}
              </span>
            </span>
            <span className="profile" aria-label="本地用户">
              <Atom size={19} />
            </span>
          </div>
        </header>
        <div className="mobile-switch" aria-label="切换工作区">
          <button
            type="button"
            aria-pressed={mobileView === 'chat'}
            onClick={() => setMobileView('chat')}
          >
            <MessageSquare size={15} /> 项目聊天
          </button>
          <button
            type="button"
            aria-pressed={mobileView === 'workspace'}
            onClick={() => setMobileView('workspace')}
          >
            <Monitor size={15} /> 应用工作区 <ChevronDown size={13} />
          </button>
        </div>
        <div className={`project-body mobile-${mobileView}`}>
          <Chat
            key={`chat-${project.id}`}
            project={project}
            mode={mode}
            setMode={setMode}
            ai={ai}
            checkingAI={checkingAI}
            submit={submit}
            pause={() => send({ type: 'PAUSE' })}
            resume={(note) => resume(note)}
            retryLocal={(note) => {
              setMode('local')
              resume(note, 'local')
            }}
            dismiss={() => send({ type: 'DISMISS' })}
            vote={(mid, value) => send({ type: 'VOTE', mid, vote: value })}
            copy={copy}
            showVersion={viewVersion}
            onEdit={(job) => setModal({ type: 'edit', job })}
            onMove={(job, delta) => send({ type: 'MOVE_QUEUE', job, delta })}
            onDrop={(job) => {
              send({ type: 'DROP_QUEUE', job })
              showToast('已从队列移除')
            }}
          />
          <Workspace
            key={`workspace-${project.id}`}
            project={project}
            version={version}
            tab={tab}
            setTab={setTab}
            selected={selected}
            choose={setSelected}
            restore={(snapshot) => setModal({ type: 'restore', snapshot })}
            copy={copy}
            onFullscreen={() =>
              setModal({ type: 'preview', snapshot: version })
            }
            returnToCurrent={() => setSelected(null)}
            onPublish={openPublish}
          />
        </div>
        {storageError && (
          <div className="storage-error" role="alert">
            无法写入浏览器存储。请导出重要成果，避免刷新后丢失。
          </div>
        )}
      </div>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {modal?.type === 'publish' && (
        <Dialog label="发布应用" dismiss={dismissModal}>
          <PublishApp
            identity={modal.identity}
            version={modal.snapshot}
            enabled={publishing}
            close={dismissModal}
            copy={copy}
            onStatus={(info) =>
              modal.identity &&
              dispatch({
                type: 'PUBLICATION_STATUS',
                pid: modal.projectId,
                id: modal.identity.id,
                info,
              })
            }
          />
        </Dialog>
      )}
      {modal?.type === 'edit' && (
        <EditDialog
          job={modal.job}
          dismiss={dismissModal}
          save={(prompt) => {
            if (project.queue.some((q) => q.id === modal.job.id))
              send({ type: 'EDIT_QUEUE', job: modal.job.id, prompt })
            else showToast('该消息已不在队列中，未保存编辑。')
            dismissModal()
          }}
        />
      )}
      {modal?.type === 'restore' && (
        <Dialog label="确认恢复版本" dismiss={dismissModal}>
          <h2>恢复至 v{modal.snapshot.number}？</h2>
          <p>
            「{modal.snapshot.title}
            」会成为新版本，现有快照和聊天记录仍会保留。后续构建以恢复后的版本为准。应用运行数据不会回滚。
          </p>
          <div className="modal-actions">
            <button type="button" className="subtle-btn" onClick={dismissModal}>
              取消
            </button>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                send({ type: 'RESTORE', versionId: modal.snapshot.id })
                setSelected(null)
                setTab('preview')
                dismissModal()
                showToast('已恢复为新版本')
              }}
            >
              确认恢复
            </button>
          </div>
        </Dialog>
      )}
      {modal?.type === 'remove' && (
        <Dialog label="确认删除项目" dismiss={dismissModal}>
          <h2>删除「{modal.project.name}」？</h2>
          <p>
            对话、任务、版本及该项目的应用数据都会被删除。若应用已发布，也会先下线。已导出的文件不受影响。
          </p>
          <div className="modal-actions">
            <button type="button" className="subtle-btn" onClick={dismissModal}>
              取消
            </button>
            <button
              type="button"
              className="primary-btn danger"
              disabled={deleting}
              onClick={() => removeProject(modal.project)}
            >
              {deleting ? '正在删除…' : '删除项目'}
            </button>
          </div>
        </Dialog>
      )}
      {modal?.type === 'preview' && (
        <Dialog
          label="全屏应用预览"
          dismiss={dismissModal}
          className="full-preview"
        >
          <h2>
            {appName(modal.snapshot)} <small>v{modal.snapshot.number}</small>
          </h2>
          <PreviewFrame
            snapshot={modal.snapshot}
            project={project}
            readOnly={project.head !== modal.snapshot.id}
          />
        </Dialog>
      )}
      {modal?.type === 'help' && (
        <Dialog label="使用说明" dismiss={dismissModal}>
          <div className="eyebrow">
            <BookOpen size={15} /> QUICK GUIDE
          </div>
          <h2>从一句话开始构建</h2>
          <ol className="help-steps">
            <li>新建项目，描述要搭建的网页，或选择一条示例。</li>
            <li>在聊天里跟进构建。继续发送会排队，也可以暂停后补充需求。</li>
            <li>
              检查预览和源码，比较或恢复版本，可发布成独立网址，也可导出 HTML。
            </li>
          </ol>
          <p>
            AI
            模式会把本轮请求、当前应用源码与近期消息发送给模型，不会发送生成应用里的运行数据。离线模式只支持模板，不会替换已有的
            AI 源码。
          </p>
          <p>
            AI
            生成的应用可保存自己的运行数据，刷新或迭代代码后可继续使用。当前新项目的数据存储：
            {storageMode === 'cloud'
              ? '云端（仅当前工作台可访问）'
              : '此浏览器'}
            。不支持自定义服务端程序、账号或第三方集成，请不要输入敏感数据。
          </p>
          <div className="modal-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={dismissModal}
            >
              开始使用
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
