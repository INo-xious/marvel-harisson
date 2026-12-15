// Runtime imports a stable snapshot so that a Blender export never half-updates a scene.
import {readFile,writeFile,readdir} from 'node:fs/promises'
// Vite publishes public/ verbatim, including files that Git ignores.
for (const path of await readdir('public', {recursive:true})) {
  if (/(?:^|\/)(?:[^/]*[-_ ])?r[eé]sum[eé]\.pdf$/i.test(path)) {
    throw new Error('Keep the résumé PDF outside public/: '+path)
  }
}
const files=await readdir('public/houses')
const plan=await readFile('public/houses/index.json','utf8')
const present=Object.keys(JSON.parse(plan)).filter(k=>files.includes(k+'.glb'))
for(const [p,data] of [['src/plans.json',plan],['src/installed.json',JSON.stringify(present)+'\n']]){
 if(await readFile(p,'utf8').catch(()=>null)!==data)await writeFile(p,data)
}
console.log('Building atlas · '+present.join(', '))

// Keep the no-JavaScript editions in step with the in-world reader.
const { staticPage } = await import('../src/folio/content.ts')
for (const [name, body] of [
  ['index.html', staticPage('en')],
  ['ja.html', staticPage('ja')],
  ['read.css', await readFile('src/folio/reader.css', 'utf8')],
]) {
  const file = 'public/folio/' + name
  if ((await readFile(file, 'utf8').catch(() => null)) !== body) await writeFile(file, body)
}
