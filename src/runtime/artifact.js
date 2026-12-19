export const artifactFormat = 'code-v1'
export const fileNames = ['index.html', 'styles.css', 'app.js']
// Limits keep a generated application small enough for the model and browser workspace.
export const sourceLimits = {
  'index.html': 17000,
  'styles.css': 17000,
  'app.js': 29000,
}
export const runtimeKey = /^[a-zA-Z0-9_-]{1,40}$/
export const DATA_BYTES = 48 * 1024
export const DATA_KEYS = 16

export function validateArtifact(input) {
  if (
    input?.format !== artifactFormat ||
    typeof input.name !== 'string' ||
    !input.name.trim() ||
    input.name.length > 48
  )
    throw new Error('无效的代码应用名称或格式。')
  const files = Object.fromEntries(
    fileNames.map((name) => {
      const value = input.files?.[name]
      if (
        typeof value !== 'string' ||
        !value.trim() ||
        value.length > sourceLimits[name]
      )
        throw new Error(`${name} 缺失或超过长度限制。`)
      return [name, value.replace(/\r\n/g, '\n').trim()]
    }),
  )
  if (
    /<\/script\b/i.test(files['app.js']) ||
    /<\/style\b/i.test(files['styles.css'])
  )
    throw new Error('源码不能包含脚本或样式的结束标签。')
  return { format: artifactFormat, name: input.name.trim(), files }
}

export const appName = (snapshot) =>
  snapshot?.artifact?.name || snapshot?.spec?.name || '未命名项目'
export const changedFiles = (before, after) =>
  fileNames.filter((name) => before?.files?.[name] !== after.files[name])
