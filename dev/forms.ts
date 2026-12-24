// Contact sheet of every movement, for checking form by eye on the dev server.
// /dev/forms.html?ids=bench,squat&t=0,1&az=60,0&w=230 shows moments, &cues shows the three tips of each exercise with their arrows, &from=10&n=20 picks a part of the list.
import { Stage } from '../src/form/scene'
import { arrowOf, GUIDES, spotOf } from '../src/form/cues'
import { distance, frameOf, MOVES, reachOf } from '../src/form/moves'
import { ex } from '../src/train/exercises'
const q = new URLSearchParams(location.search), W = Number(q.get('w') ?? 230), H = Number(q.get('h') ?? W), from = Number(q.get('from') ?? 0), ids = (q.get('ids') ?? Object.keys(MOVES).slice(from, from + Number(q.get('n') ?? 99)).join()).split(','), ts = (q.get('t') ?? '0,1').split(',').map(Number)
const c = document.createElement('canvas'), stage = new Stage(c, 1); stage.resize(W, H); await stage.ready()
for (const id of ids) {
  const m = MOVES[id], e = ex(id), f = reachOf(m); stage.clear(); stage.muscles(e.primary, e.secondary)
  const views = q.has('cues') ? GUIDES[id].cues.map(k => ({ t: k.t, az: k.az ?? m.az, tilt: k.tilt ?? m.tilt ?? 8, cue: k })) : (q.get('az') ? q.get('az')!.split(',').map(Number) : [m.az]).flatMap(az => ts.map(t => ({ t, az, tilt: Number(q.get('tilt') ?? m.tilt ?? 8), cue: null })))
  views.forEach((v, i) => {
    const { s, props } = frameOf(m, v.t), p = v.cue && spotOf(v.cue, s); stage.show(s, props); stage.look(f.mid, v.az, v.tilt, distance(f.points, f.mid, v.az, v.tilt, W / H) * Number(q.get('z') ?? 1)); stage.arrow(p ?? undefined, v.cue ? arrowOf(v.cue, s) : undefined); stage.draw()
    const out = document.createElement('canvas'), g = out.getContext('2d')!; out.width = W; out.height = H; g.drawImage(c, 0, 0)
    if (p) { const [x, y] = stage.on(p); g.beginPath(); g.arc(x * W, y * H, 6, 0, 7); g.fillStyle = '#ffc93c'; g.fill(); g.lineWidth = 1.5; g.stroke() }
    const fig = document.createElement('figure'), cap = document.createElement('figcaption'); cap.textContent = v.cue ? `${id}: ${e.cues[i]}` : `${id} ${v.t} @${v.az}`; if (v.cue) { cap.style.cssText = `font-size:9.5px;width:${W - 10}px;line-height:1.05`; } fig.append(out, cap); document.body.append(fig)
  })
}
document.title = 'done'
