import {book,exitLabel,languageLabel,indexLabel,nav,pageBody,type Language} from './content'
import type {Place} from '../geo'
import type {Actions,ReadingSpot} from './index'
import {glyph,type Icon} from '../ui/glyphs'
import {exposure,framing,study} from './framing'
import './reader.css'

const languageKey='willow.brook.reader.language'
let language:Language='en'
try{if(localStorage.getItem(languageKey)==='ja')language='ja'}catch{/* Use the current visit. */}

function osaka(view:HTMLElement){
  const clock=view.querySelector<HTMLTimeElement>('[data-osaka]')
  if(!clock)return
  const format=new Intl.DateTimeFormat(language==='ja'?'ja-JP':'en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Tokyo'})
  const now=new Date()
  clock.dateTime=now.toISOString()
  clock.textContent=language==='ja'?'現地時刻は'+format.format(now)+'です。':'It’s '+format.format(now)+' here.'
}
// The printed and no-script editions read top to bottom. At the desk a
// single illustration changes in place, under the reader's own control.
function prepareDrawing(view:HTMLElement,initial:number,point:()=>void){
  const bar=view.querySelector<HTMLElement>('.folio-steps')
  if(!bar)return
  const plates=Array.from(view.querySelectorAll<HTMLElement>('[data-frame]'))
  const select=(which:number)=>{
    for(const [i,plate] of plates.entries()){
      plate.hidden=i!==which
      buttons[i].setAttribute('aria-pressed',String(i===which))
    }
    point()
  }
  const buttons=plates.map((plate,i)=>{
    const button=document.createElement('button')
    button.type='button'
    button.textContent=plate.querySelector('strong')!.textContent
    button.onclick=()=>select(i)
    button.onkeydown=e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return
      const next=e.key==='ArrowLeft'?i-1:e.key==='ArrowRight'?i+1:undefined
      if(next===undefined)return
      e.preventDefault()
      const item=(next+plates.length)%plates.length
      buttons[item].focus({preventScroll:true})
      select(item)
    }
    bar.append(button)
    return button
  })
  bar.hidden=false
  select(initial)
}
function prepareIndex(root:HTMLElement,previous:[string,string]|undefined,point:()=>void){
  const controls=root.querySelector<HTMLElement>('[data-pr-tools]')
  if(!controls)return
  controls.hidden=false
  const input=controls.querySelector('input')!
  const filter=controls.querySelector('select')!
  const results=controls.querySelector('p')!
  const groups=[...root.querySelectorAll<HTMLElement>('.folio-pr')]
  if(previous)[input.value,filter.value]=previous
  const update=()=>{
    const query=input.value.trim().toLocaleLowerCase()
    let count=0
    for(const group of groups){
      let visible=false
      const project=group.querySelector('h2')!.textContent!.toLocaleLowerCase()
      for(const entry of group.querySelectorAll('li')){
        const words=project+' '+entry.textContent?.toLocaleLowerCase()
        entry.hidden=!!(filter.value && entry.dataset.pr!==filter.value)||!query.split(/\s+/).every(token=>words.includes(token))
        if(!entry.hidden){visible=true;count++}
      }
      group.hidden=!visible
    }
    point()
    results.textContent=language==='ja'?count+'件':count===1?'1 pull request':count+' pull requests'
  }
  input.oninput=filter.onchange=update
  input.onkeydown=e=>{
    if(e.key!=='Escape'||e.defaultPrevented||e.isComposing||e.keyCode===229||!input.value||e.metaKey||e.ctrlKey||e.altKey)return
    e.preventDefault()
    input.value=''
    update()
  }
  update()
}

