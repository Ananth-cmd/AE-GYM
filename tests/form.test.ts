import { describe, expect, it } from 'vitest'
import { beat, repTime, REPS, timeAt } from '../src/form/beat'
import { arrowOf, GUIDES, known, spotOf } from '../src/form/cues'
import { distance, frameOf, MOVES, reachOf } from '../src/form/moves'
import { v3, type Side, type V } from '../src/form/rig'
import { EXERCISES } from '../src/train/exercises'

const at = (id: string, t: number) => frameOf(MOVES[id], t), steps = Array.from({ length: 21 }, (_, i) => i / 20), bar = (s: { L: Side; R: Side }): V => [0, (s.L.grip[1] + s.R.grip[1]) / 2, (s.L.grip[2] + s.R.grip[2]) / 2]
const angle = (a: V, b: V, c: V) => { const p = v3(a).sub(v3(b)), q = v3(c).sub(v3(b)); return p.angleTo(q) * 180 / Math.PI }

describe('every exercise', () => {
  it('has a 3D form with three working tips and a safety line', () => {
    for (const e of EXERCISES) {
      const g = GUIDES[e.id]; expect(MOVES[e.id], e.id).toBeDefined(); expect(g, e.id).toBeDefined(); expect(e.cues, e.id).toHaveLength(3); expect(g.safe.length, e.id).toBeGreaterThan(20)
      for (const c of g.cues) { expect(known.spots, `${e.id} ${c.spot}`).toContain(c.spot); if (c.arrow) expect(known.arrows, `${e.id} ${c.arrow}`).toContain(c.arrow); expect(c.t).toBeGreaterThanOrEqual(0); expect(c.t).toBeLessThanOrEqual(1); const { s } = at(e.id, c.t); expect(spotOf(c, s).every(Number.isFinite), e.id).toBe(true); if (c.arrow) expect(arrowOf(c, s)).toBeDefined() }
    }
    expect(Object.keys(MOVES).sort()).toEqual(EXERCISES.map(e => e.id).sort()); expect(Object.keys(GUIDES)).toHaveLength(EXERCISES.length)
  })
  it('keeps every joint inside a healthy range and hands and feet where they belong', () => {
    const bad: string[] = []
    for (const id of Object.keys(MOVES)) for (const t of steps) { const { s } = at(id, t); for (const [n, x] of [['left', s.L], ['right', s.R]] as const) { const no = (what: string, v: number, max: number) => { if (!(v <= max)) bad.push(`${id} ${t} ${n} ${what} ${v.toFixed(1)}`) }
      no('misses its spot by cm', x.miss * 100, .5); no('elbow bend', x.elbowBend, 154); no('knee bend', x.kneeBend, 137); no('hip bend', x.hipBend, 137); no('ankle bent up', x.ankleBend, 38); no('ankle pointed', -x.ankleBend, 76); no('wrist', x.wristTilt, 95); no('below the floor by cm', -Math.min(x.toe[1], x.heel[1], x.ball[1], x.grip[1], x.elbow[1], x.knee[1]) * 100, 1.3) } }
    expect(bad).toEqual([])
  })
  it('moves smoothly, with no jumping elbows or knees', () => {
    const bad: string[] = []
    for (const id of Object.keys(MOVES)) for (let i = 0; i < 50; i++) { const a = at(id, i / 50).s, b = at(id, (i + 1) / 50).s; for (const k of ['L', 'R'] as const) for (const j of ['elbow', 'knee', 'wrist', 'ankle'] as const) { const d = v3(a[k][j]).distanceTo(v3(b[k][j])); if (d > .055) bad.push(`${id} ${i / 50} ${k} ${j} ${(d * 100).toFixed(1)}cm`) } }
    expect(bad).toEqual([])
  })
  it('fits in the picture from every side', () => { for (const id of Object.keys(MOVES)) { const v = reachOf(MOVES[id]); for (const az of [0, 90, 180]) { const d = distance(v.points, v.mid, az, 8, 1); expect(d, id).toBeGreaterThan(1.5); expect(d, id).toBeLessThan(9) } } })
  it('keeps the list of equipment the same during a rep', () => { for (const id of Object.keys(MOVES)) { const n = at(id, 0).props.map(p => p.k + p.m).join(); for (const t of [.3, .7, 1]) expect(at(id, t).props.map(p => p.k + p.m).join(), id).toBe(n) } })
})

