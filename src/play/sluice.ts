import * as T from 'three'
import { Brush, P } from '../world/mesh'
import { clamp, smooth } from '../geo'
import { find, focus, type PlayContext, type Session } from './context'
import { hands } from './hud'
import type { PlayViews } from './views'
import { millFlow, route, rotatePipe, turn } from './model'

const way = [3, 0, 1, 4, 7, 8, 5]
const sides = ['up', 'right', 'down', 'left']
const describe = (mask: number) => sides.filter((_, i) => mask & (1 << i)).join(' and ')
const cardinal = (mask: number) => (mask === 5 ? 0 : mask === 10 ? 1 : [3, 6, 12, 9].indexOf(mask))
const PI = Math.PI
const panels = new WeakMap<T.Object3D, Assembly>()
const sampleCount = 15
const reach = 0.1645

// Each recess is a swept U channel with two rolled edges. Its bearing and the
// direction of water travel are independent, even on straight-through tiles.
function cut(straight: boolean) {
  const brass = new Brush(),
    water = new Brush()
  const profile = [
    [-0.057, 0.119],
    [-0.057, 0.161],
    [-0.05, 0.178],
    [-0.042, 0.185],
    [-0.031, 0.181],
    [-0.029, 0.141],
    [0.029, 0.141],
    [0.031, 0.181],
    [0.042, 0.185],
    [0.05, 0.178],
    [0.057, 0.161],
    [0.057, 0.119],
  ]
  const paint = [
    '#774528',
    '#c47c38',
    '#f5c977',
    '#d99b49',
    '#a06536',
    '#422f27',
    '#865034',
    '#f6c978',
    '#d59245',
    '#994824',
    '#71442c',
  ]
  function pt(i: number, x: number, z: number) {
    const t = i / sampleCount,
      r = reach - x
    const angle = t * PI * 0.5
    return straight
      ? P(x, reach - t * reach * 2, z)
      : P(reach - r * Math.cos(angle), reach - r * Math.sin(angle), z)
  }
  for (let n = 0; n < sampleCount; n++) {
    for (let j = 0; j < profile.length - 1; j++) {
      const [x, z] = profile[j],
        [u, h] = profile[j + 1]
      brass.face(pt(n, x, z), pt(n + 1, x, z), pt(n + 1, u, h), pt(n, u, h), paint[j])
    }
    water.face(
      pt(n, -0.03, 0.174),
      pt(n + 1, -0.03, 0.174),
      pt(n + 1, 0.03, 0.174),
      pt(n, 0.03, 0.174),
      '#fdf9da',
      undefined,
      P(0, 0, 1),
      [n / sampleCount, 0, (n + 1) / sampleCount, 1],
    )
  }
  for (const sign of [-1, 1]) {
    for (const i of [1, sampleCount - 1]) {
      const p = pt(i, sign * 0.047, 0.16)
      const rotation: [number, number, number] = [0, 0, straight ? 0 : (i * PI * 0.5) / sampleCount]
      brass.box('#e0a550', p.x, p.y, p.z, 0.042, 0.022, 0.066, rotation)
      brass.pole('#80542e', p.x, p.y, 0.198, 0.009, 0.01, 6, [PI * 0.5, 0, 0])
    }
  }
  return { brass, water }
}

function veneer(i: number) {
  const b = new Brush()
  b.box('#29232b', 0, 0, 0.065, 0.32, 0.32, 0.049)
  b.box(i % 2 ? '#424449' : '#3a3c43', 0, 0, 0.094, 0.308, 0.309, 0.024)
  for (let j = 0; j < 4; j++) {
    const a = j * PI * 0.5
    const x = Math.sin(a) * 0.155,
      y = Math.cos(a) * 0.155
    b.box(j === 0 ? '#716554' : '#514749', x, y, 0.097, 0.298, 0.008, 0.012, [0, 0, -a])
    const u = Math.cos(a + PI * 0.25) * 0.177,
      v = Math.sin(a + PI * 0.25) * 0.177
    b.pole('#a57742', u, v, 0.108, 0.013, 0.01, 6, [PI * 0.5, 0, 0])
    b.box('#53381e', u, v, 0.114, 0.018, 0.004, 0.002, [0, 0, i * 1.2 + j * 0.7])
  }
  b.pole('#835b39', 0, 0, 0.11, 0.121, 0.012, 30, [PI * 0.5, 0, 0])
  b.pole('#30282d', 0, 0, 0.117, 0.114, 0.009, 30, [PI * 0.5, 0, 0])
  return b
}

