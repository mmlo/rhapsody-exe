import { readdirSync, readFileSync, lstatSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createHash } from 'node:crypto'
const root = 'dist',
  reject = []
function walk(path) {
  const list = []
  for (const file of readdirSync(path)) {
    const name = join(path, file),
      st = lstatSync(name)
    if (st.isSymbolicLink()) {
      reject.push(name)
      continue
    }
    if (st.isDirectory()) list.push(...walk(name))
    else list.push(name)
  }
  return list
}
const files = walk(root)
if (!files.includes(join(root, 'index.html'))) throw Error('No entry point')
if (!files.includes(join(root, 'THIRD_PARTY_NOTICES.txt'))) throw Error('Missing runtime notices')
for (const file of files) {
  const rel = relative(root, file).replaceAll('\\', '/'),
    data = readFileSync(file)
  if (
    !/^(index\.html|THIRD_PARTY_NOTICES\.txt|assets\/[\w.-]+\.(js|css|woff2?))$/.test(rel) ||
    data.length > 1800000 ||
    /(?:gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[\w]{30,}|sk-(?:proj-)?[\w-]{35,}|AKIA[A-Z0-9]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:api_key|password|secret|access_token)["']?\s*[:=]\s*["'][^"']{12,}|(?:[A-Z]:\\Users\\|\/Users\/|\/private\/media\/)|(?:SUQz|UklGR|ZkxhQ)[A-Za-z0-9+/]{150,}|"events":\{"vocals":\[\[|e9fa1a0d86f8f294)/i.test(
      data.toString(),
    ) ||
    /(?:audio|video)\/(?:mp3|mpeg|flac|wav);base64|(?:[A-Za-z0-9+/]{16000})/.test(data.toString()) ||
    /bohemian.rhapsody|master\.mp3|score\.json|stems?\/|data:audio\/|\b(?:vocals|bass|drums|piano|guitar|other)\.mp3|\/home\/[^/]+\/|b06a04aa3693b8b8/i.test(
      data.toString(),
    ) ||
    createHash('sha256').update(data).digest('hex') ===
      'b06a04aa3693b8b89c5ad214aaa6a17e3b90286898d947d435e290e284ae205c'
  )
    reject.push(rel)
}
if (reject.length) throw Error('Public build rejected: ' + reject.join(', '))
console.log('PASS · public allowlist and private data checks · ' + files.length + ' files')
