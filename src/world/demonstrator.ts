import * as T from 'three'

// Local dimensions of the miller's miniature, in the rest pose exported by
// blender/houses/demonstrator.py. All rig nodes are siblings in the room.
// Each has its own quantization scale. Only change translation and rotation.
const upper = 0.682,
  bridge = 0.78,
  wrist = 0.426
const shoulderGap = upper - wrist
// Allow half a quantization step above the cup’s packed bearing face.
const starTip = 0.137012,
  palmDrop = 0.367
const radius = 0.174,
  inlet = 0.19,
  outlet = 0.122,
  rings = 54
const flexLength = upper + bridge + wrist + Math.PI * radius - inlet - outlet

// The shoulder pivot is .36 m above the bench. The return link points
// opposite to the upper arm, so only the difference moves the level palm.
const drop = palmDrop - .36
export type Joints = [turn:number, shoulder:number, elbow:number]
// Face the handling flats across the diagonal of the jig. Open fingers
// clear the neighbouring parts, even in the middle row.
export const clampYaw=Math.PI*.31
export function aim(turn:number, reach:number, height:number): Joints {
  const rise=height+drop, distance=Math.hypot(reach,rise)
  const cosine=(distance**2+shoulderGap**2-bridge**2)/(2*distance*shoulderGap)
  const a=Math.atan2(rise,reach)+Math.acos(T.MathUtils.clamp(cosine,-1,1))
  const b=Math.atan2(rise-shoulderGap*Math.sin(a),reach-shoulderGap*Math.cos(a))
  return [turn,a,b]
}
export function claw([turn,a,b]:Joints) {
  const reach=shoulderGap*Math.cos(a)+bridge*Math.cos(b)
  const height=shoulderGap*Math.sin(a)+bridge*Math.sin(b)-drop
  return {reach,height,x:reach*Math.cos(turn),z:reach*Math.sin(turn)}
}

function ease(t: number, a: number, b: number) {
  const u = T.MathUtils.clamp((t - a) / (b - a), 0, 1)
  return u * u * u * (10 + u * (6 * u - 15))
}

function part(room: T.Group, name: string) {
  const item = room.getObjectByName('Arm' + name)
  if (!item) throw new Error('Missing workshop joint Arm' + name)
  return item
}

/** A closed cycle with the star released on its stand at the midpoint.
 * Seek is absolute. A pause, a reversal or a long frame cannot detach it. */
export class Demonstrator {
  private readonly shoulder: T.Object3D
  private readonly elbow: T.Object3D
  private readonly wrist: T.Object3D
  private readonly palm: T.Object3D
  private readonly left: T.Object3D
  private readonly right: T.Object3D
  private readonly star: T.Object3D
  private readonly light: T.Object3D
  private readonly cable: T.Mesh
  private readonly flex: Flex
  private readonly start: T.Vector3
  private readonly seat: T.Vector3
  private readonly first: number
  private readonly second: number
  private previous = NaN

  constructor(room: T.Group) {
    this.shoulder = part(room, 'Shoulder')
    this.elbow = part(room, 'Elbow')
    this.wrist = part(room, 'Wrist')
    this.palm = part(room, 'Palm')
    this.left = part(room, 'Left')
    this.right = part(room, 'Right')
    this.star = part(room, 'Star')
    this.light = part(room, 'StarGlow')
    this.start = this.star.position.clone()
    this.seat = part(room, 'Seat').position.clone()
    const a = this.shoulder.position,
      b = this.elbow.position,
      c = this.wrist.position
    this.first = Math.atan2(b.y - a.y, b.x - a.x)
    this.second = Math.atan2(c.y - b.y, c.x - b.x)
    this.cable = part(room, 'Cable') as T.Mesh
    this.flex = new Flex(this.cable, this.first, this.second)
    this.seek(0)
  }

