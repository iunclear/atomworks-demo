import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { Readable } from 'node:stream'
import { handleApi } from './src/server/agent.js'
import { localPublications } from './src/server/local-publications.js'
import { publicApp } from './src/server/publications.js'

function localApi(env) {
  const mount = (server) => {
    const database = localPublications(
      env.ATOMWORKS_PUBLISH_DB || '.wrangler/dev/publications.sqlite',
    )
    server.httpServer?.once('close', () => database.close())
    server.middlewares.use(async (req, res, next) => {
      const published = /^\/apps(?:[/?]|$)/.test(req.url || '')
      if (!published && !req.url?.startsWith('/api/')) {
        res.setHeader(
          'Content-Security-Policy',
          "frame-src 'self' about:; object-src 'none'; base-uri 'self'",
        )
        return next()
      }
      const control = new AbortController()
      res.on('close', () => {
        if (!res.writableFinished) control.abort()
      })
      try {
        const request = new Request(
          `http://${req.headers.host || 'localhost'}${req.url}`,
          {
            method: req.method,
            headers: req.headers,
            signal: control.signal,
            ...(req.method === 'GET' || req.method === 'HEAD'
              ? {}
              : { body: Readable.toWeb(req), duplex: 'half' }),
          },
        )
        const provider =
          env.ATOMWORKS_AI_URL && env.ATOMWORKS_AI_MODEL
            ? async (messages, signal) => {
                const nativeOllama = new URL(
                  env.ATOMWORKS_AI_URL,
                ).pathname.endsWith('/api/chat')
                const response = await fetch(env.ATOMWORKS_AI_URL, {
                  method: 'POST',
                  signal: AbortSignal.any([
                    signal,
                    AbortSignal.timeout(115000),
                  ]),
                  headers: {
                    'Content-Type': 'application/json',
                    ...(env.ATOMWORKS_AI_KEY
                      ? { Authorization: `Bearer ${env.ATOMWORKS_AI_KEY}` }
                      : {}),
                  },
                  body: JSON.stringify(
                    nativeOllama
                      ? {
                          model: env.ATOMWORKS_AI_MODEL,
                          messages,
                          stream: false,
                          think: false,
                          format: 'json',
                          options: { temperature: 0.2, num_predict: 6500 },
                        }
                      : {
                          model: env.ATOMWORKS_AI_MODEL,
                          messages,
                          max_tokens: 6500,
                          temperature: 0.2,
                          response_format: { type: 'json_object' },
                        },
                  ),
                })
                if (!response.ok) {
                  await response.body?.cancel()
                  throw new Error('上游不可用')
                }
                const data = await response.json()
                return nativeOllama
                  ? data.message?.content
                  : data.choices?.[0]?.message?.content
              }
            : undefined
        const response = published
          ? await publicApp(request, database)
          : await handleApi(request, {
              provider,
              label: env.ATOMWORKS_AI_MODEL,
              publications: database,
            })
        if (res.destroyed) return
        res.writeHead(response.status, Object.fromEntries(response.headers))
        res.end(await response.text())
      } catch {
        if (res.destroyed) return
        if (!res.headersSent)
          res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: '本地服务无法完成请求。' }))
      }
    })
  }
  return {
    name: 'atomworks-local-ai',
    configureServer: mount,
    configurePreviewServer: mount,
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), localApi(loadEnv(mode, process.cwd(), 'ATOMWORKS_'))],
}))
