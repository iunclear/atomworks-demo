import { DATA_BYTES, DATA_KEYS } from '../runtime/artifact.js'
import { checkOperation, encodeData } from '../runtime/storage.js'

const opaqueProject =
  /^(?:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.)[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
export async function operateAppData(db, input) {
  if (
    !opaqueProject.test(input?.project || '') ||
    typeof input.project !== 'string'
  )
    throw new Error('无效的应用数据空间。')
  if (input.method === 'clear') {
    await db
      .prepare('DELETE FROM app_data WHERE project = ?')
      .bind(input.project)
      .run()
    return null
  }
  checkOperation(input.method, input.name)
  const { project, name, method } = input
  if (method === 'get') {
    const row = await db
      .prepare('SELECT payload FROM app_data WHERE project = ? AND name = ?')
      .bind(project, name)
      .first()
    return row ? JSON.parse(row.payload) : null
  }
  if (method === 'remove') {
    await db
      .prepare('DELETE FROM app_data WHERE project = ? AND name = ?')
      .bind(project, name)
      .run()
    return null
  }
  const payload = encodeData(input.value)
  const result = await db
    .prepare(
      `INSERT INTO app_data (project,name,payload) SELECT ?,?,?
    WHERE EXISTS(SELECT 1 FROM app_data WHERE project = ? AND name = ?)
    OR (SELECT count(*) FROM app_data WHERE project = ?) < ?
    ON CONFLICT(project,name) DO UPDATE SET payload = excluded.payload`,
    )
    .bind(project, name, payload, project, name, project, DATA_KEYS)
    .run()
  if (!result.meta.changes) throw new Error('应用的数据键已达上限。')
  return null
}
export const applicationBodyLimit = DATA_BYTES + 512
