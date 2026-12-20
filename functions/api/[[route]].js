import { handleApi } from '../../src/server/agent.js'
import {
  aiProvider,
  softLimit,
  softDataLimit,
  softPublishLimit,
} from '../../src/server/cloudflare-ai.js'

export function onRequest({ request, env }) {
  return handleApi(request, {
    label: 'Workers AI',
    provider: aiProvider(env),
    database: env.APP_DATA,
    publications: env.PUBLICATIONS,
    checkLimit: (kind) => {
      const visitor = request.headers.get('CF-Connecting-IP') || 'unknown'
      if (kind === 'publication-write') return softPublishLimit(visitor)
      if (kind === 'data' || kind === 'publication-read')
        return softDataLimit(visitor)
      return softLimit(visitor)
    },
  })
}
