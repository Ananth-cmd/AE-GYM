import { AmbientLight, ConeGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Quaternion, RingGeometry, Scene, Skeleton, SkinnedMesh, Bone, Vector3, WebGLRenderer, CircleGeometry, type Material } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import url from './body.bin?url'
import type { Muscle } from '../train/exercises'
import { BONES, v3, type Solved, type V } from './rig'

export type Look = 'steel' | 'frame' | 'pad' | 'plate' | 'grip' | 'cable' | 'wood' | 'cloth' | 'mat' | 'glass' | 'path'
/** Equipment is made of rods (a to b) and boxes (middle, size, turn). */
export type Prim = { k: 'rod'; a: V; b: V; r: number; m: Look } | { k: 'box'; at: V; size: V; q?: Quaternion; m: Look }

const SKIN = new Color('#d6d2d0'), DRESS = ['#d6d2d0', '#4a5470', '#39415a', '#4b4340'].map(c => new Color(c)), MAIN = new Color('#c01f45'), HELP = new Color('#dc93a2'), CALM = new Color('#c3c0c2')
interface Part { v: number; t: number; pos: number; rest: number; tri: number }
interface Body { info: { muscles: string[]; parts: Record<string, Part> }; base: number; buf: ArrayBuffer }
export const open = (buf: ArrayBuffer): Body => { const n = new DataView(buf).getUint32(0, true); return { info: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base: 4 + n, buf } }
let file: Promise<Body> | undefined
const load = () => file ??= fetch(url).then(r => r.arrayBuffer()).then(open).catch(e => { file = undefined; throw e })

const ease = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const B = (n: string) => BONES.indexOf(n as typeof BONES[number])
/** Which bones move a point of the torso. */
function torsoSkin(x: number, y: number, z: number): [number, number][] {
  const belly = ease(.03, .17, y), chest = ease(.21, .33, y), neck = ease(.525, .59, y), head = ease(.645, .69, y), side = Math.abs(x)
  const clav = ease(.075, .17, side) * ease(.33, .43, y) * (1 - ease(.53, .56, y)), leg = z < -.02 || side > .05 ? ease(.03, -.10, y) * .5 : ease(-.05, -.12, y) * .4
  const c = chest * (1 - neck), w: [number, number][] = [[B('pelvis'), (1 - belly) * (1 - leg)], [B(x >= 0 ? 'thighL' : 'thighR'), (1 - belly) * leg], [B('belly'), belly * (1 - chest)], [B('chest'), c * (1 - clav)], [B(x >= 0 ? 'clavL' : 'clavR'), c * clav], [B('neck'), chest * neck * (1 - head)], [B('head'), chest * neck * head]]
  return w.sort((a, b) => b[1] - a[1]).slice(0, 4)
}

