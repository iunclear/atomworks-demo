import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Code2,
  Columns2,
  FileCode2,
  FileJson2,
  FlaskConical,
  History,
  Globe2,
  Monitor,
  RotateCcw,
  Smartphone,
  SquareArrowOutUpRight,
} from 'lucide-react'
import { appName, fileNames } from '../runtime/artifact.js'
import { exportArtifact } from '../runtime/document.js'
import { CodePreview } from './CodePreview.jsx'
import { compileApp } from '../engine/render.js'
import { fieldsChanged, palettes, kinds } from '../engine/spec.js'

const modes = { ai: 'AI 构建', local: '离线构建', restore: '版本恢复' }
const labels = {
  kind: '应用类型',
  theme: '主题色',
  art: '主视觉',
  name: '应用名称',
  label: '眉题',
  title: '主标题',
  description: '简介',
  cta: '主按钮',
  secondary: '副按钮',
  section: '内容标题',
  contact: '联系表单',
  items: '内容条目',
}
const display = (key, value) =>
  key === 'theme'
    ? palettes[value]?.name
    : key === 'kind'
      ? kinds[value]
      : key === 'contact'
        ? value
          ? '开启'
          : '关闭'
        : key === 'items'
          ? value
              .map(
                (item) =>
                  `${item.title}${item.tag ? ` · ${item.tag}` : ''}${item.detail ? `：${item.detail}` : ''}`,
              )
              .join('\n')
          : value || '—'
const files = fileNames
const sourceOf = (version) =>
  version.artifact?.files || compileApp(version.spec).files

export function PreviewFrame({
  snapshot,
  mobile = false,
  project,
  readOnly = false,
}) {
  const code = useMemo(
    () => (snapshot.artifact ? null : compileApp(snapshot.spec).html),
    [snapshot.spec, snapshot.artifact],
  )
  return (
    <div className={`preview-frame ${mobile ? 'narrow' : ''}`}>
      {snapshot.artifact ? (
        <CodePreview
          key={`${snapshot.id}-${readOnly}`}
          snapshot={snapshot}
          project={project}
          readOnly={readOnly}
        />
      ) : (
        <iframe
          title={`${appName(snapshot)} · v${snapshot.number}`}
          sandbox="allow-scripts allow-forms"
          srcDoc={code}
        />
      )}
    </div>
  )
}

