import * as T from 'three'
import { mix, smooth, toWorld } from '../geo'
import { P } from './mesh'
import type { Painter } from './shade'

// The full valley map has 27 mm between samples at High. A swallowtail's
// foot is a fraction of that. Isolate the local geometry, including the
// morphed petals, and look along the real sun direction a second time.
const layer = 29
// WebGL checks the sampler type even when the shadow branch is disabled.
// Keep a one-pixel depth texture valid before the first visit and on exit.
export const blank = new T.DepthTexture(1, 1, T.UnsignedShortType)
blank.compareFunction = T.LessEqualCompare
blank.needsUpdate = true
export function underGlass(mesh: T.Object3D) {
  mesh.layers.enable(layer)
}
export class SillLight {
  private eye = new T.OrthographicCamera(-1, 1, 1, -1, 0.05, 6.05)
  private map?: T.WebGLRenderTarget
  private centre = P(...toWorld('library', [3.03, 0.94, 0.343]))
  private rim = P(...toWorld('library', [2.78, 1.68, -0.302]))
  private at = P()
  constructor() {
    this.eye.layers.set(layer)
  }
  release(art: Painter) {
    if (!this.map) return
    art.uniforms.sillDepth.value = blank
    art.uniforms.sillDetail.value.set(0, 0, 0)
    this.map.dispose()
    this.map = undefined
  }
  draw(render: T.WebGLRenderer, art: Painter, flock: readonly T.InstancedMesh[], size: number, blur = 0) {
    const u = art.uniforms
    if (!size) return this.release(art)
    if (size !== this.map?.width) {
      this.map?.dispose()
      const depth = new T.DepthTexture(size, size, T.UnsignedShortType)
      depth.compareFunction = T.LessEqualCompare
      depth.minFilter = depth.magFilter = T.LinearFilter
      this.map = new T.WebGLRenderTarget(size, size, { format: T.RedFormat, depthTexture: depth })
    }
    const eye = this.eye
    const close = smooth(0.009, 0.014, blur)
    const span = mix(3.82, 1.375, close)
    this.at.copy(this.centre).lerp(this.rim, close)
    eye.left = eye.bottom = -span / 2
    eye.right = eye.top = span / 2
    eye.updateProjectionMatrix()
    eye.position.copy(this.at).addScaledVector(art.light, 3.05)
    eye.lookAt(this.at)
    eye.updateMatrixWorld()
    u.sillMatrix.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
    u.sillDetail.value.set(1 / size, span / size, close)
    const scene = art.scene
    const before = render.getRenderTarget(),
      override = scene.overrideMaterial
    const count = flock[0].count
    try {
      // Only the first set of wings can reach the leaf. Restore the flock
      // before drawing the valley, even when the light pass is interrupted.
      if (count > 1) for (const part of flock) part.count = 1
      scene.overrideMaterial = art.depthMat
      render.setRenderTarget(this.map)
      render.clear()
      render.render(scene, eye)
    } finally {
      if (count > 1) for (const part of flock) part.count = count
      scene.overrideMaterial = override
      render.setRenderTarget(before)
    }
    u.sillDepth.value = this.map.depthTexture ?? blank
  }
}
