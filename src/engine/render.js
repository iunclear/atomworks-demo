import { abstractArt, coffeeArt } from './art.js'
import { palettes, validateSpec } from './spec.js'

export const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        ch
      ],
  )
const W = escapeHtml
const landing = (
  s,
) => `<header class="mast"><a class="brand" href="#top"><span class="logo" aria-hidden="true">✳</span>${W(s.name)}</a><nav aria-label="主导航"><a href="#collection">${W(s.section)}</a>${s.contact ? '<a href="#contact">联系</a>' : ''}</nav></header>
<main id="top"><div class="hero"><div class="hero-copy"><p class="kicker">${W(s.label)}</p><h1>${W(s.title)}</h1><p class="lead">${W(s.description)}</p><div class="actions"><a class="button" href="#collection">${W(s.cta)} <span aria-hidden="true">↗</span></a>${s.secondary ? `<a class="quiet" href="${s.contact ? '#contact' : '#about'}">${W(s.secondary)} <span aria-hidden="true">→</span></a>` : ''}</div></div><div class="hero-art">${s.art === 'coffee' ? coffeeArt : abstractArt}</div></div>
<section id="collection" class="section"><p class="kicker">THE COLLECTION</p><h2>${W(s.section)}</h2><div class="cards">${s.items.map((item) => `<article class="card"><small>${W(item.tag)}</small><h3>${W(item.title)}</h3><p>${W(item.detail)}</p></article>`).join('')}</div></section>
<section id="about" class="section about"><p class="kicker">ABOUT</p><h2>${W(s.name)}</h2><p>${W(s.description)}</p></section>
${s.contact ? `<section id="contact" class="section"><p class="kicker">CONTACT</p><h2>联系${W(s.name)}</h2><form id="contact-form" class="fields"><label>姓名<input name="name" autocomplete="name" required maxlength="40"></label><label>电子邮箱<input name="email" type="email" autocomplete="email" required maxlength="120"></label><label class="wide">留言<textarea name="message" maxlength="500" required rows="3"></textarea></label><button class="button" type="submit">提交演示留言</button><p class="note" id="contact-status" role="status">预览表单不会向外发送信息。</p></form></section>` : ''}</main><footer>${W(s.name)} · ${W(s.label)}</footer>`
const dataMarkup = (s) =>
  `<template id="data">${W(JSON.stringify(s.items))}</template>`
const interactive = (
  s,
) => `<header class="mast"><a class="brand" href="#top"><span class="logo" aria-hidden="true">✳</span>${W(s.name)}</a><span class="mast-tag">${W(s.label)}</span></header><main id="top" class="mini"><p class="kicker">${W(s.label)}</p><h1>${W(s.title)}</h1><p class="lead">${W(s.description)}</p>
${s.kind === 'menu' ? `<section class="section mini-section"><div class="section-row"><h2>${W(s.section)}</h2><span class="counter" id="counter" aria-live="polite">清单 0 件</span></div><div class="filters" id="filters" aria-label="筛选类别"></div><div class="cards" id="entries"></div><details class="basket"><summary>查看我的清单</summary><div id="basket"></div></details></section>` : `<section class="section mini-section"><div class="section-row"><h2>${W(s.section)}</h2><span class="counter" id="counter" aria-live="polite"></span></div><form id="add-entry" class="add"><label class="visually-hidden" for="new-entry">${s.kind === 'tasks' ? '新任务' : '新习惯'}</label><input id="new-entry" maxlength="48" required placeholder="${s.kind === 'tasks' ? '记录一项新任务…' : '记录一个新习惯…'}"><button type="submit" class="button">${W(s.cta)}</button></form><div id="entries" class="${s.kind === 'tasks' ? 'board' : 'checklist'}"></div></section>`}
</main><footer>${W(s.name)} · ${W(s.label)}</footer>${dataMarkup(s)}`

