import { mkdirSync, readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

// Development adapter: SQLite and D1 run the same migration and statements.
export function localPublications(path) {
  mkdirSync(dirname(resolve(path)), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout = 3000')
  db.exec(
    readFileSync(
      new URL('../../migrations/0002_publications.sql', import.meta.url),
      'utf8',
    ),
  )
  return {
    prepare(sql) {
      const statement = db.prepare(sql)
      return {
        bind(...args) {
          return {
            first: () => statement.get(...args),
            run: () => ({ meta: statement.run(...args) }),
          }
        },
      }
    },
    close: () => db.close(),
  }
}
