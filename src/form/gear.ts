import { Matrix4, Quaternion, Vector3 } from 'three'
import { SIZE, solve, trunk, v3, arr, type Arm, type Free, type Leg, type Palm, type Reach, type Solved, type Stand, type TorsoSpec, type Trunk, type TrunkBone, type V } from './rig'
import type { Look, Prim } from './scene'

// ---- small maths
const RAD = Math.PI / 180
export const L = (a: number, b: number, t: number) => a + (b - a) * t
export const LV = (a: V, b: V, t: number): V => [L(a[0], b[0], t), L(a[1], b[1], t), L(a[2], b[2], t)]
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const unit = (a: V): V => arr(v3(a).normalize())
export const gap = (a: V, b: V) => v3(a).distanceTo(v3(b))
/** Goes from 0 to 1 between a and b, softly. */
export const between = (a: number, b: number, t: number) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x) }
/** Direction in the side view: 0 down, 90 forward, 180 up, 270 back. */
export const sag = (d: number): V => [0, -Math.cos(d * RAD), Math.sin(d * RAD)]
/** Arm raised sideways, turned `front` degrees to the front. */
export const side = (up: number, front = 0): V => [Math.sin(up * RAD) * Math.cos(front * RAD), -Math.cos(up * RAD), Math.sin(up * RAD) * Math.sin(front * RAD)]
/** Turns one direction into another along the shortest arc. */
export const arc = (a: V, b: V, t: number): V => { const q = new Quaternion().setFromUnitVectors(v3(a).normalize(), v3(b).normalize()); return arr(v3(a).normalize().applyQuaternion(new Quaternion().slerp(q, t))) }
export const mirrorV = (a: V): V => [-a[0], a[1], a[2]]

// ---- body
/** Places the torso so that a point of it ends up exactly at `to`. */
export function pin(spec: Omit<TorsoSpec, 'at'>, bone: TrunkBone, p: V, to: V): Trunk { const a = trunk({ ...spec, at: [0, 0, 0] }).pt(bone, p); return trunk({ ...spec, at: [to[0] - a[0], to[1] - a[1], to[2] - a[2]] }) }
const heading = (yaw: number): V => [Math.sin(yaw * RAD), 0, Math.cos(yaw * RAD)]
/** Foot flat on something at height y. Toes and knee point yaw degrees outwards. */
export const stand = (x: number, z = 0, yaw = 8, y = 0): Stand => ({ ankle: [x, y + .08, z], toes: heading(yaw), sole: [0, -1, 0], pole: heading(yaw + 4) })
/** On the ball of the foot, which stays at x, y, z. lift is the heel angle, minus is a dropped heel. */
export const ball = (x: number, y: number, z: number, lift: number, pole: V = [.1, 0, 1]): Stand => { const c = Math.cos(lift * RAD), s = Math.sin(lift * RAD); return { ankle: [x, y + .027 + .053 * c + .135 * s, z + .053 * s - .135 * c], toes: [0, -s, c], sole: [0, -c, -s], pole, bend: lift } }
/** Straight body on hands and toes: a is its angle to the floor. */
export function line(a: number, o: { x?: number; y?: number; z?: number; neck?: number; scap?: TorsoSpec['scap']; low?: number } = {}) {
  const foot = ball(o.x ?? .1, o.y ?? 0, o.z ?? 0, 76 - a, [0, -1, .2]), hip = add(foot.ankle, [0, Math.sin(a * RAD), Math.cos(a * RAD)], .846)
  return { t: trunk({ at: [0, hip[1], hip[2]], pitch: 90 - a, neck: o.neck ?? -6, scap: o.scap, low: o.low }), legs: foot as Leg }
}
/** Finds x between lo and hi where f passes zero. f must rise. */
export const find = (f: (x: number) => number, lo: number, hi: number) => { for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m } return (lo + hi) / 2 }
/** How high a hand gets above the shoulder with a nearly straight arm, for a hand dx out and dz in front of it. */
export const lock = (dx: number, dz = 0, k = .985) => Math.sqrt((.627 * k) ** 2 - dx * dx - dz * dz)
export const hips = (t: Trunk): Palm => ({ at: t.pt('pelvis', [.180, .095, .02]), fingers: t.dir('pelvis', [-.25, -.45, 1]), palm: t.dir('pelvis', [-1, 0, -.1]), pole: t.dir('pelvis', [1, .1, -.8]), flat: true })
/** The same limb for the right side. */
export function other<A extends Arm | Leg>(a: A): A { const o: Record<string, unknown> = { ...a }; for (const k of ['at', 'axis', 'pole', 'fingers', 'palm', 'up', 'fore', 'ankle', 'toes', 'sole', 'thigh', 'shin']) if (Array.isArray(o[k])) o[k] = mirrorV(o[k] as V); return o as A }
export const hang: Free = { up: [.10, -1, 0], fore: [.05, -1, .14], axis: [0, 0, 1], open: true }
export const reach = (at: V, axis: V, pole: V): Reach => ({ at, axis, pole })
export const free = (up: V, fore: V, axis: V): Free => ({ up, fore, axis })

