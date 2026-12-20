import { test, expect } from '@playwright/test'

const app = (name) => ({
  format: 'code-v1',
  name,
  files: {
    'index.html': `<main><h1>${name}</h1><p>访客操作次数：<output>0</output></p><button type="button">加一</button></main>`,
    'styles.css': 'body{font:16px system-ui;padding:24px;background:#ece7f8}',
    'app.js': `(async()=>{let count=await atomworks.data.get('clicks') || 0;const output=document.querySelector('output');output.textContent=count;output.dataset.ready='yes';document.querySelector('button').addEventListener('click',async()=>{await atomworks.data.set('clicks',++count);output.textContent=count})})()`,
  },
})
const titles = ['发布验收初版', '发布验收新版']

test('生成应用的公开网址：访客可直接使用，更新用原链接，下线后返回 404', async ({
  page,
  browser,
}) => {
  await page.route('**/api/capabilities', async (route) => {
    const upstream = await route.fetch()
    const data = await upstream.json()
    await route.fulfill({ json: { ...data, ai: true } })
  })
  await page.route('**/api/build', (route) =>
    route.fulfill({
      json: {
        action: 'build',
        summary: '源码已生成',
        artifact: app(titles[route.request().postDataJSON().base ? 1 : 0]),
      },
    }),
  )
  await page.goto('/')
  await page.getByRole('button', { name: '新建项目' }).click()
  const prompt = page.locator('#prompt')
  const build = async (text) => {
    await expect(page.getByRole('combobox', { name: '构建模式' })).toHaveValue(
      'ai',
    )
    await prompt.fill(text)
    await prompt.press('Enter')
  }
  const publish = () =>
    page.getByRole('button', { name: '发布应用', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '发布应用', exact: true })
  await build('做一个计数应用')
  await expect(page.locator('.top-version')).toHaveText('v1')
  const owner = page.frameLocator('.preview-frame iframe')
  await owner.getByRole('button', { name: '加一' }).click()
  await expect(owner.locator('output')).toHaveText('1')
  await publish()
  await dialog.getByRole('button', { name: '确认发布', exact: true }).click()
  await expect(dialog).toContainText('已发布 v1')
  const url = await dialog
    .getByRole('textbox', { name: '应用公开链接' })
    .inputValue()
  expect(new URL(url).pathname).toMatch(/^\/apps\/[0-9a-f-]{36}$/)
  await dialog.getByRole('button', { name: '关闭', exact: true }).click()
  const visitor = await browser.newPage()
  try {
    const response = await visitor.goto(url)
    expect(response.status()).toBe(200)
    const app = visitor.frameLocator('iframe')
    await expect(app.getByRole('heading', { name: titles[0] })).toBeVisible()
    await expect(app.locator('output')).toHaveAttribute('data-ready', 'yes')
    await expect(app.locator('output')).toHaveText('0')
    await app.getByRole('button', { name: '加一' }).click()
    await expect(app.locator('output')).toHaveText('1')
    await visitor.reload()
    await expect(app.locator('output')).toHaveText('1')
    await build('更新程序名称')
    await expect(page.locator('.top-version')).toHaveText('v2')
    await visitor.reload()
    await expect(app.getByRole('heading', { name: titles[0] })).toBeVisible()
    await publish()
    await dialog.getByRole('button', { name: '更新为 v2' }).click()
    await expect(
      dialog.getByRole('textbox', { name: '应用公开链接' }),
    ).toHaveValue(url)
    await expect(dialog).toContainText('已发布 v2')
    await visitor.reload()
    await expect(app.getByRole('heading', { name: titles[1] })).toBeVisible()
    await expect(app.locator('output')).toHaveText('1')
    await dialog.getByRole('button', { name: '下线应用' }).click()
    await dialog.getByRole('button', { name: '确认下线' }).click()
    await expect(dialog).toContainText('此应用已下线')
    expect((await visitor.reload()).status()).toBe(404)
  } finally {
    await visitor.close()
  }
})
