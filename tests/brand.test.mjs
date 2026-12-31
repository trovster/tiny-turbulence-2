import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { LOGO, TAGLINE } from '../src/ui/logo.ts'

const read = file => readFileSync(new URL(`../${file}`, import.meta.url))

test('the tagline is worded the same everywhere', () => {
  assert.equal(JSON.parse(read('package.json')).description, TAGLINE)
  assert.equal(JSON.parse(read('public/site.webmanifest')).description, TAGLINE)
  for (const text of [LOGO, read('README.md'), read('index.html'), read('docs/artwork.md')]) assert.ok(String(text).includes(TAGLINE))
})

test('the icons are the sizes they say they are', () => {
  for (const [file, size] of [['favicon-32', 32], ['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) {
    const png = read(`public/assets/ui/${file}.png`)
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size], file)
  }
})