// Each model leads to its own activity. Case studies on the library
// desk without a working model turn to the next title in the index.
function objectAt(page:string){
 if(!page.startsWith('projects/'))return page
 if(page==='projects/marveious-style-engine')return 'chess'
 if(page==='projects/robotics-soda-task'||page==='projects/robotic-palletizing')return 'lab'
 return 'next'
}
// Direct visits may have text for several seconds before the room arrives.
// Use the first frame of the same model, centred on the same optical axis.
// Changing articles inside the running village needs no extra request.
function firstFrame(view:HTMLElement){
  if(!view.hasAttribute('data-arrival')||view.dataset.live||view.hasAttribute('data-still'))return
  const panel=view.querySelector<HTMLElement>('.folio-view')!
  const page=view.dataset.page!,place=study(page),model=objectAt(page)
  const reduced=document.documentElement.dataset.motion==='reduced'
  const book=model==='projects'||model==='next'||model==='contributions'
  let name=book?'projects':model
  if(reduced&&(book||model==='contact'))name=(model==='next'?'projects':model)+'-still'
  if(book&&view.lang==='ja')name+='-ja'
  const area=panel.getBoundingClientRect()
  const {span,cx,cy}=framing(place,area)
  const scale=place.height/(span*exposure.unit)
  const halfHeight=exposure.height*scale/2
  const halfWidth=exposure.width*scale/2
  view.style.setProperty('--exposure','url("/first-frames/'+name+'.webp")')
  view.style.backgroundSize=2*halfWidth+'px auto'
  view.style.backgroundPosition=(cx-halfWidth)+'px '+(cy-halfHeight)+'px'
}
// The pocket book travels with the reader. Only a prop within reach can
// open a game. Directions close the book and leave both feet where they are.
type Invitation = {to:Place, title:string}
function directions(model:string, here?:ReadingSpot):Invitation|undefined{
 if(!here)return
 const jp=language==='ja'
 switch(model){
  case 'chess':
   if(here.room!=='library'||here.upstairs)return {to:'library',title:jp?'図書館への道':'Find the library'}
   break
  case 'lab':
   if(here.room!=='mill'||here.upstairs)return {to:'mill',title:jp?'水車小屋への道':'Find the workshop'}
   break
  case 'about':
   if(here.room!=='cottage'||here.upstairs)return {to:'cottage',title:jp?'コテージへの道':'Find the cottage'}
   break
  case 'awards':case 'resume':
   if(here.room!=='observatory'||here.upstairs)return {to:'observatory',title:jp?'天文台への道':'Find the observatory'}
   break
  case 'timeline':
   if(here.place!=='river'||here.room)return {to:'river',title:jp?'川辺への道':'Find the river'}
 }
}
function objectAction(page:string, invitation?:Invitation) {
 const jp=language==='ja'
 const actions: Record<string,[Icon,string,string]> = {
  contact:['letter','Copy email address','メールアドレスをコピー'],
  projects:['journal','Open project','プロジェクトを読む'],
  about:['cat','Stoke the fire','火をおこす'],
  awards:['star','Examine the medals','メダルを見る'],
  resume:['compass','Turn the globe','天球儀を回す'],
  contributions:['journal','Filter by status','状態で絞り込む'],
  timeline:['leaf','Whistle','口笛を吹く'],
  lab:['gear','Try the arm','アームを動かす'],
  chess:['chess','Play chess','チェスを指す'],
  next:['journal','Next project','次のプロジェクト']
 }
 const [mark,en,ja]=actions[objectAt(page)]
 const label=invitation?.title??(jp?ja:en)
 return `<button class="folio-object" type="button"${invitation?' data-find="'+invitation.to+'"':''}><span>${glyph(invitation?'compass':mark)}<span data-action-name aria-live="polite">${label}</span></span></button>`
}

