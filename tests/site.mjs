import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { book, staticPage } from '../src/folio/content.ts'

const text = file => readFile(file, 'utf8')
const routes = JSON.parse(await text('vercel.json')).redirects

test('The text editions contain every chapter in the same order as the reader', async () => {
  const english = [...book('en').keys()]
  assert.deepEqual([...book('ja').keys()], english)
  for (const [locale, file] of [['en', 'index.html'], ['ja', 'ja.html']]) {
    const page = await text('public/folio/' + file)
    assert.equal(page, staticPage(locale))
    assert.deepEqual([...page.matchAll(/<article id="([^"]+)"/g)].map(m => m[1]), english)
    assert.match(page, /Marvel-Harisson-resume\.pdf/)
  }
  assert.equal(await text('public/folio/read.css'), await text('src/folio/reader.css'))
})

test('Existing section and project links land in a chapter or on the original PDF', async () => {
  const dest = path => routes.find(r => r.source === path)?.destination
  const chapters = book('en')
  for (const key of ['about', 'projects', 'lab', 'timeline', 'contact', 'awards', 'resume', 'contributions']) {
    assert.equal(dest('/' + key), '/#' + key)
    assert(chapters.has(key))
  }
  for (const key of chapters.keys()) {
    if (!key.startsWith('projects/')) continue
    assert.equal(dest('/projects/:slug').replace(':slug', key.slice(9)), '/#' + key)
  }
  assert.equal(dest('/projects/marvel-harisson'), '/#projects')
  const resume = dest('/assets/documents/Marvel-Harisson-resume.pdf')
  assert.equal((await readFile('public' + resume)).toString('ascii', 0, 5), '%PDF-')
})

test('The village map and model exports are self-contained', async () => {
  const atlas = await text('public/guide/atlas.svg')
  const places = [...atlas.matchAll(/href="\/\?place=([\w-]+)"/g)].map(m => m[1])
  assert.equal(new Set(places).size, 14)
  const houses = JSON.parse(await text('public/houses/index.json'))
  for (const id of Object.keys(houses)) {
    assert(places.includes(id), id)
    const bytes = await readFile('public/houses/' + id + '.glb')
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
    assert.equal(bytes.readUInt32LE(8), bytes.length)
  }
})
