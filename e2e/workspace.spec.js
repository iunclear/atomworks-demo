import { test, expect } from '@playwright/test'
const chat = (page) =>
  page.getByRole('region', { name: '项目聊天', exact: true })
const space = (page) =>
  page.getByRole('region', { name: '应用工作区', exact: true })
const vBadge = (page) => page.locator('.top-version')
const send = async (page, msg) => {
  const input = page.locator('#prompt')
  await input.fill(msg)
  await input.press('Enter')
}

async function offline(page) {
  await page.route('**/api/capabilities', (route) =>
    route.fulfill({ json: { ai: false, label: null } }),
  )
  await page.goto('/')
}
async function useStubAI(page, handler) {
  await page.route('**/api/capabilities', (route) =>
    route.fulfill({ json: { ai: true, label: 'fixture' } }),
  )
  await page.route('**/api/build', handler)
  await page.goto('/')
  await expect(page.getByRole('combobox', { name: '构建模式' })).toHaveValue(
    'ai',
  )
}

test('初始样例、源码、改色、对照、快照恢复、刷新和导出', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await offline(page)
  const sample = page.frameLocator('iframe[title="鹿野咖啡 · v1"]')
  await expect(sample.getByRole('heading', { level: 1 })).toContainText(
    '喝杯好咖啡',
  )
  await sample.getByRole('textbox', { name: '姓名' }).fill('演示用户')
  await sample
    .getByRole('textbox', { name: '电子邮箱' })
    .fill('demo@example.test')
  await sample.getByRole('textbox', { name: '留言' }).fill('测试留言')
  await sample.getByRole('button', { name: '提交演示留言' }).click()
  await expect(sample.getByRole('status')).toContainText('校验通过')
  await space(page).getByRole('button', { name: '代码', exact: true }).click()
  await expect(page.getByLabel('index.html 源码')).toContainText(
    'Content-Security-Policy',
  )
  await space(page)
    .getByRole('button', { name: 'styles.css', exact: true })
    .click()
  await expect(page.getByLabel('styles.css 源码')).toContainText('#153326')
  await send(page, '主题改成紫色')
  await expect(vBadge(page)).toHaveText('v2')
  await space(page).getByRole('button', { name: '版本 2', exact: true }).click()
  await expect(page.locator('.side-by-side iframe')).toHaveCount(2)
  await space(page).getByRole('button', { name: '差异', exact: true }).click()
  await expect(page.locator('.diff-list')).toContainText('森林绿')
  await expect(page.locator('.diff-list')).toContainText('暮光紫')
  await space(page)
    .getByRole('button', { name: /v1.*品牌落地页初版/ })
    .click()
  await space(page).getByRole('button', { name: '恢复为新版本' }).click()
  await page.getByRole('button', { name: '确认恢复' }).click()
  await expect(vBadge(page)).toHaveText('v3')
  await page.reload()
  await expect(vBadge(page)).toHaveText('v3')
  await expect(page.locator('iframe')).toHaveAttribute(
    'sandbox',
    'allow-scripts allow-forms',
  )
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 HTML', exact: true }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('atomworks-v3.html')
  await expect(download.failure()).resolves.toBeNull()
  expect(errors).toEqual([])
})

test('API 构建等待时编辑、调整队列，暂停后用新要求续建', async ({ page }) => {
  const requests = []
  await useStubAI(page, async (route) => {
    const data = route.request().postDataJSON()
    requests.push(data.prompt)
    if (requests.length === 1) return // intentionally held; pausing aborts it in the client
    const artifact = data.base?.format
      ? structuredClone(data.base)
      : {
          format: 'code-v1',
          name: '鹿野咖啡',
          files: {
            'index.html': '<h1>鹿野咖啡</h1><form id=contact-form></form>',
            'styles.css': 'body{color:blue}',
            'app.js': 'document.body.dataset.ready = 1;',
          },
        }
    if (data.prompt.includes('移除联系表单'))
      artifact.files['index.html'] = '<h1>鹿野咖啡</h1>'
    if (data.prompt.includes('新内容'))
      artifact.files['index.html'] = '<h1>新内容</h1>'
    await route
      .fulfill({ json: { action: 'build', summary: '已修改源码', artifact } })
      .catch(() => {})
  })
  await send(page, '主题改成紫色')
  await expect.poll(() => requests.length).toBe(1)
  await send(page, '标题改成「旧内容」')
  await send(page, '移除联系表单')
  await send(page, '主题改成橙色')
  await chat(page).getByText('等待队列').click()
  await chat(page).getByRole('button', { name: '编辑第 1 条排队消息' }).click()
  await page.getByLabel('排队消息内容').fill('标题改成「新内容」')
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await chat(page).getByRole('button', { name: '前移第 2 条排队消息' }).click()
  await chat(page).getByRole('button', { name: '删除第 3 条排队消息' }).click()
  await chat(page).getByRole('button', { name: '暂停', exact: true }).click()
  await expect(chat(page)).toContainText('本轮已暂停')
  await expect(vBadge(page)).toHaveText('v1')
  await send(page, '主题改成蓝色')
  await expect(vBadge(page)).toHaveText('v4')
  expect(requests.slice(1)).toEqual([
    '主题改成紫色\n\n补充要求：主题改成蓝色',
    '移除联系表单',
    '标题改成「新内容」',
  ])
  const result = page.frameLocator('iframe[title="鹿野咖啡 · v4"]')
  await expect(result.getByRole('heading', { level: 1 })).toHaveText('新内容')
  await expect(result.locator('#contact-form')).toHaveCount(0)
})

