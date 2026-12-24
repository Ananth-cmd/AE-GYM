import { Matrix4, Quaternion, Vector3 } from 'three'

/** Metres and degrees. y is up, the figure looks along +z, its left is +x. Single limbs are written for the left side and mirrored. */
export type V = [number, number, number]
export const SIZE = { uarm: .29, fore: .255, thigh: .43, shin: .42, ankle: .08, hipX: .095, shoulder: [.185, .495, -.010] as V, ball: [0, -.068, .135] as V, grip: [-.030, -.082, 0] as V, palm: [-.0135, -.055, 0] as V }
const BELLY: V = [0, .11, -.02], CHEST: V = [0, .29, -.025], NECK: V = [0, .545, -.016], HEAD: V = [0, .67, .004]

export const BONES = ['pelvis', 'belly', 'chest', 'clavL', 'clavR', 'neck', 'head', ...['L', 'R'].flatMap(s => ['uarm', 'fore', 'twist', 'fist', 'flat', 'thigh', 'shin', 'foot', 'toe'].map(b => b + s))] as const
export type Bone = typeof BONES[number]

export interface Scap { up?: number; fwd?: number }
export interface TorsoSpec {
  /** Middle of the two hip joints. */
  at: V
  /** Lean of the pelvis: 0 upright, 90 face down, -90 on the back. roll leans to the left side. */
  pitch?: number; roll?: number; yaw?: number
  /** Bend of the lower back, upper back and neck. Plus is forward. */
  low?: number; mid?: number; neck?: number; twist?: number; side?: number
  /** Shoulder blades: up is a shrug, fwd is reaching, minus is pulled back. */
  scap?: Scap | [Scap, Scap]
}
/** Hand on something: `at` is the middle of the grip, `axis` points to the thumb side, `pole` is where the elbow points. */
export interface Reach { at: V; axis: V; pole: V; flat?: undefined }
/** Open hand on a surface. */
export interface Palm { at: V; fingers: V; palm: V; pole: V; flat: true }
/** Free arm: directions of the upper arm and forearm. */
export interface Free { up: V; fore: V; axis: V; pole?: V; open?: boolean }
export type Arm = Reach | Palm | Free
/** Foot in place: ankle position, where the toes and the sole point, where the knee points. bend lifts the toes. */
export interface Stand { ankle: V; toes: V; sole: V; pole: V; bend?: number }
/** Free leg: directions, and how far the foot points (0 is a right angle). */
export interface Swing { thigh: V; shin: V; point?: number; pole?: V }
export type Leg = Stand | Swing
export interface Pose { torso: TorsoSpec; arms: Arm | [Arm, Arm]; legs: Leg | [Leg, Leg] }

const RAD = Math.PI / 180
export const v3 = (a: V) => new Vector3(a[0], a[1], a[2])
export const arr = (a: Vector3): V => [a.x, a.y, a.z]
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1)
const about = (p: V, e: [number, number, number]) => { const q = new Quaternion().setFromAxisAngle(Y, e[1] * RAD).multiply(new Quaternion().setFromAxisAngle(Z, e[2] * RAD)).multiply(new Quaternion().setFromAxisAngle(X, e[0] * RAD)); return new Matrix4().makeTranslation(...p).multiply(new Matrix4().makeRotationFromQuaternion(q)).multiply(new Matrix4().makeTranslation(-p[0], -p[1], -p[2])) }
/** A frame at p whose y and z axes are given. z is straightened to fit y. */
const frame = (p: Vector3, y: Vector3, z: Vector3) => { const a = y.clone().normalize(), c = z.clone().addScaledVector(a, -z.dot(a)).normalize(), b = a.clone().cross(c); return new Matrix4().makeBasis(b, a, c).setPosition(p) }
const perp = (a: Vector3, n: Vector3) => a.clone().addScaledVector(n, -a.dot(n))
const deg = (a: Vector3, b: Vector3) => Math.acos(Math.max(-1, Math.min(1, a.dot(b) / (a.length() * b.length() || 1)))) / RAD
const flip = (a: V): V => [-a[0], a[1], a[2]]
const MIRROR = new Matrix4().makeScale(-1, 1, 1)
const mirror = (m: Matrix4) => MIRROR.clone().multiply(m).multiply(MIRROR)