export interface Figure { mesh: SkinnedMesh; shade: SkinnedMesh; muscle: Uint8Array; strength: Float32Array; dress: Uint8Array; names: string[] }
/** Puts the body parts together into one mesh with bone weights. */
export function assemble({ info, base, buf }: Body) {
  const list: [string, 1 | -1, string][] = [['torso', 1, ''], ['head', 1, 'head'], ...(['L', 'R'] as const).flatMap(s => ['uarm', 'fore', 'fist', 'flat', 'thigh', 'shin', 'foot', 'toe'].map(p => [p, s === 'L' ? 1 : -1, p + s] as [string, 1 | -1, string]))]
  const nv = list.reduce((a, [p]) => a + info.parts[p].v, 0), nt = list.reduce((a, [p]) => a + info.parts[p].t, 0)
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), si = new Uint8Array(nv * 4), sw = new Float32Array(nv * 4), idx = new Uint32Array(nt), muscle = new Uint8Array(nv), strength = new Float32Array(nv), dress = new Uint8Array(nv), ranges: { part: string; from: number; to: number }[] = []
  let v = 0, t = 0
  for (const [p, m, bone] of list) {
    const q = info.parts[p], P = new Int16Array(buf.slice(base + q.pos, base + q.pos + q.v * 6)), R = new Int8Array(buf, base + q.rest, q.v * 5), T = new Uint16Array(buf.slice(base + q.tri, base + q.tri + q.t * 2))
    for (let i = 0; i < q.v; i++) {
      const o = v + i, x = P[i * 3] / 1e4 * m, y = P[i * 3 + 1] / 1e4 + (p === 'head' ? .67 : 0), z = P[i * 3 + 2] / 1e4
      pos.set([x, y, z], o * 3); nor.set([R[i * 5] / 127 * m, R[i * 5 + 1] / 127, R[i * 5 + 2] / 127], o * 3); muscle[o] = R[i * 5 + 3]; strength[o] = (R[i * 5 + 4] & 255) / 255; dress[o] = p === 'foot' || p === 'toe' ? 1 : (p === 'torso' && y < .085) || (p === 'thigh' && y > -.21) ? 2 : p === 'head' && y > .695 + ease(-.06, .072, z) * .115 && Math.abs(x) < .077 ? 3 : 0
      let w: [number, number][] = [[B(bone), 1]]
      if (p === 'torso') w = torsoSkin(x, y, z)
      if (p === 'fore') { const k = ease(-.04, -.23, y); w = [[B(bone), 1 - k], [B('twist' + bone.at(-1)), k]] }
      const sum = w.reduce((a, b) => a + b[1], 0); w.forEach(([b, k], j) => { si[o * 4 + j] = b; sw[o * 4 + j] = k / sum })
    }
    for (let i = 0; i < q.t; i += 3) { idx[t + i] = v + T[i]; idx[t + i + 1] = v + T[i + (m === 1 ? 1 : 2)]; idx[t + i + 2] = v + T[i + (m === 1 ? 2 : 1)] }
    ranges.push({ part: p === bone ? p : bone || p, from: v, to: v + q.v }); v += q.v; t += q.t
  }
  return { pos, nor, si, sw, idx, muscle, strength, dress, ranges, names: info.muscles }
}
/** A rough version of the same mesh for the shadow: points closer than 2.2 cm become one. Uses about a tenth of the triangles. */
export function coarse({ pos, idx, ranges }: Pick<ReturnType<typeof assemble>, 'pos' | 'idx' | 'ranges'>) {
  const to = new Uint32Array(pos.length / 3), out: number[] = []
  for (const r of ranges) { const seen = new Map<string, number>(); for (let i = r.from; i < r.to; i++) { const k = [0, 1, 2].map(c => Math.round(pos[i * 3 + c] / .022)).join(); if (!seen.has(k)) seen.set(k, i); to[i] = seen.get(k)! } }
  for (let i = 0; i < idx.length; i += 3) { const a = to[idx[i]], b = to[idx[i + 1]], c = to[idx[i + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c) }
  return new Uint32Array(out)
}
async function figure(): Promise<Figure> {
  const body = assemble(await load()), { pos, nor, si, sw, idx, muscle, strength, dress, names } = body, nv = muscle.length
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4)); g.setAttribute('color', new BufferAttribute(new Float32Array(nv * 3), 3)); g.setIndex(new BufferAttribute(idx, 1))
  const bones = BONES.map(() => { const b = new Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b }), sk = new Skeleton(bones, BONES.map(() => new Matrix4()))
  const make = (mat: Material) => { const m = new SkinnedMesh(g, mat); m.frustumCulled = false; m.bind(sk, new Matrix4()); return m }
  const mesh = make(new MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .02 })), low = new BufferGeometry(); for (const k of ['position', 'skinIndex', 'skinWeight']) low.setAttribute(k, g.getAttribute(k)); low.setIndex(new BufferAttribute(coarse(body), 1))
  const flat = new SkinnedMesh(low, SHADE); flat.frustumCulled = false
  flat.bind(new Skeleton(BONES.map(() => { const b = new Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b }), BONES.map(() => new Matrix4())), new Matrix4())
  return { mesh, shade: flat, muscle, strength, dress, names }
}
function tint(f: Figure, main: Muscle[], help: Muscle[]) {
  const c = f.mesh.geometry.getAttribute('color') as BufferAttribute, a = c.array as Float32Array, tone = f.names.map(n => main.includes(n as Muscle) ? MAIN : help.includes(n as Muscle) ? HELP : null), o = new Color()
  for (let i = 0; i < f.muscle.length; i++) { const d = f.dress[i], c = tone[f.muscle[i]]; o.copy(d ? DRESS[d] : SKIN); if (c && d) o.lerp(MAIN, f.strength[i] * (c === MAIN ? .62 : .3)); else if (c) o.lerp(c, f.strength[i]); else if (!d) o.lerp(CALM, f.strength[i]); o.toArray(a, i * 3) }
  c.needsUpdate = true
}

