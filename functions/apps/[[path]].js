import { publicApp } from '../../src/server/publications.js'

export function onRequest({ request, env }) {
  return publicApp(request, env.PUBLICATIONS)
}
