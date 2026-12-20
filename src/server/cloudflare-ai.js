export function aiProvider(env) {
  if (!env.AI) return undefined
  return async (messages) => {
    const result = await env.AI.run(env.AI_MODEL || '@cf/qwen/qwen3.8-27b', {
      messages,
      max_tokens: 6700,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      reasoning_effort: 'low',
    })
    return (
      result.choices?.[0]?.message?.content ??
      result.response ??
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

const dataWindow = new Map()
let dataTick = -1
export function softDataLimit(visitor, clock = Date.now()) {
  const minute = Math.floor(clock / 60000)
  if (minute !== dataTick) {
    dataWindow.clear()
    dataTick = minute
  }
  const hits = dataWindow.get(visitor) || 0
  if (hits >= 75 || (!hits && dataWindow.size >= 512)) return false
  dataWindow.set(visitor, hits + 1)
  return true
}

const publishHits = new Map()
let publishWindow = -1
let totalPublishes = 0
export function softPublishLimit(visitor, now = Date.now()) {
  const minute = Math.floor(now / 60000)
  if (minute !== publishWindow) {
    publishWindow = minute
    totalPublishes = 0
    publishHits.clear()
  }
  const n = publishHits.get(visitor) || 0
  if (n >= 8 || totalPublishes >= 40) return false
  totalPublishes++
  publishHits.set(visitor, n + 1)
  return true
}