function streamMaterial(time: T.IUniform<number>, backwards: boolean) {
  return new T.ShaderMaterial({
    uniforms: { time, sign: { value: backwards ? -1 : 1 } },
    vertexShader: `
    varying vec2 along;
    void main(){along=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
   `,
    fragmentShader: `
    varying vec2 along;
    uniform float time,sign;
    void main(){
      float s=sign*along.x,v=along.y;
      float gleam=sin(s*31.-time*12.+sin(v*10.)+sin(s*6.-time*2.));
      float crest=sin(s*14.-time*7.+v*3.)+gleam*.31;
      vec3 color=mix(vec3(.02,.22,.31),vec3(.09,.56,.68),max(0.,1.-(v*2.-1.)*(v*2.-1.)));
      color+=.08*gleam;
      color=mix(color,vec3(.85,1.,1.),smoothstep(1.06,1.29,crest));
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }
   `,
    side: T.DoubleSide,
  })
}

function rotor(i: number, parent: T.Object3D, ink: T.Material, water: T.Material) {
  const joint = new T.Group()
  joint.name = 'Valve ' + (i + 1)
  parent.add(joint)
  joint.position.set(((i % 3) - 1) * 0.329, (1 - Math.floor(i / 3)) * 0.329, 0)
  veneer(i).end(ink, joint, 'Recess', false)
  const wheel = new T.Group()
  joint.add(wheel)
  const parts = cut(i === 4)
  parts.brass.end(ink, wheel, 'Split pipe', false)
  const sheet = parts.water.end(water, wheel, 'Water in channel', false)!
  return { joint, wheel, sheet, angle: 0, lift: 0, delay: 0, wet: false, reverse: false }
}

class Assembly {
  readonly root = new T.Group()
  readonly tiles: ReturnType<typeof rotor>[]
  readonly collar = new T.Mesh(
    new T.TorusGeometry(0.145, 0.0088, 6, 36),
    new T.MeshBasicMaterial({ color: '#ffc061' }),
  )
  private saved?: number[]
  readonly clock = { value: 0 }
  readonly flows = [streamMaterial(this.clock, false), streamMaterial(this.clock, true)]
  focus = -1
  hint = -1
  hover = -1
  moving = false
  constructor(
    host: PlayViews,
    readonly room: T.Object3D,
  ) {
    this.root.name = 'Irrigation controls'
    this.root.position.set(-1.92, 1.294, -4.473)
    this.root.rotation.x = -0.187
    room.add(this.root)
    const proto = room.getObjectByName('PipeBoard')
    if (proto) proto.visible = false
    const ink = host.art.ink('HOUSE INSIDE')
    this.tiles = route.map((_, i) => rotor(i, this.root, ink, this.flows[0]))
    this.collar.name = 'Hint'
    this.collar.visible = false
    this.root.add(this.collar)
  }
  apply(pipes: number[]) {
    if (this.saved === pipes || this.moving) return
    this.saved = pipes
    this.show(pipes, -1)
    this.animate(0, true)
  }
  idle(dt: number, still: boolean) {
    if (!this.moving && this.room.visible && !still) this.clock.value += dt
  }
  show(pipes: number[], animate: number) {
    const { wet } = millFlow(pipes)
    let delay = 0
    for (const t of this.tiles) if (animate === -1) t.wet = false
    this.tiles.forEach((t, i) => {
      if (animate === -1) {
        t.angle = cardinal(pipes[i])
        t.wheel.rotation.z = -t.angle * PI * 0.5
      } else if (animate === i) t.angle++
      const inlet = wet.get(i)
      t.reverse = !!inlet && inlet !== 1 << (t.angle % 4)
      t.sheet.material = this.flows[t.reverse ? 1 : 0]
      if (!inlet) {
        t.wet = false
        t.sheet.visible = false
      }
    })
    for (const i of wet.keys()) {
      const t = this.tiles[i]
      if (!t.wet) {
        t.wet = true
        t.delay = animate === -1 ? 0.2 : -delay
        delay += 0.1
      }
    }
  }
  animate(dt: number, reduced: boolean) {
    if (!reduced) this.clock.value += dt
    this.collar.visible = this.hint >= 0
    if (this.hint >= 0) {
      this.collar.position.copy(this.tiles[this.hint].joint.position)
      this.collar.position.z += 0.146
    }
    for (const [i, t] of this.tiles.entries()) {
      const target = -t.angle * PI * 0.5
      const delta = target - t.wheel.rotation.z
      const step = dt * 9.4
      t.wheel.rotation.z = reduced ? target : t.wheel.rotation.z + clamp(delta, -step, step)
      const lift =
        this.hint === i
          ? 0.041 + 0.014 * Math.sin(this.clock.value * 5)
          : this.focus === i || this.hover === i
            ? 0.017
            : 0
      t.lift = reduced ? lift : t.lift + (lift - t.lift) * (1 - Math.exp(-18 * dt))
      t.joint.position.z = t.lift
      t.wheel.position.z = reduced ? 0 : Math.abs(Math.sin(t.wheel.rotation.z * 2)) * 0.018
      if (t.wet) {
        t.delay += dt
        const count = reduced ? sampleCount : Math.ceil(sampleCount * smooth(0, 0.16, t.delay))
        t.sheet.visible = count > 0
        t.sheet.geometry.setDrawRange((t.reverse ? sampleCount - count : 0) * 6, count * 6)
      }
    }
  }
}

