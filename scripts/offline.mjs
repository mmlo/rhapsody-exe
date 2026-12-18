// Run only after a static build. Vite emits standalone scripts for the worker and worklet.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const privateMode = process.argv.includes('--private')
const root = privateMode ? 'private/build' : 'dist'
if (!privateMode) execFileSync(process.execPath, ['scripts/audit.mjs'])
const read = (name) => readFileSync(root + '/' + name)
let html = read('index.html').toString()
let embedded = 0
const inline = (source) => JSON.stringify(source).replaceAll('<', '\\u003c')
const css = read(html.match(/href="\.\/(assets\/index-.*?\.css)"/)[1])
  .toString()
  .replace(
    /url\((?:\.\/)?([\w.-]+\.woff2?)\)/g,
    (_, name) =>
      'url(data:font/' + name.split('.').pop() + ';base64,' + read('assets/' + name).toString('base64') + ')',
  )
if (/url\((?!data:)/.test(css)) throw Error('Unresolved stylesheet URL')
const script = read(html.match(/src="\.\/(assets\/index-.*?\.js)"/)[1])
  .toString()
  .replace(/new URL\("((?:generator|score\.worker)-[\w-]+\.js)",import\.meta\.url\)\.href/g, (_, file) => {
    embedded++
    if (file.startsWith('generator-'))
      return inline('data:text/javascript;base64,' + read('assets/' + file).toString('base64'))
    return (
      'URL.createObjectURL(new Blob([' +
      inline(read('assets/' + file).toString()) +
      '],{type:"text/javascript"}))'
    )
  })
  .replace('import.meta.url),{type:"module"})', 'import.meta.url),{type:"classic"})')
if (embedded !== 2) throw Error('Worker bundle layout changed')
let boot = ''
if (privateMode) {
  const files = Object.fromEntries(
    readdirSync(root)
      .filter((x) => /^(master|guitar|vocals|drums|other|bass|piano)\.mp3$|^score\.json$/.test(x))
      .map((x) => [x, read(x).toString('base64')]),
  )
  boot =
    'const media=' +
    inline(files) +
    ';const fetch=async(input,options)=>{const key=String(input).replace(/^\\.\\//,"");if(!Object.hasOwn(media,key))throw Error("Offline");return new Response(Uint8Array.from(atob(media[key]),c=>c.charCodeAt(0)))};'
}
html = html
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () => '<script type="module">' + boot + script.replace(/<\/script/gi, '<\\/script') + '</script></body>',
  )
const output = privateMode ? 'private/RHAPSODY_EXE_PRIVATE.html' : 'RHAPSODY_EXE_OFFLINE.html'
if (!privateMode && /master\.mp3|score\.json|data:audio/i.test(html)) throw Error('Forbidden public asset')
writeFileSync(output, html)
console.log(output, html.length)