describe('the body and the equipment', () => {
  it('never cut deep into each other', async () => {
    const { readFileSync } = await import('node:fs' as string) as { readFileSync: (p: string) => Uint8Array }, { assemble, open } = await import('../src/form/scene')
    const raw = readFileSync('src/form/body.bin'), f = assemble(open(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer)), bad = new Set<string>()
    for (const e of EXERCISES) { expect(e.primary.every(m => f.names.includes(m)), e.id).toBe(true) }
    for (const id of Object.keys(MOVES)) for (const t of MOVES[id].still ? [0] : [0, .5, 1]) {
      const { s, props } = at(id, t), M = s.bones.map(b => b.elements), solid = props.filter(p => !['plate', 'glass', 'cable', 'mat', 'path'].includes(p.m)).map(p => ({ p, inv: p.k === 'box' && p.q ? p.q.clone().invert() : null }))
      for (const r of f.ranges) { const h = M[f.si[r.from * 4]]; if (h[0] === 0 && h[1] === 0 && h[2] === 0) continue; const hand = /^(fist|flat)/.test(r.part)
        for (let i = r.from; i < r.to; i += 5) { let X = 0, Y = 0, Z = 0; const x = f.pos[i * 3], y = f.pos[i * 3 + 1], z = f.pos[i * 3 + 2]; for (let j = 0; j < 4; j++) { const w = f.sw[i * 4 + j]; if (!w) continue; const m = M[f.si[i * 4 + j]]; X += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); Y += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); Z += w * (m[2] * x + m[6] * y + m[10] * z + m[14]) }
          if (Y < -.02) bad.add(`${id} ${t} ${r.part} in the floor`)
          for (const { p, inv } of solid) { if (hand && p.k === 'rod') continue; let d: number
            if (p.k === 'rod') { const ax = p.b[0] - p.a[0], ay = p.b[1] - p.a[1], az = p.b[2] - p.a[2], k = ((X - p.a[0]) * ax + (Y - p.a[1]) * ay + (Z - p.a[2]) * az) / (ax * ax + ay * ay + az * az || 1); if (k < 0 || k > 1) continue; d = p.r - Math.hypot(X - p.a[0] - ax * k, Y - p.a[1] - ay * k, Z - p.a[2] - az * k) }
            else { const c = v3([X - p.at[0], Y - p.at[1], Z - p.at[2]]); if (inv) c.applyQuaternion(inv); d = Math.min(p.size[0] / 2 - Math.abs(c.x), p.size[1] / 2 - Math.abs(c.y), p.size[2] / 2 - Math.abs(c.z)) }
            if (d > .032) bad.add(`${id} ${t} ${r.part} in ${p.m} ${(d * 100).toFixed(1)}cm`) } } }
    }
    expect([...bad]).toEqual([])
  }, 60000)
})