export type TrunkBone = 'pelvis' | 'belly' | 'chest' | 'neck' | 'head'
export interface Trunk { spec: TorsoSpec; m: Record<'pelvis' | 'belly' | 'chest' | 'clavL' | 'clavR' | 'neck' | 'head', Matrix4>; S: [Vector3, Vector3]; H: [Vector3, Vector3]; pt: (bone: TrunkBone, p: V) => V; dir: (bone: TrunkBone, d: V) => V }
/** Points are given in standing position with the hip joints at 0, so (0, .5, .1) is the front of the collarbone. */
export function trunk(spec: TorsoSpec): Trunk {
  const { at, pitch = 0, roll = 0, yaw = 0, low = 0, mid = 0, neck = 0, twist = 0, side = 0 } = spec, two = Array.isArray(spec.scap) ? spec.scap : [spec.scap ?? {}, spec.scap ?? {}]
  const pelvis = new Matrix4().makeTranslation(...at).multiply(about([0, 0, 0], [0, yaw, 0])).multiply(about([0, 0, 0], [0, 0, -roll])).multiply(about([0, 0, 0], [pitch, 0, 0]))
  const belly = pelvis.clone().multiply(about(BELLY, [low, twist / 3, -side / 2])), chest = belly.clone().multiply(about(CHEST, [mid, twist * 2 / 3, -side / 2])), nk = chest.clone().multiply(about(NECK, [neck * .6, 0, 0])), head = nk.clone().multiply(about(HEAD, [neck * .4, 0, 0]))
  const clav = (s: Scap, m: 1 | -1) => chest.clone().multiply(new Matrix4().makeTranslation(m * (-Math.abs(s.fwd ?? 0) * .25 - Math.max(0, s.up ?? 0) * .25), s.up ?? 0, s.fwd ?? 0))
  const m = { pelvis, belly, chest, clavL: clav(two[0], 1), clavR: clav(two[1], -1), neck: nk, head }
  return { spec, m, S: [v3(SIZE.shoulder).applyMatrix4(m.clavL), v3(flip(SIZE.shoulder)).applyMatrix4(m.clavR)], H: [new Vector3(SIZE.hipX, 0, 0).applyMatrix4(pelvis), new Vector3(-SIZE.hipX, 0, 0).applyMatrix4(pelvis)], pt: (b, p) => arr(v3(p).applyMatrix4(m[b])), dir: (b, d) => arr(v3(d).transformDirection(m[b])) }
}

export interface Side {
  shoulder: V; elbow: V; wrist: V; grip: V; axis: V; hip: V; knee: V; ankle: V; ball: V; heel: V; toe: V
  /** Joint angles for the checks: 0 is straight. flare is how far the elbow points away from the ribs, seen from the front. miss is how far the hand or foot is from where it should be. */
  elbowBend: number; kneeBend: number; hipBend: number; ankleBend: number; wristTilt: number; turn: number; armLift: number; flare: number; miss: number
}
export interface Solved { trunk: Trunk; bones: Matrix4[]; L: Side; R: Side }
const NONE = new Matrix4().makeScale(0, 0, 0)

