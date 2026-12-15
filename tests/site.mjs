import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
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
    assert.doesNotMatch(page, /href=["'][^"']*\.pdf|folio-pdf|download=["'][^"']*\.pdf/i)
  }
  assert.equal(await text('public/folio/read.css'), await text('src/folio/reader.css'))
})

test('Existing section and project links land in a chapter', async () => {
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

test('Five selected projects have local illustrated walkthroughs with working old addresses', async () => {
  const selected = ['robotic-palletizing','marveious-style-engine','willow-brook','idx-ownership-data-pipeline','stockbit-mcp']
  const prior = ['github-profile-readme','robotics-soda-task','pacman-processing-game','deterministic-regression-testing','ritsumeikan-coursework']
  for (const lang of ['en','ja']) {
    const stories = book(lang)
    const indexed = [...stories.get('projects').body.matchAll(/data-project="([^"]+)"/g)].map(m=>m[1])
    assert.deepEqual(indexed, selected)
    const plates = new Set()
    for (const [i,slug] of selected.entries()) {
      const article = stories.get('projects/'+slug)
      assert(!article.unlisted)
      const pics = [...article.body.matchAll(/<img [^>]*src="(\/folio\/plates\/[^"]+\.svg)" alt="([^"]+)"/g)]
      assert.equal(pics.length,3)
      for (const [_,path,alt] of pics) {
        assert(alt.length>8)
        plates.add(path)
        const svg=await text('public'+path)
        assert.match(svg,/^<svg /)
        assert.doesNotMatch(svg,/<script|<foreignObject|href=|<image/i)
      }
      const last = [...article.body.matchAll(/href="#([^"]+)"/g)].at(-1)[1]
      assert.equal(last,i+1===selected.length?'contributions':'projects/'+selected[i+1])
    }
    assert.equal(plates.size,15)
    for (const slug of prior) {
      assert.equal(stories.get('projects/'+slug).unlisted,true)
      for(const story of stories.values())if(!story.unlisted)assert(!story.body.includes('href="#projects/'+slug+'"'))
    }
  }
})
test('Both editions preserve distinctions, chronology, contact and the six issuer links', async () => {
  const links=[]
  for(const lang of ['en','ja']){
    const stories=book(lang)
    const body=id=>stories.get(id).body
    for(const id of ['awards','resume','timeline']){
      assert.match(body(id),lang==='en'?/Saionji Memorial Scholarship/:/西園寺奨学金/)
      assert.match(body(id),/JASSO/)
    }
    assert.match(body('awards'),lang==='en'?/top ten first-year students/:/1回生全体で成績上位10人/)
    for (const id of ['awards','resume']) {
      const badges = [...body(id).matchAll(/href="(https:\/\/www.credly.com\/badges\/[a-f0-9-]{36}\/public_url)" target="_blank" rel="noopener noreferrer">([^<]+)/g)]
      assert.equal(new Set(badges.map(b=>b[1])).size,6)
      assert.equal(new Set(badges.map(b=>b[2])).size,6)
      links.push(badges.map(b=>b[0]))
    }
    assert.match(body('projects/robotic-palletizing'),/BlenderProc/)
    assert.match(body('timeline'),/Honorary Second-Year Member/)
    assert.match(body('timeline'),/Nexus/)
    assert.match(body('contact'),lang==='en'?/Kobe, or remotely/:/神戸、またはリモート/)
    assert.equal((body('awards').match(/<dt>/g)||[]).length,3)
  }
  for(const group of links)assert.deepEqual(group,links[0])
})

test('The résumé stays readable without a published PDF or a legacy redirect', async () => {
  const paths = await readdir('public', {recursive:true})
  assert.deepEqual(paths.filter(p => /(?:resume|résumé)\.pdf$/i.test(p)), [])
  for (const {source, destination} of routes) {
    assert.doesNotMatch(source, /(?:resume|résumé)\.pdf/i)
    assert.doesNotMatch(destination, /(?:resume|résumé)\.pdf/i)
  }
  for (const file of ['index.html', 'src/ui/reading.ts', 'public/guide/flow.svg']) {
    assert.doesNotMatch(await text(file), /\.pdf|Résumé PDF|save the PDF/i)
  }
  for (const lang of ['en','ja']) {
    const resume = book(lang).get('resume').body
    assert.match(resume, /iCOM/)
    assert.doesNotMatch(resume, /\.pdf|\bdownload\b|folio-pdf/i)
  }
})
