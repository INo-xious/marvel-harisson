import {defineConfig} from 'vite'
import {localChess} from './tools/chess.mjs'
import {delivery} from './tools/delivery.mjs'

export default defineConfig({
 plugins:[localChess(),delivery()],
 // Keep the two Three modules reusable across scene and game revisions.
 // A direct reading link draws its text before the room finishes loading.
 // Vite finds the already running entry again through a shared module.
 // Avoid asking WebKit to preload it a second time on the first walk.
 build:{modulePreload:{resolveDependencies(_,deps){
  return deps.filter(f=>!/(^|\/)index-[^/]+\.js$/.test(f))
 }},rolldownOptions:{output:{codeSplitting:{groups:[
  {name:'three-core',test:/\/three\/build\/three\.core\.js$/,includeDependenciesRecursively:false},
  {name:'three-webgl',test:/\/three\/build\/three\.module\.js$/,includeDependenciesRecursively:false},
 ]}}}},
 optimizeDeps:{include:["chess.js"]},
 server:{host:'127.0.0.1',port:4173,strictPort:true},
 preview:{host:'127.0.0.1',port:4173,strictPort:true}
})
