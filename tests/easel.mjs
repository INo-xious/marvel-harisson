// Test through the actual controls. All progress starts in fresh browser
// contexts. The object inspection is read-only, including during contact.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { chromium, webkit } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { evidence } from './output.mjs'
import { paintKey } from '../src/play/paintbox.ts'

const wk=process.argv.includes('--webkit')
const exe=webkit.executablePath(),local=join('.cache/browser-engines',basename(dirname(exe)),basename(exe))
const browser=wk
  ?await webkit.launch({executablePath:existsSync(local)?local:exe})
  :await chromium.launch({channel:'chrome',args:['--mute-audio']})
const site=(process.env.WILLOW_URL||'http://127.0.0.1:'+(process.env.PORT||4173)).replace(/\/$/,'')
const engine=wk?'webkit':'chrome'
const report={engine,version:browser.version(),visits:[],errors:[]}
const pot=i=>'[data-pigment="'+i+'"]'
const piece=p=>'[data-paint="'+p+'"]'
const cottage='/?review&place=cottage'
const paint='#stop [data-do=paint]'

function state(){
  const {world:w,player,travel:t}=brook,s=w.structures.casement
  const pos=name=>s.root.getObjectByName(name).position.toArray()
  const tool=s.tray
  return {
    active:player.active,paused:player.suspended,room:t.room,pose:t.current,
    camera:[w.camera.fov,...w.camera.position.toArray()],
    boat:pos('A sailing boat'),cat:pos('Moth on the miniature bridge'),
    light:s.art.lamps.value,tip:pos('Sable brush'),selected:tool?.selected,
    last:s.book.last,revision:s.book.revision,painted:s.book.filled,saved:s.book.saved,
    undo:s.book.canUndo,redo:s.book.canRedo,
    model:player.state,
    gl:w.render.getContext().getError(),
    memory:[w.render.info.memory.geometries,w.render.info.memory.textures,w.render.info.programs.length]
  }
}
function layout(){
  const buttons=[...document.querySelectorAll('.painting button:not([hidden])')]
  const boxes=buttons.map(b=>{
    const r=b.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2
    const key=b.dataset.paint??b.dataset.pigment??b.innerText
    return {key,size:Math.min(r.width,r.height),edge:Math.min(r.top,r.left,innerWidth-r.right,innerHeight-r.bottom),
      active:b.contains(document.elementFromPoint(x,y)),x,y}
  })
  const separation=boxes.flatMap((a,i)=>boxes.slice(i+1).map(b=>Math.hypot(b.x-a.x,b.y-a.y)))
  // At phone size the cottage menu used to leave a small gold pointer
  // just below the palette, even with its actions hidden.
  const arrows=[...document.querySelectorAll('#stop .stop-actions > *')].filter(action=>
    action.getClientRects().length&&getComputedStyle(action,'::before').visibility==='visible').length
  return {width:innerWidth,height:innerHeight,arrows,
    edge:Math.min(...boxes.map(b=>b.edge)),target:Math.min(...boxes.map(b=>b.size)),
    separation:+Math.min(...separation).toFixed(1),buttons:boxes.length,
    obstructed:boxes.filter(b=>b.size<44||b.edge<-.5||!b.active)}
}

