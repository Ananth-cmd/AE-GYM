// Sculpts the 3D body for the form guide and writes src/form/body.bin. Run again only after changing the shapes: node scripts/build-body.mjs
// Every part is a smooth blend of simple shapes. Units are metres. The figure faces +z, its left is +x, and only the left limbs are made (the app mirrors them).
import { writeFileSync } from 'node:fs'

export const MUSCLES = ['', 'chest', 'front_delt', 'side_delt', 'rear_delt', 'lats', 'upper_back', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'abs', 'lower_back']
const { hypot, min, max, abs, sqrt, sign, round, cos, sin, PI } = Math
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25 }
const smax = (a, b, k) => -smin(-a, -b, k)
const step = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// ---- shapes: each returns a distance, o = { m: muscle, k: how softly it melts into the rest, s: squash, r: turn in degrees around z then x }
const ell = (c, r, o = {}) => {
  const a = (o.rz ?? 0) * PI / 180, b = (o.rx ?? 0) * PI / 180, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b)
  return { ...o, d: (x, y, z) => {
    x -= c[0]; y -= c[1]; z -= c[2]
    let u = ca * x + sa * y, v = -sa * x + ca * y; const w = -sb * v + cb * z; v = cb * v + sb * z
    const k0 = hypot(u / r[0], v / r[1], w / r[2]), k1 = hypot(u / r[0] ** 2, v / r[1] ** 2, w / r[2] ** 2)
    return k1 < 1e-9 ? -min(...r) : k0 * (k0 - 1) / k1
  } }
}
const cone = (a, b, ra, rb, o = {}) => {
  const s = o.s ?? [1, 1, 1], q = p => p.map((v, i) => v / s[i]), A = q(a), B = q(b), ba = B.map((v, i) => v - A[i]), l2 = ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2, m = min(...s)
  return { ...o, d: (x, y, z) => {
    const px = x / s[0] - A[0], py = y / s[1] - A[1], pz = z / s[2] - A[2], Y = px * ba[0] + py * ba[1] + pz * ba[2], Z = Y - l2
    const ex = px * l2 - ba[0] * Y, ey = py * l2 - ba[1] * Y, ez = pz * l2 - ba[2] * Y, x2 = ex * ex + ey * ey + ez * ez, y2 = Y * Y * l2, z2 = Z * Z * l2, k = sign(rr) * rr * rr * x2
    if (sign(Z) * a2 * z2 > k) return (sqrt(x2 + z2) * il2 - rb) * m
    if (sign(Y) * a2 * y2 < k) return (sqrt(x2 + y2) * il2 - ra) * m
    return ((sqrt(x2 * a2 * il2) + Y * rr) * il2 - ra) * m
  } }
}
const box = (c, h, r, o = {}) => ({ ...o, d: (x, y, z) => { const a = abs(x - c[0]) - h[0] + r, b = abs(y - c[1]) - h[1] + r, e = abs(z - c[2]) - h[2] + r; return hypot(max(a, 0), max(b, 0), max(e, 0)) + min(max(a, b, e), 0) - r } })
/** Mirrors a shape, for the torso and head. */
const both = p => [p, { ...p, d: (x, y, z) => p.d(-x, y, z) }]
const cut = p => ({ ...p, cut: true })

