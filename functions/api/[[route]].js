import { handleApi } from '../../src/server/agent.js'
import {
  aiProvider,
  softLimit,
  softDataLimit,
} from '../../src/server/cloudflare-ai.js'

export function onRequest({ request, env }) {
  return handleApi(request, {
    label: 'Workers AI',
    provider: aiProvider(env),
    database: env.APP_DATA,
    checkLimit: (kind) =>
      (kind === 'data' ? softDataLimit : softLimit)(
        request.headers.get('CF-Connecting-IP') || 'unknown',
      ),
  })
}