async function visit(name,width,height,touch=false,still=false){
  const row={name,width,height,touch,still,checks:[],layouts:[]}
  const c=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,
    reducedMotion:still?'reduce':'no-preference',serviceWorkers:'block'})
  await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(site).origin?r.continue():r.abort())
  const p=await c.newPage(),cd=touch&&!wk?await c.newCDPSession(p):null
  p.setDefaultTimeout(16500)
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])})
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,265))})
  const current=()=>p.evaluate(state)
  const wait=ms=>p.waitForTimeout(ms)
  const key=k=>p.keyboard.press(k)
  const frame=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
  const click=sel=>touch?p.tap(sel):p.click(sel)
  const point=({x,y})=>touch?p.touchscreen.tap(x,y):p.mouse.click(x,y)
  const center=sel=>p.locator(sel).evaluate(el=>{
    const b=el.getBoundingClientRect()
    return{x:b.x+b.width*.5,y:b.y+b.height*.5}
  })
  const handle=async()=>{
    await p.waitForFunction(()=>!brook.world.structures.casement.tray.inUse)
    const grip=await p.evaluate(()=>{
      const {world:w}=brook,s=w.structures.casement
      const shaft=s.root.getObjectByName('Handle')
      const v=shaft.localToWorld(w.camera.position.clone().set(0,.143,0)).project(w.camera)
      const x=(1+v.x)*.5,y=(1-v.y)*.5
      return{x:x*innerWidth,y:y*innerHeight,hit:s.takesBrush(w.views.active.sight(x,y))}
    })
    assert(grip.hit)
    const {x,y}=grip
    return {x,y}
  }
  const snap=async label=>{
    if(wk||process.env.ONLY||process.env.NO_SCREENSHOTS)return
    await p.screenshot({path:evidence('screenshots/easel/paint-'+label+'.jpg'),quality:96})
  }
  const check=async()=>{
    const sizes=await p.evaluate(layout)
    assert(sizes.buttons>=16)
    assert.equal(sizes.arrows,0,'Cottage action still showing under the easel')
    assert.deepEqual(sizes.obstructed,[],JSON.stringify(sizes))
    row.layouts.push(sizes)
  }
  const ready=()=>p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy)
  const waiting=async()=>{
    await p.waitForSelector(piece('boat'))
    await p.waitForFunction(()=>brook.world.structures.casement?.tray?.opening===1)
    await frame()
    assert.equal((await current()).active,'paint')
    assert.equal(await p.locator('iframe').count(),0)
  }
  const touchEvent=(kind,points=[])=>cd.send('Input.dispatchTouchEvent',{type:'touch'+kind,touchPoints:points})
  const down=async q=>{
    if(cd)return touchEvent('Start',[{...q,id:1}])
    await p.mouse.move(q.x,q.y);await p.mouse.down()
  }
  const move=(q,steps=7)=>cd?touchEvent('Move',[{...q,id:1}]):p.mouse.move(q.x,q.y,{steps})
  const up=()=>cd?touchEvent('End'):p.mouse.up()
  const drag=async(a,b)=>{
    await down(a)
    if(cd){
      for(let j=1;j<=6;j++)await move({x:a.x+(b.x-a.x)*j/6,y:a.y+(b.y-a.y)*j/6})
    }else await move(b,13)
    await up()
  }
  const show=async mark=>{
    await frame()
    assert.deepEqual((await current()).last,mark)
    assert.equal((await current()).gl,0)
  }
  const ink=part=>p.evaluate(part=>brook.world.structures.casement.art.pieces[part].mat.uniforms.paperLines.value,part)
  const pause=async()=>{
    await key('j')
    await p.waitForFunction(()=>brook.player.suspended)
    await frame()
    const q=await current()
    await wait(242)
    const t=await current()
    for(const k of ['boat','cat','tip','camera','last','light'])assert.deepEqual(t[k],q[k],k)
    await key('Escape')
    await p.waitForFunction(()=>!brook.player.suspended)
  }
  try{
    if(name==='blocked'){
      await p.addInitScript(key=>{
        const set=Storage.prototype.setItem
        Storage.prototype.setItem=function(k,v){
          if(k===key)throw new DOMException('Disabled','SecurityError')
          set.call(this,k,v)
        }
      },paintKey)
    }
    await p.goto(site+cottage+(name==='phone'||name==='blocked'?'&play=paint':''))
    await ready()
    if(name==='desk'){
      await click('#stop [data-do=enter]')
      await p.waitForFunction(()=>brook.travel.room==='cottage'&&!brook.travel.motion)
      if(await p.evaluate(()=>brook.travel.side!=='right')){
        await click('#travelMode [data-do=right]');await ready()
      }
      await frame()
      const prop=await p.evaluate(()=>{
        const {world:w,travel:t,hud}=brook
        const v=w.camera.position.clone().set(0,0,.14)
        w.structures.casement.root.localToWorld(v);v.project(w.camera)
        const x=(1+v.x)*innerWidth/2,y=(1-v.y)*innerHeight/2
        return{x,y,pose:t.current,key:hud.pick(x,y,true)}
      })
      assert.equal(prop.key,'paint')
      await point(prop);await waiting()
      const first=await current()
      assert(!first.painted&&!first.undo&&!first.redo)
      await check()
      await snap('desk')
      row.checks.push('The physical easel opens from the room')
      await click(pot(4))
      await wait(346)
      await point(await center(piece('sky')))
      await show({part:'sky',colour:4})
      {
        const gap=await p.evaluate(()=>new Promise(resolve=>{
          const s=brook.world.structures.casement,m=s.art.pieces.sky.mat.uniforms.wash.value
          let attempts=0
          function sample(){
            if(m.z>0&&m.z<1){
              const tip=s.tray.brush.position
              resolve(Math.hypot(tip.x-m.x,tip.y-m.y,tip.z-.031)*1000)
            }else if(++attempts>120)resolve(Infinity)
            else requestAnimationFrame(sample)
          }
          sample()
        }))
        row.contactMm=+gap.toFixed(3)
        assert(gap<1,JSON.stringify({gap}))
      }
      await pause()
      await wait(750)
      const live=await current()
      assert(live.light>.67)
      assert.notDeepEqual(live.boat,first.boat)
      assert.notDeepEqual(live.cat,first.cat)
      row.checks.push('Contact, light, sail, walking cat and journal pause')
      for(const [i,part] of [[6,'willow'],[3,'roofs'],[0,'bridge'],[4,'water']]){
        if(part==='willow'){
          const src=await center(pot(i)),dst=await center(piece(part))
          await down(src);await move(dst,19);await frame();await snap('brush');await up()
        }else if(part==='water'){
          await click(pot(i))
          await drag(await handle(),await center(piece(part)))
        }else await drag(await center(pot(i)),await center(piece(part)))
        await show({part,colour:i})
        await wait(296)
      }
      await click(pot(1));await point(await center(piece('boat')))
      await show({part:'boat',colour:1})
      await wait(850)
      row.checks.push('Every carving takes a wash. The loaded handle carries indigo to the brook')
      await click(pot(7));await wait(311)
      const sail=await center(piece('boat'))
      await down(sail)
      // Draw a stripe across the two sails, continuing beyond the cloth.
      await move({x:sail.x-45,y:sail.y+24},11)
      await move({x:sail.x+95,y:sail.y-32},18)
      await up();await frame()
      const free=await current()
      assert.equal(free.last.part,'boat')
      assert(free.last.line?.length>=6)
      await wait(755)
      await snap('village')
      const image=await p.evaluate(()=>{
        const s=brook.world.structures.casement,m=s.art.pieces.boat.mat.uniforms
        return m.paperLines.value===1&&m.lines.value.image.data.some((v,i)=>i%4===3&&v>200)
      })
      assert(image)
      await key('Control+z')
      await show({part:'boat',colour:1})
      await key('Control+Shift+z')
      await show(free.last)
      await click('[data-exit]');await frame()
      assert.equal((await current()).room,'cottage')
      assert.deepEqual((await current()).pose,prop.pose)
      await wait(520)
      await p.mouse.move(25,140)
      await snap('room')
      await click(paint);await waiting()
      await show(free.last)
      const warm=await current()
      await click('[data-exit]');await frame()
      assert.equal(await p.evaluate(()=>document.activeElement.dataset.do),'paint')
      await click(paint);await waiting()
      assert.deepEqual((await current()).memory,warm.memory)
      assert.deepEqual((await current()).model,first.model)
      await p.reload();await ready();await click(paint);await waiting()
      await show(free.last)
      assert.equal(await p.evaluate(()=>brook.world.structures.casement.book.read('boat').marks.length),1)
      row.checks.push('Marks follow the boat. Undo, redo, warm visits and reload')
      row.gpu=warm.memory
    }else if(name==='phone'){
      await waiting()
      await check();await snap('phone')
      const src=await center(pot(5)),dst=await center(piece('willow'))
      if(cd){
        await down(src);await move(dst);await touchEvent('Cancel')
        assert(!(await current()).painted)
        await down(src);await move(dst)
        const a={...dst,id:1},b={...src,id:2}
        await touchEvent('Start',[a,b]);await touchEvent('End')
        assert(!(await current()).painted)
        row.checks.push('Pointer cancellation and second finger')
      }
      await down(src);await move(dst);await key('Escape');await up();await frame()
      assert(!(await current()).painted)
      await down(src);await move(dst);await pause();await up();await frame()
      assert(!(await current()).painted)
      await click(pot(5));await point(dst);await frame()
      await show({part:'willow',colour:5})
      await wait(335)
      await click(pot(1))
      await drag(await handle(),await center(piece('roofs')))
      await show({part:'roofs',colour:1})
      const sky=await center(piece('sky'))
      await down(sky);await move({x:sky.x+33,y:sky.y-5})
      await key('Escape')
      await up();await frame()
      await show({part:'roofs',colour:1})
      await down(sky);await move({x:sky.x+28,y:sky.y+5})
      assert.equal(await ink('sky'),1)
      await key('Control+z');await up();await frame()
      assert.equal(await ink('sky'),0)
      await show({part:'roofs',colour:1})
      await click(pot(4))
      await drag(sky,{x:sky.x+22,y:sky.y-16})
      const drawn=(await current()).last
      assert.equal(drawn.part,'sky')
      assert(drawn.line?.length>=4)
      await click('[data-undo]');await show({part:'roofs',colour:1})
      await check()
      await click('[data-redo]');await show(drawn)
      await drag(sky,{x:9,y:height-84})
      await show(drawn)
      await down(src);await move(dst)
      await p.setViewportSize({width:844,height:390})
      await frame();await up();await wait(185)
      await show(drawn)
      await check()
      await p.setViewportSize({width:568,height:320})
      await wait(280);await check()
      await click('[data-undo]');await show({part:'roofs',colour:1})
      await drag(await center(pot(6)),await center(piece('bridge')))
      await show({part:'bridge',colour:6});await handle()
      await snap('short')
      await click('[data-exit]');await frame()
      assert.equal((await current()).room,undefined)
      assert.equal(await p.evaluate(()=>brook.travel.id),'cottage')
      row.checks.push('Escape, journal, tool grip, stroke rollback, rotation, target sizes and exterior return')
    }else if(name==='keys'){
      await p.focus(paint);await key('Enter');await waiting()
      await check()
      assert.equal(await p.evaluate(()=>document.activeElement.dataset.pigment),'0')
      await key('ArrowRight');await key('Enter');await key('Tab')
      assert.equal(await p.evaluate(()=>document.activeElement.dataset.paint),'sky')
      await key('ArrowRight');await key('Enter');await frame()
      await show({part:'willow',colour:1})
      const a=await current()
      await wait(369)
      const b=await current()
      for(const prop of ['boat','cat','light','tip'])assert.deepEqual(a[prop],b[prop],prop)
      await key('6');await key('d');await key('Space');await key('ArrowRight');await key('Escape')
      await show(a.last)
      await key('d');await key('Space');await key('ArrowRight');await key('ArrowUp');await key('Enter')
      const line=(await current()).last
      assert.equal(line.part,'willow')
      assert.equal(line.line?.length,6)
      await key('u');await show(a.last)
      await key('Control+Shift+z');await show(line)
      await pause()
      assert.equal(await p.evaluate(()=>document.activeElement.dataset.paint),'willow')
      await key('ArrowRight');await key('d');await key('Space');await key('ArrowDown')
      assert.equal(await ink('roofs'),1)
      await click('[data-undo]');await show(line)
      assert.equal(await ink('roofs'),0)
      row.checks.push('Switch to pointer Undo during a keyboard drawing')
      await check()
      if(!wk){
        const audit=await new AxeBuilder({page:p}).include('.painting').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
        assert.deepEqual(audit.violations.map(i=>[i.id,i.nodes.map(n=>n.target)]),[])
        row.checks.push('Automated accessibility scan')
      }
      await key('Escape');await frame()
      assert.equal(await p.evaluate(()=>document.activeElement.dataset.do),'paint')
      row.checks.push('Keyboard-only drawing, journal, focus and still motion')
    }else{
      await waiting()
      await click(pot(7));await point(await center(piece('sky')));await frame()
      await show({part:'sky',colour:7})
      const currentMark=await current()
      assert.equal(currentMark.saved,false)
      assert.match(await p.locator('.wbp-line').innerText(),/this tab/)
      await check();await click('[data-undo]');await frame();await check()
      await click('[data-redo]');await click('[data-exit]')
      await ready();await click(paint);await waiting()
      await show(currentMark.last)
      row.checks.push('Denied writes leave the easel usable for the visit')
    }
    assert.deepEqual(report.errors,[])
    report.visits.push(row)
    console.log('PASS',engine,name,row.checks.join(' · '))
  }catch(error){
    console.error('FAIL',engine,name,report.errors)
    throw error
  }finally{await c.close()}
}
try{
  for(const args of [['desk',1440,900],['phone',390,844,true],['keys',1280,800,false,true],['blocked',320,568,true,true]])
    if(!process.env.ONLY||process.env.ONLY===args[0])await visit(...args)
  if(!process.env.ONLY)await writeFile(evidence('checkpoints/paint-'+engine+'.json'),JSON.stringify(report,null,2)+'\n')
}finally{await browser.close()}