export function mountFolio(host:HTMLElement,page:string,{navigate,close,touch,point,spot,find}:Actions){
  const view=document.createElement('div')
  view.className='folio'
  const resize=()=>firstFrame(view)
  if(spot)view.dataset.here=spot.room??spot.place
  if(!spot&&document.querySelector('#world[data-status="starting"]')){
    view.dataset.arrival=''
    window.addEventListener('resize',resize)
  }
  let clock=0
  // Portrait → landscape can leave a keyboard user on a line below
  // the fold even though the browser still reports that link as focused.
  const observer=new ResizeObserver(()=>{
    const active=document.activeElement
    if(!(active instanceof HTMLElement)||!view.contains(active)||!active.matches('a,button,input,select'))return
    const parent=active.closest('.folio-reading,nav')
    if(!parent)return
    const clip=parent.getBoundingClientRect(),box=active.getBoundingClientRect()
    if(box.height>0&&(box.top<clip.top||box.bottom>clip.bottom))active.scrollIntoView({block:'nearest'})
  })
  function render(){
    const frame=Number(view.querySelector<HTMLElement>('[data-frame]:not([hidden])')?.dataset.frame??0)
    const marked=view.querySelector<HTMLElement>('[data-previewed]')?.dataset.project
    const search=view.querySelector<HTMLInputElement>('[data-pr-tools] input')
    const previous:[string,string]|undefined=search?[search.value,view.querySelector<HTMLSelectElement>('[data-pr-tools] select')!.value]:undefined
    const stories=book(language)
    const story=stories.get(page)??(page.startsWith('projects/')?stories.get('projects')!:stories.get('about')!)
    const model=objectAt(story.id)
    const invitation=directions(model,spot)
    const route=story.id.split('/')[0]
    const label=indexLabel(language)
    const menu=nav(language).map(([id,name])=>
      `<a href="#${id}" ${id===route?'aria-current="page"':''}>${name}</a>`).join('')
    view.lang=language
    document.title=story.title==='Marvel Harisson'?story.title:story.title+' · Marvel Harisson'
    host.lang=language
    host.setAttribute('aria-label',story.title)
    view.classList.remove('folio-open')
    view.dataset.page=story.id
    view.innerHTML=`<div class="folio-view">
        <button type="button" class="folio-exit">${glyph('return')}${exitLabel(language)}</button>
        ${objectAction(story.id,invitation)}
      </div>
      <div class="folio-sheet">
      <header class="folio-spine">
        <button type="button" class="folio-toggle" aria-controls="folio-contents" aria-expanded="false">${label}${glyph("next")}</button>
        <nav id="folio-contents" aria-label="${label}">${menu}</nav>
        <a href="/folio/${language==='en'?'ja':'index'}.html#${story.id}" class="folio-language" lang="${language==='en'?'ja':'en'}">${languageLabel(language)}</a>
      </header>
      <main class="folio-reading" data-reading-scroll>
        <div class="folio-pages">${pageBody(story,language)}</div>
      </main></div>`
    prepareDrawing(view,frame,point)
    const toggle=view.querySelector<HTMLButtonElement>('.folio-toggle')!
    const reading=view.querySelector<HTMLElement>('[data-reading-scroll]')!
    const action=view.querySelector<HTMLButtonElement>('.folio-object')!
    const next=model==='next'?reading.querySelector<HTMLAnchorElement>('.folio-inline a:last-child'):null
    if(next)action.querySelector<HTMLElement>('[data-action-name]')!.textContent=next.textContent
    let turned=false
    action.onclick=async event=>{
      if(turned&&event.detail){turned=false;return}
      if(invitation){find(invitation.to);return}
      if(model==='projects'){
        const chosen=view.querySelector<HTMLAnchorElement>('[data-previewed]')??view.querySelector<HTMLAnchorElement>('[data-project]')
        chosen?.click()
      }else if(story.id==='contact'){
        const address=view.querySelector<HTMLAnchorElement>('[href^="mailto:"]')!
        const output=action.querySelector<HTMLElement>('[data-action-name]')!
        touch()
        try{
          await navigator.clipboard.writeText(address.textContent!)
          output.textContent=language==='ja'?'コピーしました':'Address copied'
        }catch{
          address.focus()
          const selection=window.getSelection()
          selection?.selectAllChildren(address)
          output.textContent=language==='ja'?'アドレスを選択しました':'Address selected'
        }
      }else if(model==='contributions'){
        const filter=reading.querySelector<HTMLSelectElement>('[data-pr-tools] select')!
        const row=touch(event)
        if(row)filter.value=filter.value===row?'':row
        else filter.selectedIndex=(filter.selectedIndex+1)%filter.length
        filter.dispatchEvent(new Event('change',{bubbles:true}))
        reading.scrollTop=0
      }else if(model==='chess')navigate('chess')
      else if(model==='lab')navigate('workbench')
      else if(next)next.click()
      else touch()
    }
    if(story.id==='awards'&&!invitation){
      const put=document.createElement('button')
      put.className='folio-put-back'
      put.type='button'
      put.hidden=true
      put.innerHTML=glyph('wider')+(language==='ja'?'棚に戻す':'Put back')
      action.after(put)
      for(const [i,label] of reading.querySelectorAll('.folio-medals dt').entries()){
        const link=document.createElement('button')
        link.type='button'
        link.disabled=!view.dataset.live
        link.dataset.prize=String(i)
        link.setAttribute('aria-pressed','false')
        link.textContent=label.textContent
        label.replaceChildren(link)
      }
    }
    observer.disconnect()
    observer.observe(reading)
    observer.observe(view.querySelector('nav')!)
    const column=reading.querySelector<HTMLElement>('.folio-detail > div')
    if(column&&!column.querySelector('.folio-study')){
      const author=document.createElement('a')
      author.href='#about'
      author.textContent='Marvel Harisson'
      const year=column.querySelector('time')
      const byline=document.createElement('div')
      byline.append(author)
      if(year)byline.append(' · ',year)
      else byline.style.marginBottom='.8em'
      column.prepend(byline)
    }
    // A dynamic article has at most one lead photograph. Start its decode with
    // the article, including after replacing the old text on a history change.
    const lead=reading.querySelector<HTMLImageElement>('[data-frame]:not([hidden]) img,.folio-photo img')
    if(lead)lead.loading='eager'
    // Optional live demonstrations are offered only in the interactive edition.
    const chess=story.id==='projects/marveious-style-engine'
    if(chess||story.id==='projects/robotics-soda-task'||story.id==='projects/robotic-palletizing'){
      const demo=document.createElement('p')
      const action=document.createElement(invitation?'button':'a')
      const jp=language==='ja'
      action.className='folio-try'
      if(action instanceof HTMLAnchorElement)action.href=chess?'#chess':'#workbench'
      else if(invitation){
        action.dataset.find=invitation.to
        action.onclick=()=>find(invitation.to)
      }
      if(!chess)demo.append(jp?'水車小屋のロボットアームで真鍮のホタルを3匹つかまえると、からくりのミソサザイが飛び立ちます。':'Use the arm at the mill to catch three brass fireflies and wake the clockwork wren. ')
      action.textContent=invitation?.title??(chess?(jp?'図書館でチェスを指す（英語）':'Play at the library table'):(jp?'アームを動かす（英語）':'Try the arm'))
      if(chess){
        reading.querySelector('.folio-photo+figcaption')?.append(jp?' 選択して画像を拡大できます。':' Select the image to enlarge it.')
        reading.querySelector('[data-play-note]')!.append(' ',action)
      }else{
        demo.append(action)
        // The village demo is a separate game, outside the warehouse study.
        reading.querySelector('.folio-detail > div')!.append(demo)
      }
    }
    if(page!==story.id){
      const missing=document.createElement('p')
      missing.setAttribute('role','status')
      missing.className='folio-missing'
      missing.textContent=language==='ja'?'お探しのプロジェクトは見つかりません。以下の一覧から選んでください。':'I couldn’t find that project. Here’s the full list.'
      reading.querySelector('h1')!.after(missing)
    }
    const expanded=(open:boolean,focus=false)=>{
      toggle.setAttribute('aria-expanded',String(open))
      view.classList.toggle('folio-open',open)
      reading.inert=open
      action.inert=open
      if(story.id==='contact')point()
      if(focus)toggle.focus({preventScroll:true})
    }
    toggle.onclick=()=>expanded(!reading.inert)
    view.querySelector<HTMLButtonElement>('.folio-exit')!.onclick=close
    view.querySelector<HTMLAnchorElement>('.folio-language')!.onclick=e=>{
      if(e.defaultPrevented||e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
      e.preventDefault()
      language=language==='en'?'ja':'en'
      try{localStorage.setItem(languageKey,language)}catch{/* In-memory preference still works. */}
      render()
    }
    view.onkeydown=e=>{
      if(reading.inert&&!e.isComposing&&e.keyCode!==229&&e.key==='Escape'){e.preventDefault();expanded(false,true)}
    }
    view.onclick=e=>{
      if(e.defaultPrevented||e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
      if(reading.inert&&!(e.target as Element).closest('.folio-spine,.folio-exit')){expanded(false,true);return}
      const a=(e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
      if(!a||a.target||a.hasAttribute('download'))return
      const id=a.hash.slice(1)
      a.focus({preventScroll:true})
      if(!stories.has(id))return
      e.preventDefault()
      if(id===page){
        expanded(false)
        reading.scrollTop=0
        view.querySelector('h1')?.focus({preventScroll:true})
      }else navigate(id)
    }
    // A keyboard or pointer selection prints its drawing on the bound page.
    if(story.id==='projects'){
      const links=Array.from(view.querySelectorAll<HTMLAnchorElement>('[data-project]'))
      const choose=(link:HTMLAnchorElement)=>{
        if(link.hasAttribute('data-previewed'))return
        view.querySelector('[data-previewed]')?.removeAttribute('data-previewed')
        link.dataset.previewed=''
        action.setAttribute('aria-description',link.querySelector('span')?.textContent??'')
        point()
      }
      for(const link of links){
        const picture=link.querySelector<HTMLImageElement>('img')
        if(picture)picture.onerror=()=>picture.remove()
        if(marked===link.dataset.project||(!marked&&!view.querySelector('[data-previewed]')))choose(link)
        link.onfocus=()=>choose(link)
        link.onpointerenter=e=>{if(e.pointerType==='mouse')choose(link)}
      }
      const leaf=(delta:number,focus=false)=>{
        const index=links.findIndex(a=>a.hasAttribute('data-previewed'))
        const link=links[index+delta]
        if(!link)return
        choose(link)
        if(focus)link.focus({preventScroll:true})
        link.scrollIntoView({block:'nearest',behavior:'instant'})
      }
      // Swiping across the physical book browses the plates. Tapping
      // without a drag still opens the selected project.
      let start:{x:number,y:number,id:number}|undefined
      action.onpointerdown=e=>{
        if(!e.isPrimary||e.button!==0)return
        start={x:e.clientX,y:e.clientY,id:e.pointerId}
        turned=false
        action.setPointerCapture(e.pointerId)
      }
      action.onpointercancel=()=>{start=undefined}
      action.onpointerup=e=>{
        if(start?.id!==e.pointerId)return
        const x=e.clientX-start.x,y=e.clientY-start.y
        start=undefined
        turned=Math.hypot(x,y)>12
        if(Math.abs(x)>34&&Math.abs(x)>1.23*Math.abs(y))leaf(x<0?1:-1)
      }
      const arrows=(e:KeyboardEvent)=>{
        if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||reading.inert)return
        if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
        e.preventDefault()
        leaf(e.key==='ArrowRight'?1:-1,e.target!==action)
      }
      action.onkeydown=arrows
      for(const link of links)link.onkeydown=arrows
    }
    prepareIndex(view,previous,point)
    point()
    window.clearTimeout(clock)
    if(story.id==='contact'){
      const tick=()=>{
        osaka(view)
        point()
        clock=window.setTimeout(tick,60010-Date.now()%60000)
      }
      tick()
    }
    firstFrame(view)
    view.querySelector('h1')?.focus({preventScroll:true})
  }

  host.prepend(view)
  render()
  return ()=>{
    window.clearTimeout(clock)
    observer.disconnect()
    window.removeEventListener('resize',resize)
    view.remove()
    host.removeAttribute('lang')
  }
}