// ---- the body, standing with arms down and palms facing the thighs. Torso heights are above the hip joints (0.93 m from the floor).
const H = .93
const y0 = p => p.map((v, i) => i === 1 ? v - H : v)
const E = (c, r, o) => ell(y0(c), r, o), C = (a, b, ra, rb, o) => cone(y0(a), y0(b), ra, rb, o)
const torso = [
  E([0, .985, -.002], [.138, .10, .094], { k: .05 }), ...both(E([.080, .930, .002], [.074, .080, .080], { k: .05 })),
  C([0, 1.03, .002], [0, 1.21, .004], .132, .143, { s: [1, 1, .70], k: .06 }), E([0, 1.300, .002], [.158, .19, .106], { k: .05 }),
  C([-.12, 1.415, -.012], [.12, 1.415, -.012], .056, .056, { k: .06 }), ...both(E([.155, 1.40, -.008], [.055, .06, .052], { k: .04 })),
  ...both(E([.070, .925, -.050], [.078, .092, .076], { m: 'glutes', k: .03 })),
  ...both(E([.116, 1.270, -.034], [.050, .135, .062], { m: 'lats', k: .024, rz: 9 })), ...both(E([.082, 1.175, -.054], [.046, .11, .034], { m: 'lats', k: .024, rz: 18 })),
  ...both(E([.076, 1.350, .064], [.090, .056, .038], { m: 'chest', k: .024, rz: -4 })), ...both(E([.098, 1.375, .050], [.074, .040, .036], { m: 'chest', k: .024, rz: 14 })), ...both(E([.062, 1.318, .066], [.068, .034, .034], { m: 'chest', k: .02, rz: 6 })),
  ...both(C([.016, 1.520, -.028], [.132, 1.444, -.026], .038, .030, { m: 'upper_back', k: .03 })), ...both(E([.036, 1.380, -.078], [.044, .120, .030], { m: 'upper_back', k: .024 })),
  ...both(E([.094, 1.362, -.076], [.056, .050, .030], { m: 'upper_back', k: .024, rz: -20 })),
  ...both(E([.030, 1.10, -.070], [.026, .125, .028], { m: 'lower_back', k: .018 })),
  ...[1.212, 1.148, 1.084].flatMap(h => both(E([.032, h, .084], [.034, .034, .0165], { m: 'abs', k: .012 }))), ...both(E([.029, 1.002, .076], [.033, .056, .0195], { m: 'abs', k: .016 })),
  ...both(E([.112, 1.12, .020], [.034, .105, .060], { m: 'abs', k: .026, soft: .5 })),
  C([0, 1.45, -.016], [0, 1.60, .006], .058, .052, { k: .04 })
]
const NY = 1.60 // where the skull meets the neck
const h0 = (c, r, o) => ell([c[0], c[1] - NY, c[2]], r, o)
const head = [
  h0([0, 1.690, -.006], [.074, .088, .093], { k: .02 }), h0([0, 1.632, .030], [.052, .058, .056], { k: .035 }), h0([0, 1.592, .056], [.027, .020, .026], { k: .025 }),
  ...both(h0([.040, 1.640, .046], [.026, .030, .032], { k: .03 })), h0([0, 1.700, .070], [.050, .013, .018], { k: .022 }),
  cone([0, 1.688 - NY, .080], [0, 1.652 - NY, .101], .007, .0115, { k: .014 }), h0([0, 1.620, .083], [.021, .0075, .011], { k: .012 }),
  ...both(h0([.075, 1.664, -.010], [.009, .029, .019], { k: .008, rx: -8 })), ...both(cut(h0([.031, 1.679, .092], [.017, .010, .014], { k: .016 })))
]
const uarm = [
  cone([0, 0, 0], [0, -.29, 0], .050, .037, { k: .03 }), ell([0, -.005, 0], [.054, .056, .052], { k: .03 }),
  ell([.004, -.040, .030], [.036, .076, .032], { m: 'front_delt', k: .012, rx: 6 }), ell([.028, -.044, 0], [.033, .086, .036], { m: 'side_delt', k: .012 }), ell([.004, -.038, -.029], [.036, .072, .030], { m: 'rear_delt', k: .012, rx: -6 }),
  ell([-.004, -.172, .024], [.031, .088, .030], { m: 'biceps', k: .014 }), ell([.016, -.142, -.022], [.029, .088, .031], { m: 'triceps', k: .012 }), ell([-.014, -.158, -.022], [.028, .090, .030], { m: 'triceps', k: .012 }),
  ell([0, -.29, -.012], [.030, .032, .030], { k: .02 })
]
const fore = [
  cone([0, 0, 0], [0, -.225, 0], .037, .024, { k: .02 }), cone([0, -.19, 0], [0, -.258, 0], .0255, .0265, { s: [.80, 1, 1.08], k: .02 }),
  ell([-.010, -.078, -.004], [.030, .088, .034], { m: 'forearms', k: .014 }), ell([.014, -.072, .010], [.028, .092, .030], { m: 'forearms', k: .014 })
]
// The bar sits in the palm at (-.030, -.082, 0) and runs along z, thumb side forward.
const G = [-.030, -.082], ring = (z, r, from, to, o) => { const n = 5, p = i => { const a = (from + (to - from) * i / n) * PI / 180; return [G[0] + r * cos(a), G[1] - r * sin(a), z] }; return Array.from({ length: n }, (_, i) => cone(p(i), p(i + 1), .0100, .0096, { k: .006, ...o })) }
const palm = [box([.001, -.050, 0], [.0145, .044, .041], .013, { k: .016 }), ell([0, -.012, 0], [.021, .026, .029], { k: .02 }), ell([-.010, -.036, .028], [.015, .030, .017], { k: .014 })]
const fist = [...palm, ...[-.0315, -.0105, .0105, .0315].flatMap((z, i) => ring(z, .0245, -8, 208 - (i === 0 ? 12 : 0))), cone([-.006, -.040, .040], [-.030, -.058, .049], .0125, .0115, { k: .012 }), cone([-.030, -.058, .049], [-.056, -.080, .040], .0110, .0100, { k: .008 })]
const flat = [...palm, ...[[-.032, .070], [-.0108, .086], [.0108, .092], [.0325, .082]].map(([z, l]) => cone([.001, -.088, z], [-.004, -.088 - l, z * 1.12], .0100, .0080, { k: .008 })), cone([-.004, -.036, .038], [-.010, -.074, .068], .0125, .0105, { k: .014 }), cone([-.010, -.074, .068], [-.011, -.098, .076], .0100, .0088, { k: .008 })]
const thigh = [
  cone([0, 0, 0], [0, -.43, 0], .080, .047, { k: .04 }), ell([.012, -.035, -.004], [.080, .125, .086], { k: .05 }), ell([-.022, -.12, -.002], [.054, .15, .062], { k: .04 }),
  ell([.004, -.205, .036], [.043, .185, .044], { m: 'quads', k: .014 }), ell([.038, -.205, .010], [.038, .175, .050], { m: 'quads', k: .014 }), ell([-.030, -.325, .022], [.030, .082, .034], { m: 'quads', k: .014 }),
  ell([.020, -.225, -.036], [.036, .175, .040], { m: 'hamstrings', k: .012 }), ell([-.020, -.235, -.036], [.036, .165, .038], { m: 'hamstrings', k: .012 }),
  ell([0, -.425, .024], [.031, .038, .030], { k: .02 })
]
const shin = [
  cone([0, 0, 0], [0, -.42, 0], .047, .031, { k: .03 }), ell([0, -.055, .020], [.026, .045, .026], { k: .025 }),
  ell([-.018, -.128, -.027], [.031, .102, .035], { m: 'calves', k: .012 }), ell([.019, -.122, -.026], [.029, .092, .033], { m: 'calves', k: .012 }), ell([0, -.215, -.016], [.037, .105, .031], { m: 'calves', k: .02 }), ell([0, -.40, -.030], [.013, .07, .014], { k: .02 })
]
// Shoes: flat sole 8 cm under the ankle, ball of the foot 13.5 cm in front of it.
const foot = [cone([0, -.012, -.004], [0, -.046, -.030], .042, .040, { k: .03 }), cone([0, -.034, -.034], [.004, -.054, .118], .041, .036, { s: [1, 1, 1], k: .03 }), ell([.003, -.056, .115], [.048, .030, .050], { k: .03 }), box([.002, -.068, .035], [.040, .012, .105], .011, { k: .014 })]
const toe = [ell([.003, .010, .004], [.047, .029, .042], { k: .02 }), ell([-.002, .004, .045], [.043, .022, .046], { k: .02 }), box([0, -.001, .034], [.042, .011, .046], .0108, { k: .016 })]