export const baseCss = `*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}a{color:inherit;text-decoration:none}button,input,textarea{font:inherit}button{cursor:pointer}button:focus-visible,a:focus-visible,input:focus-visible,textarea:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:4px}.mast{min-height:65px;padding:0 6%;display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid color-mix(in srgb,var(--ink) 14%,transparent)}.brand{display:flex;gap:8px;align-items:center;font-size:16px;font-weight:750}.logo{display:grid;place-items:center;border:1px solid currentColor;border-radius:50%;width:25px;height:25px;font-size:14px}.mast nav{display:flex;align-items:center;gap:18px;font-size:12px;font-weight:650}.mast nav a:hover,.quiet:hover{text-decoration:underline}.mast-tag{font-size:10px;font-weight:700;letter-spacing:.14em}.hero{max-width:1150px;margin:auto;display:grid;grid-template-columns:1.05fr 1fr;align-items:center;gap:6%;padding:7.4% 6%;min-height:420px}.hero-copy{min-width:0}.kicker{font:700 10px/1.5 system-ui;letter-spacing:.18em;color:var(--accent);margin:0 0 14px;overflow-wrap:anywhere}.hero h1,.mini h1{white-space:pre-line;overflow-wrap:anywhere;font-family:"Songti SC", "Noto Serif CJK SC", "SimSun", Georgia,serif;font-size:clamp(2rem,5.5vw,4.35rem);font-weight:750;line-height:1.16;letter-spacing:-.065em;margin:0 0 20px}.lead{font-size:14px;max-width:35rem;line-height:1.85;opacity:.82;margin:0 0 24px}.actions{display:flex;align-items:center;flex-wrap:wrap;gap:12px}.button{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:9px 13px;min-height:38px;background:var(--accent);color:white;border:1px solid transparent;border-radius:5px;font-size:12px;font-weight:700;line-height:1.5}.button:hover{filter:brightness(.89)}.quiet{font-size:12px;font-weight:700;display:inline-flex;gap:7px}.hero-art{position:relative;max-width:400px;justify-self:end;width:100%}.art{display:block;width:100%;max-height:460px;border-radius:6px;overflow:hidden}.section{padding:5% 6%;border-top:1px solid color-mix(in srgb,var(--ink) 13%,transparent)}.section h2{margin:0 0 15px;font-size:clamp(21px,4vw,34px);line-height:1.25;letter-spacing:-.04em}.cards,.board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.card,.lane,.checklist article{background:var(--tint);border-radius:7px;padding:13px;overflow-wrap:anywhere}.card small{font-weight:700;color:var(--accent);font-size:11px}.card h3,.lane h3{margin:5px 0 6px;font-size:15px}.card p,.about p,.note{font-size:12px;margin:0 0 8px}.fields{display:grid;grid-template-columns:1fr 1fr;gap:12px;max-width:650px;align-items:center}.fields label{font-size:13px;font-weight:650;min-width:0}.wide{grid-column:1/-1}.fields .button{justify-self:start}.note{margin:0}input,textarea{display:block;width:100%;border:1px solid color-mix(in srgb,var(--ink) 25%,transparent);border-radius:5px;background:var(--paper);padding:8px 10px;color:var(--ink);min-width:0}.fields input,.fields textarea{margin-top:4px}.fields textarea{resize:vertical}.mini{padding:6%;min-height:70vh;max-width:1150px;margin:auto}.mini h1{font:760 clamp(29px,5vw,54px)/1.14 system-ui;letter-spacing:-.065em}.mini .mini-section{margin-top:28px;padding:18px 0}.section-row{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.counter{background:var(--tint);border-radius:20px;padding:4px 10px;white-space:nowrap;font-size:11px;font-weight:750}.add{display:flex;gap:9px;margin-bottom:15px}.add input{flex:1}.lane h3{margin:0 0 9px;font-size:13px}.task{border-radius:5px;background:var(--paper);padding:8px;margin-bottom:7px;font-size:12px}.task p{margin:4px 0;font-size:11px;opacity:.78}.moves{display:flex;gap:4px;flex-wrap:wrap;margin-top:7px}.small-button{padding:4px 7px;color:var(--ink);background:var(--paper);border:1px solid color-mix(in srgb,var(--ink) 20%,transparent);border-radius:4px;font-size:11px}.small-button:hover,.small-button[aria-pressed=true]{color:white;background:var(--accent)}.checklist{display:grid;gap:8px}.checklist article{display:flex;justify-content:space-between;align-items:center;gap:10px}.checklist p{margin:0;font-size:11px}.checklist strong{display:block;font-size:14px}.checklist [aria-pressed=true]{text-decoration:none}.filters{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:14px}.basket{margin-top:17px;border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);border-radius:6px;padding:10px 13px;font-size:12px}.basket summary{cursor:pointer;font-weight:700}footer{padding:14px 6%;border-top:1px solid color-mix(in srgb,var(--ink) 14%,transparent);font-size:11px}.visually-hidden{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0,0,0,0)}@media(max-width:480px){.hero{min-height:auto;grid-template-columns:1fr;gap:24px;padding:9% 6%}.hero-art{justify-self:start;max-width:100%}.art{max-height:340px}.hero h1{font-size:clamp(2.15rem,9vw,3rem)}.cards{grid-template-columns:1fr}.board{gap:4px}.lane{padding:6px}.task{padding:5px}.mast nav{gap:8px}.fields{grid-template-columns:1fr}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}`

