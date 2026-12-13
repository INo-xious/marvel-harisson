import * as T from 'three'
import { arrange, position, type Piece, tableAngle } from './layout'
import { SQUARES, type Move, type Square } from 'chess.js'
import type { Painter } from '../world/shade'
import { carving, edge, inlaidBoard, pitch, tableHeight } from './art'
import type { Match } from './game'
import { prediction } from './trace'

export type Room = {
  scene: T.Scene
  camera: T.PerspectiveCamera
  board: T.Object3D
  art: Painter
}
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const fromPoint = (p: T.Vector3): Square | undefined => {
  if (Math.abs(p.x) >= edge || Math.abs(p.z) >= edge) return
  return SQUARES[8 * Math.floor((p.z + edge) / pitch) + Math.floor((p.x + edge) / pitch)]
}
const ease = (t: number) => t * t * (3 - 2 * t)

// Keep the window, the overhead reading lamp and the polished edges legible
// below the room shader's shadow-map texel size. Pigment and time are shared.
function carvedWood(art: Painter) {
  return new T.ShaderMaterial({
    uniforms: art.uniforms,
    side: T.DoubleSide,
    vertexShader: `
      attribute vec3 color;
      varying vec3 paint, n, wood, eye;
      void main(){
        vec4 local=instanceMatrix*vec4(position,1.);
        paint=color;
        n=mat3(instanceMatrix)*normal;
        wood=position;
        eye=(cameraPosition-(modelMatrix*local).xyz)*mat3(modelMatrix);
        gl_Position=projectionMatrix*modelViewMatrix*local;
      }`,
    fragmentShader: `
      uniform sampler2D paper;
      uniform float night;
      varying vec3 paint, n, wood, eye;
      void main(){
        vec3 N=normalize(n), V=normalize(eye);
        if(dot(N,V)<0.)N=-N;
        vec3 key=normalize(vec3(-.95,.77,-.37));
        float light=max(0.,dot(N,key));
        float sky=max(0.,N.y);
        float lamp=max(0.,dot(N,normalize(vec3(.31,.82,.14))));
        float highlight=pow(max(0.,dot(N,normalize(key+V))),19.);
        float facing=max(0.,dot(N,V));
        vec3 window=mix(vec3(1.18,1.03,.89),vec3(.64,.72,.91),night);
        vec2 cuts=vec2(wood.x+wood.z*.67,wood.y);
        float grain=texture2D(paper,cuts*vec2(8.,1.52)).r-.5;
        float dark=1.-smoothstep(.03,.45,paint.r);
        vec3 illumination=vec3(.31,.23,.20)+vec3(.35,.28,.22)*lamp+
          light*window*.93+sky*.29*window;
        vec3 color=paint*illumination*(1.+grain*.19);
        color+=window*(.058+dark*.052)*highlight;
        color+=window*dark*.037*smoothstep(.47,1.,light);
        color*=.34+.66*smoothstep(.025,.39,facing);
        color*=1.-.21*smoothstep(.29,.78,paint.r);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
}

function shade() {
  return new T.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 st;
      varying float power;
      void main(){
        st=uv*2.-1.;
        power=instanceMatrix[1][1];
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      varying float power;
      void main(){
        float l=length(st);
        float contact=power*(1.-smoothstep(.42,1.,l));
        gl_FragColor=vec4(.023,.011,.007,contact);
        #include <colorspace_fragment>
      }`,
  })
}

