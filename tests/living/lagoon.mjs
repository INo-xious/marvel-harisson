// Revisit after bringing the lost hatchling home. No debug camera or
// simulated depth. Both the keyboard and the thumb controls cross the lake.
import {strict as assert} from 'node:assert'
import {tour} from './hollow-tour.mjs'

await tour('lagoon',async({p,still,touch,use,see,phase,shot,go,pause,exit,reach})=>{
 await p.addInitScript(()=>localStorage.setItem('willow.mooncap.keeper.1','4'))
 const enter=async()=>{
  await go()
  await p.evaluate(()=>brook.travel.reduced=true)
  await reach()
  await use('cross');await phase('pool')
  await use('dive');await phase('swim')
 }
 const count=()=>p.evaluate(()=>[0,1,2].filter(i=>localStorage.getItem('willow.mooncap.reef.'+i)==='lit').length)
 const friend=()=>p.locator('[data-hollow=follow]').textContent()
 const airborne=async v=>p.waitForFunction(expected=>document.querySelector('.hollow-play')?.hasAttribute('data-above')===expected,v)
 await enter()
 assert.equal(await count(),0)
 assert.equal(await friend(),'Wait here')
 if(!still)await p.evaluate(()=>brook.travel.reduced=false)
 if(!touch)await p.keyboard.press('f')
 else await use('follow')
 assert.equal(await friend(),'Come along')
 await shot('wait')
 if(touch){
  const r=await p.locator('[data-depth="-1"]').boundingBox()
  await p.mouse.move(r.x+r.width*.5,r.y+r.height*.5)
  await p.mouse.down()
 }else await p.keyboard.down('Space')
 await airborne(true)
 await pause(302)
 await shot('above')
 if(touch)await p.mouse.up()
 else await p.keyboard.up('Space')
 await airborne(false)
 if(!touch)await p.keyboard.down('Shift')
 await pause(418);await shot('below')
 if(!touch)await p.keyboard.up('Shift')
 await use('follow')
 assert.equal(await friend(),'Wait here')
 for(let i=0;i<3;i++){
  await use('seek')
  if(!still&&!i){
   await see('pause')
   await pause(186);await use('pause')
   // Close enough to hear a shoal even when the guide has stopped.
   await p.waitForSelector('[data-hollow=seek],[data-hollow=sing-back]')
   if(await p.isVisible('[data-hollow=sing-back]'))await use('free')
   await use('seek')
  }
  await see('sing-back')
  if(!still&&i===1){
   await use('gentle')
   assert.equal(await p.getAttribute('[data-hollow=gentle]','aria-pressed'),'true')
  }
  await p.locator('[data-hollow=sing-back]').filter({hasText:'Sing now'}).waitFor()
  if(i!==1)await shot('gold'+i)
  // Wait for the next gold pulse if the screenshot took the whole beat.
  await p.locator('[data-hollow=sing-back]').filter({hasText:'Sing now'}).click()
  assert.equal(await count(),i+1)
  await pause(still?305:1023);await shot('wake'+i)
  await see(i===2?'chorus':'seek')
 }
 assert.ok(await p.evaluate(()=>brook.travel.life.has('jelly-bell')))
 await use('chorus');await pause(542);await shot('chorus')
 await see('chorus')
 await use('visit');await see('visit');await pause(372)
 await shot('nursery')
 await use('follow')
 await use('back');await phase('pool')
 await use('back');await phase('lake')
 await exit()
 await enter()
 assert.equal(await friend(),'Come along')
 assert.equal(await count(),3)
 await see('chorus')
 await shot('remember')
 await use('back');await phase('pool')
 await use('back');await phase('lake')
 await exit()
})