function solveArm(S: Vector3, a: Arm) {
  const U = SIZE.uarm, F = SIZE.fore, free = 'up' in a, flat = !free && a.flat, hand = new Matrix4()
  let E: Vector3, W: Vector3, bend: Vector3, miss = 0
  const holdIn = (f: Vector3) => {
    if (flat) { const x = v3(a.palm).negate().normalize(), y = perp(v3(a.fingers).negate(), x).normalize(); return hand.makeBasis(x, y, x.clone().cross(y)) }
    const z = v3((a as Reach | Free).axis).normalize(), y = perp(f.clone().negate(), z).normalize(); return hand.makeBasis(y.clone().cross(z), y, z)
  }
  if (free) {
    const u = v3(a.up).normalize(), f = v3(a.fore).normalize()
    E = S.clone().addScaledVector(u, U); W = E.clone().addScaledVector(f, F)
    bend = perp(f, u); if (bend.length() < .05) bend = a.pole ? perp(v3(a.pole).negate(), u) : perp(Z, u)
    bend.negate(); holdIn(f)
  } else {
    const off = v3(flat ? SIZE.palm : SIZE.grip), at = v3(a.at), pole = v3(a.pole); W = at.clone(); E = S.clone(); bend = pole
    for (let i = 0; i < 10; i++) {
      const d0 = W.clone().sub(S), d = Math.min(d0.length(), (U + F) * .9995), u = d0.clone().normalize(); miss = Math.max(0, d0.length() - (U + F))
      bend = perp(pole, u).normalize()
      const c = (U * U + d * d - F * F) / (2 * U * d), k = Math.sqrt(Math.max(0, 1 - c * c))
      E = S.clone().addScaledVector(u, U * c).addScaledVector(bend, U * k)
      const w = S.clone().addScaledVector(u, d); holdIn(w.clone().sub(E).normalize())
      const next = at.clone().sub(off.clone().applyMatrix4(hand)); if (i === 9 || next.distanceTo(W) < 1e-6) { W = w; break } W = next
    }
  }
  const up = S.clone().sub(E), fo = E.clone().sub(W), uarm = frame(S, up, bend.clone().negate()), hx = new Vector3().setFromMatrixColumn(uarm, 0), yF = fo.clone().normalize(), xF = perp(hx, yF).normalize(), fore = new Matrix4().makeBasis(xF, yF, xF.clone().cross(yF)).setPosition(E)
  // Measured on the thumb side, which stays clear even when the wrist is bent to a right angle.
  const zF = xF.clone().cross(yF), handZ = perp(new Vector3().setFromMatrixColumn(hand, 2), yF).normalize(), turn = Math.atan2(zF.clone().cross(handZ).dot(yF), zF.dot(handZ)), spin = (k: number) => fore.clone().multiply(new Matrix4().makeRotationY(turn * k))
  hand.setPosition(W)
  const hy = new Vector3().setFromMatrixColumn(hand, 1)
  return { E, W, hand, uarm, fore: spin(.2), twist: spin(1), flat: !!flat || (free && !!a.open), grip: v3(flat ? SIZE.palm : SIZE.grip).applyMatrix4(hand), axis: new Vector3().setFromMatrixColumn(hand, 2), elbowBend: 180 - deg(up, fo.clone().negate()), wristTilt: deg(hy, yF), turn: turn / RAD, miss }
}
function solveLeg(H: Vector3, l: Leg) {
  const T = SIZE.thigh, S = SIZE.shin
  let K: Vector3, A: Vector3, front: Vector3, foot: Matrix4, miss = 0, bend = 0
  if ('thigh' in l) {
    const t = v3(l.thigh).normalize(), s = v3(l.shin).normalize(); K = H.clone().addScaledVector(t, T); A = K.clone().addScaledVector(s, S)
    front = perp(s, t).negate(); if (front.length() < .05) front = perp(l.pole ? v3(l.pole) : Z, t)
    const shin = frame(K, s.clone().negate(), perp(front, s)); foot = shin.clone().multiply(new Matrix4().makeRotationX((l.point ?? 0) * RAD)).setPosition(A)
  } else {
    A = v3(l.ankle); const d0 = A.clone().sub(H), d = Math.min(d0.length(), (T + S) * .9995), u = d0.clone().normalize(); miss = Math.max(0, d0.length() - (T + S)); bend = l.bend ?? 0
    front = perp(v3(l.pole), u).normalize(); const c = (T * T + d * d - S * S) / (2 * T * d), k = Math.sqrt(Math.max(0, 1 - c * c))
    K = H.clone().addScaledVector(u, T * c).addScaledVector(front, T * k); if (miss > 0) A = H.clone().addScaledVector(u, d)
    foot = frame(A, v3(l.sole).negate(), v3(l.toes))
  }
  const th = H.clone().sub(K), sh = K.clone().sub(A), thigh = frame(H, th, front), x = new Vector3().setFromMatrixColumn(thigh, 0), y = sh.clone().normalize(), xs = perp(x, y).normalize(), shin = new Matrix4().makeBasis(xs, y, xs.clone().cross(y)).setPosition(K)
  const fz = new Vector3().setFromMatrixColumn(foot, 2), on = (p: V) => v3(p).applyMatrix4(foot), toe = foot.clone().multiply(new Matrix4().makeTranslation(...SIZE.ball)).multiply(new Matrix4().makeRotationX(-bend * RAD))
  return { K, A, thigh, shin, foot, toe, ball: on([0, -.08, .135]), heel: on([0, -.08, -.045]), tip: v3([0, -.012, .085]).applyMatrix4(toe), kneeBend: 180 - deg(th, sh.clone().negate()), ankleBend: 90 - deg(y, fz), miss }
}

