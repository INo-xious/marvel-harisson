import type { CircleGeometry, Mesh, Object3D } from 'three'
import { mix, TAU } from '../geo'

// Interior profile of the celadon cup in blender/houses/tea.py.
// The lip of the surface meets the inside of the glaze as the cup tips.
const radius = (h: number) =>
  h < 0.039
    ? 0.04 + 1.9 * (h - 0.029)
    : h < 0.066
      ? 0.059 + (0.012 / 0.027) * (h - 0.039)
      : 0.071 + (0.007 / 0.043) * (h - 0.066)

export function waterline(surface: Mesh<CircleGeometry>, cup: Object3D) {
  const p = surface.geometry.attributes.position
  const rays = Array.from({ length: p.count - 1 }, (_, j) => [
    Math.cos((j * TAU) / (p.count - 2)),
    -Math.sin((j * TAU) / (p.count - 2)),
  ])
  let previous = NaN,
    fill = NaN
  let center = 0
  return (level: number) => {
    const tilt = cup.rotation.x,
      c = Math.cos(tilt),
      s = Math.sin(tilt)
    const bottom = 0.029 * c - 0.039 * s + 0.002
    const H = Math.min(0.107 * c - 0.078 * s, mix(bottom, 0.093, level))
    // Transform horizontal rays back into the cup. When it is nearly
    // empty there is a crescent against the front wall, below the axis.
    if (fill !== level || previous !== tilt) {
      previous = tilt
      fill = level
      const edge = (from: number, dx: number, dz: number) => {
        if (s < 0.00001) return radius(H)
        let near = 0,
          far = 0.173
        for (let i = 0; i < 14; i++) {
          const t = (near + far) * 0.5
          const z = from + dz * t
          const y = H * c + z * s
          const v = z * c - H * s
          if (y >= 0.029 && v * v + dx * dx * t * t <= radius(y) ** 2) near = t
          else far = t
        }
        return near
      }
      const from = H / c >= 0.029 ? (H * s) / c : (0.0290001 - H * c) / s
      center = from + 0.5 * (edge(from, 0, 1) - edge(from, 0, -1))
      for (const [j, [x, z]] of rays.entries()) {
        const distance = edge(center, x, z)
        p.setXYZ(j + 1, x * distance, 0, z * distance)
      }
      p.needsUpdate = true
    }
    surface.position.copy(cup.position)
    surface.position.y += H
    surface.position.z += center
  }
}
