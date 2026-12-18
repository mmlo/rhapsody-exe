import test from 'node:test'
import { strict as assert } from 'node:assert'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
test('public audit rejects media, side data, hidden audio references and unlisted paths', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rhapsody-audit-'))
  const audit = () => spawnSync(process.execPath, [resolve('scripts/audit.mjs')], { cwd: dir }).status
  try {
    mkdirSync(join(dir, 'dist/assets'), { recursive: true })
    writeFileSync(join(dir, 'dist/index.html'), '<title>Demo</title>')
    writeFileSync(join(dir, 'dist/THIRD_PARTY_NOTICES.txt'), 'notices')
    assert.equal(audit(), 0)
    for (const [name, text] of [
      ['master.mp3', 'x'],
      ['score.json', '{}'],
      ['assets/f.js', 'fetch("vocals.mp3")'],
      ['assets/g.js', 'data:audio/mpeg;base64,xyz'],
      ['assets/t.js','access_token="example-value-for-testing"'],
      ['assets/u.js','SUQz'+'A'.repeat(200)],
      ['assets/p.js','/Users/test/example'],
      ['assets/h.js','{"events":{"vocals":[['],
      ['.env', 'none'],
      ['assets/x.js', 'x'.repeat(1800001)],
    ]) {
      const path = join(dir, 'dist', name)
      writeFileSync(path, text)
      assert.notEqual(audit(), 0, name)
      rmSync(path)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
