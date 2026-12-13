import * as T from 'three'
import {edition} from './book-plates'
import {illustration} from './book-objects'
import { arm } from './paper-arm'
import { P } from './mesh'
import { clamp, smooth } from '../geo'

// Reprint the two faces and the base of the arm in the same language as
// the current article. Texture space stays on the paper as the page turns.
function printing(c: HTMLCanvasElement, jp: boolean) {
  const w = 480,
    h = 644
  c.width = w * 3
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.scale(w / 360, h / 483)
  const navy = '#182e37',
    red = '#a03d1c',
    green = '#185f5a'
  function draw(path: string, color: string, weight?: number) {
    const p = new Path2D(path)
    if (weight) {
      ctx.strokeStyle = color
      ctx.lineWidth = weight
      ctx.stroke(p)
    } else {
      ctx.fillStyle = color
      ctx.fill(p)
    }
  }
  function text(label: string, x: number, y: number, size: number, colour = navy) {
    ctx.textAlign = 'center'
    ctx.fillStyle = colour
    ctx.font = '500 ' + size + 'px Alegreya, "Hiragino Mincho ProN", "Yu Mincho", serif'
    ctx.fillText(label, x, y)
  }
  function ring(x: number, y: number, r: number, color = navy, width = 2) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  function paper() {
    ctx.fillStyle = '#fff1d8'
    ctx.fillRect(0, 0, 360, 483)
  }
  paper()
  text(jp ? 'ノイバラ' : 'Wild rose', 180, 73, 42)
  draw('M133 318Q168 239 229 146M186 220L162 194', '#235535', 4)
  draw('M178 247Q132 260 108 203Q158 203 178 247M200 206Q265 210 288 151Q248 149 200 206', green)
  draw('M178 247L117 209M200 206Q248 198 284 155', '#4e9169', 2)
  ctx.save()
  ctx.translate(228, 148)
  for (let n = 0; n < 5; n++) {
    ctx.rotate(1.257)
    draw('M0 6C-42-14-26-53-7-48L0-44Q28-55 23-21L0 6', n % 2 ? red : '#c34d34')
    draw('M0 0L-4-39 9-25Z', '#df7357')
  }
  ring(0, 0, 6, '#edaa37', 12)
  ctx.restore()
  draw('M50 352H310 M50 363H310', red, 2)
  text(jp ? '村の図書館' : 'Garden Library', 180, 409, 28, green)

  ctx.translate(360, 0)
  paper()
  text(jp ? 'プロジェクト' : 'Projects', 180, 93, jp ? 43 : 61)
  draw('M47 119H313 M47 125H313', red, 1.6)
  // Two views of the four-pointed star held by the paper jaws.
  ctx.save()
  ctx.translate(180, 246)
  ctx.setLineDash([5, 4])
  ring(0, 0, 83, green, 1.6)
  draw('M0-99V102 M-112 0H112', red, 1.5)
  ctx.setLineDash([])
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2)
    draw('M0-84L20-20 0 0Z', red)
    draw('M0 0L-20-20 0-84M0 0L20-20', red, 3)
  }
  ring(0, 0, 12, navy, 6)
  ctx.restore()
  text('Marvel Harisson', 180, 405, 32, navy)
  draw('M123 428H237', red, 3)

  ctx.translate(360, 0)
  paper()
  for (let i = 0; i < 12; i++) {
    draw('M' + (54 + i * 23) + ' 47v280', '#448f8c62', 1.23)
    draw('M44 ' + (59 + i * 23) + 'h275', '#448f8c62', 1.23)
  }
  draw('M44 115V47H111 M247 47H319V115 M44 273V327H93 M273 327H319V273', green, 2.6)
  draw('M243 270Q128 240 87 172', green, 2)
  ring(242, 270, 47, green, 2)
  ring(242, 270, 42, green, 1.4)
  text(jp ? '真鍮の星' : 'Brass star', 180, 411, 36, red)
  draw('M103 427H258', red, 1.5)
}

// Lend the print and the little objects on its right-hand page to the
// next chapter. They stay in the renderer only until the sheet turns.
export type Spread = {
  back: boolean
  texture: T.CanvasTexture
  figures: T.Group
  release: () => void
}

function tuck(figures: T.Group, open: number) {
  // Fold the stand flat against the paper, then slide it into the binding.
  const width = smooth(0, 0.66, open)
  figures.visible = width > 0.002
  figures.scale.set(width, Math.max(0.001, smooth(0.21, 1, open)), 0.34 + 0.66 * width)
  figures.position.y = 0.097 * (1 - figures.scale.y)
}

