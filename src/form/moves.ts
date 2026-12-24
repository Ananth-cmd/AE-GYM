import { Vector3 } from 'three'
import { solve, v3, type Arm, type Leg, type Solved, type Trunk, type V } from './rig'
import type { Prim } from './scene'
import { LOWER } from './lower'
import { PULL } from './pull'
import { UPPER } from './upper'

export interface Move {
  /** Best side to look from: 0 is the front, 90 the left side. */
  az: number; tilt?: number
  /** A hold, nothing moves. */
  still?: boolean
  pose: (t: number) => { t: Trunk; arms: Arm | [Arm, Arm]; legs: Leg | [Leg, Leg]; props?: (s: Solved) => Prim[] }
}
export const MOVES: Record<string, Move> = { ...UPPER, ...PULL, ...LOWER }
export function frameOf(m: Move, t: number) { const p = m.pose(t), s = solve({ torso: p.t.spec, arms: p.arms, legs: p.legs }, p.t); return { s, props: p.props?.(s) ?? [] } }
/** Points that must stay in the picture during the whole movement. */
export function reachOf(m: Move) {
  const out: V[] = []
  for (const t of m.still ? [0] : [0, .5, 1]) { const { s, props } = frameOf(m, t); for (const p of props) if (p.k === 'rod' && p.m === 'plate') for (const k of [-1, 1]) out.push([Math.max(-.4, Math.min(.4, p.a[0])), p.a[1] + p.r * k * .9, p.a[2] + p.r * k * .5]); for (const x of [s.L, s.R]) out.push(x.shoulder, x.elbow, x.grip, x.hip, x.knee, x.ankle, x.toe, x.heel); out.push(s.trunk.pt('head', [0, .87, 0]), s.trunk.pt('head', [0, .75, .1])) }
  const lo = new Vector3(9, 9, 9), hi = new Vector3(-9, -9, -9); out.forEach(p => { lo.min(v3(p)); hi.max(v3(p)) })
  const c = lo.add(hi).multiplyScalar(.5); return { points: out, mid: [c.x, c.y, c.z] as V }
}
/** Camera distance that fits those points from this side. tan is half the picture height at one metre. */
export function distance(points: V[], mid: V, az: number, tilt: number, aspect: number, tan = Math.tan(13 * Math.PI / 180), pad = .13) {
  const a = az * Math.PI / 180, b = tilt * Math.PI / 180, r = [Math.cos(a), 0, -Math.sin(a)], f = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], u = [-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)]
  let d = 1; for (const p of points) { const q = p.map((v, i) => v - mid[i]), on = (k: number[]) => q[0] * k[0] + q[1] * k[1] + q[2] * k[2]; d = Math.max(d, on(f) + Math.max((Math.abs(on(u)) + pad) / tan, (Math.abs(on(r)) + pad) / tan / aspect)) }
  return d
}
