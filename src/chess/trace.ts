import * as T from 'three'
import type { Move, Square } from 'chess.js'
import { position } from './layout'

// A line of thought belongs to the physical set. Reuse the carved pieces
// without cloning their buffers. Keep the origin and captured men in place.
export function prediction(base: T.Group, men: Map<string, T.InstancedMesh>, move: Move) {
  const trace = new T.Group()
  trace.name = 'Marvelous considers ' + move.lan
  const glass = new T.ShaderMaterial({
    transparent: true,
    vertexShader: `
    varying vec3 N,point;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      N=normalMatrix*normal;
      point=p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `
    varying vec3 N,point;
    void main(){
      vec3 n=normalize(N),eye=normalize(-point);
      float side=1.-max(0.,dot(n,eye));
      float sky=max(0.,dot(n,normalize(vec3(-.35,.74,.54))));
      vec3 tint=mix(vec3(.013,.19,.28),vec3(.26,.96,1.),sky);
      tint+=smoothstep(.30,.95,side)*vec3(.51,.92,1.);
      gl_FragColor=vec4(tint,.57+side*.38);
      #include <colorspace_fragment>
    }`,
  })
  const chalk = new T.MeshBasicMaterial({
    color: '#a7fbff',
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  })
  const tip = new T.MeshBasicMaterial({
    color: '#fffcd7',
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  })
  const bead = new T.OctahedronGeometry(0.006)
  const dots = new T.InstancedMesh(bead, chalk, 32)
  dots.count = 0
  const ring = new T.RingGeometry(0.044, 0.049, 28).rotateX(-Math.PI / 2)
  const mark = (from: Square, to: Square, code: string) => {
    const outline = new T.Mesh(ring, tip)
    outline.position.copy(position(from))
    outline.position.y = 0.006
    trace.add(outline)
    const a = position(from),
      b = position(to)
    const count = Math.max(4, Math.min(32 - dots.count, Math.round(a.distanceTo(b) / 0.032)))
    for (let i = 1; i < count && dots.count < 32; i++) {
      const u = i / count,
        p = a.clone().lerp(b, u)
      p.y += 0.035 + Math.sin(Math.PI * u) * (0.039 + Math.min(0.092, a.distanceTo(b) * 0.175))
      dots.setMatrixAt(dots.count++, new T.Matrix4().makeTranslation(p))
    }
    const glimpse = new T.Mesh(men.get(code)!.geometry, glass)
    glimpse.position.copy(b)
    glimpse.position.y = move.captured ? 0.086 : 0.01
    if (code.endsWith('n')) glimpse.rotation.y = move.color === 'w' ? 0.45 : Math.PI + 0.45
    trace.add(glimpse)
  }
  mark(move.from, move.to, move.color + (move.promotion ?? move.piece))
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    const right = move.isKingsideCastle()
    const rank = move.from[1]
    mark(
      ((right ? 'h' : 'a') + rank) as Square,
      ((right ? 'f' : 'd') + rank) as Square,
      move.color + 'r',
    )
  }
  trace.add(dots)
  base.add(trace)
  return () => {
    trace.removeFromParent()
    dots.dispose()
    bead.dispose()
    ring.dispose()
    glass.dispose()
    chalk.dispose()
    tip.dispose()
  }
}