// The only runtime JS comes from these checked-in functions, never from a prompt or model.
function bootLanding() {
  const form = document.querySelector('#contact-form')
  form?.addEventListener('submit', (event) => {
    event.preventDefault()
    form.reset()
    document.querySelector('#contact-status').textContent =
      '留言校验通过 · 演示未发送任何信息。'
  })
}
function bootApp() {
  const $ = (id) => document.getElementById(id)
  const kind = document.body.dataset.kind
  const items = JSON.parse($('data').content.textContent)
  const phases = ['待办', '进行中', '已完成']
  const entries = $('entries')
  const counter = $('counter')
  const make = (tag, text, classes) => {
    const node = document.createElement(tag)
    if (text != null) node.textContent = text
    if (classes) node.className = classes
    return node
  }
  const click = (label, fn, pressed) => {
    const button = make('button', label, 'small-button')
    button.type = 'button'
    if (pressed !== undefined) button.setAttribute('aria-pressed', pressed)
    button.addEventListener('click', fn)
    return button
  }
  const rerender = (parent, button, render, mutate) => {
    const index = [...parent.querySelectorAll('button')].indexOf(button)
    mutate()
    render()
    const buttons = parent.querySelectorAll('button')
    buttons[Math.min(index, buttons.length - 1)]?.focus()
  }
  if (kind === 'tasks') {
    items.forEach((item) => {
      item.phase = Math.max(0, phases.indexOf(item.tag))
    })
    const render = () => {
      counter.textContent = `${items.filter((i) => i.phase === 2).length} / ${items.length} 已完成`
      entries.replaceChildren(
        ...phases.map((phase, i) => {
          const lane = make('section', null, 'lane')
          lane.append(make('h3', phase))
          items
            .filter((item) => item.phase === i)
            .forEach((item) => {
              const card = make('article', null, 'task')
              card.append(make('strong', item.title), make('p', item.detail))
              const moves = make('div', null, 'moves')
              for (const [target, label] of [
                [i - 1, '后退'],
                [i + 1, '推进'],
              ])
                if (phases[target]) {
                  const button = click(label, () =>
                    rerender(entries, button, render, () => {
                      item.phase = target
                    }),
                  )
                  button.setAttribute(
                    'aria-label',
                    `${label} ${item.title} 至${phases[target]}`,
                  )
                  moves.append(button)
                }
              card.append(moves)
              lane.append(card)
            })
          return lane
        }),
      )
    }
    $('add-entry').addEventListener('submit', (event) => {
      event.preventDefault()
      const field = $('new-entry')
      if (!field.value.trim() || items.length >= 60) return
      items.push({ title: field.value.trim(), detail: '', phase: 0 })
      field.value = ''
      field.focus()
      render()
    })
    render()
  } else if (kind === 'tracker') {
    const render = () => {
      counter.textContent = `${items.filter((i) => i.done).length} / ${items.length} 已打卡`
      entries.replaceChildren(
        ...items.map((item) => {
          const row = make('article')
          const copy = make('div')
          copy.append(
            make('strong', item.title),
            make('p', item.detail || item.tag),
          )
          const button = click(
            item.done ? '已打卡' : '打卡',
            () =>
              rerender(entries, button, render, () => {
                item.done = !item.done
              }),
            !!item.done,
          )
          button.setAttribute('aria-label', `打卡 ${item.title}`)
          row.append(copy, button)
          return row
        }),
      )
    }
    $('add-entry').addEventListener('submit', (event) => {
      event.preventDefault()
      const field = $('new-entry')
      if (!field.value.trim() || items.length >= 60) return
      items.push({ title: field.value.trim(), tag: '自定义' })
      field.value = ''
      field.focus()
      render()
    })
    render()
  } else {
    let active = ''
    const count = new Map()
    const balance = () => {
      counter.textContent = `清单 ${[...count.values()].reduce((a, b) => a + b, 0)} 件`
      const rows = [...count.entries()]
        .filter(([, n]) => n > 0)
        .map(([item, n]) => {
          const row = make('p', `${item.title} × ${n} `)
          const button = click('移除一件', () =>
            rerender($('basket'), button, balance, () =>
              count.set(item, n - 1),
            ),
          )
          button.setAttribute('aria-label', `移除一件 ${item.title}`)
          row.append(button)
          return row
        })
      $('basket').replaceChildren(
        ...(rows.length ? rows : [make('p', '还没有添加产品。')]),
      )
    }
    const render = () => {
      $('filters').replaceChildren(
        ...['', ...new Set(items.map((i) => i.tag).filter(Boolean))].map(
          (tag) => {
            const button = click(
              tag || '全部',
              () =>
                rerender($('filters'), button, render, () => {
                  active = tag
                }),
              active === tag,
            )
            return button
          },
        ),
      )
      entries.replaceChildren(
        ...items
          .filter((item) => !active || item.tag === active)
          .map((item) => {
            const card = make('article', null, 'card')
            const button = click(document.body.dataset.cta, () => {
              count.set(item, Math.min(99, (count.get(item) || 0) + 1))
              balance()
            })
            button.setAttribute(
              'aria-label',
              `${document.body.dataset.cta}：${item.title}`,
            )
            card.append(
              make('small', item.tag),
              make('h3', item.title),
              make('p', item.detail),
              button,
            )
            return card
          }),
      )
      balance()
    }
    render()
  }
}

