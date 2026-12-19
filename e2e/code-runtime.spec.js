import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const artifact = {
  format: 'code-v1',
  name: '工时台账',
  files: {
    'index.html':
      '<main><h1>工时台账</h1><form><label>项目<input id="entry" required></label><button type="submit">登记</button></form><ul></ul><p role="status">正在读取</p></main>',
    'styles.css': 'body{background:#f6f3fc}',
    'app.js': `(async()=>{
      const field=document.querySelector('#entry'), form=document.querySelector('form'), list=document.querySelector('ul'), status=document.querySelector('[role=status]');
      const data=window.atomworks.data;
      let rows=await data.get('hours') || [];
      function render(){list.replaceChildren(); for(const row of rows){const li=document.createElement('li');li.textContent=row;list.append(li)}}
      render();status.textContent='就绪';
      form.addEventListener('submit',async event=>{event.preventDefault();try {const next=[...rows,field.value];await data.set('hours',next);rows=next;field.value='';status.textContent='已保存';render()}catch(e){status.textContent=e.message}});
    })();`,
  },
}
const inbox = (page) => page.locator('#prompt')
async function submit(page, text) {
  await inbox(page).fill(text)
  await inbox(page).press('Enter')
}
async function setup(page, handler, storage = 'browser') {
  await page.route('**/api/capabilities', (r) =>
    r.fulfill({ json: { ai: true, label: 'test', storage } }),
  )
  await page.route('**/api/build', handler)
  await page.goto('/')
  await expect(page.getByRole('combobox', { name: '构建模式' })).toHaveValue(
    'ai',
  )
  await page.getByRole('button', { name: '新建项目', exact: true }).click()
}

test('源码应用保存业务数据、刷新恢复，局部迭代和只读对照不会污染数据', async ({
  page,
}) => {
  const requests = []
  await setup(page, async (r) => {
    const body = r.request().postDataJSON()
    requests.push(body)
    await r.fulfill({
      json: {
        action: 'build',
        summary: '已生成工时台账',
        artifact: body.base
          ? {
              ...body.base,
              files: {
                ...body.base.files,
                'styles.css': 'body{background:#e4f5ef}',
              },
            }
          : artifact,
      },
    })
  })
  await submit(page, '做一个工时台账')
  const first = page.frameLocator('iframe[title="工时台账 · v1"]')
  await expect(first.getByRole('status')).toHaveText('就绪')
  expect(
    await first.locator('html').evaluate(() => ({
      opaque: self.origin,
      host: (() => {
        try {
          return parent.document.title
        } catch {
          return null
        }
      })(),
    })),
  ).toEqual({ opaque: 'null', host: null })
  await first.getByLabel('项目').fill('绘图')
  await first.getByRole('button', { name: '登记' }).click()
  await expect(first.getByRole('status')).toHaveText('已保存')
  await page.reload()
  await expect(first.getByRole('listitem')).toHaveText('绘图')
  await expect(page.getByRole('combobox', { name: '构建模式' })).toHaveValue(
    'ai',
  )
  await submit(page, '只换背景色')
  const second = page.frameLocator('iframe[title="工时台账 · v2"]')
  await expect(second.getByRole('listitem')).toHaveText('绘图')
  expect(requests[1].base).toEqual(artifact)
  expect(JSON.stringify(requests[1])).not.toContain('绘图')
  await page.getByRole('button', { name: '版本 2', exact: true }).click()
  const comparison = page.frameLocator(
    '.side-by-side iframe[title="工时台账 · v1"]',
  )
  await expect(comparison.getByRole('status').last()).toHaveText('就绪')
  await comparison.getByLabel('项目').fill('不应该写入')
  await comparison.getByRole('button', { name: '登记' }).click()
  await expect(comparison.getByRole('status').last()).toHaveText(
    '对照中的应用不可写入数据。',
  )
  await page.getByRole('button', { name: '差异', exact: true }).click()
  await expect(page.locator('.diff-list')).toContainText('styles.css')
  await expect(page.locator('.diff-list')).not.toContainText('app.js')
  await page.getByRole('button', { name: /v1.*工时台账初版/ }).click()
  await page.getByRole('button', { name: '恢复为新版本' }).click()
  await page.getByRole('button', { name: '确认恢复' }).click()
  const restored = page.frameLocator('iframe[title="工时台账 · v3"]')
  await expect(restored.getByRole('listitem')).toHaveText('绘图')

  const ticket = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 HTML' }).click()
  const exported = await ticket
  const html = await readFile(await exported.path(), 'utf8')
  await page.route('**/export-check.html', (r) =>
    r.fulfill({ contentType: 'text/html', body: html }),
  )
  await page.goto('/export-check.html')
  const exportedApp = page.frameLocator('iframe[title="工时台账"]')
  await expect(exportedApp.getByRole('status')).toHaveText('就绪')
  await expect(exportedApp.getByRole('listitem')).toHaveCount(0)
  await exportedApp.getByLabel('项目').fill('导出应用任务')
  await exportedApp.getByRole('button', { name: '登记' }).click()
  await expect(exportedApp.getByRole('listitem')).toHaveText('导出应用任务')
  await page.reload()
  await expect(exportedApp.getByRole('listitem')).toHaveText('导出应用任务')
})

test('错误明确呈现，不自动退回静态模板', async ({ page }) => {
  await setup(page, (r) =>
    r.fulfill({
      json: {
        action: 'build',
        summary: '测试',
        artifact: {
          ...artifact,
          files: {
            ...artifact.files,
            'app.js': "throw new Error('模拟运行错误');",
          },
        },
      },
    }),
  )
  await submit(page, '生成应用')
  await expect(page.locator('.preview-error')).toContainText('模拟运行错误')
  await page.getByRole('button', { name: '代码', exact: true }).click()
  await page.getByRole('button', { name: 'app.js', exact: true }).click()
  await expect(page.getByLabel('app.js 源码')).toContainText(
    "throw new Error('模拟运行错误')",
  )
})

test('生成应用可在隔离预览中确认或取消删除，不依赖浏览器原生弹窗', async ({
  page,
}) => {
  const testApp = {
    ...artifact,
    files: {
      ...artifact.files,
      'index.html':
        '<main><h1>登记记录</h1><button type="button" id="del">删除记录</button><p id="entry">需要删除的记录</p></main>',
      'app.js': `document.getElementById('del').addEventListener('click',async()=>{if(await atomworks.ui.confirm('确认清除该记录吗？'))document.getElementById('entry').remove()})`,
    },
  }
  await setup(page, (r) =>
    r.fulfill({
      json: { action: 'build', summary: '测试删除', artifact: testApp },
    }),
  )
  await submit(page, '生成带确认的删除操作')
  const frame = page.frameLocator('iframe[title="工时台账 · v1"]')
  await frame.getByRole('button', { name: '删除记录' }).click()
  const confirm = frame.getByRole('dialog', { name: '确认应用操作' })
  await expect(confirm).toContainText('确认清除该记录吗？')
  await confirm.getByRole('button', { name: '取消' }).click()
  await expect(frame.locator('#entry')).toBeVisible()
  await frame.getByRole('button', { name: '删除记录' }).click()
  await confirm.getByRole('button', { name: '确认', exact: true }).click()
  await expect(frame.locator('#entry')).toHaveCount(0)
})