describe('form rules that keep you safe', () => {
  it('bench: elbows 45 to 60 degrees, bar to mid or lower chest, up and slightly back', () => {
    for (const id of ['bench', 'db_bench']) { const { s } = at(id, 1); expect(s.L.flare, id).toBeGreaterThanOrEqual(45); expect(s.L.flare, id).toBeLessThanOrEqual(60) }
    const lo = at('bench', 1).s, hi = at('bench', 0).s, chest = lo.trunk.pt('chest', [0, .38, .128]); expect(v3(bar(lo)).distanceTo(v3(chest))).toBeLessThan(.04); expect(bar(hi)[1] - bar(lo)[1]).toBeGreaterThan(.2); expect(bar(hi)[2]).toBeLessThan(bar(lo)[2]); expect(hi.trunk.spec.scap).toMatchObject({ fwd: expect.any(Number) }); expect((hi.trunk.spec.scap as { fwd: number }).fwd).toBeLessThan(0)
    for (const id of ['bench', 'incline_bench', 'smith_incline']) expect(Math.abs(at(id, 1).s.L.wrist[2] - at(id, 1).s.L.elbow[2]), `${id} wrist over elbow`).toBeLessThan(.09)
  })
  it('incline benches are set at about 30 degrees', () => { for (const id of ['incline_db', 'incline_bench', 'smith_incline']) { const p = 90 + at(id, 0).s.trunk.spec.pitch!; expect(p).toBeGreaterThan(25); expect(p).toBeLessThan(40) } })
  it('squat: bar over the middle of the foot, thighs at least level, heels down, knees over the toes', () => {
    for (const t of steps) { const { s } = at('squat', t), b = s.trunk.pt('chest', [0, .515, -.112]), foot = (s.L.heel[2] + s.L.toe[2]) / 2; expect(Math.abs(b[2] - foot), `bar at ${t}`).toBeLessThan(.04); expect(Math.abs(s.L.heel[1])).toBeLessThan(.005) }
    for (const id of ['squat', 'smith_squat', 'goblet']) { const { s } = at(id, 1); expect(s.L.hip[1], id).toBeLessThan(s.L.knee[1] + .02); const k = Math.atan2(s.L.knee[0] - s.L.hip[0], s.L.knee[2] - s.L.hip[2]), f = Math.atan2(s.L.toe[0] - s.L.heel[0], s.L.toe[2] - s.L.heel[2]); expect(Math.abs(k - f) * 180 / Math.PI, `${id} knees and toes`).toBeLessThan(16) }
  })
  it('hinges: flat back, hips go back, bar stays close to the legs', () => {
    for (const id of ['rdl', 'db_rdl', 'deadlift', 'bar_row', 'sl_rdl', 'one_row', 'db_rear']) for (const t of steps) { const { low = 0, mid = 0 } = at(id, t).s.trunk.spec; expect(low + mid, `${id} rounds its back`).toBeLessThanOrEqual(3); expect(low + mid).toBeGreaterThan(-12) }
    for (const id of ['rdl', 'db_rdl']) { const a = at(id, 0).s, b = at(id, 1).s; expect(b.L.hip[2]).toBeLessThan(a.L.hip[2] - .2); expect(b.L.kneeBend, id).toBeLessThan(35) }
    for (const t of steps) { const { s } = at('deadlift', t), foot = (s.L.heel[2] + s.L.toe[2]) / 2; expect(Math.abs(bar(s)[2] - foot), `deadlift bar at ${t}`).toBeLessThan(.07); expect(s.L.elbowBend, 'arms long').toBeLessThan(14) }
    expect(at('deadlift', 0).s.L.shoulder[2]).toBeGreaterThan(at('deadlift', 0).s.L.grip[2]); expect(at('deadlift', 1).s.L.kneeBend).toBeLessThan(20)
  })
  it('bars stay clear of the head and neck', () => {
    for (const id of ['bench', 'incline_bench', 'smith_incline', 'ohp', 'skull', 'pulldown', 'pullup', 'chinup', 'squat', 'smith_squat']) for (const t of steps) { const { s, props } = at(id, t), head = v3(s.trunk.pt('head', [0, .775, 0])), neck = v3(s.trunk.pt('neck', [0, .60, 0])); for (const p of props) if (p.k === 'rod' && p.m === 'steel' && Math.abs(p.a[0] - p.b[0]) > .5) for (const [c, r] of [[head, .1], [neck, .06]] as const) expect(Math.hypot(c.y - p.a[1], c.z - p.a[2]), `${id} ${t}`).toBeGreaterThan(r) }
  })
  it('straight lines stay straight in push-ups, planks and rows', () => { for (const id of ['deficit_pushup', 'decline_pushup', 'diamond', 'bw_ext', 'plank', 'inv_row', 'towel_row']) for (const t of [0, .5, 1]) { const { s } = at(id, t); expect(angle(s.L.shoulder, s.L.hip, s.L.ankle), id).toBeGreaterThan(167) } })
  it('elbows stay put in curls and extensions', () => { for (const id of ['preacher', 'ez_curl', 'incline_curl', 'hammer', 'bayesian', 'oh_cable', 'pushdown', 'skull', 'db_oh_ext']) { const a = at(id, 0).s.L, b = at(id, 1).s.L; expect(v3(a.elbow).distanceTo(v3(b.elbow)), id).toBeLessThan(id === 'db_oh_ext' ? .105 : .08) } })
  it('raises stop at shoulder height', () => { for (const id of ['cable_lat', 'db_lat', 'machine_lat', 'lean_lat']) for (const t of steps) { const { s } = at(id, t); expect(s.L.elbow[1], id).toBeLessThan(s.L.shoulder[1] + .02) } })
  it('leg press: hips stay down and knees never lock', () => { for (const t of steps) { const { s } = at('leg_press', t); expect(s.L.kneeBend).toBeGreaterThan(12); expect(s.L.hipBend).toBeLessThan(130) } })
  it('hanging and pulling use the full range', () => { for (const id of ['pullup', 'chinup', 'pulldown', 'neutral_pulldown']) expect(at(id, 0).s.L.elbowBend, id).toBeLessThan(25); for (const id of ['pullup', 'chinup']) { const { s } = at(id, 1); expect(s.trunk.pt('head', [0, .67, .09])[1], id).toBeGreaterThan(s.L.grip[1]) } })
})

describe('the demonstration', () => {
  it('starts and ends at the start of a rep and then stops for good', () => {
    for (const down of [true, false]) { expect(beat(0, down).t).toBeCloseTo(0); const end = beat(repTime * REPS, down); expect(end.done).toBe(true); expect(end.t).toBe(0); expect(beat(1e6, down).done).toBe(true); let top = 0; for (let x = 0; x < repTime * REPS; x += .03) { const b = beat(x, down); expect(b.t).toBeGreaterThanOrEqual(0); expect(b.t).toBeLessThanOrEqual(1); top = Math.max(top, b.t) } expect(top).toBeCloseTo(1, 2) }
    expect(repTime * REPS).toBeLessThan(15)
  })
  it('is slower on the way down than on the way up', () => { let down = 0, up = 0; for (let x = 0; x < repTime; x += .01) { if (beat(x, true).part === 'down') down++; else up++ } expect(down).toBeGreaterThan(up) })
  it('carries on from where it was paused', () => { for (const down of [true, false]) for (const t of [.1, .5, .9]) expect(beat(timeAt(t, down), down).t).toBeCloseTo(t, 2) })
})