// Every movable part shares the library's painter, day cycle and post pass.
// Twelve batches cover both armies, including promotions and captured pieces.
export function setTable(
  room: Room,
  match: Match,
  grid: HTMLElement,
  still: boolean,
  settle: (move: Move) => void,
) {
  const { scene, board, camera, art } = room
  const base = new T.Group()
  base.name = 'Playable chess set'
  const fullView = camera.zoom
  let studying = false
  function frameStudy() {
    const w = innerWidth,
      h = innerHeight,
      ratio = w / h
    // Reserve margins for score and playback without moving the pieces
    // off the table, cutting off their crowns, or losing a tappable rank.
    const margin = w >= 610 && ratio >= 0.8 ? 142 : 294
    const compact = (h - margin) / (0.95 * Math.min(w, h))
    const side =
      (w - 2 * (Math.min(218, Math.max(114, w * 0.163)) + Math.max(21, w * 0.039))) / (h * 0.98)
    const target = studying ? T.MathUtils.clamp(ratio <= 1.3 ? compact : side, 0.65, 1) : 1
    if (camera.zoom !== fullView * target) {
      camera.zoom = fullView * target
      camera.updateProjectionMatrix()
    }
  }
  const resetZoom = () => {
    if (camera.zoom === fullView) return
    camera.zoom = fullView
    camera.updateProjectionMatrix()
  }
  // Let the camera owner recompute its unscaled projection first.
  window.addEventListener('resize', resetZoom, true)
  window.addEventListener('resize', frameStudy)
  let waiting = false
  base.userData.idle = false
  base.position.copy(board.position)
  base.position.y += tableHeight
  const face = () => tableAngle + (match.flipped ? Math.PI : 0)
  base.rotation.y = face()
  const ink = art.ink('HOUSE INSIDE')
  const frame = new T.Mesh(inlaidBoard(), ink)
  base.add(frame)

  function batch(geometry: T.BufferGeometry, paint: T.Material, count: number) {
    const group = new T.InstancedMesh(geometry, paint, count)
    group.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.count = 0
    group.frustumCulled = false
    group.boundingSphere = new T.Sphere(V(), 1.08)
    base.add(group)
    return group
  }
  const figurePaint = carvedWood(art)
  const men = new Map<string, T.InstancedMesh>()
  for (const color of ['w', 'b'] as const) {
    for (const type of ['k', 'q', 'b', 'n', 'r', 'p'] as const) {
      const inst = batch(carving(color, type), figurePaint, 10)
      inst.name = color + type
      men.set(color + type, inst)
    }
  }
  const shadow = shade()
  const contact = batch(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadow, 64)
  const signal = new T.MeshBasicMaterial()
  const strip = batch(new T.BoxGeometry(), signal, 56)
  const halo = batch(new T.RingGeometry(0.83, 1, 24).rotateX(-Math.PI / 2), signal, 64)
  const dot = batch(new T.CircleGeometry(1, 16).rotateX(-Math.PI / 2), signal, 32)
  const model = new T.Object3D()
  const matrixOf = (p: T.Vector3, yaw = 0, x = 1, y = 1, z = 1) => {
    model.position.copy(p)
    model.rotation.set(0, yaw, 0)
    model.scale.set(x, y, z)
    model.updateMatrix()
    return model.matrix
  }
  const fill = (target: T.InstancedMesh, mat: T.Matrix4, tint?: string) => {
    if (tint) target.setColorAt(target.count, new T.Color(tint))
    target.setMatrixAt(target.count++, mat)
  }
  const refresh = (target: T.InstancedMesh) => {
    target.instanceMatrix.needsUpdate = true
    if (target.instanceColor) target.instanceColor.needsUpdate = true
  }
  const line = (spot: Square, color: string, width: number, height: number) => {
    const p = position(spot),
      r = 0.054
    for (const side of [1, -1]) {
      fill(strip, matrixOf(V(p.x, height, p.z + r * side), 0, r * 2 + width, 0.001, width), color)
      fill(strip, matrixOf(V(p.x + r * side, height, p.z), 0, width, 0.001, r * 2 + width), color)
    }
  }
  let selected: Square | undefined
  let legal = new Set<Square>()
  let drag: { spot: Square; p: T.Vector3 } | undefined
  let menOnBoard: Piece[] = []
  let landing: Move | undefined
  let fly = 0,
    turnStart = 0,
    yaw = base.rotation.y,
    targetYaw = base.rotation.y
  const start = board.visible
  const anchor = board.parent ?? scene
  anchor.add(base)
  board.visible = false
  const ray = new T.Raycaster()
  const localRay = new T.Ray()
  const deck = new T.Plane(V(0, 1, 0), -0.002)
  const inverse = new T.Matrix4()
  const point = V()
  const pointer = new T.Vector2()

  function pointOnBoard(x: number, y: number) {
    pointer.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2)
    ray.setFromCamera(pointer, camera)
    base.updateWorldMatrix(true, false)
    localRay.copy(ray.ray).applyMatrix4(inverse.copy(base.matrixWorld).invert())
    return localRay.intersectPlane(deck, point)
  }
  function pick(x: number, y: number, dropping = false) {
    const ground = pointOnBoard(x, y)
    if (!ground) return
    const spot = fromPoint(ground)
    if (dropping || (spot && legal.has(spot))) return spot
    if (spot && position(spot).distanceTo(ground) < pitch * 0.24) return spot
    const hit = ray.intersectObjects([...men.values()], false)[0]
    if (hit && hit.instanceId !== undefined) {
      const slot = hit.object.userData.spots[hit.instanceId] as Square | undefined
      if (slot !== undefined) return slot
    }
    return spot
  }
  function grab(spot?: Square, x?: number, y?: number) {
    drag = undefined
    if (spot && x !== undefined && y !== undefined) {
      const p = pointOnBoard(x, y)
      if (p) {
        const reach = 0.503
        drag = {
          spot,
          p: V(T.MathUtils.clamp(p.x, -reach, reach), 0.071, T.MathUtils.clamp(p.z, -reach, reach)),
        }
      }
    }
    updatePieces(performance.now())
  }

  const current = V(),
    below = V()
  function updatePieces(time: number) {
    const progress = fly ? T.MathUtils.clamp((time - fly) / 325, 0, 1) : 1
    if (progress >= 1) {
      fly = 0
      if (landing) settle(landing)
      landing = undefined
    }
    contact.count = 0
    for (const inst of men.values()) {
      inst.count = 0
      inst.userData.spots = []
    }
    for (const piece of menOnBoard) {
      const { color, type, spot, pos, from, arc } = piece
      current.copy(pos)
      if (spot && drag?.spot === spot) current.copy(drag.p)
      else if (fly && from) {
        current.lerpVectors(from, pos, ease(progress))
        current.y += Math.sin(Math.PI * progress) * (arc ?? 0.042)
      } else if (spot && selected === spot && !still) current.y += 0.016
      const inst = men.get(color + type)!
      const heading = type === 'n' ? (color === 'w' ? 0.45 : Math.PI + 0.45) : 0
      inst.userData.spots[inst.count] = spot
      fill(inst, matrixOf(current, heading))
      const surface = Math.max(Math.abs(current.x), Math.abs(current.z)) < 0.526 ? 0.0023 : -0.068
      const h = Math.max(0, current.y - surface)
      const width = (type === 'p' ? 0.115 : 0.137) + h * 0.23
      below.set(current.x + 0.008 + h * 0.22, surface, current.z + 0.006)
      fill(contact, matrixOf(below, 0.18, width, 0.63 / (1 + 11 * h), width * 0.95))
      const cast = type === 'p' ? 0.031 : 0.052
      below.x += cast
      below.z += cast * 0.41
      fill(contact, matrixOf(below, -0.38, width + 2 * cast, 0.24 / (1 + 6 * h), width * 0.86))
    }
    for (const inst of men.values()) refresh(inst)
    refresh(contact)
  }

  let untrace: (() => void) | undefined
  function consider(move?: Move) {
    untrace?.()
    untrace = move ? prediction(base, men, move) : undefined
  }
  function sync(chosen: Square | undefined, options: Move[], moved?: Move, dropped = false) {
    consider()
    const now = performance.now()
    if (targetYaw !== face()) {
      yaw = base.rotation.y
      targetYaw = face()
      turnStart = still ? 0 : now
      if (still) base.rotation.y = targetYaw
    }
    selected = chosen
    legal = new Set(options.map((m) => m.to))
    strip.count = halo.count = dot.count = 0
    const last = match.history.at(-1)
    if (last) {
      line(last.from, '#d0953a', 0.005, 0.0033)
      line(last.to, '#ffc35d', 0.005, 0.0033)
    }
    if (match.game.isCheck()) {
      const king = match.game.findPiece({ type: 'k', color: match.game.turn() })[0]
      line(king, '#de412e', 0.011, 0.0045)
    }
    if (selected) line(selected, '#ffe369', 0.009, 0.0055)
    for (const spot of legal) {
      const p = position(spot)
      if (match.game.get(spot)) {
        p.y = 0.004
        fill(halo, matrixOf(p, 0, 0.055, 1, 0.055), '#fff1a1')
      } else {
        p.y = 0.0035
        fill(dot, matrixOf(p, 0, 0.018, 1, 0.018), '#21312c')
        p.y = 0.004
        fill(dot, matrixOf(p, 0, 0.012, 1, 0.012), '#ffdc6c')
      }
    }
    refresh(strip)
    refresh(halo)
    refresh(dot)
    if (moved) fly = still ? 0 : now
    else fly = 0
    menOnBoard = arrange(match, moved, dropped)
    landing = moved
    updatePieces(now)
    align()
  }

  // One projected DOM grid supplies focus navigation, switch access and hit
  // areas. Its corners are derived from the very camera that draws the men.
  const lastMatrix = new T.Matrix4(),
    projection = new T.Matrix4(),
    boardToScreen = new T.Matrix4()
  const plane = new T.Matrix4()
  function align() {
    base.updateWorldMatrix(true, true)
    const side = match.flipped ? -1 : 1
    const s = (side * pitch) / 100
    plane.set(s, 0, 0, -side * edge, 0, 0, 1, 0.002, 0, s, 0, -side * edge, 0, 0, 0, 1)
    const w = innerWidth * 0.5,
      h = innerHeight * 0.5
    boardToScreen.set(w, 0, 0, w, 0, -h, 0, h, 0, 0, 0.0001, 0, 0, 0, 0, 1)
    projection
      .multiplyMatrices(boardToScreen, camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse)
      .multiply(base.matrixWorld)
      .multiply(plane)
    if (projection.equals(lastMatrix)) return
    grid.style.transform = 'matrix3d(' + projection.elements.join(',') + ')'
    lastMatrix.copy(projection)
  }
  let frameId = 0
  function tick(now: number) {
    if (turnStart) {
      const progress = T.MathUtils.clamp((now - turnStart) / 490, 0, 1)
      base.rotation.y = T.MathUtils.lerp(yaw, targetYaw, ease(progress))
      if (progress === 1) turnStart = 0
    }
    if (fly) updatePieces(now)
    base.userData.idle = waiting && !still && !turnStart && !fly && !selected && !drag
    align()
    frameId = requestAnimationFrame(tick)
  }
  frameId = requestAnimationFrame(tick)
  function removePieces() {
    base.removeFromParent()
    board.visible = start
    for (const obj of base.children) {
      if (obj instanceof T.InstancedMesh) obj.dispose()
      if (obj instanceof T.Mesh) obj.geometry.dispose()
    }
    figurePaint.dispose()
    signal.dispose()
    shadow.dispose()
  }
  function dispose(departing?: (release: () => void) => void) {
    cancelAnimationFrame(frameId)
    window.removeEventListener('resize', frameStudy)
    window.removeEventListener('resize', resetZoom, true)
    studying = false
    frameStudy()
    base.userData.idle = false
    consider()
    if (!departing) return removePieces()
    // The camera is still over this set for part of the return. Settle
    // a lifted piece, remove all signals and keep just the carvings.
    drag = undefined
    landing = undefined
    sync(undefined, [])
    strip.count = halo.count = dot.count = 0
    base.rotation.y = face()
    departing(removePieces)
  }
  return {
    sync,
    grab,
    pick,
    dispose,
    consider,
    use: (board: Match, study = false) => {
      match = board
      studying = study
      frameStudy()
    },
    waiting: (idle: boolean) => {
      waiting = idle
    },
  }
}