const csp =
  "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; object-src 'none'; font-src 'none'; media-src 'none'; form-action 'none'; base-uri 'none'"
export function compileApp(spec) {
  const s = validateSpec(spec)
  const colors = palettes[s.theme]
  const css = `:root{${Object.entries(colors)
    .filter(([k]) => k !== 'name')
    .map(([k, v]) => `--${k}:${v}`)
    .join(';')}}\n\n${baseCss}\n`
  const js = `(${(s.kind === 'landing' ? bootLanding : bootApp).toString()})();\n`
  const body = s.kind === 'landing' ? landing(s) : interactive(s)
  const head = `<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n<title>${W(s.name)}</title>`
  const main = `<!doctype html>\n<html lang="zh-CN">\n<head>\n${head}\n<link rel="stylesheet" href="styles.css">\n</head>\n<body data-kind="${W(s.kind)}" data-cta="${W(s.cta)}">\n${body}\n<script src="app.js"></script>\n</body>\n</html>\n`
  const single = main
    .replace(
      '<link rel="stylesheet" href="styles.css">',
      () => `<style>\n${css}</style>`,
    )
    .replace('<script src="app.js"></script>', () => `<script>\n${js}</script>`)
  const inspectMain = main.replace(
    csp,
    "default-src 'none'; style-src 'self'; script-src 'self'; img-src data:; connect-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'",
  )
  return {
    html: single,
    files: { 'index.html': inspectMain, 'styles.css': css, 'app.js': js },
  }
}
