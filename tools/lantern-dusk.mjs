// Re-render the two plates for the loading screen from a local production
// build. The letterpress and animated guide are separate web elements.
import {chromium} from '@playwright/test'
import {writeFile,mkdir} from 'node:fs/promises'
const base=process.env.WILLOW_URL??'http://127.0.0.1:4173'
const shots=[
 {name:'river',width:1812,height:1116,eye:[-8.373,.24,1.27],target:[.052,3.35,.23],fov:58},
 {name:'bank',width:858,height:1580,eye:[-8.856,.281,1.27],target:[.052,3.375,-2.877],fov:74}
]
const browser=await chromium.launch({channel:'chrome'})
try{
 await mkdir('public/dusk',{recursive:true})
 const page=await browser.newPage({deviceScaleFactor:1})
 await page.goto(base+'/?review&place=bridge&quality=high&weather=clear')
 await page.waitForFunction(()=>window.brook&&!brook.travel.motion&&brook.world.structures.outside.size===8)
 for(const shot of shots){
  await page.setViewportSize({width:shot.width,height:shot.height})
  const result=await page.evaluate(({eye,target,fov})=>{
   const t=brook.travel,w=brook.world
   t.walk(false);t.day=1
   t.current={eye,target,fov,mist:0,day:1}
   w.setQuality('high');w.resize()
   w.time=7.394
   w.dirty=true;w.n=0
   w.draw(t.current,0,false)
   w.draw(t.current,0,false)
   const c=w.render.domElement
   return {data:c.toDataURL('image/webp',.813),width:c.width,height:c.height}
  },shot)
  if(!result.data.startsWith('data:image/webp;base64,')||result.width!==shot.width||result.height!==shot.height)throw Error('Unexpected canvas export')
  const path='public/dusk/'+shot.name+'.webp'
  const bytes=Buffer.from(result.data.split(',')[1],'base64')
  await writeFile(path,bytes)
  console.log(path,result.width,result.height,bytes.length)
 }
}finally{await browser.close()}
