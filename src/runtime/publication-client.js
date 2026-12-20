export const publicationIdentity = () => ({
  id: crypto.randomUUID(),
  token: Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join(''),
})
export const publicUrl = (id) =>
  new URL(`/apps/${id}`, window.location.origin).href
export async function publicationRequest(
  identity,
  action,
  { expected, version, signal } = {},
) {
  const timeout = AbortSignal.timeout(15000)
  const response = await fetch('/api/publications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: identity.id,
      token: identity.token,
      action,
      expected,
      ...(version
        ? {
            version: {
              id: version.id,
              number: version.number,
              artifact: version.artifact,
            },
          }
        : {}),
    }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  const body = await response.json().catch(() => null)
  if (
    !response.ok ||
    !body ||
    typeof body.online !== 'boolean' ||
    !Number.isSafeInteger(body.revision)
  )
    throw new Error(body?.error || '未能确认发布状态，请刷新后检查。')
  return body
}