// ---- smooth surface through the shapes
const field = prims => (x, y, z) => { let d = 1e3; for (const p of prims) if (!p.cut) d = smin(d, p.d(x, y, z), p.k ?? .02); for (const p of prims) if (p.cut) d = smax(d, -p.d(x, y, z), p.k); return d }
function mesh(prims, h, lo, hi, floor) {
  let f = field(prims); if (floor !== undefined) { const g = f; f = (x, y, z) => smax(g(x, y, z), floor - y, .010) }
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = n, v = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h)
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], T = []
  const EDGE = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) EDGE.push([a, a | b])
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [...Array(8)].map((_, q) => v[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); let s = 0; for (const x of c) if (x < 0) s++
    if (!s || s === 8) continue
    let X = 0, Y = 0, Z = 0, m = 0
    for (const [a, b] of EDGE) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]), l = q => (a >> q & 1) + ((b >> q & 1) - (a >> q & 1)) * t; X += l(0); Y += l(1); Z += l(2); m++ }
    let p = [lo[0] + (i + X / m) * h, lo[1] + (j + Y / m) * h, lo[2] + (k + Z / m) * h]
    for (let r = 0; r < 3; r++) { const g = grad(f, p), d = f(...p); p = p.map((x, q) => x - g[q] * max(-h * .4, min(h * .4, d)) * .8) }
    id[at(i, j, k)] = P.length; P.push(p)
  }
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; if (flip) T.push(a, c, b, a, d, c); else T.push(a, b, c, a, c, d) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = v[at(i, j, k)] < 0
    if (o !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !o)
    if (o !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !o)
    if (o !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !o)
  }
  return { P, T, N: P.map(p => grad(f, p)), prims }
}
const grad = (f, [x, y, z]) => { const e = 5e-4, g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = hypot(...g) || 1; return g.map(v => v / l) }
const paint = (prims, p) => { let near = 1, hit; for (const q of prims) if (q.m) { const d = q.d(...p); if (d < near) { near = d; hit = q } } return hit ? [MUSCLES.indexOf(hit.m), step(.0135, .0055, near) * (hit.soft ?? 1)] : [0, 0] }

