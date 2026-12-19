import { handleApi } from './agent.js'
import { aiProvider, softDataLimit } from './cloudflare-ai.js'

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    return handleApi(request, {
      label: 'Workers AI',
      provider: aiProvider(env),
      database: env.APP_DATA,
      checkLimit: async (kind) => {
        const visitor = request.headers.get('CF-Connecting-IP') || 'unknown'
        if (kind === 'data') return softDataLimit(visitor)
        const [ip, global] = await Promise.all([
          env.PER_VISITOR.limit({ key: visitor }),
          env.METER.limit({ key: 'public-demo' }),
        ])
        return ip.success && global.success
      },
    })
  },
}