function exportHTML(version, project) {
  const html = version.artifact
    ? exportArtifact(version.artifact, project.id)
    : compileApp(version.spec).html
  const url = URL.createObjectURL(
    new Blob([html], { type: 'text/html;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = `atomworks-v${version.number}.html`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function CodePanel({ version, copy }) {
  const [file, setFile] = useState(files[0])
  const content = useMemo(() => sourceOf(version), [version])
  return (
    <div className="code-panel">
      <div className="file-row">
        <div role="group" aria-label="生成文件">
          {files.map((f, i) => (
            <button
              type="button"
              key={f}
              aria-pressed={file === f}
              className={file === f ? 'active' : ''}
              onClick={() => setFile(f)}
            >
              {i === 2 ? <FileJson2 /> : <FileCode2 />}
              {f}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="text-btn"
          onClick={() => copy(content[file], '已复制源码')}
        >
          复制{file}
        </button>
      </div>
      <pre tabIndex="0" aria-label={`${file} 源码`}>
        <code>
          {content[file].split('\n').map((line, i) => (
            <span className="code-line" key={i}>
              <span aria-hidden="true">{i + 1}</span>
              {line}
              {'\n'}
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
}

function SelectVersion({ label, value, versions, onChange }) {
  return (
    <label className="version-select">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {versions
          .slice()
          .reverse()
          .map((v) => (
            <option value={v.id} key={v.id}>
              v{v.number} · {v.title}
            </option>
          ))}
      </select>
    </label>
  )
}
function VersionPanel({ project, selected, choose, restore }) {
  const { versions, head, run } = project
  const focused = versions.find((v) => v.id === selected) || versions.at(-1)
  const [comparison, setComparison] = useState(null)
  const [compareView, setCompareView] = useState('visual')
  const left =
    versions.find((v) => v.id === comparison) ||
    versions.find((v) => v.id === focused.parent) ||
    versions.find((v) => v.id !== focused.id) ||
    focused
  const sourceDiff = Boolean(left.artifact || focused.artifact)
  const lhs = sourceDiff ? sourceOf(left) : null
  const rhs = sourceDiff ? sourceOf(focused) : null
  const changes = sourceDiff
    ? fileNames.filter((f) => lhs[f] !== rhs[f])
    : fieldsChanged(left.spec, focused.spec)
  return (
    <div className="versions-panel">
      <section className="version-intro">
        <div className="eyebrow">
          <History size={14} /> BUILD HISTORY
        </div>
        <h2>每一次修改，都留有痕迹。</h2>
        <p>对比两个版本的结果，或将某个快照恢复为新版本。不会覆盖历史。</p>
      </section>
      <div className="version-layout">
        <div className="versions-list" aria-label="版本历史">
          {versions
            .slice()
            .reverse()
            .map((v) => (
              <button
                type="button"
                key={v.id}
                className={`version-row ${focused.id === v.id ? 'chosen' : ''}`}
                aria-pressed={focused.id === v.id}
                onClick={() => choose(v.id)}
              >
                <span className="version-number">v{v.number}</span>
                <span className="version-row-text">
                  <strong>{v.title}</strong>
                  <small>
                    {modes[v.mode]}
                    {v.id === head ? ' · 当前' : ''}
                  </small>
                </span>
              </button>
            ))}
        </div>
        <section className="version-detail">
          <div className="version-detail-top">
            <div>
              <div className="eyebrow">
                VERSION {String(focused.number).padStart(2, '0')}
              </div>
              <h3>{focused.title}</h3>
            </div>
            <button
              type="button"
              className="subtle-btn"
              disabled={focused.id === head || run?.state === 'running'}
              onClick={() => restore(focused)}
            >
              <RotateCcw size={14} />
              恢复为新版本
            </button>
          </div>
          <p>{focused.summary}</p>
        </section>
      </div>
      {versions.length > 1 && (
        <section className="diff-section">
          <div className="diff-head">
            <div>
              <h3>版本对照</h3>
              <p>
                {changes.length
                  ? `${changes.length} ${sourceDiff ? '个源文件' : '项配置'}发生变化`
                  : '两个快照没有变更'}
              </p>
            </div>
            <div className="segmented" aria-label="对比模式">
              <button
                type="button"
                aria-pressed={compareView === 'visual'}
                onClick={() => setCompareView('visual')}
              >
                <Columns2 /> 预览
              </button>
              <button
                type="button"
                aria-pressed={compareView === 'diff'}
                onClick={() => setCompareView('diff')}
              >
                <Code2 /> 差异
              </button>
            </div>
          </div>
          <div className="diff-controls">
            <SelectVersion
              label="对比基线"
              value={left.id}
              versions={versions}
              onChange={setComparison}
            />
            <SelectVersion
              label="目标版本"
              value={focused.id}
              versions={versions}
              onChange={choose}
            />
          </div>
          {compareView === 'visual' ? (
            <div className="side-by-side">
              <PreviewFrame
                key={`left-${left.id}`}
                snapshot={left}
                project={project}
                readOnly
              />
              <PreviewFrame
                key={`right-${focused.id}`}
                snapshot={focused}
                project={project}
                readOnly
              />
            </div>
          ) : (
            <div className="diff-list">
              {changes.length ? (
                changes.map((key) => (
                  <div key={key} className="diff-item">
                    <strong>{labels[key] || key}</strong>
                    <div>
                      <del>
                        {sourceDiff ? (
                          <pre>{lhs[key]}</pre>
                        ) : (
                          display(key, left.spec[key])
                        )}
                      </del>
                      <ins>
                        {sourceDiff ? (
                          <pre>{rhs[key]}</pre>
                        ) : (
                          display(key, focused.spec[key])
                        )}
                      </ins>
                    </div>
                  </div>
                ))
              ) : (
                <p>没有字段差异。</p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

export function Workspace({
  project,
  version,
  tab,
  setTab,
  selected,
  choose,
  restore,
  copy,
  onFullscreen,
  returnToCurrent,
  onPublish,
}) {
  const [device, setDevice] = useState('desktop')
  const [reload, setReload] = useState(0)
  const parent = useRef(null)
  useEffect(() => {
    parent.current?.scrollTo(0, 0)
  }, [tab, project.id])
  return (
    <section className="workspace" aria-label="应用工作区">
      <div className="workbar">
        <div className="work-tabs" aria-label="工作区视图" role="group">
          {[
            ['preview', Monitor, '预览'],
            ['code', Code2, '代码'],
            ['versions', History, '版本'],
          ].map(([id, Icon, name]) => (
            <button
              type="button"
              key={id}
              className={tab === id ? 'active' : ''}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
            >
              <Icon />
              {name}
              {id === 'versions' && project.versions.length > 0 && (
                <span className="tab-count">{project.versions.length}</span>
              )}
            </button>
          ))}
        </div>
        {version && (
          <div className="work-actions">
            {version.artifact && (
              <button
                type="button"
                className="primary-btn release-button"
                aria-label="发布应用"
                onClick={() => onPublish(version)}
                title="发布为任何人可访问的链接"
              >
                <Globe2 size={15} />
                <span>
                  {project.publication?.info?.online ? '管理发布' : '发布'}
                </span>
              </button>
            )}
            {tab === 'preview' && (
              <>
                <div className="segmented devices" aria-label="预览设备">
                  <button
                    type="button"
                    title="桌面预览"
                    aria-label="桌面预览"
                    aria-pressed={device === 'desktop'}
                    onClick={() => setDevice('desktop')}
                  >
                    <Monitor />
                  </button>
                  <button
                    type="button"
                    title="手机预览"
                    aria-label="手机预览"
                    aria-pressed={device === 'mobile'}
                    onClick={() => setDevice('mobile')}
                  >
                    <Smartphone />
                  </button>
                </div>
                <button
                  type="button"
                  className="icon-btn refresh-btn"
                  title="刷新预览"
                  aria-label="刷新预览"
                  onClick={() => setReload((i) => i + 1)}
                >
                  <RotateCcw />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="全屏预览"
                  aria-label="全屏预览"
                  onClick={onFullscreen}
                >
                  <SquareArrowOutUpRight />
                </button>
              </>
            )}
            <button
              type="button"
              className="subtle-btn download"
              onClick={() => exportHTML(version, project)}
              title="导出独立 HTML"
              aria-label="导出 HTML"
            >
              <ArrowDownToLine />
              <span>导出 HTML</span>
            </button>
          </div>
        )}
      </div>
      {!version ? (
        <div className="empty-preview">
          <div className="empty-orbits">
            <FlaskConical />
          </div>
          <h2>还没有可预览的应用</h2>
          <p>
            发送一条构建请求。生成完成后，应用、代码和版本历史都会出现在这里。
          </p>
        </div>
      ) : tab === 'versions' ? (
        <div className="workspace-scroll" ref={parent}>
          <VersionPanel
            project={project}
            selected={selected}
            choose={choose}
            restore={restore}
          />
        </div>
      ) : tab === 'code' ? (
        <CodePanel version={version} copy={copy} />
      ) : (
        <div className="preview-area">
          <div
            className={`browser-shell ${device === 'mobile' ? 'phone' : ''}`}
          >
            <div className="browser-bar">
              <span className="browser-lights" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="browser-address">
                <span className="address-lock">⌑</span>
                {appName(version)} <span>/</span> preview
              </span>
              {version.id !== project.head ? (
                <button
                  type="button"
                  className="text-btn browser-revert"
                  onClick={returnToCurrent}
                >
                  <ArrowLeft size={13} /> 返回当前
                </button>
              ) : (
                <span className="browser-badge">
                  <span />
                  隔离预览
                </span>
              )}
            </div>
            <PreviewFrame
              key={`${version.id}-${device}-${reload}`}
              snapshot={version}
              project={project}
              readOnly={version.id !== project.head}
              mobile={device === 'mobile'}
            />
          </div>
          <div className="preview-footer">
            <div>
              <Check size={13} />{' '}
              {version.id === project.head ? '当前版本' : '历史快照'}{' '}
              <span>·</span> v{version.number} <span>·</span>{' '}
              {version.artifact ? 'AI 源码应用' : kinds[version.spec.kind]}
            </div>
            <span>
              <ArrowUpRight size={13} />{' '}
              {version.artifact
                ? project.data?.kind === 'cloud'
                  ? '应用数据 · 云端保存'
                  : '应用数据 · 保存在此浏览器'
                : '模板预览 · 操作不保存'}
            </span>
          </div>
        </div>
      )}
    </section>
  )
}
