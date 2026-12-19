# Atomworks · AI 应用工作台

从对话生成可操作的网页应用，再在同一项目内迭代。**[打开在线 Demo](https://atomworks-demo.pages.dev/)** · [实现与取舍](SUBMISSION.md) · 无需注册。

## 快速验证：不是四种固定模板

1. 点「新建项目」，选择 **AI 构建**，点击「零钱账本」填入示例要求，再发送。也可以输入自己的业务需求，比如「做一个到期提醒清单，按时间筛选，可标记完成，重开后保留记录」。
2. 等待 AI 生成真实的 `index.html`、`styles.css` 和 `app.js`。在右侧预览中新增一笔支出、修改金额，检查统计，再刷新页面确认记录仍在。
3. 发送「只把背景改成淡紫色，保留其他功能和已有数据」。可以在「版本 → 差异」查看变化的源文件。恢复会生成新版，**不会回滚应用运行数据**。
4. 可以切换手机预览、查看或复制源码、导出 HTML。导出的是代码，不包含预览中输入的记录，导出的应用有独立的数据空间。

现有「鹿野咖啡」初始样例和「离线模板」保留：它们不调用模型，仍只有四种固定模板，模板预览操作不持久化。AI 请求失败会显示原因，不会悄悄用模板替代。

## 本地运行

需要 Node.js ≥ 22.12。

```sh
npm ci
npm run dev
```

本地没有模型配置时 仅可用离线模板。接入 Ollama 或 OpenAI 兼容服务，在 `.env.local` 中配置（参考 [`.env.example`](.env.example)）：

```dotenv
ATOMWORKS_AI_URL=http://127.0.0.1:11434/api/chat
ATOMWORKS_AI_MODEL=<你已安装的模型>
# ATOMWORKS_AI_KEY=仅在提供方要求时填写
```

兼容端点填完整的 chat completions URL。配置与密钥仅在服务端读取。发送给模型的仅是本轮请求、当前源码与近期对话，不包括应用里输入的记录。

## 实现与边界

- **源码生成**：`src/server/code-agent.js` 接受新应用的三个文件或迭代时的局部文件，合并当前源码，再检查 HTML 与 JavaScript 语法。只支持浏览器原生 HTML/CSS/JS：不是静态模板，也不是任意框架或任意服务端程序执行环境。
- **隔离预览**：模型代码只在不具备同源权限的沙箱 iframe 运行。没有网络或工作台存储直连，只通过消息端口发送固定的 `atomworks.data.get/set/remove` 请求。版本对照与历史预览只读。运行错误显示在预览，语法检查不冒充业务验收。
- **独立业务数据**：默认使用浏览器 IndexedDB 按项目保存；刷新或修改代码不会清空已保存记录。相同浏览器和站点域名可读取，不跨设备同步。若显式绑定 Cloudflare D1，新生成项目可以使用数据库；已有项目不自动换存储，避免读到空数据。没有账号、多人共享、登录、支付或联网 API 集成；不要录入真实敏感数据。
- **会话与交付**：`src/engine/workspace.js` 管理会话、队列、取消、续做和不可变版本。项目与代码版本保存在当前浏览器，受浏览器配额限制。关闭时未完成的请求不会提交，重新打开可继续。Mike / Alex 是同一构建流程的两个职责，不是两个独立部署的模型。

## 验证与部署

```sh
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

线上部署到 Cloudflare Pages + Pages Functions，使用 Workers AI（Qwen3.8 27B）生成代码。创建同名 Pages 项目后运行 `npm run deploy`。仅需离线时，`dist/` 也可放在静态主机。`npm run deploy:worker` 为有 Workers 权限的账号提供替代。

可选云存储：创建 D1 数据库并在对应 Wrangler 配置加 `d1_databases: [{binding: "APP_DATA", database_name: "atomworks-app-data", database_id: "<实参>"}]`，再用 `npx wrangler d1 migrations apply APP_DATA --remote` 初始化后重新部署。无 D1 绑定时 API 会明确返回 `storage: "browser"`，不会声称已连接云数据库。匿名云数据空间使用随机访问标识，仅由宿主处理；对外大规模使用前应接入正式用户身份、全局配额和审计。
