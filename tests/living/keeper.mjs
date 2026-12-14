// Start at a previously opened rock seam. The first visit, rain chime,
// shared line mechanics and wrong melodies are covered in hollow.mjs.
import {strict as assert} from 'node:assert'
import {tour} from './hollow-tour.mjs'

await tour('keeper',async({p,url,width,height,still,touch,kit,engine,tap,stop,use,see,phase,shot,progress,memory,go,pause,info,exit,reach})=>{
 const meet=async()=>{
  await use('meet');await phase('greet')
  await pause(still?98:1756);await shot('greet')
  if(touch)await use('chime')
  else await p.mouse.click(width*.51,height*.476)
  if(!still){await phase('answer');await pause(1187);await shot('answer')}
  await phase('steps')
  if(!still){await pause(2633);await shot('rising')}
  await see('cross')
  assert.equal(await progress(),3)
  await shot('stones')
  await use('cross')
  if(!still){await phase('cross');await pause(2344);await shot('crossing')}
  await phase('pool');await shot('pool')
 }
 const garden=async()=>{
  if(touch)await use('dive')
  else await p.mouse.click(width*.5,height*.485)
  if(!still){
   await phase('dive');await pause(1436);await shot('reflection')
   await pause(1886);await shot('descent')
  }
  await phase('swim')
  await pause(71)
  await shot('garden')
  info.swimming=await memory()
  const stick=await p.locator('.cave-stick').boundingBox()
  const depth=await p.locator('[data-depth="1"]').boundingBox()
  assert.ok(depth&&depth.x>width*.5)
  if(touch){
   assert.ok(stick&&stick.x+stick.width<width*.419)
   await p.mouse.move(stick.x+stick.width*.72,stick.y+stick.height*.33)
   await p.mouse.down();await pause(471);await p.mouse.up()
   await p.mouse.move(depth.x+depth.width*.5,depth.y+depth.height*.5)
   await p.mouse.down();await pause(451);await p.mouse.up()
   if(width===390){
    await p.setViewportSize({width:844,height:390});await pause(311);await shot('rotated')
    await p.setViewportSize({width,height});await pause(334)
   }
  }else{
   await p.keyboard.down('d');await p.keyboard.down('q')
   await pause(431)
   await p.keyboard.up('d');await p.keyboard.up('q')
   if(!kit){
    await p.keyboard.press('v')
    await p.waitForFunction(()=>document.pointerLockElement?.classList.contains('hollow-play'))
    await shot('locked')
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>!document.pointerLockElement)
    await pause(265);await phase('swim')
   }
  }
  await shot('manual')
  for(let i=0;i<4;i++){
   await use('lead')
   if(!still){
    await see('pause');await pause(521)
    if(!i){
     await use('pause');await pause(52);await use('lead');await see('pause')
    }
   }
   await see(i===3?'sing':'lead')
   await pause(still?127:723)
   await shot(i===3?'lost':'flower'+i)
  }
  await use('sing')
  await pause(still?117:377);await shot('duet')
  await use('lead')
  if(!still){
   await see('pause');await pause(2672);await shot('together')
  }
  await see('surface')
  await pause(still?183:1896)
  await shot('nursery')
  assert.equal(await p.evaluate(()=>brook.travel.life.has('crystal-cutting')),false)
  await use('surface')
  if(!still){
   await phase('return');await pause(792);await shot('ascend')
   await pause(2301);await shot('waterline')
  }
  await phase('pool')
  await pause(168);await shot('family')
  assert.ok(await p.evaluate(()=>brook.travel.life.has('crystal-cutting')))
  assert.equal(await progress(),4)
 }
 const greenhouse=async()=>{
  await p.goto(url+'/?review&place=library',{waitUntil:'domcontentloaded'})
  await stop('enter')
  await p.waitForFunction(()=>window.brook?.travel.room==='library'&&!brook.travel.motion&&!brook.travel.busy)
  await pause(165)
  const open=async()=>{
   if(touch)await tap('#travelMode [data-do=nearby]')
   else await p.keyboard.press('r')
   await p.locator('.near-list summary').filter({hasText:'Greenhouse plants'}).click()
   await tap('[data-near="nursery-pot-3"]')
   await ready()
  }
  const ready=async()=>{await p.waitForSelector('.indoor-nursery[data-working=false]');await pause(154)}
  await tap('#tools [data-do=satchel]')
  await tap('[data-item=crystal-cutting]')
  await pause(still?127:672)
  await shot('sprig')
  await tap('[data-gear=greenhouse]');await ready()
  await shot('cutting')
  await tap('[data-grow=root-lily]');await ready()
  await shot('plant')
  await tap('[data-grow=water]');await ready()
  await shot('bloom')
  assert.match(await p.locator('.indoor-nursery .nursery-line p').textContent(),/Crystal lily in bloom/)
  assert.equal(await p.evaluate(()=>brook.travel.inside.level),'library')
  assert.ok(await p.evaluate(()=>brook.travel.life.has('crystal-bloom')))
  const plant=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('willow.brook.nursery.1')).pot[2])
  assert.deepEqual(await plant(),{plant:'crystal',count:1,ready:true})
  await p.keyboard.press('Escape')
  await tap('#tools [data-do=satchel]')
  await tap('[data-item=crystal-bloom]')
  await pause(still?127:667)
  await shot('pendant')
  await p.reload()
  await stop('enter')
  await p.waitForFunction(()=>window.brook?.travel.room==='library'&&!brook.travel.motion&&!brook.travel.busy)
  await pause(162);await open()
  assert.match(await p.locator('.indoor-nursery .nursery-line p').textContent(),/Crystal lily in bloom/)
  await tap('[data-grow=cut]');await ready()
  assert.equal(await plant(),null)
  await tap('[data-grow=view-vase]');await ready();await shot('vase')
  assert.ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('willow.brook.nursery.1')).flowers.includes('crystal')))
 }

 await go()
 assert.equal(await progress(),0)
 await reach()
 await use('ring');await phase('cast')
 if(await p.getAttribute('[data-hollow=gentle]','aria-pressed')!=='true')await use('gentle')
 await use('cast');await phase('bite');await use('lift');await phase('fight')
 for(let n=0;n<10&&await p.isVisible('[data-hollow=reel]');n++){await use('reel');await pause(666)}
 await phase('caught');await shot('choice')
 await use('offer');await phase('lake')
 assert.equal(await progress(),1)
 await pause(still?182:746);await shot('bowl')
 if(width===320){
  await exit();await go()
  assert.equal(await progress(),1)
  await reach()
 }
 await use('mist');await phase('spring')
 await use('sit');await phase('seated')
 await pause(still?238:3250);await shot('wait')
 if(still){
  await use('rise');await phase('spring')
  await pause(2027);assert.equal(await progress(),1)
  await use('sit')
 }
 await phase('watch')
 if(!still){await pause(3423);await shot('surfacing');await pause(1726)}
 await shot('keeper')
 if(!still){await pause(1474);await shot('wave')}
 if(still)await use('watched')
 else if(width===390)await use('back')
 await phase('seated');await see('join')
 assert.equal(await progress(),2)
 // Skip restores the panel in the event handler. Wait for the GL
 // canvas to re-present the spring too before saving the frame.
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 await shot('onsen')
 console.log(engine,width,'Keeper awake')
 await use('join');await phase('lake')
 await pause(still?103:1538)
 await shot('bank')
 await meet();await garden()
 await use('back')
 await phase('lake')
 await shot('ashore')
 info.above=await memory()
 await exit()
 info.return=await memory()
 console.log(engine,width,'Family',info.swimming,info.return)
 if(still||width===1440){
  await go()
  await p.evaluate(()=>brook.travel.reduced=true)
  await reach()
  if(still){
   await use('mist');await use('sit');await use('remember')
   await phase('watch');await use('watched');await phase('seated')
   await use('join');await phase('lake');assert.equal(await progress(),4)
  }
  await use('cross')
  await phase('pool')
  await use('dive')
  await phase('swim')
  await see('visit');await shot('reunion')
  await use('visit')
  await see('visit')
  await use('back')
  await phase('pool')
  await use('back');await phase('lake')
  await exit()
  assert.equal(await progress(),4)
 }
 await greenhouse()
})