const LOOK: Record<Look, () => Material> = {
  steel: () => new MeshStandardMaterial({ color: '#c4c9d4', roughness: .32, metalness: .55 }), frame: () => new MeshStandardMaterial({ color: '#566076', roughness: .55, metalness: .25 }), pad: () => new MeshStandardMaterial({ color: '#2f6fae', roughness: .7 }),
  plate: () => new MeshStandardMaterial({ color: '#6f7a92', roughness: .6, transparent: true, opacity: .38, depthWrite: false }), grip: () => new MeshStandardMaterial({ color: '#7a849c', roughness: .7 }), cable: () => new MeshBasicMaterial({ color: '#e6e9f0' }),
  wood: () => new MeshStandardMaterial({ color: '#a9825a', roughness: .8 }), cloth: () => new MeshStandardMaterial({ color: '#4fb4ff', roughness: .9 }), mat: () => new MeshStandardMaterial({ color: '#2b3342', roughness: .95 }), glass: () => new MeshStandardMaterial({ color: '#7d8aa6', roughness: .6, transparent: true, opacity: .22, depthWrite: false, side: DoubleSide }), path: () => new MeshBasicMaterial({ color: '#ffc93c' })
}
const UP = new Vector3(0, 1, 0), GHOST = new MeshStandardMaterial({ color: '#7d8aa6', roughness: .6, transparent: true, opacity: .13, depthWrite: false })
/** Presses everything flat onto the floor for a cheap shadow. */
const SHADE = new MeshBasicMaterial({ color: '#12151b' }), FLAT = new Matrix4().set(1, -.18, 0, 0, 0, .0004, 0, .0005, 0, -.12, 1, 0, 0, 0, 0, 1)

