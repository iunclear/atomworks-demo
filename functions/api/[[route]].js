import { handleApi } from '../../src/server/agent.js'
import { aiProvider, softLimit } from '../../src/server/cloudflare-ai.js'

export function onRequest({ request, env }) {
  return handleApi(request, {
    label: 'Workers AI',
    provider: aiProvider(env),
    checkLimit: () =>
      softLimit(request.headers.get('CF-Connecting-IP') || 'unknown'),
  })
}
