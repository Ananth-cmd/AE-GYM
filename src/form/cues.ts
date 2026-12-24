import type { Solved, V } from './rig'

/** Where a cue points: part of the body, moment of the rep (0 to 1), camera side, camera height and an arrow. */
export interface Cue { spot: Spot; t: number; az?: number; tilt?: number; arrow?: Arrow }
export interface Guide { down: boolean; lift: string; cues: [Cue, Cue, Cue]; safe: string }

const mid = (a: V, b: V, k = .5): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const SPOTS = {
  shoulder: (s: Solved) => mid(s.L.shoulder, s.L.elbow, .12), elbow: (s: Solved) => s.L.elbow, wrist: (s: Solved) => s.L.wrist, hand: (s: Solved) => s.L.grip, hand2: (s: Solved) => s.R.grip, bar: (s: Solved) => mid(s.L.grip, s.R.grip), arm: (s: Solved) => mid(s.L.shoulder, s.L.elbow, .6), fore: (s: Solved) => mid(s.L.elbow, s.L.wrist),
  blades: (s: Solved) => s.trunk.pt('chest', [0, .41, -.13]), traps: (s: Solved) => s.trunk.pt('chest', [.10, .53, -.03]), chest: (s: Solved) => s.trunk.pt('chest', [0, .39, .13]), top: (s: Solved) => s.trunk.pt('chest', [0, .46, .12]), lat: (s: Solved) => s.trunk.pt('chest', [.16, .32, -.05]),
  ribs: (s: Solved) => s.trunk.pt('belly', [0, .24, .13]), belly: (s: Solved) => s.trunk.pt('belly', [0, .13, .12]), back: (s: Solved) => s.trunk.pt('belly', [0, .13, -.12]), hip: (s: Solved) => s.trunk.pt('pelvis', [.13, .02, .05]), glutes: (s: Solved) => s.trunk.pt('pelvis', [.08, -.02, -.14]), pelvis: (s: Solved) => s.trunk.pt('pelvis', [0, .03, .12]),
  head: (s: Solved) => s.trunk.pt('head', [0, .78, .10]), chin: (s: Solved) => s.trunk.pt('head', [0, .67, .09]),
  thigh: (s: Solved) => mid(s.L.hip, s.L.knee, .6), knee: (s: Solved) => s.L.knee, knee2: (s: Solved) => s.R.knee, shin: (s: Solved) => mid(s.L.knee, s.L.ankle), heel: (s: Solved) => s.L.heel, foot: (s: Solved) => s.L.ball, foot2: (s: Solved) => s.R.ball
}
export type Spot = keyof typeof SPOTS
export const spotOf = (c: Cue, s: Solved): V => SPOTS[c.spot](s)

/** Plain letters are directions in the room, c is relative to the chest, set is shoulder blades back and down. */
const ARROWS: Record<string, [boolean, V]> = { u: [false, [0, 1, 0]], d: [false, [0, -1, 0]], f: [false, [0, 0, 1]], b: [false, [0, 0, -1]], o: [false, [1, 0, 0]], i: [false, [-1, 0, 0]], ub: [false, [0, .94, -.34]], db: [false, [0, -.7, -.7]], uf: [false, [0, .7, .7]], df: [false, [0, -.7, .7]], uo: [false, [.7, .7, 0]], bo: [false, [.7, 0, -.7]], cu: [true, [0, 1, 0]], cd: [true, [0, -1, 0]], cf: [true, [0, 0, 1]], cb: [true, [0, 0, -1]], set: [true, [0, -.75, -.66]] }
export type Arrow = keyof typeof ARROWS & string
export const arrowOf = (c: Cue, s: Solved): V | undefined => { if (!c.arrow) return; const [body, d] = ARROWS[c.arrow]; return body ? s.trunk.dir('chest', d) : d }