/** One picture of the figure with its equipment. The caller decides when to draw. */
export class Stage {
  readonly gl: WebGLRenderer; readonly scene = new Scene(); readonly cam = new PerspectiveCamera(26, 1, .1, 30)
  private fig?: Figure; private items = new Group(); private shades = new Group(); private key = new DirectionalLight('#fff4e8', 2.3); private rim = new DirectionalLight('#a9c2ff', 1.1); private looks = new Map<Look, Material>(); private floor = new Group(); private hint = new Group()
  constructor(canvas: HTMLCanvasElement, ratio = Math.min(2, devicePixelRatio)) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); this.gl.setPixelRatio(ratio)
    const disc = new Mesh(new CircleGeometry(1.45, 72), new MeshBasicMaterial({ color: '#1d212a' })), ring = new Mesh(new RingGeometry(1.435, 1.45, 96), new MeshBasicMaterial({ color: '#363b48' })); disc.rotation.x = ring.rotation.x = -Math.PI / 2; disc.position.y = -.004; ring.position.y = -.002; this.floor.add(disc, ring)
    const y = new MeshBasicMaterial({ color: '#ffc93c', depthTest: false, transparent: true }), stem = new Mesh(new CylinderGeometry(.011, .011, .13, 12), y), tip = new Mesh(new ConeGeometry(.034, .07, 20), y); stem.position.y = .115; tip.position.y = .205; stem.renderOrder = tip.renderOrder = 9; this.hint.add(stem, tip); this.hint.visible = false
    this.scene.add(this.hint, new HemisphereLight('#eef2ff', '#4a4038', 1.15), new AmbientLight('#ffffff', .3), this.key, this.rim, this.floor, this.shades, this.items)
  }
  async ready() { this.fig ??= await figure(); this.scene.add(this.fig.shade, this.fig.mesh); return this }
  muscles(main: Muscle[], help: Muscle[]) { if (this.fig) tint(this.fig, main, help) }
  resize(w: number, h: number) { this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix() }
  clear() { for (const m of this.items.children as Mesh[]) m.geometry.dispose(); this.items.clear(); this.shades.clear() }
  /** Moves everything to this moment. The equipment list must keep its order between calls. */
  show(s: Solved, prims: Prim[]) {
    if (!this.fig) return
    s.bones.forEach((m, i) => this.fig!.mesh.skeleton.bones[i].matrixWorld.copy(m)); this.fig.mesh.skeleton.update()
    s.bones.forEach((m, i) => this.fig!.shade.skeleton.bones[i].matrixWorld.multiplyMatrices(FLAT, m)); this.fig.shade.skeleton.update()
    prims.forEach((p, i) => {
      let m = this.items.children[i] as Mesh | undefined
      if (!m) { let look = this.looks.get(p.m); if (!look) this.looks.set(p.m, look = LOOK[p.m]()); m = new Mesh(p.k === 'rod' ? new CylinderGeometry(p.r, p.r, 1, p.r > .05 ? 40 : p.r > .012 ? 18 : 8) : new RoundedBoxGeometry(...p.size, 3, Math.min(.022, Math.min(...p.size) * .42)), look); m.userData = { look, tall: p.k === 'box' && p.size[1] > .9 && p.m !== 'glass' }; this.items.add(m); const s = new Mesh(m.geometry, SHADE); s.matrixAutoUpdate = false; s.visible = p.m !== 'cable' && p.m !== 'path' && p.m !== 'mat'; this.shades.add(s) }
      if (p.k === 'rod') { const a = v3(p.a), d = v3(p.b).sub(a), l = d.length() || 1e-4; m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); m.scale.set(1, l, 1) }
      else { m.position.set(...p.at); if (p.q) m.quaternion.copy(p.q) }
      m.updateMatrix(); this.shades.children[i].matrix.multiplyMatrices(FLAT, m.matrix)
    })
  }
  /** Yellow arrow that shows which way to move or push. */
  arrow(from?: V, dir?: V) { this.hint.visible = !!(from && dir); if (from && dir) { this.hint.position.set(...from); this.hint.quaternion.setFromUnitVectors(UP, v3(dir).normalize()) } }
  /** Where a point is on the picture, in parts of its width and height. */
  on(p: V): [number, number] { const q = v3(p).project(this.cam); return [(q.x + 1) / 2, (1 - q.y) / 2] }
  /** az 0 looks at the front, 90 at the left side. */
  look(target: V, az: number, tilt: number, dist: number) { const a = az * Math.PI / 180, b = tilt * Math.PI / 180; this.cam.position.set(target[0] + dist * Math.sin(a) * Math.cos(b), target[1] + dist * Math.sin(b), target[2] + dist * Math.cos(a) * Math.cos(b)); this.cam.lookAt(...target); const at = (l: DirectionalLight, s: number, h: number) => { const g = (az + s) * Math.PI / 180; l.position.set(Math.sin(g) * 3, h, Math.cos(g) * 3) }; at(this.key, 38, 4.2); at(this.rim, -150, 2.2)
    // Tall machine parts turn to glass when they stand between the camera and the figure.
    for (const m of this.items.children as Mesh[]) if (m.userData.tall) { const x = m.position.x - target[0], z = m.position.z - target[2], front = x * Math.sin(a) + z * Math.cos(a), aside = Math.abs(x * Math.cos(a) - z * Math.sin(a)); m.material = front > .2 && aside < .62 ? GHOST : m.userData.look } }
  draw() { this.gl.render(this.scene, this.cam) }
  dispose() { this.clear(); this.fig?.shade.geometry.dispose(); this.hint.children.concat(this.floor.children).forEach(m => { (m as Mesh).geometry.dispose(); ((m as Mesh).material as Material).dispose() }); this.fig?.mesh.geometry.dispose(); (this.fig?.mesh.material as Material | undefined)?.dispose(); this.looks.forEach(m => m.dispose()); this.gl.dispose(); this.gl.forceContextLoss() }
}
