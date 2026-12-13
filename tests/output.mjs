// The release runner keeps ordinary test output separate from hand-picked
// evidence. A one-off script can still refresh its own copy for review.
import {mkdirSync} from 'node:fs'
import {dirname,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const project=fileURLToPath(new URL('..',import.meta.url))
const base=resolve(project,'.cache/check/results')
export function evidence(file){
 const path=resolve(base,file)
 const dir=file.endsWith('/')
 mkdirSync(dir?path:dirname(path),{recursive:true})
 return path+(dir?sep:'')
}
