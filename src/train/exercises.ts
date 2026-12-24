export const MUSCLES = ['chest', 'front_delt', 'side_delt', 'rear_delt', 'lats', 'upper_back', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'abs', 'lower_back'] as const
export type Muscle = typeof MUSCLES[number]
export const MUSCLE_NAME: Record<Muscle, string> = { chest: 'Chest', front_delt: 'Front delts', side_delt: 'Side delts', rear_delt: 'Rear delts', lats: 'Lats', upper_back: 'Upper back', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', abs: 'Abs', lower_back: 'Lower back' }
export type Gear = 'bar' | 'rack' | 'bench' | 'db' | 'cable' | 'machine' | 'smith' | 'pullup'
export type Setup = 'gym' | 'home_bar' | 'home_db' | 'body'
export const SETUPS: Record<Setup, { name: string; sub: string; gear: Gear[] }> = {
  gym: { name: 'Full gym', sub: 'Machines, cables, free weights', gear: ['bar', 'rack', 'bench', 'db', 'cable', 'machine', 'smith', 'pullup'] },
  home_bar: { name: 'Home rack', sub: 'Barbell, rack, bench, dumbbells', gear: ['bar', 'rack', 'bench', 'db', 'pullup'] },
  home_db: { name: 'Dumbbells', sub: 'Dumbbells and a bench', gear: ['db', 'bench'] },
  body: { name: 'Bodyweight', sub: 'A pull-up bar and the floor', gear: ['pullup'] }
}
export type Joint = 'shoulder' | 'knee' | 'low_back' | 'elbow'
/** bar: total bar weight. db: one dumbbell. stack: number on the machine. plate: plates loaded. bw: extra weight added. */
export type Load = 'bar' | 'db' | 'stack' | 'plate' | 'bw'
export interface Exercise {
  id: string; name: string; primary: Muscle[]; secondary: Muscle[]; gear: Gear[]; compound: boolean
  reps: [number, number]; inc: number; start: number; load: Load; joints: Joint[]; cues: string[]; custom?: boolean
}
type Row = [string, string, Muscle[], Muscle[], Gear[], 0 | 1, number, number, number, number, Load, Joint[], string[]]
// start = working weight as a share of bodyweight for an intermediate man, only used until there is real history
const R: Row[] = [
  // chest
  ['bench', 'Barbell bench press', ['chest'], ['triceps', 'front_delt'], ['bar', 'rack', 'bench'], 1, 5, 8, 2.5, .75, 'bar', ['shoulder'], ['Squeeze shoulder blades down and back, small arch', 'Touch mid to lower chest, elbows about 45 to 60 degrees', 'Drive feet into the floor, press up and slightly back']],
  ['db_bench', 'Dumbbell bench press', ['chest'], ['triceps', 'front_delt'], ['db', 'bench'], 1, 6, 10, 2, .3, 'db', [], ['Lower until you feel a deep stretch in the chest', 'Keep wrists stacked over elbows', 'Press up and in, stop just short of clanking']],
  ['incline_db', 'Incline dumbbell press', ['chest'], ['front_delt', 'triceps'], ['db', 'bench'], 1, 8, 12, 2, .25, 'db', [], ['Bench at about 30 degrees', 'Pause for a beat in the bottom stretch', 'Elbows slightly tucked, not flared straight out']],
  ['incline_bench', 'Incline barbell press', ['chest'], ['front_delt', 'triceps'], ['bar', 'rack', 'bench'], 1, 6, 10, 2.5, .58, 'bar', ['shoulder'], ['Bench at 30 degrees, bar to upper chest', 'Shoulder blades pinned the whole set', 'Control down for two seconds']],
  ['smith_incline', 'Smith incline press', ['chest'], ['front_delt', 'triceps'], ['smith', 'bench'], 1, 6, 10, 2.5, .55, 'bar', [], ['Set the bench so the bar lands on upper chest', 'Two seconds down, soft touch', 'Push yourself into the bench as you press']],
  ['machine_press', 'Machine chest press', ['chest'], ['triceps', 'front_delt'], ['machine'], 1, 8, 12, 5, .7, 'stack', [], ['Handles level with mid chest', 'Let the handles travel back into a full stretch', 'Safe to push very close to failure here']],
  ['cable_fly', 'Seated cable fly', ['chest'], ['front_delt'], ['cable'], 0, 10, 15, 2.5, .17, 'stack', [], ['Cables at shoulder height, seat upright', 'Open wide with a soft elbow bend, feel the stretch', 'Hug a barrel, biceps squeeze the chest together']],
  ['pec_deck', 'Pec deck', ['chest'], ['front_delt'], ['machine'], 0, 10, 15, 5, .6, 'stack', [], ['Seat so your elbows sit at chest height', 'Slow three-second stretch', 'Squeeze without shrugging']],
  ['db_fly', 'Dumbbell fly', ['chest'], ['front_delt'], ['db', 'bench'], 0, 10, 15, 1, .14, 'db', ['shoulder'], ['Soft bend in the elbows, keep it fixed', 'Stop when you feel a strong stretch', 'Go lighter than you think']],
  ['deficit_pushup', 'Deficit push-up', ['chest'], ['triceps', 'front_delt'], [], 1, 8, 20, 2.5, 0, 'bw', [], ['Hands on books or handles so your chest drops below them', 'Body in one straight line', 'Slow down, fast up']],
  ['decline_pushup', 'Feet-up push-up', ['chest'], ['front_delt', 'triceps'], [], 1, 8, 20, 2.5, 0, 'bw', [], ['Feet on a chair or bed', 'Ribs down, glutes tight', 'Full range every rep']],
  // shoulders
  ['ohp', 'Barbell overhead press', ['front_delt'], ['triceps', 'side_delt'], ['bar', 'rack'], 1, 5, 8, 2.5, .48, 'bar', ['shoulder', 'low_back'], ['Glutes and abs tight, no leaning back', 'Bar travels close to your face', 'Push your head through at the top']],
  ['db_ohp', 'Seated dumbbell press', ['front_delt'], ['triceps', 'side_delt'], ['db', 'bench'], 1, 6, 10, 2, .22, 'db', ['shoulder'], ['Bench one notch back from upright', 'Lower to about ear level', 'Elbows slightly in front of you']],
  ['machine_ohp', 'Machine shoulder press', ['front_delt'], ['triceps', 'side_delt'], ['machine'], 1, 8, 12, 5, .5, 'stack', [], ['Seat so handles start near your chin', 'Keep your back on the pad', 'Smooth, no bouncing at the bottom']],
  ['pike', 'Pike push-up', ['front_delt'], ['triceps', 'side_delt'], [], 1, 6, 15, 2.5, 0, 'bw', ['shoulder'], ['Hips high, head travels towards the floor', 'Elbows point back at 45 degrees', 'Feet on a chair to make it harder']],
  ['cable_lat', 'Cable lateral raise', ['side_delt'], [], ['cable'], 0, 12, 20, 1.25, .08, 'stack', [], ['Cable at hand height, crossing your body', 'Lead with the elbow, sweep out not up', 'Slow on the way down, that is the stretch']],
  ['db_lat', 'Dumbbell lateral raise', ['side_delt'], [], ['db'], 0, 12, 20, 1, .1, 'db', [], ['Raise slightly in front of your body', 'Push the dumbbells away towards the walls', 'Stop at shoulder height, no swinging']],
  ['machine_lat', 'Machine lateral raise', ['side_delt'], [], ['machine'], 0, 12, 20, 2.5, .35, 'stack', [], ['Push with the elbows, not the hands', 'Traps relaxed', 'Partial reps at the end are fine']],
  ['lean_lat', 'Leaning lateral raise', ['side_delt'], [], ['db'], 0, 12, 20, 1, .09, 'db', [], ['Hold a post and lean away', 'Tension stays on at the bottom', 'Same weight both sides']],
  ['wall_lat', 'Isometric wall lateral push', ['side_delt'], [], [], 0, 15, 30, 0, 0, 'bw', [], ['Push the back of your hand into a wall, arm slightly out', 'Count seconds as reps', 'Push as hard as you can without pain']],
  ['rev_pec', 'Reverse pec deck', ['rear_delt'], ['upper_back'], ['machine'], 0, 12, 20, 2.5, .4, 'stack', [], ['Chest on the pad, arms almost straight', 'Sweep out wide, do not squeeze the shoulder blades', 'Pause for a beat at the back']],
  ['cable_rear', 'Cable rear delt fly', ['rear_delt'], ['upper_back'], ['cable'], 0, 12, 20, 1.25, .07, 'stack', [], ['Cables crossed at eye level, no handles', 'Pull out and slightly down', 'Let the arm cross your body for the stretch']],
  ['db_rear', 'Bent-over rear delt fly', ['rear_delt'], ['upper_back'], ['db'], 0, 12, 20, 1, .09, 'db', [], ['Hinge until your chest faces the floor', 'Pinkies lead, sweep out wide', 'Light weight, clean reps']],
  ['face_pull', 'Face pull', ['rear_delt'], ['upper_back'], ['cable'], 0, 12, 20, 2.5, .25, 'stack', [], ['Rope at forehead height', 'Pull towards your ears, finish with knuckles back', 'Stay tall, ribs down']],
  ['prone_y', 'Prone Y raise', ['rear_delt'], ['upper_back'], [], 0, 12, 20, 0, 0, 'bw', [], ['Lie face down, arms in a Y, thumbs up', 'Lift from the shoulder blades', 'Hold the top for two seconds']],
  // back
  ['pullup', 'Pull-up', ['lats'], ['biceps', 'upper_back'], ['pullup'], 1, 5, 10, 2.5, 0, 'bw', [], ['Start from a full dead hang', 'Drive elbows down to your back pockets', 'Chest towards the bar, no kicking']],
  ['pulldown', 'Lat pulldown', ['lats'], ['biceps', 'upper_back'], ['cable'], 1, 8, 12, 5, .7, 'stack', [], ['Grip just outside shoulder width', 'Pull to your collarbone, slight lean back', 'Let the lats stretch fully at the top']],
  ['neutral_pulldown', 'Neutral-grip pulldown', ['lats'], ['biceps', 'upper_back'], ['cable'], 1, 8, 12, 5, .7, 'stack', [], ['Palms facing each other', 'Elbows tight and slightly in front', 'Two seconds up']],
  ['chest_row', 'Chest-supported row', ['upper_back'], ['lats', 'rear_delt', 'biceps'], ['machine'], 1, 8, 12, 5, .55, 'stack', [], ['Chest stays glued to the pad', 'Let the shoulder blades spread at the bottom', 'Pull elbows back at about 60 degrees']],
  ['db_chest_row', 'Incline-bench dumbbell row', ['upper_back'], ['lats', 'rear_delt', 'biceps'], ['db', 'bench'], 1, 8, 12, 2, .25, 'db', [], ['Lie face down on a low incline', 'Full stretch, then squeeze the shoulder blades', 'No heaving your chest off the bench']],
  ['cable_row', 'Seated cable row', ['upper_back', 'lats'], ['biceps', 'rear_delt'], ['cable'], 1, 8, 12, 5, .65, 'stack', [], ['Reach forward and feel the stretch', 'Pull to your belly button', 'Torso nearly still']],
  ['bar_row', 'Barbell row', ['upper_back', 'lats'], ['biceps', 'rear_delt', 'lower_back'], ['bar'], 1, 6, 10, 2.5, .62, 'bar', ['low_back'], ['Hinge to about 30 degrees above flat', 'Pull to the lower ribs', 'If you have to jerk it, drop the weight']],
  ['one_row', 'One-arm dumbbell row', ['lats'], ['upper_back', 'biceps', 'rear_delt'], ['db', 'bench'], 1, 8, 12, 2, .35, 'db', [], ['Hand and knee on the bench', 'Pull towards your hip, not your chest', 'Let the lat stretch at the bottom']],
  ['inv_row', 'Inverted row', ['upper_back'], ['lats', 'biceps', 'rear_delt'], ['pullup'], 1, 8, 15, 2.5, 0, 'bw', [], ['Body straight like a plank', 'Pull your chest to the bar', 'Feet further out makes it harder']],
  ['towel_row', 'Doorway towel row', ['upper_back'], ['lats', 'biceps'], [], 1, 12, 20, 0, 0, 'bw', [], ['Use a solid, closed door and a thick towel', 'Lean back and pull your chest in', 'Hold the squeeze for a second']],
  ['pullover', 'Cable pullover', ['lats'], [], ['cable'], 0, 10, 15, 2.5, .3, 'stack', [], ['Hinge slightly, arms long', 'Sweep the bar to your thighs', 'Big stretch overhead']],
  ['db_pullover', 'Dumbbell pullover', ['lats'], ['chest'], ['db', 'bench'], 0, 10, 15, 2, .28, 'db', ['shoulder'], ['Upper back on the bench, hips low', 'Lower behind your head until you feel the lats', 'Elbows soft']],
  ['shrug', 'Dumbbell shrug', ['upper_back'], ['forearms'], ['db'], 0, 10, 15, 2, .35, 'db', [], ['Straight up, no rolling', 'Pause at the top', 'Full stretch down']],
  // biceps
  ['bayesian', 'Bayesian cable curl', ['biceps'], ['forearms'], ['cable'], 0, 10, 15, 1.25, .15, 'stack', [], ['Face away from a low cable, arm behind you', 'Elbow stays behind your body', 'Slow stretch every rep']],
  ['preacher', 'Preacher curl', ['biceps'], ['forearms'], ['machine'], 0, 8, 12, 2.5, .3, 'stack', ['elbow'], ['Armpit snug on the pad', 'Lower almost to straight, under control', 'Do not lift your elbows']],
  ['ez_curl', 'EZ-bar curl', ['biceps'], ['forearms'], ['bar'], 0, 8, 12, 2.5, .33, 'bar', ['elbow'], ['Elbows pinned to your sides', 'Three seconds down', 'No hip swing']],
  ['incline_curl', 'Incline dumbbell curl', ['biceps'], ['forearms'], ['db', 'bench'], 0, 8, 12, 1, .14, 'db', [], ['Bench at 45 to 60 degrees, arms hang back', 'Palms up the whole way', 'Stretch at the bottom each rep']],
  ['hammer', 'Hammer curl', ['biceps', 'forearms'], [], ['db'], 0, 8, 12, 1, .18, 'db', [], ['Thumbs up', 'Elbows still', 'Squeeze the handle hard']],
  ['chinup', 'Chin-up', ['biceps', 'lats'], ['upper_back'], ['pullup'], 1, 5, 10, 2.5, 0, 'bw', ['elbow'], ['Palms towards you, shoulder width', 'Full hang to chin over bar', 'Lower for three seconds']],
  ['towel_curl', 'Self-resisted towel curl', ['biceps'], ['forearms'], [], 0, 10, 15, 0, 0, 'bw', [], ['Loop a towel under your foot and curl against it', 'Your leg sets the resistance', 'Fight the way down']],
  // triceps
  ['oh_cable', 'Overhead cable extension', ['triceps'], [], ['cable'], 0, 10, 15, 2.5, .25, 'stack', [], ['Face away from the cable, elbows by your ears', 'Deep bend for the stretch', 'Only the forearms move']],
  ['pushdown', 'Triceps pushdown', ['triceps'], [], ['cable'], 0, 10, 15, 2.5, .32, 'stack', [], ['Elbows pinned slightly in front', 'Lock out fully', 'Let it rise to a full bend']],
  ['skull', 'EZ-bar skull crusher', ['triceps'], [], ['bar', 'bench'], 0, 8, 12, 2.5, .3, 'bar', ['elbow'], ['Lower behind your head, not to your nose', 'Upper arms angled slightly back', 'Smooth, elbows in']],
  ['db_oh_ext', 'Overhead dumbbell extension', ['triceps'], [], ['db'], 0, 10, 15, 2, .24, 'db', ['elbow'], ['Both hands on one dumbbell', 'Elbows point up', 'Deep stretch behind your head']],
  ['diamond', 'Close-grip push-up', ['triceps'], ['chest', 'front_delt'], [], 1, 8, 20, 2.5, 0, 'bw', [], ['Hands just inside shoulder width', 'Elbows brush your ribs', 'Knees down if form breaks']],
  ['bw_ext', 'Bodyweight triceps extension', ['triceps'], [], [], 0, 8, 15, 0, 0, 'bw', ['elbow'], ['Hands on a table edge, body straight', 'Bend only at the elbows', 'Step back to make it harder']],
  // quads and glutes
  ['squat', 'Barbell back squat', ['quads'], ['glutes', 'lower_back'], ['bar', 'rack'], 1, 5, 8, 5, .95, 'bar', ['knee', 'low_back'], ['Big breath into your belly before each rep', 'Hips and knees bend together', 'Thighs at least parallel, drive the floor away']],
  ['hack', 'Hack squat', ['quads'], ['glutes'], ['machine'], 1, 6, 10, 5, .9, 'plate', ['knee'], ['Feet lower on the platform for more quads', 'Go as deep as you can with heels down', 'Two seconds down, no bounce']],
  ['smith_squat', 'Smith squat', ['quads'], ['glutes'], ['smith'], 1, 6, 10, 5, .8, 'bar', ['knee'], ['Feet slightly forward', 'Torso upright, deep knee bend', 'Control the bottom']],
  ['leg_press', 'Leg press', ['quads'], ['glutes'], ['machine'], 1, 8, 12, 10, 1.6, 'plate', [], ['Feet mid platform, shoulder width', 'Bring knees towards your chest without your hips lifting', 'Never slam the knees locked']],
  ['goblet', 'Goblet squat', ['quads'], ['glutes'], ['db'], 1, 8, 15, 2, .32, 'db', [], ['Hold the dumbbell at your chest', 'Elbows inside your knees at the bottom', 'Raise your heels on a plate for more quads']],
  ['bulgarian', 'Bulgarian split squat', ['quads', 'glutes'], [], ['db', 'bench'], 1, 8, 12, 2, .18, 'db', [], ['Back foot on a bench, front foot well forward', 'Drop straight down', 'Same reps each leg, weaker side first']],
  ['bw_bulgarian', 'Bodyweight split squat', ['quads', 'glutes'], [], [], 1, 10, 20, 2.5, 0, 'bw', [], ['Back foot on a chair', 'Three seconds down', 'Hold a backpack once 20 is easy']],
  ['step_up', 'High step-up', ['quads', 'glutes'], [], [], 1, 10, 20, 2.5, 0, 'bw', [], ['Use a stable step at knee height or lower', 'Push through the top foot only', 'Lower slowly']],
  ['leg_ext', 'Leg extension', ['quads'], [], ['machine'], 0, 10, 15, 5, .55, 'stack', ['knee'], ['Lean back slightly to stretch the thigh', 'Squeeze at the top', 'Slow on the way down']],
  ['rev_nordic', 'Reverse Nordic', ['quads'], [], [], 0, 8, 15, 2.5, 0, 'bw', ['knee'], ['Kneel on a pad, hips locked straight', 'Lean back as far as you control', 'Pull yourself up with your thighs']],
  ['hip_thrust', 'Barbell hip thrust', ['glutes'], ['hamstrings'], ['bar', 'bench'], 1, 8, 12, 5, 1, 'bar', [], ['Shoulder blades on the bench edge', 'Chin tucked, ribs down', 'Pause and squeeze at the top']],
  ['bridge', 'Single-leg glute bridge', ['glutes'], ['hamstrings'], [], 0, 10, 20, 2.5, 0, 'bw', [], ['Drive through the heel', 'Keep your hips level', 'One-second squeeze on top']],
  // posterior chain
  ['rdl', 'Romanian deadlift', ['hamstrings'], ['glutes', 'lower_back'], ['bar'], 1, 6, 10, 5, .85, 'bar', ['low_back'], ['Push your hips back, soft knees', 'Bar slides down your thighs to mid shin', 'Stop when your hips stop moving back']],
  ['db_rdl', 'Dumbbell Romanian deadlift', ['hamstrings'], ['glutes', 'lower_back'], ['db'], 1, 8, 12, 2, .35, 'db', ['low_back'], ['Dumbbells close to your legs', 'Flat back, hips back', 'Feel the hamstrings load up']],
  ['deadlift', 'Deadlift', ['hamstrings', 'glutes'], ['lower_back', 'upper_back', 'quads'], ['bar'], 1, 3, 5, 5, 1.15, 'bar', ['low_back'], ['Bar over mid foot, shins close', 'Pull the slack out before you lift', 'Push the floor away, stand tall']],
  ['seated_curl', 'Seated leg curl', ['hamstrings'], [], ['machine'], 0, 8, 12, 5, .5, 'stack', [], ['Lean forward to stretch the hamstrings', 'Thighs locked under the pad', 'Three seconds back up']],
  ['lying_curl', 'Lying leg curl', ['hamstrings'], [], ['machine'], 0, 8, 12, 5, .4, 'stack', [], ['Hips pressed into the pad', 'Curl all the way', 'Slow stretch down']],
  ['slide_curl', 'Sliding leg curl', ['hamstrings'], ['glutes'], [], 0, 8, 15, 0, 0, 'bw', [], ['Heels on a towel on a smooth floor', 'Hips high the whole time', 'Slide out slowly, pull back in']],
  ['sl_rdl', 'Single-leg Romanian deadlift', ['hamstrings', 'glutes'], ['lower_back'], [], 1, 10, 15, 2.5, 0, 'bw', [], ['Hold a wall lightly for balance', 'Hips square to the floor', 'Reach long, stand tall']],
  // calves
  ['calf', 'Standing calf raise', ['calves'], [], ['machine'], 0, 8, 12, 5, .9, 'stack', [], ['Two-second pause in the bottom stretch', 'Knees straight', 'All the way up on the big toe']],
  ['press_calf', 'Leg press calf raise', ['calves'], [], ['machine'], 0, 10, 15, 10, 1.1, 'plate', [], ['Balls of the feet on the platform edge', 'Deep stretch, then push', 'Keep the safety catches on']],
  ['sl_calf', 'Single-leg calf raise', ['calves'], [], [], 0, 10, 20, 2.5, 0, 'bw', [], ['Stand on a step edge', 'Heel drops below the step', 'Hold a dumbbell when it gets easy']],
  // core
  ['cable_crunch', 'Cable crunch', ['abs'], [], ['cable'], 0, 10, 15, 2.5, .45, 'stack', [], ['Hips stay still, only your spine curls', 'Elbows towards your thighs', 'Breathe out hard at the bottom']],
  ['leg_raise', 'Hanging leg raise', ['abs'], ['forearms'], ['pullup'], 0, 8, 15, 0, 0, 'bw', [], ['Curl your pelvis up, not just your legs', 'No swinging', 'Bend your knees to make it easier']],
  ['rev_crunch', 'Reverse crunch', ['abs'], [], [], 0, 10, 20, 0, 0, 'bw', [], ['Roll your hips off the floor', 'Lower slowly', 'Lower back stays close to the floor']],
  ['plank', 'Long-lever plank', ['abs'], [], [], 0, 20, 45, 0, 0, 'bw', [], ['Elbows slightly ahead of your shoulders', 'Squeeze glutes, tuck hips', 'Count seconds as reps']]
]
export const EXERCISES: Exercise[] = R.map(([id, name, primary, secondary, gear, c, lo, hi, inc, start, load, joints, cues]) => ({ id, name, primary, secondary, gear, compound: !!c, reps: [lo, hi], inc, start, load, joints, cues }))
const map = new Map(EXERCISES.map(e => [e.id, e]))
export const registerCustom = (list: Exercise[]) => list.forEach(e => map.set(e.id, e))
export const ex = (id: string): Exercise => map.get(id) ?? { id, name: id, primary: [], secondary: [], gear: [], compound: false, reps: [8, 12], inc: 2.5, start: 0, load: 'stack', joints: [], cues: [] }
export const known = (id: string) => map.has(id)
export const usable = (e: Exercise, setup: Setup, avoid: Joint[] = []) => e.gear.every(g => SETUPS[setup].gear.includes(g)) && !e.joints.some(j => avoid.includes(j))
/** Good stand-ins: same main muscle, same kind of movement first. */
export const swapsFor = (id: string, setup: Setup, avoid: Joint[] = []) => {
  const e = ex(id)
  return EXERCISES.filter(x => x.id !== id && usable(x, setup, avoid) && x.primary.some(m => e.primary.includes(m)))
    .sort((a, b) => Number(b.compound === e.compound) - Number(a.compound === e.compound) || Number(b.primary[0] === e.primary[0]) - Number(a.primary[0] === e.primary[0]))
}
export const formVideo = (e: Exercise) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`Jeff Nippard ${e.name} technique`)}`