// ---- equipment
export const rod = (a: V, b: V, r: number, m: Look = 'steel'): Prim => ({ k: 'rod', a, b, r, m })
export const box = (at: V, size: V, m: Look = 'frame', q?: Quaternion): Prim => ({ k: 'box', at, size, m, q })
/** A pad whose surface runs from a to b, with `up` pointing out of it. */
export function slab(a: V, b: V, width: number, thick: number, up: V, m: Look = 'pad'): Prim {
  const x = v3(b).sub(v3(a)), len = x.length(); x.normalize(); const y = v3(up); y.addScaledVector(x, -y.dot(x)).normalize(); const z = new Vector3().crossVectors(x, y)
  return box(arr(v3(a).add(v3(b)).multiplyScalar(.5).addScaledVector(y, -thick / 2)), [len, thick, width], m, new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)))
}
export const both = (f: (s: 1 | -1) => Prim | Prim[]): Prim[] => [f(1), f(-1)].flat()
export const barbell = (c: V, r = .225, half = .98): Prim[] => [rod([-half, c[1], c[2]], [half, c[1], c[2]], .014), ...both(s => [rod([s * .60, c[1], c[2]], [s * .625, c[1], c[2]], .03), rod([s * .67, c[1], c[2]], [s * .71, c[1], c[2]], r, 'plate'), rod([s * .665, c[1], c[2]], [s * .715, c[1], c[2]], .045, 'frame')])]
export const ezbar = (c: V, f: V): Prim[] => { const p = (x: number, k: number): V => [x, c[1] + f[1] * k, c[2] + f[2] * k], q: [number, number][] = [[0, .022], [.075, .022], [.125, 0], [.245, 0], [.29, .022], [.33, 0], [.56, 0]]; return both(s => [...q.slice(1).map((b, i) => rod(p(s * q[i][0], q[i][1]), p(s * b[0], b[1]), .013)), rod(p(s * .42, 0), p(s * .46, 0), .115, 'plate'), rod(p(s * .41, 0), p(s * .47, 0), .032, 'frame')]) }
export const dumbbell = (g: V, axis: V, r = .056): Prim[] => { const a = unit(axis); return [rod(add(g, a, -.075), add(g, a, .075), .0135), rod(add(g, a, .062), add(g, a, .135), r, 'grip'), rod(add(g, a, -.062), add(g, a, -.135), r, 'grip')] }
export const bells = (s: Solved, r?: number) => [...dumbbell(s.L.grip, s.L.axis, r), ...dumbbell(s.R.grip, s.R.axis, r)]
/** One dumbbell held by its top end with both hands. d points away from the arms. */
export const cupped = (s: Solved, d: V): Prim[] => { const m = LV(s.L.grip, s.R.grip, .5), u = unit(d), at = (k: number) => add(m, u, k); return [rod(at(.004), at(.054), .060, 'grip'), rod(at(-.15), at(.01), .0135), rod(at(-.20), at(-.15), .060, 'grip')] }
export const handle = (g: V, axis: V): Prim => rod(add(g, unit(axis), -.06), add(g, unit(axis), .06), .014, 'grip')
export const cable = (a: V, b: V) => rod(a, b, .0045, 'cable')
export const pulley = (p: V): Prim[] => [rod([p[0] - .012, p[1], p[2]], [p[0] + .012, p[1], p[2]], .045, 'steel')]
/** Cable tower behind a pulley. dz is where the tower stands, seen from the pulley. */
export const tower = (p: V, dx = 0, dz = .12, h = 2.2): Prim[] => [box([p[0] + dx, h / 2, p[2] + dz], [.12, h, .10], 'frame'), ...pulley(p)]
export const PAD = .44
/** Flat bench along z, or across when wide. */
export const bench = (z0: number, z1: number, x = 0, y = PAD): Prim[] => [slab([x, y, z0], [x, y, z1], .29, .07, [0, 1, 0]), box([x, y / 2 - .035, z0 + .12], [.07, y - .07, .06], 'frame'), box([x, y / 2 - .035, z1 - .12], [.07, y - .07, .06], 'frame'), box([x, .02, z0 + .12], [.42, .04, .06], 'frame'), box([x, .02, z1 - .12], [.42, .04, .06], 'frame')]
export const crossBench = (z: number, y = PAD, w = .32): Prim[] => [slab([-.62, y, z], [.62, y, z], w, .07, [0, 1, 0]), ...both(s => box([s * .48, y / 2 - .035, z], [.06, y - .07, .06], 'frame'))]
/** Seat with a back pad that follows a leaning torso. */
export function seat(t: Trunk, o: { back?: number; seat?: number; front?: number; off?: number } = {}): Prim[] {
  const n = t.dir('pelvis', [0, 0, 1]), up = t.dir('pelvis', [0, 1, 0]), h = t.pt('pelvis', [0, 0, 0]), p = add(h, n, -(o.off ?? .132)), y = h[1] - (o.seat ?? .098), out: Prim[] = [slab([0, y, h[2] - .10], [0, y, h[2] + (o.front ?? .30)], .36, .07, [0, 1, 0]), box([0, (y - .07) / 2, h[2] + .08], [.09, y - .07, .09], 'frame'), box([0, .02, h[2] + .02], [.5, .04, .5], 'frame')]
  if (o.back !== 0) out.push(slab(add(p, up, .03), add(p, up, o.back ?? .76), .30, .06, n))
  return out
}
export const rack = (z: number, x = .56, h = 1.9, hook = 1): Prim[] => both(s => [box([s * x, h / 2, z], [.06, h, .06], 'frame'), box([s * x, .02, z], [.06, .04, .5], 'frame'), box([s * x, hook, z + .05], [.05, .03, .08], 'steel')])
export const rails = (z: number): Prim[] => both(s => rod([s * .60, 0, z], [s * .60, 2.15, z], .014))
export const smithBar = (c: V): Prim[] => [rod([-.72, c[1], c[2]], [.72, c[1], c[2]], .014), ...both(s => [box([s * .60, c[1], c[2]], [.05, .09, .06], 'frame'), rod([s * .66, c[1], c[2]], [s * .70, c[1], c[2]], .19, 'plate')])]
export const MATTE = (z0: number, z1: number, w = .64): Prim => box([0, .004, (z0 + z1) / 2], [w, .012, Math.abs(z1 - z0)], 'mat')
export const SIZES = SIZE
/** Smooth path through points at given moments, without overshoot. */
export function keys(t: number, k: [number, ...number[]][]): number[] {
  let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++
  const [ta, ...a] = k[i], [tb, ...b] = k[i + 1], h = tb - ta, u = Math.max(0, Math.min(1, (t - ta) / h)), slope = (j: number, c: number) => (k[j + 1][c + 1] - k[j][c + 1]) / (k[j + 1][0] - k[j][0])
  const tan = (j: number, c: number) => { if (j === 0 || j === k.length - 1) return slope(Math.min(j, k.length - 2), c); const p = slope(j - 1, c), n = slope(j, c); return p * n <= 0 ? 0 : 2 * p * n / (p + n) }
  return a.map((v, c) => { const m0 = tan(i, c) * h, m1 = tan(i + 1, c) * h, u2 = u * u, u3 = u2 * u; return v * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + b[c] * (3 * u2 - 2 * u3) + m1 * (u3 - u2) })
}
/** Where the bar touches the front of the legs while the arms hang long. */
export function along(t: Trunk, leg: Leg, x: number, skin = .025) {
  const s = solve({ torso: t.spec, arms: hang, legs: leg }, t).L, path: V[] = [t.pt('pelvis', [0, .10, .115]), t.pt('pelvis', [0, 0, .115]), [0, s.knee[1] + .03, s.knee[2] + .058], [0, s.ankle[1] + .24, s.ankle[2] + (s.knee[2] - s.ankle[2]) * .57 + .050], [0, s.ankle[1], s.ankle[2] + .05]], S = t.S[0]
  const z = (y: number) => { for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1]; if (y <= a[1] && y >= b[1]) return L(b[2], a[2], (y - b[1]) / (a[1] - b[1] || 1)) + skin } return (y > path[0][1] ? path[0][2] : path[4][2]) + skin }
  const y = find(y => Math.hypot(x - S.x, y - S.y, z(y) - S.z) < .6255 ? 1 : -1, S.y - .64, S.y - .1); return [x, y, z(y)] as V
}
