# Atomworks · AI 应用工作台

把一句需求变成可运行的网页，再在同一个项目内迭代。无需注册。

**[打开在线 Demo](https://atomworks-demo.pages.dev/)** · [实现与取舍](SUBMISSION.md)

## 90 秒走一遍

1. 打开示例 **鹿野咖啡**，在右侧点咖啡产品和联系入口，看看真实交互。
2. 在聊天框发送 `把主题改成紫色`。展开构建步骤，检查新版预览；在「代码」里查看生成的 `index.html`、`styles.css`、`app.js`。
3. 打开「版本」，选择 v1 和 v2，切换「预览 / 差异」。恢复 v1 不会删除 v2，而是新增 v3。
4. 新建项目，在 **AI 构建**模式发送下面的非预设请求，验证生成的页面而不是只看助手总结：

   > 做一个叫「微光计划」的蓝色任务看板，示例任务是撰写脚本、确认拍摄时间、收集参考图。

   在右侧添加一个任务，推进到「已完成」。也可切换手机预览、导出独立 HTML。队列体验：生成时继续发送两条请求，展开「等待队列」修改或调整顺序；可暂停当前轮次并补充要求。

## 本地运行

需要 Node.js ≥ 22.12。

```sh
npm ci
npm run dev
```

默认用离线规则引擎，不需要账号或密钥。离线模式支持四类应用骨架，以及明确的主题、标题、文案、按钮和联系表单修改；例如 `标题改成「山间的第一杯」`。未识别或无变化的请求不会创建版本。

要接入本地 Ollama 或 OpenAI 兼容服务，在 `.env.local` 中设置（参考 [`.env.example`](.env.example)）：

```dotenv
ATOMWORKS_AI_URL=http://127.0.0.1:11434/api/chat
ATOMWORKS_AI_MODEL=<你已安装的模型>
# ATOMWORKS_AI_KEY=仅在提供方要求时配置
```

重启开发服务。兼容端点应指向完整的 chat completions URL，例如 `https://你的服务/v1/chat/completions`。模型配置和密钥只在服务端读取，不进入前端包。输入本轮需求、当前应用配置及最近六条消息用于生成；请勿输入密码等敏感信息。

## 实现

```text
用户请求 → 会话/任务状态机 → AI 提案或离线规则 → AppSpec 校验
        → 编译 HTML/CSS/JS → 提交新版本 → 隔离 iframe / 源码 / 单文件导出
```

- `src/engine/spec.js` 定义受限的 `AppSpec`：应用类型、主题、文案和条目。`render.js` 编译为实际网页；JavaScript 来自库中已测试的交互，不执行模型输出的程序。预览没有同源权限，CSP 禁止连接外网和提交表单。
- `src/engine/workspace.js` 统一管理排队、运行、暂停、失败、版本提交和恢复。每个运行尝试有独立 ID，迟到的结果不会覆盖新版；队列取出时使用最后一次保存的基线。
- `src/server/agent.js` 与本地、Cloudflare 适配器处理模型调用和结构验证。Mike / Alex 是同一编排流程中的两个可见职责，并非两个独立部署的模型。过程反馈按阶段更新，不是模型 token 流。
- 本地存储保留项目、聊天、任务队列和版本，最多 10 个项目、每项目 16 个快照及 72 条消息。刷新中断未完成的任务，可从已保存版本继续。生成页面里的演示数据（例如任务移动）只在预览会话内生效；联系表单只校验，不发信。

## 验证与部署

```sh
npm test                      # 规则/编译、状态机、接口边界
npx playwright install chromium
npm run test:e2e              # 桌面与手机浏览器，确定性的 AI 成功/失败响应
npm run build
```

线上使用 **Cloudflare Pages + Pages Functions + Workers AI**。部署到自己的账号时，先创建同名 Pages 项目（或同步调整 `wrangler.jsonc` 与部署脚本的项目名），然后运行 `npm run deploy`。仅需离线体验时，`dist/` 可部署到任意静态主机。另提供 `npm run deploy:worker`，适用于开通 Workers 部署权限的账号。

线上无登录，AI 用量受平台配额限制。Pages 版的进程内限流只能减少重复请求，不是跨节点额度；面向更大规模开放前应补全全局配额、滥用防护和监控。
