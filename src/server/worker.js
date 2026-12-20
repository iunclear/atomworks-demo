import { publicApp } from './publications.js'
import { handleApi } from './agent.js'
import {
  aiProvider,
  softDataLimit,
  softPublishLimit,
  softLimit,
} from './cloudflare-ai.js'

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/apps' || url.pathname.startsWith('/apps/'))
      return publicApp(request, env.PUBLICATIONS)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    return handleApi(request, {
      label: 'Workers AI',
      provider: aiProvider(env),
      database: env.APP_DATA,
      publications: env.PUBLICATIONS,
      checkLimit: async (kind) => {
        const visitor = request.headers.get('CF-Connecting-IP') || 'unknown'
        if (kind === 'publication-write') return softPublishLimit(visitor)
        if (kind === 'data' || kind === 'publication-read')
          return softDataLimit(visitor)
        if (!env.PER_VISITOR || !env.METER) return softLimit(visitor)
        const [ip, global] = await Promise.all([
          env.PER_VISITOR.limit({ key: visitor }),
          env.METER.limit({ key: 'public-demo' }),
        ])
        return ip.success && global.success
      },
    })
  },
}