export function atlas(
  book: T.Mesh, paper: T.Mesh, ink: T.ShaderMaterial, view: HTMLElement,
  refresh: () => void, miniatures = false, previous?: Spread,
) {
  const sheet = document.createElement('canvas')
  let japanese = view.lang === 'ja'
  printing(sheet, japanese)
  const atlas = new T.CanvasTexture(sheet)
  atlas.colorSpace = T.SRGBColorSpace
  atlas.anisotropy = 4
  const shade = Array.from({ length: 5 }, () => P())
  const turn = new T.Vector2()
  const oldInk = { value: previous?.texture ?? atlas }
  const printed = new T.ShaderMaterial({
    name: 'Both sides of a page',
    side: T.DoubleSide,
    defines: { ...ink.defines, BOOK: 1 },
    uniforms: {
      ...ink.uniforms, pageInk: { value: atlas }, pins: { value: shade },
      oldInk, leafTurn: { value: turn },
    },
    vertexShader: ink.vertexShader,
    fragmentShader: ink.fragmentShader
  })
  const root = new T.Group()
  root.name = 'The brass star on paper'
  root.rotation.x = 0.396
  root.scale.setScalar(1.094 / book.scale.x)
  book.add(root)
  const page = new T.Group()
  page.rotation.z = 0.112
  root.add(page)
  const plane = new T.PlaneGeometry(0.358, 0.481)
  const t = plane.getAttribute('uv')
  for (let i = 0; i < t.count; i++) t.setX(i, t.getX(i) + 2)
  const pad = new T.Mesh(plane, printed)
  pad.name = 'Drafting paper'
  pad.rotation.x = -Math.PI / 2
  pad.position.set(0.182, 0.097, 0)
  page.add(pad)
  const figures = new T.Group()
  page.add(figures)
  const print = edition(atlas, figures, ink, view, refresh)
  const model = miniatures && !print.counts ? illustration(figures, ink, shade, view, atlas) : undefined
  const move = print.counts || model ? undefined : arm(figures, ink, shade)
  if(!move)for(const p of shade)p.set(-900,-900,0)
  paper.material = printed

  // The uncovered left page is only needed while a sheet is in flight.
  // Match the two slopes and the spine height used by Leaf.at.
  let under: T.Mesh | undefined
  if (previous) {
    const left = plane.clone()
    const uv = left.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + 1)
    left.rotateX(-Math.PI / 2)
    left.translate(-0.1795, 0, 0)
    left.rotateZ(-0.108)
    under = new T.Mesh(left, printed)
    under.name = 'Page under the fold'
    under.position.y = 0.109
    root.add(under)
    page.add(previous.figures)
  }
  function settle() {
    if (!previous) return
    turn.set(0, 0)
    oldInk.value = atlas
    under?.removeFromParent()
    under?.geometry.dispose()
    under = undefined
    previous.release()
    previous = undefined
    tuck(figures, 1)
  }
  let lent = false
  function release() {
    print.dispose()
    figures.removeFromParent()
    figures.traverse((g) => {
      if (g instanceof T.Mesh) g.geometry.dispose()
    })
    atlas.dispose()
  }
  return {
    lift(back: boolean): Spread {
      lent = true
      figures.removeFromParent()
      return { back, figures, texture: atlas, release }
    },
    move(f: number, dt: number, still: boolean) {
      let bend = f
      if (previous && (f >= 0.75 || still)) {
        settle()
        bend = 1
      } else if (previous) {
        const back = previous.back
        const p = clamp((f - 0.052) / 0.697)
        const fold = back ? 1 - p : p
        bend = 0.066 + fold * 0.685
        turn.set(back ? -1 : 1, fold)
        tuck(previous.figures, 1 - smooth(back ? 0.18 : 0, back ? 0.46 : 0.167, f))
        tuck(figures, smooth(back ? 0.63 : 0.285, back ? 0.75 : 0.555, f))
      }
      move?.(f)
      model?.step(f, dt, still)
      print.counts?.step(f, dt, still)
      return bend
    },
    inscribe() {
      const jp = view.lang === 'ja'
      if (japanese !== jp) {
        japanese = jp
        printing(sheet, jp)
        atlas.needsUpdate = true
        refresh()
      }
      print.inscribe()
      model?.renew()
    },
    pick:print.counts?.pick,
    get moving(){return model?.moving||print.counts?.moving},
    dispose() {
      settle()
      if (!lent) release()
      root.removeFromParent()
      plane.dispose()
      printed.dispose()
    }
  }
}