const PARTS = {
  torso: mesh(torso, .0095, [-.26, -.17, -.20], [.26, .72, .17]), head: mesh(head, .0058, [-.10, -.05, -.115], [.10, .19, .13]),
  uarm: mesh(uarm, .0074, [-.075, -.345, -.075], [.085, .075, .085]), fore: mesh(fore, .0068, [-.06, -.30, -.06], [.06, .055, .06]),
  fist: mesh(fist, .0050, [-.08, -.13, -.06], [.03, .03, .075]), flat: mesh(flat, .0050, [-.04, -.20, -.06], [.035, .03, .10]),
  thigh: mesh(thigh, .0090, [-.11, -.50, -.11], [.115, .13, .11]), shin: mesh(shin, .0072, [-.065, -.47, -.08], [.065, .065, .065]),
  foot: mesh(foot, .0072, [-.065, -.10, -.10], [.07, .045, .185], -.080), toe: mesh(toe, .0065, [-.065, -.03, -.055], [.07, .055, .11], -.012)
}
// ---- file: a line of JSON, then for each part position (int16 x3, 0.1 mm), normal (int8 x3), muscle (uint8), strength (uint8), then uint16 triangles
const info = {}, chunks = []; let at = 0
const add = b => { const pad = (4 - b.length % 4) % 4; chunks.push(b, Buffer.alloc(pad)); const o = at; at += b.length + pad; return o }
for (const [name, { P, T, N, prims }] of Object.entries(PARTS)) {
  const pos = Buffer.alloc(P.length * 6), rest = Buffer.alloc(P.length * 5), tri = Buffer.alloc(T.length * 2)
  P.forEach((p, i) => { p.forEach((v, q) => pos.writeInt16LE(round(v * 1e4), i * 6 + q * 2)); N[i].forEach((v, q) => rest.writeInt8(round(v * 127), i * 5 + q)); const [m, s] = paint(prims, p); rest.writeUInt8(m, i * 5 + 3); rest.writeUInt8(round(s * 255), i * 5 + 4) })
  T.forEach((t, i) => tri.writeUInt16LE(t, i * 2))
  info[name] = { v: P.length, t: T.length, pos: add(pos), rest: add(rest), tri: add(tri) }
}
let headJson = JSON.stringify({ muscles: MUSCLES, parts: info }); headJson += ' '.repeat((4 - (Buffer.byteLength(headJson) + 4) % 4) % 4)
const len = Buffer.alloc(4); len.writeUInt32LE(headJson.length)
const out = Buffer.concat([len, Buffer.from(headJson), ...chunks])
writeFileSync(new URL('../src/form/body.bin', import.meta.url), out)
console.log(Object.entries(info).map(([k, x]) => `${k} ${x.v}v ${x.t / 3}t`).join(', '), `| ${(out.length / 1024).toFixed(0)} KB`)