  // The last bearing keeps the pads parallel to the handling flats. A
  // base turn carries every link and the flex.
  drive(joints:Joints, spread:number) {
    this.previous=NaN
    const [turn,angle,middle]=joints
    const {x,height,z}=claw(joints)
    const a=this.shoulder.position
    return this.place(angle,middle,turn,clampYaw,spread,a.x+x,a.y+height-.36,a.z+z)
  }

  seek(fraction: number) {
    const f = Number.isFinite(fraction) ? T.MathUtils.clamp(fraction, 0, 1) : 0
    const t = Math.min(f, 1 - f)
    if (t === this.previous) return 0
    this.previous = t
    const a = this.shoulder.position
    // Rise into an arc, line up above the cup, then lower straight down.
    const arc = this.start.x + 0.137 * ease(t, 0.012, 0.146)
    const lift = this.start.y + 0.074 * ease(t, 0, 0.103)
    const x = T.MathUtils.lerp(arc, this.seat.x, ease(t, 0.13, 0.219))
    const y = T.MathUtils.lerp(lift, this.seat.y + starTip, ease(t, 0.092, 0.275))
    this.star.position.set(x, y, a.z)
    this.light.position.copy(this.star.position)

    // Pause on contact. Swing the fingers clear before lifting the empty yoke.
    const spread = 0.362 * ease(t, 0.282, 0.346)
    const handX = x + 0.112 * ease(t, 0.388, 0.482)
    const handY = y + 0.227 * ease(t, 0.347, 0.471)
    const [,angle,middle]=aim(0,handX-a.x,handY+.36-a.y)
    return this.place(angle,middle,0,0,spread,handX,handY,a.z)
  }

  private place(angle:number,middle:number,turn:number,yaw:number,spread:number,x:number,y:number,z:number) {
    const fingerTravel = Math.abs(spread - this.right.rotation.z)
    const turnTravel = Math.abs(this.shoulder.rotation.y + turn)
    const dx=.106*Math.cos(yaw), dz=-.106*Math.sin(yaw)
    this.left.position.set(x - dx, y + .197, z - dz)
    this.right.position.set(x + dx, y + .197, z + dz)
    this.left.rotation.set(0,yaw,-spread)
    this.right.rotation.set(0,yaw,spread)
    this.palm.rotation.set(0,yaw,0)
    this.shoulder.rotation.y=this.elbow.rotation.y=this.wrist.rotation.y=this.cable.rotation.y=-turn
    const a=this.shoulder.position,d=this.palm.position.set(x,y+palmDrop,z)
    const ux = Math.cos(angle)*Math.cos(turn),
      uz = Math.cos(angle)*Math.sin(turn),
      uy = Math.sin(angle)
    this.elbow.position.set(a.x + upper * ux, a.y + upper * uy, a.z+upper*uz)
    this.wrist.position.set(d.x + wrist * ux, d.y + wrist * uy, d.z+wrist*uz)
    const shoulderTravel = Math.abs(angle - this.first - this.shoulder.rotation.z)
    const elbowTravel = Math.abs(middle - this.second - this.elbow.rotation.z)
    this.shoulder.rotation.z = this.wrist.rotation.z = angle - this.first
    this.elbow.rotation.z = middle - this.second
    if(shoulderTravel+elbowTravel>1e-12)this.flex.bend(angle, middle)
    // The small gripper uses a shorter lever and a quieter drive.
    return Math.hypot(shoulderTravel, elbowTravel, turnTravel, .51 * fingerTravel)
  }

  dispose() {
    this.seek(0)
    this.flex.dispose()
  }
}