// id: how it lifts (a minus means the rep starts by lowering), three spots in the order of the written cues, how to stay safe.
// A spot is: place, moment, side, height, arrow. An underscore keeps the normal camera.
const R: Record<string, [string, string, string, string, string]> = {
  bench: ['-Press up', 'shoulder 0 100 14 set', 'elbow 1 14 52', 'bar .5 90 6 ub', 'Set the safety pins at chest height or use a spotter. Wrap your thumbs around the bar.'],
  db_bench: ['-Press up', 'chest 1 40 26', 'wrist 1 20 12', 'hand .3 14 16 i', 'Sit up with the dumbbells on your thighs to get off the bench. Do not drop them out to the sides.'],
  incline_db: ['-Press up', 'back 0 90 4', 'chest 1 50 20', 'elbow 1 14 48', 'If the front of your shoulder pinches, tuck your elbows more or stop a little higher.'],
  incline_bench: ['-Press up', 'top 1 78 10 d', 'shoulder 0 100 10 set', 'bar .5 88 6 d', 'Use safety pins or a spotter. Touch your chest, never bounce.'],
  smith_incline: ['-Press up', 'top 1 78 10 d', 'bar .6 88 6 d', 'shoulder .4 100 10 cb', 'Know how to turn the bar onto the hooks before you start, and set the stops.'],
  machine_press: ['+Press forward', 'hand 0 80 6', 'chest 0 40 14 cf', 'shoulder 1 70 8 set', 'Set the seat so your hands start level with mid chest, not up at your shoulders.'],
  cable_fly: ['+Squeeze in', 'shoulder 0 30 10', 'elbow 0 14 26', 'hand 1 14 26 i', 'Keep the soft bend in your elbows. Locked elbows put the load on your joints.'],
  pec_deck: ['+Squeeze in', 'elbow 0 30 6', 'chest 0 20 20 cf', 'traps 1 30 14 d', 'Limit how far back the arms go if you feel your shoulder instead of your chest.'],
  db_fly: ['-Squeeze up', 'elbow 1 14 24', 'chest 1 24 30', 'hand .7 14 14', 'Go light. Never drop below the level of the bench just to get more stretch.'],
  deficit_pushup: ['-Push up', 'chest 1 80 6 d', 'belly .5 88 6', 'shoulder .5 70 14 d', 'Use blocks that cannot slide. If your lower back sags, do it on your knees.'],
  decline_pushup: ['-Push up', 'foot 0 90 8', 'belly .4 88 6 cb', 'chest 1 74 6 d', 'Check that the chair cannot slide. Keep your head in line with your back.'],
  ohp: ['+Press up', 'glutes 0 120 6', 'bar .45 88 4 u', 'head 1 88 4 f', 'Do not lean back to finish a rep. If your ribs flare up, the weight is too heavy.'],
  db_ohp: ['+Press up', 'back 0 88 4', 'hand 0 20 6', 'elbow 0 80 10 f', 'Keep your forearms upright. Bring the dumbbells down to your thighs before you stand up.'],
  machine_ohp: ['+Press up', 'hand 0 40 6', 'back .5 88 6 b', 'hand .2 40 6 d', 'Raise the seat if the bottom position pinches your shoulders.'],
  pike: ['-Push up', 'head 1 86 6 d', 'elbow 1 40 26 b', 'foot 0 88 6', 'Lower slowly so your head only just comes near the floor. Never drop onto your neck.'],
  cable_lat: ['+Raise', 'hand 0 14 8', 'elbow .6 10 6 o', 'hand .5 14 6 d', 'Stop at shoulder height. Going higher with your thumb down can pinch the shoulder.'],
  db_lat: ['+Raise', 'arm 1 40 34 f', 'hand .7 6 6 o', 'hand 1 6 4', 'Stop at shoulder height and use a weight you can lift without swinging.'],
  machine_lat: ['+Raise', 'elbow .6 14 6 uo', 'traps 1 14 10 d', 'elbow .5 14 6 u', 'Line your shoulders up with the hinges of the machine.'],
  lean_lat: ['+Raise', 'hand2 .5 14 6', 'hand 0 10 6', 'elbow 1 10 6 o', 'Hold on to something that is bolted down.'],
  wall_lat: ['Push out', 'hand 0 20 8 o', 'arm 0 20 8 o', 'shoulder 0 20 8', 'Build the push up over two seconds and keep breathing. Ease off if it hurts.'],
  rev_pec: ['+Sweep back', 'chest 0 60 8', 'elbow .5 170 30 bo', 'hand 1 170 26', 'Use a light weight. Swinging your chest off the pad moves the work to your lower back.'],
  cable_rear: ['+Pull out', 'hand 0 10 10', 'hand .6 10 10 o', 'shoulder 0 20 22', 'Keep the elbows soft and stop when your arms are in line with your body.'],
  db_rear: ['+Sweep out', 'back 0 88 6', 'hand .6 10 12 o', 'elbow 1 10 12', 'Keep your back flat. Rest your head on a bench if your lower back gets tired.'],
  face_pull: ['+Pull to your ears', 'hand 0 80 6', 'hand 1 24 8 b', 'ribs .7 86 6', 'Light and smooth. This one is for healthy shoulders, not for records.'],
  prone_y: ['+Lift', 'hand 0 40 24', 'blades 1 120 30 cd', 'hand 1 74 10 u', 'Lift from your shoulder blades, not by bending your lower back. Look at the floor.'],
  pullup: ['+Pull up', 'elbow 0 150 2', 'elbow .5 150 4 d', 'chest 1 80 2 u', 'Do not drop into the bottom. Lower under control until your arms are long.'],
  pulldown: ['+Pull down', 'hand 0 20 6', 'top 1 78 6', 'lat 0 130 8 cu', 'Never pull the bar behind your neck.'],
  neutral_pulldown: ['+Pull down', 'hand 0 40 8', 'elbow 1 60 6 d', 'hand .5 70 6 u', 'Keep your thighs under the pad so the weight cannot lift you.'],
  chest_row: ['+Pull back', 'chest 1 70 8', 'blades 0 160 14', 'elbow 1 170 34 bo', 'Keep your chest on the pad. That protects your lower back.'],
  db_chest_row: ['+Pull up', 'chest 0 88 8', 'blades 1 165 26', 'chest 1 88 8', 'Check that the bench is locked at its angle before you lie on it.'],
  cable_row: ['+Pull in', 'blades 0 120 10 f', 'bar 1 70 8 b', 'back .5 100 6', 'Do not round your lower back to reach further. The stretch comes from your shoulder blades.'],
  bar_row: ['+Pull up', 'back 0 90 4', 'bar 1 84 6 u', 'back 1 90 4', 'Keep your back flat and your belly tight. Stop when your lower back starts to round.'],
  one_row: ['+Pull to your hip', 'hand2 0 10 14', 'hand .6 86 6 b', 'lat 0 100 14', 'Keep your back flat like a table and do not twist to get the weight up.'],
  inv_row: ['+Pull up', 'belly 0 88 6', 'chest 1 84 6 u', 'heel 0 80 6 f', 'Check that the bar or table can hold you before the first rep.'],
  towel_row: ['+Pull in', 'bar 0 70 8', 'chest .6 80 6 f', 'blades 1 130 10', 'The door must close towards you and be locked. Test it gently first.'],
  pullover: ['+Sweep down', 'hip 0 88 4 b', 'hand .7 84 4 d', 'lat 0 100 6', 'Keep your ribs down. If your lower back arches, reach a little less high.'],
  db_pullover: ['-Pull over', 'blades 0 90 8', 'hand 1 84 10 d', 'elbow .5 60 14', 'Check that the plates of the dumbbell are tight. Stop where your shoulders stop comfortably.'],
  shrug: ['+Shrug up', 'traps .5 10 6 u', 'traps 1 10 6', 'hand 0 10 6 d', 'Do not roll your shoulders or push your head forward.'],
  bayesian: ['+Curl', 'hand 0 80 6 b', 'elbow 1 80 6', 'hand .3 80 6 b', 'Start light. The biceps is stretched here, so no jerking out of the bottom.'],
  preacher: ['+Curl', 'arm 0 70 10', 'hand 0 78 8 d', 'elbow 1 70 8', 'Do not drop into the straight arm. Stop just before your elbow locks.'],
  ez_curl: ['+Curl', 'elbow .5 70 6', 'hand .4 80 6 d', 'hip .5 84 6', 'If you have to lean back, take some weight off.'],
  incline_curl: ['+Curl', 'elbow 0 80 6', 'hand 1 40 10', 'arm 0 70 6', 'Keep your shoulders back on the pad. Start with less than your usual curl weight.'],
  hammer: ['+Curl', 'hand .5 50 8 u', 'elbow .6 70 6', 'hand 1 50 8', 'Keep your wrists straight and do not swing.'],
  chinup: ['+Pull up', 'hand 0 10 4', 'chin 1 74 2 u', 'elbow .5 60 2 d', 'Lower all the way under control. Do not drop onto straight arms.'],
  towel_curl: ['+Curl', 'foot 0 50 8 d', 'thigh .5 60 8 d', 'hand .5 50 8 d', 'Lean on the wall so you cannot lose your balance.'],
  oh_cable: ['+Straighten', 'elbow 0 80 6', 'hand 0 84 6 b', 'arm .5 80 6', 'Keep your ribs down so your lower back does not arch.'],
  pushdown: ['+Press down', 'elbow .5 76 6', 'elbow 1 76 6', 'hand 0 70 6 u', 'Keep your wrists straight. Do not lean your whole body on the bar.'],
  skull: ['-Straighten', 'bar 1 86 10 b', 'arm 0 86 6', 'elbow 1 30 20 i', 'Keep the bar behind your head, not over your face. Stop if your elbows hurt.'],
  db_oh_ext: ['+Straighten', 'bar 1 30 10', 'elbow 0 80 6 u', 'bar 0 100 8 d', 'Check that the dumbbell is tight before you lift it over your head.'],
  diamond: ['-Push up', 'hand 0 14 24', 'elbow 1 30 20 b', 'knee 0 84 6', 'If your wrists hurt, put your hands a little wider or use handles.'],
  bw_ext: ['-Straighten', 'hand 0 40 12', 'elbow 1 82 6', 'foot 0 84 6 b', 'The table must not tip or slide. Push it against a wall.'],
  squat: ['-Drive up', 'belly 0 74 6', 'hip .5 90 4 db', 'thigh 1 88 2 d', 'Set the safety bars just below your lowest point. Keep your heels down and your back flat.'],
  hack: ['-Drive up', 'foot 0 80 8', 'heel 1 84 6 d', 'knee .6 40 10', 'Your lower back stays on the pad. Do not lock your knees hard at the top.'],
  smith_squat: ['-Drive up', 'foot 0 86 6 f', 'back 1 88 4', 'knee 1 40 6', 'Set the stops and keep your heels down.'],
  leg_press: ['-Press away', 'foot 0 128 16', 'back 1 88 6 d', 'knee 0 84 6', 'Stop the moment your hips curl off the seat. Never lock your knees and never push on them.'],
  goblet: ['-Drive up', 'bar 0 60 8', 'knee 1 10 8 o', 'heel 1 84 4', 'Keep your heels down and your chest tall.'],
  bulgarian: ['-Drive up', 'foot 0 84 6', 'hip .5 88 4 d', 'knee .8 10 8', 'Your front knee points where your toes point. Hold on to something if you wobble.'],
  bw_bulgarian: ['-Drive up', 'foot2 0 84 8', 'hip .5 88 4 d', 'knee .8 10 8', 'Put the chair against a wall so it cannot slide.'],
  step_up: ['+Step up', 'foot 0 84 6', 'foot .3 84 6 d', 'hip .6 80 6 d', 'Use a box that cannot tip. Step down softly, do not jump down.'],
  leg_ext: ['+Straighten', 'back 0 88 6', 'thigh 1 70 8', 'shin .5 84 6 d', 'Line your knee up with the hinge of the machine. No kicking.'],
  rev_nordic: ['-Pull up', 'hip 0 86 4', 'chest .7 86 4 b', 'thigh .5 80 6', 'Start with a small range. Stop at once if the front of your knee hurts.'],
  hip_thrust: ['+Drive up', 'blades 0 84 8', 'ribs 1 86 6 cd', 'glutes 1 84 4 u', 'Finish with your glutes, not by arching your back. Use a thick pad on the bar.'],
  bridge: ['+Drive up', 'heel 0 84 8 d', 'hip 1 20 12', 'glutes 1 84 6 u', 'If your hamstring cramps, move your foot closer to you.'],
  rdl: ['-Stand up', 'hip .5 90 4 b', 'bar .7 88 4', 'back 1 90 4', 'Keep your back flat the whole way. Stop higher if it starts to round.'],
  db_rdl: ['-Stand up', 'hand .5 80 6', 'back .8 90 4', 'thigh 1 110 4', 'Keep your back flat the whole way. Stop higher if it starts to round.'],
  deadlift: ['+Stand up', 'bar 0 88 4', 'arm 0 84 4 u', 'foot .3 86 4 d', 'Flat back before the bar leaves the floor. If it rounds, the weight is too heavy.'],
  seated_curl: ['+Curl under', 'chest 0 86 6 f', 'thigh .5 80 8 d', 'shin .5 84 6 b', 'Line your knee up with the hinge of the machine.'],
  lying_curl: ['+Curl up', 'pelvis .6 88 6 d', 'heel 1 84 8', 'shin .3 84 8 d', 'If your lower back arches, use less weight.'],
  slide_curl: ['-Pull in', 'heel 0 80 8', 'hip .5 86 6 u', 'heel .5 84 6 f', 'Start by only sliding out slowly. Sit down if your hamstring cramps.'],
  sl_rdl: ['-Stand up', 'hand 0 130 8', 'pelvis 1 175 14', 'foot2 1 88 6 b', 'Hold the wall and move slowly. Keep your back flat.'],
  calf: ['+Rise', 'heel 0 88 4 d', 'knee .5 84 4', 'foot 1 80 4 u', 'No bouncing at the bottom. Slow is safer for your Achilles tendon.'],
  press_calf: ['+Push', 'foot 0 80 8', 'heel 0 86 8 df', 'knee .5 84 6', 'Keep the safety catches in. Only the balls of your feet hold the sled.'],
  sl_calf: ['+Rise', 'foot 0 84 6', 'heel 0 88 4 d', 'hand2 .5 240 8', 'Use a step that cannot tip and keep one hand on the wall.'],
  cable_crunch: ['+Curl down', 'hip .5 88 4', 'elbow 1 84 6 db', 'belly 1 80 6', 'Pull with your abs, not with your arms or your neck.'],
  leg_raise: ['+Curl up', 'pelvis 1 80 2 u', 'foot .1 80 2', 'knee .7 74 4', 'Hang from active shoulders, not loose ones. Step down, do not drop.'],
  rev_crunch: ['+Roll up', 'glutes 1 84 8 u', 'thigh .5 84 8', 'back 0 88 6 d', 'Do not swing your legs. If your neck is tense, rest your head.'],
  plank: ['Hold', 'elbow 0 84 6 f', 'glutes 0 88 8', 'belly 0 88 6 u', 'Stop when your lower back starts to sag. A short clean hold is better.']
}
const cue = (t: string): Cue => { const [spot, at, az, tilt, arrow] = t.split(' '); return { spot: spot as Spot, t: Number(at), az: az && az !== '_' ? Number(az) : undefined, tilt: tilt && tilt !== '_' ? Number(tilt) : undefined, arrow: arrow as Arrow | undefined } }
export const GUIDES: Record<string, Guide> = Object.fromEntries(Object.entries(R).map(([id, [lift, a, b, c, safe]]) => [id, { down: lift[0] === '-', lift: lift.replace(/^[-+]/, ''), cues: [cue(a), cue(b), cue(c)], safe }]))
export const known = { spots: Object.keys(SPOTS), arrows: Object.keys(ARROWS) }
