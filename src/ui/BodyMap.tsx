import type { Muscle } from '../train/exercises'
import { tick } from '../lib/native'
// Right half of a figure around x = 0; the left half is a mirror image.
const SKIN = 'M0 6C11 6 16 14 16 27C16 36 12 43 9 47L9 56C14 60 27 62 37 66C47 69 53 78 54 91C55 104 58 116 61 130C65 146 70 168 73 190C76 199 77 209 73 215C68 219 63 213 61 205C59 196 58 190 56 184C50 166 45 150 42 134C40 122 38 114 37 106C36 120 33 134 32 148C32 162 36 174 38 188C41 212 39 240 35 262C33 274 33 282 35 293C38 311 35 331 29 351C27 361 27 369 29 376C31 384 25 388 16 387C10 387 10 380 11 372C12 352 10 330 9 310C8 296 9 284 9 274C8 250 5 222 2 204L0 204Z'
const FRONT: [Muscle, string][] = [
  ['upper_back', 'M9 51C15 59 25 62 34 65C25 67 14 67 5 70L4 61Z'],
  ['chest', 'M2 73C12 68 26 67 35 73C40 82 39 94 32 101C22 108 8 106 2 100Z'],
  ['front_delt', 'M37 69C44 71 47 78 48 90C44 93 41 88 40 82C39 77 38 73 37 69Z'],
  ['side_delt', 'M42 70C50 74 54 84 54 98C51 97 50 94 50 90C49 82 47 75 42 70Z'],
  ['biceps', 'M42 97C48 95 53 102 55 113C57 124 56 132 53 136C47 134 43 122 41 111Z'],
  ['forearms', 'M47 140C53 138 60 144 63 156C66 170 69 180 70 189C66 192 62 190 60 186C54 172 48 156 47 140Z'],
  ['abs', 'M2 109H14C16 114 16 119 15 124H2ZM2 127H15C16 132 16 137 15 142H2ZM2 145H15C16 150 15 155 14 160H2ZM2 163H14C14 172 10 186 2 196Z'],
  ['abs', 'M18 109C25 110 32 106 35 107C34 122 31 136 29 149C29 160 32 168 33 175C26 174 20 167 18 160C19 143 19 126 18 109Z'],
  ['quads', 'M19 201C26 192 35 191 36 200C39 222 37 246 32 265C28 272 22 270 20 261C17 240 15 218 19 201Z'],
  ['quads', 'M5 212C9 205 14 204 15 212C15 232 17 249 18 263C16 273 11 273 10 263C9 246 6 230 5 212Z'],
  ['calves', 'M27 293C34 301 34 318 29 338C25 340 24 326 24 312ZM11 297C15 294 16 306 16 320C16 334 14 342 13 344C11 330 10 312 11 297Z']
]
const BACK: [Muscle, string][] = [
  ['upper_back', 'M1 49L8 51C14 59 26 62 35 66C28 74 18 84 10 103L1 118Z'],
  ['rear_delt', 'M38 68C48 71 53 81 53 95C46 93 38 86 33 76Z'],
  ['upper_back', 'M31 79C37 87 41 92 40 100C32 104 21 104 13 103C17 92 24 84 31 79Z'],
  ['lats', 'M11 107C22 108 33 107 38 104C38 120 34 136 31 148C22 148 10 140 3 125Z'],
  ['triceps', 'M42 97C49 96 55 102 57 114C58 126 57 134 54 138C47 136 42 124 40 110Z'],
  ['forearms', 'M47 141C53 139 60 145 63 157C66 170 69 180 70 189C66 192 62 190 60 186C54 172 48 157 47 141Z'],
  ['lower_back', 'M2 130C10 143 20 150 29 152C29 160 31 166 32 171C21 168 9 171 2 177Z'],
  ['glutes', 'M2 182C12 172 29 171 35 180C41 194 38 208 30 214C20 218 8 216 3 208Z'],
  ['hamstrings', 'M22 221C28 221 34 218 37 213C39 236 36 256 31 276C26 276 23 262 21 246ZM7 218C12 221 16 221 19 221C19 240 20 258 17 276C12 276 10 260 9 244Z'],
  ['calves', 'M23 291C30 284 36 296 35 312C33 326 28 334 25 336C23 322 23 306 23 291ZM10 291C14 284 19 284 20 292C20 308 20 324 18 336C13 334 10 318 10 291Z']
]
/** fill returns a colour for each muscle, or undefined for resting skin. */
export function BodyMap({ side, fill, skin = 'var(--card2)', idle = 'var(--line)', h = 260, onPick, picked }: { side: 'front' | 'back'; fill: (m: Muscle) => string | undefined; skin?: string; idle?: string; h?: number; onPick?: (m: Muscle) => void; picked?: Muscle | null }) {
  const list = side === 'front' ? FRONT : BACK
  const half = <><path d={SKIN} fill={skin} />{list.map(([m, d], i) => <path key={i} d={d} fill={fill(m) ?? idle} stroke={picked === m ? 'var(--ink)' : 'none'} strokeWidth={2} style={{ transition: 'fill .5s', cursor: onPick ? 'pointer' : undefined }} onClick={onPick && (() => { tick(); onPick(m) })} />)}</>
  return <svg viewBox="-80 0 160 392" height={h} width={h * 160 / 392} role="img" aria-label={`${side} of the body`}><g>{half}</g><g transform="scale(-1 1)">{half}</g></svg>
}
