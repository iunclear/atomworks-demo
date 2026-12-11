import { outputSchema } from './agent.js'

export function aiProvider(env) {
  if (!env.AI) return undefined
  return async (messages) => {
    const result = await env.AI.run(
      env.AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
      {
        messages,
        max_tokens: 2200,
        temperature: 0.2,
        response_format: { type: 'json_schema', json_schema: outputSchema },
      },
    )
    return (
      result.response ??
      result.choices?.[0]?.message?.content ??
      result.result?.response ??
      (result.action ? result : null)
    )
  }
}

// Pages lacks a Rate Limiting binding. This best-effort, bounded per-isolate
// guard reduces accidental repeat requests, not a global budget guarantee.
let minute = -1
let accepted = 0
const counts = new Map()
export function softLimit(visitor, clock = Date.now()) {
  const current = Math.floor(clock / 60000)
  if (current !== minute) {
    minute = current
    accepted = 0
    counts.clear()
  }
  const hits = counts.get(visitor) || 0
  if (accepted >= 18 || hits >= 5) return false
  counts.set(visitor, hits + 1)
  accepted += 1
  return true
}
