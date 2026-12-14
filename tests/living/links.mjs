// Follow the actual drawing links, including the captions beside room links.
// Public entry points must work with no privileged review hooks or saved visit.
import {chromium,webkit} from '@playwright/test'
import {existsSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
import assert from 'node:assert/strict'

const origin=new URL(process.env.WILLOW_URL||'http://127.0.0.1:4173').origin
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const path=webkit.executablePath()
const local=join('.cache/browser-engines',basename(dirname(path)),basename(path))
const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:path}:{channel:'chrome',args:['--mute-audio']})
const errors=[]
const goals=[
 ['/#chess','.wbc [data-square=e2]'],
 ['/#workbench','[data-arm-play]'],
 ['/?place=cottage&play=paint','[data-paint=boat]']
]
try{
 for(const [width,height] of [[1366,820],[390,844]]){
  for(const [href,target] of goals){
   const touch=width<600
   const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
   p.on('pageerror',e=>errors.push(e.message))
   p.setDefaultTimeout(19000)
   await p.goto(origin+'/guide/flow.svg',{waitUntil:'domcontentloaded'})
   if(touch){
    const areas=await p.evaluate(()=>Array.from(document.querySelectorAll('.upright a'),a=>{
     const b=a.getBoundingClientRect()
     const hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)
     return {name:a.getAttribute('aria-label'),w:b.width,h:b.height,reachable:a.contains(hit)}
    }))
    assert.equal(areas.length,26)
    for(const a of areas)assert(a.w>=44&&a.h>=44&&a.name&&a.reachable,JSON.stringify(a))
   }
   const upper=p.locator('a[href="/?place=river"]:visible')
   assert.match(await upper.textContent(),/Upper brook.*Mooncap Hollow/)
   const label=p.locator('a[href="'+href+'"]:visible text.name')
   if(touch)await label.tap()
   else await label.click()
   await p.waitForURL(origin+href)
   await p.waitForSelector(target)
   assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('.bin'))),false)
   await p.goBack()
   await p.waitForSelector('svg[aria-labelledby] a[href="/?tour=library"]:visible')
   assert.equal(p.url(),origin+'/guide/flow.svg')
   await p.close()
   console.log('PASS',width,href,'opens the activity and Back returns to the drawing')
  }
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