/** Turns a pose into bone positions. */
export function solve(p: Pose, t = trunk(p.torso)): Solved {
  const arms = Array.isArray(p.arms) ? p.arms : [p.arms, undefined], legs = Array.isArray(p.legs) ? p.legs : [p.legs, undefined]
  const sides = ([0, 1] as const).map(i => {
    const r = i === 1, w = (a: V): V => r ? flip(a) : a, loc = (p0: Vector3) => r ? new Vector3(-p0.x, p0.y, p0.z) : p0.clone()
    // The right side is solved as a left side in a mirror. A single limb is already written that way.
    const own = r && arms[1], a0 = arms[own ? 1 : 0]!, turnArm = (a: Arm): Arm => !own ? a : 'up' in a ? { ...a, up: w(a.up), fore: w(a.fore), axis: w(a.axis), pole: a.pole && w(a.pole) } : a.flat ? { ...a, at: w(a.at), fingers: w(a.fingers), palm: w(a.palm), pole: w(a.pole) } : { ...a, at: w(a.at), axis: w(a.axis), pole: w(a.pole) }
    const ownL = r && legs[1], l0 = legs[ownL ? 1 : 0]!, turnLeg = (l: Leg): Leg => !ownL ? l : 'thigh' in l ? { ...l, thigh: w(l.thigh), shin: w(l.shin), pole: l.pole && w(l.pole) } : { ...l, ankle: w(l.ankle), toes: w(l.toes), sole: w(l.sole), pole: w(l.pole) }
    const S = loc(t.S[i]), H = loc(t.H[i]), a = solveArm(S, turnArm(a0)), l = solveLeg(H, turnLeg(l0)), fix = (m: Matrix4) => r ? mirror(m) : m, out = (q: Vector3): V => r ? [-q.x, q.y, q.z] : arr(q)
    const down = new Vector3().setFromMatrixColumn(t.m.chest, 1).negate(), hipDown = new Vector3().setFromMatrixColumn(t.m.pelvis, 1).negate(), E = v3(out(a.E)), K = v3(out(l.K))
    const side: Side = { shoulder: arr(t.S[i]), elbow: out(a.E), wrist: out(a.W), grip: out(a.grip), axis: out(a.axis), hip: arr(t.H[i]), knee: out(l.K), ankle: out(l.A), ball: out(l.ball), heel: out(l.heel), toe: out(l.tip), elbowBend: a.elbowBend, kneeBend: l.kneeBend, hipBend: deg(K.sub(t.H[i]), hipDown), ankleBend: l.ankleBend, wristTilt: a.wristTilt, turn: a.turn, armLift: deg(E.clone().sub(t.S[i]), down), flare: Math.atan2(Math.abs(E.sub(t.S[i]).dot(new Vector3().setFromMatrixColumn(t.m.chest, 0))), E.dot(down)) / RAD, miss: Math.max(a.miss, l.miss) }
    return { side, m: [a.uarm, a.fore, a.twist, a.flat ? NONE : a.hand, a.flat ? a.hand : NONE, l.thigh, l.shin, l.foot, l.toe].map(m => m === NONE ? m : fix(m)) }
  })
  return { trunk: t, bones: [t.m.pelvis, t.m.belly, t.m.chest, t.m.clavL, t.m.clavR, t.m.neck, t.m.head, ...sides[0].m, ...sides[1].m], L: sides[0].side, R: sides[1].side }
}
