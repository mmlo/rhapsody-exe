import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const runtime = [
  'react',
  'react-dom',
  'scheduler',
  'three',
  'lucide-react',
  '@fontsource/ibm-plex-mono',
  '@fontsource/space-grotesk',
]
const texts = runtime.map((pkg) => {
  const dir = join('node_modules', pkg)
  const { version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  return pkg + ' ' + version + '\n\n' + readFileSync(join(dir, 'LICENSE'), 'utf8').trim()
})
const out = process.argv[2]
if (!['dist', 'private/build', 'private/authorized'].includes(out)) throw Error('Unknown target')
writeFileSync(join(out, 'THIRD_PARTY_NOTICES.txt'), texts.join('\n\n' + '-'.repeat(70) + '\n\n') + '\n')