// Cross sections travel a fixed distance along two arcs and three tangents.
// The arcs always total half a turn. This keeps the cable and its copper ties
// moving at the knuckles without stretching either end out of the socket.
function route(first: number, middle: number, out: Float64Array) {
  const bx = upper * Math.cos(first),
    by = upper * Math.sin(first)
  const cx = bx + bridge * Math.cos(middle),
    cy = by + bridge * Math.sin(middle)
  const atElbow = upper + (first - middle) * radius
  const atWrist = upper + bridge + Math.PI * radius
  for (let j = 0; j <= rings; ++j) {
    const s = inlet + (flexLength * j) / rings
    let x = 0,
      y = 0,
      angle = first,
      distance = 0
    if (s < upper) distance = s
    else if (s <= atElbow + bridge) {
      x = bx
      y = by
      if (s < atElbow) angle -= (s - upper) / radius
      else {
        angle = middle
        distance = s - atElbow
      }
    } else {
      x = cx
      y = cy
      if (s < atWrist) angle = middle - (s - atElbow - bridge) / radius
      else {
        angle = first - Math.PI
        distance = s - atWrist
      }
    }
    const u = Math.cos(angle),
      v = Math.sin(angle)
    out[4 * j] = x + distance * u - radius * v
    out[4 * j + 1] = y + distance * v + radius * u
    out[4 * j + 2] = u
    out[4 * j + 3] = v
  }
}

class Flex {
  private readonly mesh: T.Mesh
  private readonly packed: T.BufferGeometry
  private readonly flexible: T.BufferGeometry
  private readonly section: Uint8Array
  private readonly rest: Float32Array
  private readonly frames = new Float64Array((rings + 1) * 4)

  constructor(mesh: T.Mesh, first: number, middle: number) {
    this.mesh = mesh
    this.packed = mesh.geometry
    this.flexible = this.packed.clone()
    const { position, normal } = this.packed.attributes
    const scale = this.mesh.scale.x
    const pos = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
    const norm = new T.BufferAttribute(new Float32Array(normal.count * 3), 3)
    this.flexible.setAttribute('position', pos.setUsage(T.DynamicDrawUsage))
    this.flexible.setAttribute('normal', norm.setUsage(T.DynamicDrawUsage))
    this.section = new Uint8Array(position.count)
    this.rest = new Float32Array(position.count * 4)
    route(first, middle, this.frames)
    // The exporter splits some vertices at hard edges or changes in paint.
    // Find their section once, then retain the exact authored cross section.
    const frames = this.frames
    for (let i = 0; i < position.count; ++i) {
      const px = position.getX(i) * scale,
        py = position.getY(i) * scale
      let best = Infinity,
        j = 0
      for (let k = 0; k < frames.length; k += 4) {
        const dx = px - frames[k],
          dy = py - frames[k + 1],
          d2 = dx * dx + dy * dy
        if (d2 < best) {
          j = k
          best = d2
        }
      }
      this.section[i] = j / 4
      const x = px - frames[j],
        y = py - frames[j + 1]
      const u = frames[j + 2],
        v = frames[j + 3]
      const nx = normal.getX(i),
        ny = normal.getY(i)
      this.rest[4 * i] = u * x + v * y
      this.rest[4 * i + 1] = u * y - v * x
      this.rest[4 * i + 2] = u * nx + v * ny
      this.rest[4 * i + 3] = u * ny - v * nx
      pos.setZ(i, position.getZ(i))
      norm.setZ(i, normal.getZ(i))
    }
    this.mesh.geometry = this.flexible
  }

  bend(first: number, middle: number) {
    const { frames, rest } = this
    route(first, middle, frames)
    const { position, normal } = this.flexible.attributes
    const inverse = 1 / this.mesh.scale.x
    for (let i = 0; i < position.count; ++i) {
      const j = 4 * this.section[i]
      const u = frames[j + 2],
        v = frames[j + 3]
      const x = rest[4 * i],
        y = rest[4 * i + 1],
        nx = rest[4 * i + 2],
        ny = rest[4 * i + 3]
      position.setXY(i, inverse * (frames[j] + u * x - v * y), inverse * (frames[j + 1] + u * y + v * x))
      normal.setXY(i, u * nx - v * ny, u * ny + v * nx)
    }
    position.needsUpdate = normal.needsUpdate = true
    this.flexible.computeBoundingBox()
    this.flexible.computeBoundingSphere()
  }

  dispose() {
    this.mesh.geometry = this.packed
    this.flexible.dispose()
  }
}
