import * as T from 'three'
import { mix, smooth } from '../geo'
import type { Seed } from '../play/model'
import { cutting, nursery } from './botany'
import { Brush, P, rgb } from './mesh'
import type { Painter } from './shade'

// Garden units. The plane of the specimen sheet is z=0. Keep the entire
// living head, the upper part of its stalk and the same three cut leaves.
// Each piece can regain its thickness independently after the pins turn.
export class KeptBloom {
  group = new T.Group()
  root = new T.Group()
  petals = new T.Group()
  foliage = new T.Group()
  head: T.Mesh<T.BufferGeometry>
  leaves: T.Mesh<T.BufferGeometry>
  foot: T.Vector3
  clips: T.Group[] = []
  seam: T.Vector3
  angle: number
  private baseAngle: number
  private swing: number
  constructor(
    art: Painter,
    public seed: Seed,
    paint: T.Material,
    brass: T.Material,
  ) {
    // This stock belongs to the book alone. The greenhouse can stay
    // frozen in the instant after a cut underneath a journal visit.
    const stem = nursery(art)(seed * 4 + 3)
    const part = cutting(stem)!
    const head = (this.head = stem.getObjectByName('Corolla') as T.Mesh<T.BufferGeometry>)
    const leaves = (this.leaves = stem.getObjectByName('Leaves') as T.Mesh<T.BufferGeometry>)
    leaves.geometry = part.tip
    this.seam = part.seam.clone()
    const tip = head.position.clone()
    leaves.position.copy(tip).negate()
    head.position.set(0, 0, 0)
    leaves.material = head.material = paint
    leaves.castShadow = head.castShadow = true
    this.petals.add(head)
    this.foliage.add(leaves)
    this.root.add(this.foliage, this.petals)
    this.group.add(this.root)
    this.baseAngle = 0.935 - 0.085 * seed
    this.swing = [0.277, -0.316, 0.174][seed]
    this.angle = 0
    this.foot = this.seam
      .clone()
      .sub(tip)
      .applyAxisAngle(P(0, 0, 1), this.swing)
    this.foot.y += 0.055
    // Two leaf clasps, the upper one passing over the lower, like the
    // catch on a herbarium press. Each has its own rivet through the sheet.
    for (const side of [-1, 1]) {
      const clip = new T.Group()
      clip.position.set(this.foot.x + side * 0.053, this.foot.y + 0.014 + side * 0.004, 0.0188 + side * 0.004)
      this.group.add(clip)
      this.clips.push(clip)
      const b = new Brush(),
        at = (i: number, k: number) => {
          const f = i / 14
          const width = 0.014 * Math.pow(Math.sin(f * Math.PI), 0.83)
          return P(
            -side * 0.071 * f,
            side * (k * width + 0.008 * f * f),
            0.0039 * (1 - Math.abs(k)) * Math.sin(Math.PI * f) + 0.004 * f * f,
          )
        }
      for (let i = 0; i < 14; i++) {
        for (const k of [-1, 1]) {
          b.face(at(i, k), at(i + 1, k), at(i + 1, 0), at(i, 0), k < 0 ? '#b56b2e' : '#e6a851', '#ffdb82')
          const back = (j: number, l: number) => at(j, l).add(P(0, 0, -0.004))
          b.face(back(i, 0), back(i + 1, 0), back(i + 1, k), back(i, k), '#975830')
          const a = at(i, k),
            c = at(i + 1, k)
          b.face(a, c, c.clone().add(P(0, 0, -0.004)), a.clone().add(P(0, 0, -0.004)), '#995329')
          if (i >= 4 && i % 2 === 0)
            b.bar(
              rgb('#965625'),
              at(i - 2, 0).add(P(0, 0, 0.0005)),
              at(i, k * 0.8).add(P(0, 0, 0.0008)),
              0.00073,
              0.00073,
              5,
            )
        }
        b.bar('#fff4c2', at(i, 0), at(i + 1, 0), 0.0009, 0.0009, 6)
      }
      b.end(brass, clip, side > 0 ? 'Upper leaf' : 'Lower leaf')
      if (side < 0) {
        // A felt shoe on the moving jaw bears on the stalk. Its circular
        // seat stays on the page when the pressed specimen is lifted.
        b.pole('#743429', 0.053, -0.003, -0.00204, 0.0051, 0.0062, 15, [Math.PI / 2, 0, 0])
        b.pole('#a35732', 0.053, -0.003, 0.0009, 0.00575, 0.0015, 15, [Math.PI / 2, 0, 0])
        b.end(brass, clip, 'Felt shoe')
        const { x, y } = this.foot
        b.pole('#a6632c', x, y + 0.007, 0.0031, 0.0173, 0.006, 24, [Math.PI / 2, 0, 0])
        b.pole('#a33322', x, y + 0.007, 0.0069, 0.0151, 0.0029, 22, [Math.PI / 2, 0, 0])
        b.end(brass, this.group, 'Wax seat')
      }
      const { x, y, z } = clip.position
      // The bottom cap sits in the felt, just clear of the back lining.
      b.pole('#985c2b', x, y, z * 0.48 + 0.0004, 0.0098, z * 0.96 - 0.0008, 14, [Math.PI / 2, 0, 0])
      b.pole('#fdc35f', x, y, z + 0.002, 0.011, 0.005, 16, [Math.PI / 2, 0, 0])
      b.rock('#d48734', x, y, z + 0.005, 0.007, 0.007, 0.004, undefined, 1)
      b.bar('#85421e', P(x - 0.004, y - 0.003, z + 0.0087), P(x + 0.004, y + 0.003, z + 0.0087), 0.0017)
      b.end(brass, this.group, 'Rivet')
    }
    this.pose(0)
  }
  pose(value: number, yaw = 0, tilt = 0, breath = 0) {
    const lift = smooth(0.247, 0.795, value)
    const release = smooth(0.334, 0.93, value)
    // Let the whole tip clear the pins first. Store the visitor's bearing
    // during that brief lift, so even an early turn can be completed.
    const swivel = smooth(0.574, 0.921, value)
    this.angle = lift
    this.clips[0].rotation.z = -1.36 * smooth(0.072, 0.241, value)
    this.clips[1].rotation.z = 1.42 * smooth(0, 0.18, value)
    this.root.position.set(
      0,
      0.055 - 0.055 * lift + 0.013 * breath * lift,
      0.0094 + lift * (0.313 + 0.006 * breath),
    )
    this.root.rotation.set(
      lift * (0.198 + 0.035 * breath) + swivel * tilt,
      swivel * yaw - Math.sin(lift * Math.PI) * 0.335,
      this.swing * (1 - lift) + lift * 0.047 * breath,
      'YXZ',
    )
    // Preserve the visible cut end. In the book each petal is spread
    // towards the reader and the leaves lie a little deeper on the page.
    this.foliage.scale.z = mix(0.045, 1, release)
    this.petals.position.z = 0.0077 * (1 - release)
    this.petals.scale.z = mix(0.066, 1, release)
    this.head.rotation.x = ([0.61, 0.632, 0.462][this.seed] - this.baseAngle) * (1 - release)
    const pleat = Math.sin(Math.PI * release)
    this.head.morphTargetInfluences![0] = 0.093 * pleat
    this.head.morphTargetInfluences![1] = 0.56 * pleat
  }
}