test('AI 出错时保留当前版本，改用离线恢复', async ({ page }) => {
  await useStubAI(page, (route) =>
    route.fulfill({ status: 502, json: { error: '演示：上游不可用' } }),
  )
  await send(page, '主题改成蓝色')
  await expect(page.getByRole('alert')).toContainText('演示：上游不可用')
  await expect(vBadge(page)).toHaveText('v1')
  await page.getByRole('button', { name: '改用离线' }).click()
  await expect(vBadge(page)).toHaveText('v2')
  await expect(page.getByRole('combobox', { name: '构建模式' })).toHaveValue(
    'local',
  )
})

test('手机端新建项目并实际操作生成的任务看板', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await offline(page)
  await page.getByRole('button', { name: '打开项目导航' }).click()
  await page.getByRole('button', { name: '新建项目' }).click()
  await page.getByRole('button', { name: '任务看板', exact: true }).click()
  await chat(page).getByRole('button', { name: '发送请求' }).click()
  await expect(vBadge(page)).toHaveText('v1')
  await page.getByRole('button', { name: '应用工作区', exact: true }).click()
  const board = page.frameLocator('iframe[title="冲刺计划 · v1"]')
  await board
    .getByRole('textbox', { name: '新任务', exact: true })
    .fill('编写验收说明')
  await board.getByRole('button', { name: '新增任务' }).click()
  await board
    .getByRole('button', { name: '推进 编写验收说明 至进行中' })
    .click()
  await board
    .getByRole('button', { name: '推进 编写验收说明 至已完成' })
    .click()
  await expect(board.getByText('2 / 4 已完成')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  )
})

test('产品目录筛选、增减清单，习惯追踪可新增和打卡', async ({ page }) => {
  await offline(page)
  await page.getByRole('button', { name: '新建项目' }).click()
  await chat(page)
    .getByRole('button', { name: '产品目录', exact: true })
    .click()
  await chat(page).getByRole('button', { name: '发送请求' }).click()
  await expect(vBadge(page)).toHaveText('v1')
  const catalog = page.frameLocator('iframe[title="海岸面包房 · v1"]')
  await catalog.getByRole('button', { name: '鲜果', exact: true }).click()
  await expect(catalog.getByRole('heading', { name: '海盐可颂' })).toHaveCount(
    0,
  )
  await catalog.getByRole('button', { name: '加入清单：蓝莓贝果' }).click()
  await expect(catalog.getByText('清单 1 件')).toBeVisible()
  await catalog.getByText('查看我的清单').click()
  await catalog.getByRole('button', { name: '移除一件 蓝莓贝果' }).click()
  await expect(catalog.getByText('清单 0 件')).toBeVisible()
  await page.getByRole('button', { name: '新建项目' }).click()
  await chat(page)
    .getByRole('button', { name: '习惯追踪', exact: true })
    .click()
  await chat(page).getByRole('button', { name: '发送请求' }).click()
  await expect(vBadge(page)).toHaveText('v1')
  const tracker = page.frameLocator('iframe[title="今日小习惯 · v1"]')
  await tracker.getByRole('textbox', { name: '新习惯' }).fill('整理桌面')
  await tracker.getByRole('button', { name: '添加习惯' }).click()
  const check = tracker.getByRole('button', { name: '打卡 整理桌面' })
  await check.click()
  await expect(check).toHaveAttribute('aria-pressed', 'true')
  await expect(tracker.getByText('1 / 4 已打卡')).toBeVisible()
})