export function installedBoard(host: PlayViews, room: T.Object3D) {
  const board = panels.get(room) ?? new Assembly(host, room)
  panels.set(room, board)
  return board
}

function shuffle() {
  return route.map((m, i) => {
    let mask: number = m
    for (let k = i === 3 ? 2 : Math.floor(Math.random() * 4); k > 0; k--) mask = rotatePipe(mask)
    return mask
  })
}

export function sluice(ctx: PlayContext, host: PlayViews): Session {
  const view = host.open(ctx)
  const { line, actions, top } = hands(ctx, 'Watermill')
  const { records, stage } = ctx
  stage.dataset.mechanism = 'mill'
  const room = host.scene.getObjectByName('mill · inside')
  if (!room) {
    line.textContent = 'The pipes are inside the workshop.'
    focus(find(top, '[data-exit]'))
    return {}
  }
  const board = installedBoard(host, room)
  board.moving = true
  let pipes = records.state.pipes
  let practice = false
  let solved = false
  const tiles = board.tiles.map((t, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.tile = String(i)
    b.onmouseenter = () => (board.hover = i)
    b.onmouseleave = () => (board.hover = -1)
    b.onfocus = () => (board.focus = i)
    b.onblur = () => (board.focus = -1)
    stage.insertBefore(b, actions.parentNode)
    view.contact(b, (p) => t.joint.localToWorld(p.set(0, 0, 0.147)), 0.157)
    return b
  })
  actions.innerHTML = `<button type="button" data-hint>Hint</button>
 <button type="button" data-next-stop>Find the garden</button>
 <button type="button" data-replay>Try again</button>`
  const hint = find(actions, '[data-hint]'),
    next = find(actions, '[data-next-stop]'),
    replay = find(actions, '[data-replay]')
  function sync(turned = -1) {
    const { wet, done } = millFlow(pipes)
    board.hint = -1
    board.show(pipes, turned)
    board.animate(0, ctx.reduced())
    solved = done
    hint.hidden = done
    next.hidden = replay.hidden = !done
    line.textContent = done
      ? 'The mill is watering the garden.'
      : turned < 0
        ? practice
          ? 'Try a new route. The mill will keep running.'
          : 'Turn the pipes to carry water from left to right.'
        : !wet.size
          ? 'Open the pipe on the left.'
          : 'Follow the water to the right.'
    for (const [i, b] of tiles.entries()) {
      b.disabled = done
      b.setAttribute(
        'aria-label',
        'Pipe ' +
          (i + 1) +
          ', row ' +
          (1 + Math.floor(i / 3)) +
          ', column ' +
          (1 + (i % 3)) +
          '. ' +
          describe(pipes[i]) +
          (wet.has(i) ? '. Flowing.' : '. Dry.'),
      )
    }
  }
  for (const [i, tile] of tiles.entries()) {
    tile.onclick = () => {
      if (ctx.paused() || solved) return
      pipes = practice ? turn(pipes, i) : records.record({ type: 'turn', index: i }).pipes
      sync(i)
      if (solved) {
        board.hover = -1
        ctx.sound('success')
        focus(next)
      } else ctx.sound('turn', i % 5)
    }
    tile.onkeydown = (e) => {
      if (ctx.paused() || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.repeat && (e.key === 'Enter' || e.code === 'Space')) {
        e.preventDefault()
        return
      }
      const by = ({ ArrowUp: -3, ArrowDown: 3, ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[
        e.key
      ]
      if (!by) return
      e.preventDefault()
      const n = i + by
      if (n < 0 || n > 8 || (Math.abs(by) === 1 && Math.floor(n / 3) !== Math.floor(i / 3))) return
      focus(tiles[n])
    }
  }
  hint.onclick = () => {
    if (ctx.paused() || solved) return
    const i = way.find((j) => pipes[j] !== route[j])
    if (i === undefined) return
    board.hint = i
    focus(tiles[i])
    const where = ['top-left', 'top middle', 'top-right', 'middle-left', 'center', 'middle-right', 'bottom-left', 'bottom middle', 'bottom-right']
    line.textContent = 'Turn the ' + where[i] + ' pipe to connect ' + describe(route[i]) + '.'
    ctx.sound('bell', 2)
  }
  replay.onclick = () => {
    if (ctx.paused() || !solved) return
    practice = true
    pipes = shuffle()
    sync()
    focus(tiles[3])
    ctx.sound('turn')
  }
  next.onclick = () => {
    if (!ctx.paused()) ctx.go('library')
  }
  view.tick = (dt) => board.animate(dt, ctx.reduced())
  view.onExit(() => {
    board.moving = false
    board.hint = board.focus = board.hover = -1
    board.show(records.state.pipes, -1)
    board.animate(0, true)
  })
  sync()
  focus(solved ? next : tiles[3])
  return {}
}
