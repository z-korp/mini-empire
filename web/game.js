// Affichage et entrées. Toutes les règles sont dans sim/*.blood.
const { instance } = await WebAssembly.instantiateStreaming(fetch('mini.wasm'))
const sim = instance.exports

// Disposition de `Game` (sim/game.blood), en entiers de 32 bits.
const TICK = 2, WINNER = 3, SIDES = 4, SIDE = 14, UNITS = 32, UNIT = 14, BUILDINGS = 1152, BUILDING = 16, NODES = 1664, NODE = 4, END = 1712
if (sim.mini_size() !== END * 4) throw new Error('mini.wasm et game.js ne correspondent pas')
const game = sim.blood_alloc(END * 4, 16) >>> 0
const read = () => new Int32Array(sim.memory.buffer, game, END)

const unit = (s, i) => { const [hp, side, kind, job, x, y, , , target, , load, cargo, cooldown] = s.subarray(UNITS + i * UNIT); return { i, hp, side, kind, job, x, y, target, load, cargo, cooldown } }
const building = (s, i) => { const [hp, side, kind, x, y, left, waiting, progress, cooldown, aim, , item] = s.subarray(BUILDINGS + i * BUILDING); return { hp, side, kind, x, y, left, waiting, progress, cooldown, aim, item } }
const units = s => Array.from({ length: 80 }, (_, i) => unit(s, i)).filter(u => u.hp > 0)
const buildings = s => Array.from({ length: 32 }, (_, i) => building(s, i)).filter(b => b.hp > 0)

const STRIKE = 6, RAZE = 7
const FIRE_TICK = 5000
const NAMES = ['Villageois', 'Lancier', 'Archer', 'Cavalier', 'Second âge', 'Maison', 'Caserne']
const KEYS = ['V', 'L', 'A', 'C', 'E', 'M', 'K']
const ANSWERS = ['', 'Pas assez de ressources.', 'Population au maximum : bâtissez une maison.', 'Il faut une caserne terminée.', 'File pleine, ou aucun villageois libre.', 'Emplacement impossible.', 'Déjà lancé.']
const TEAM = [['#2f62d0', '#9dbcf5'], ['#c8372d', '#f5aaa0']]
const RADIUS = [34, 18, 26], SITE_HP = [1400, 250, 500]

const $ = id => document.getElementById(id)
const canvas = $('map'), ctx = canvas.getContext('2d'), panel = $('panel')
ctx.scale(2, 2)

let before = read().slice(), now = before
let running = false, last = 0, lag = 0, orders = []
let selected = new Set(), drag = null, placing = 0, mouse = { x: 0, y: 0 }

const buttons = NAMES.map((name, item) => {
  const b = document.createElement('button')
  const costs = [[0, 'nourriture'], [1, 'bois']].map(([w, label]) => [sim.mini_cost(item, w), label]).filter(([n]) => n)
  b.innerHTML = `${name} <kbd>${KEYS[item]}</kbd><small>${costs.map(c => c.join(' ')).join(', ')}</small>`
  b.onclick = () => use(item)
  $('info').before(b)
  return b
})

let hush = 0
function say(text) {
  $('info').textContent = text
  hush = performance.now() + 3000
}

function use(item) {
  if (!running) return
  if (item >= 5) placing = placing === item ? 0 : item
  else say(ANSWERS[sim.mini_train(game, item)] || `${NAMES[item]} : commandé.`)
}

function start() {
  const seed = Number(new URLSearchParams(location.search).get('graine')) || crypto.getRandomValues(new Uint32Array(1))[0]
  sim.mini_new(game, seed, 0)
  before = now = read().slice()
  selected.clear()
  orders = []
  placing = lag = 0
  drag = null
  running = true
  last = performance.now()
  panel.close()
}

function finish(winner) {
  running = false
  $('title').textContent = ['', 'Victoire !', 'Défaite', 'Égalité'][winner]
  const made = s => NAMES.slice(1, 4).map((n, k) => count(now[SIDES + s * SIDE + 11 + k], n)).join(', ')
  $('text').innerHTML = `<p>${['', 'Le forum rouge est tombé', 'Votre forum est tombé', 'Les deux forums sont tombés ensemble'][winner]} après ${time(now[TICK])}.</p><p>Vous avez formé ${made(0)}.<br>L'ordinateur a formé ${made(1)}.</p>`
  $('play').textContent = 'Rejouer'
  panel.showModal()
}

const count = (n, name) => `${n} ${name.toLowerCase()}${n > 1 && !name.endsWith('s') ? 's' : ''}`
const time = ticks => `${Math.floor(ticks / 1200)}:${String(Math.floor(ticks / 20) % 60).padStart(2, '0')}`

// ── Entrées ──

const at = e => {
  const r = canvas.getBoundingClientRect()
  return { x: (e.clientX - r.left) * 960 / r.width, y: (e.clientY - r.top) * 600 / r.height }
}
const mine = () => units(now).filter(u => u.side === 0)

canvas.onpointerdown = e => {
  if (!running || e.button !== 0) return
  mouse = at(e)
  if (placing) {
    const answer = sim.mini_build(game, placing, mouse.x * 16, mouse.y * 16)
    say(ANSWERS[answer] || `${NAMES[placing]} : chantier posé.`)
    if (answer === 0) placing = 0
    return
  }
  canvas.setPointerCapture(e.pointerId)
  drag = mouse
}
canvas.onpointermove = e => { mouse = at(e) }
canvas.onpointerup = e => {
  if (!drag || e.button !== 0) return
  mouse = at(e)
  const [x1, x2] = [drag.x, mouse.x].sort((a, b) => a - b), [y1, y2] = [drag.y, mouse.y].sort((a, b) => a - b)
  drag = null
  let hit
  if (x2 - x1 < 5 && y2 - y1 < 5) {
    const far = u => Math.hypot(u.x / 16 - mouse.x, u.y / 16 - mouse.y)
    hit = mine().filter(u => far(u) < 14).sort((a, b) => far(a) - far(b)).slice(0, 1)
  } else {
    hit = mine().filter(u => u.x / 16 >= x1 && u.x / 16 <= x2 && u.y / 16 >= y1 && u.y / 16 <= y2)
    // Un rectangle qui contient des soldats laisse les villageois à leur travail.
    if (hit.some(u => u.kind > 0)) hit = hit.filter(u => u.kind > 0)
  }
  selected = new Set(hit.map(u => u.i))
  hush = 0
}
canvas.onpointercancel = () => { drag = null }
canvas.oncontextmenu = e => {
  e.preventDefault()
  if (placing) { placing = 0; return }
  if (!running || !selected.size) return
  const p = at(e)
  let rank = 0
  for (const i of selected) sim.mini_order(game, i, p.x * 16, p.y * 16, rank++)
  orders.push({ ...p, life: 1 })
}
addEventListener('keydown', e => {
  if (e.key === 'Escape') placing = 0
  const item = KEYS.indexOf(e.key.toUpperCase())
  if (item >= 0 && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) use(item)
})
$('play').onclick = start
panel.oncancel = e => e.preventDefault()

// ── Dessin ──

const disc = (x, y, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill() }
const shape = (points, fill) => { ctx.fillStyle = fill; ctx.beginPath(); points.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.fill() }
const line = (x1, y1, x2, y2, color, width) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke() }
const bar = (x, y, w, part, color) => { ctx.fillStyle = '#0007'; ctx.fillRect(x - w / 2, y, w, 4); ctx.fillStyle = color; ctx.fillRect(x - w / 2, y, w * Math.min(1, part), 4) }

function drawNode(n) {
  const [amount, kind, x16, y16] = now.subarray(NODES + n * NODE)
  if (amount <= 0) return
  const x = x16 / 16, y = y16 / 16
  const count = 3 + Math.ceil(amount / 200)
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + n, r = 5 + 3.2 * i, px = x + Math.cos(a) * r * .8, py = y + Math.sin(a) * r * .6
    if (kind) {
      line(px, py, px, py + 9, '#6b4a2b', 3)
      shape([[px - 9, py + 3], [px, py - 15], [px + 9, py + 3]], i % 2 ? '#2f6a35' : '#275a2d')
    } else {
      disc(px, py, 7, '#4f8a3a')
      disc(px - 2, py - 1, 2.2, '#d6324a')
      disc(px + 3, py + 2, 2.2, '#d6324a')
    }
  }
}

function drawBuilding(b, burning) {
  const x = b.x / 16, y = b.y / 16, r = RADIUS[b.kind], [color, light] = TEAM[b.side], w = r * .85
  ctx.globalAlpha = b.left ? .55 : 1
  ctx.fillStyle = '#0003'; ctx.fillRect(x - w + 4, y - w * .3 + 4, w * 2, w * 1.2)
  ctx.fillStyle = '#e8dcc0'; ctx.fillRect(x - w, y - w * .3, w * 2, w * 1.1)
  shape([[x - w - 4, y - w * .25], [x, y - r], [x + w + 4, y - w * .25]], color)
  ctx.fillStyle = '#5a4632'; ctx.fillRect(x - r * .16, y + w * .25, r * .32, w * .55)
  if (b.kind === 0) for (const s of [-1, 1]) { ctx.fillStyle = light; ctx.fillRect(x + s * w * .62 - 3, y - w * .1, 6, w * .9) }
  if (b.kind === 2) { line(x - 9, y - 2, x + 9, y + 12, color, 3); line(x + 9, y - 2, x - 9, y + 12, color, 3) }
  ctx.globalAlpha = 1
  if (burning) for (let i = 0; i < 4; i++) {
    const h = 10 + 6 * Math.sin(performance.now() / 90 + i * 2), fx = x - 21 + i * 14
    shape([[fx - 5, y - 8], [fx, y - 8 - h], [fx + 5, y - 8]], i % 2 ? '#ffb02e' : '#f2541b')
  }
  if (b.hp < SITE_HP[b.kind]) bar(x, y - r - 9, r * 1.6, b.hp / SITE_HP[b.kind], b.side ? '#ff6b5e' : '#6fe07a')
  if (b.waiting && b.side === 0) {
    bar(x, y + r + 2, r * 1.6, b.progress / sim.mini_delay(b.item), '#ffd75e')
    ctx.fillStyle = '#fff'; ctx.font = '11px system-ui'; ctx.textAlign = 'center'
    ctx.fillText(`${NAMES[b.item]}${b.waiting > 1 ? ` +${b.waiting - 1}` : ''}`, x, y + r + 18)
  }
}

function drawUnit(u, part, old) {
  const near = old && Math.abs(old.x - u.x) + Math.abs(old.y - u.y) < 300 ? old : u
  const x = (near.x + (u.x - near.x) * part) / 16, y = (near.y + (u.y - near.y) * part) / 16
  const [color, light] = TEAM[u.side], age = now[SIDES + u.side * SIDE + 2]
  ctx.fillStyle = '#0003'; ctx.beginPath(); ctx.ellipse(x, y + 7, u.kind === 3 ? 11 : 7, 3, 0, 0, 7); ctx.fill()
  if (selected.has(u.i) && u.side === 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y + 5, 13, 8, 0, 0, 7); ctx.stroke() }
  const face = u.side ? -1 : 1
  if (u.kind === 3) {
    ctx.fillStyle = '#6e4a2c'; ctx.beginPath(); ctx.ellipse(x, y + 2, 11, 5.5, 0, 0, 7); ctx.fill()
    disc(x + 11 * face, y - 3, 3.8, '#6e4a2c')
    disc(x, y - 4, 5.5, color)
  } else {
    disc(x, y + 1, u.kind ? 7 : 6, u.kind ? color : light)
  }
  disc(x, y - (u.kind === 3 ? 11 : 7), 3.4, '#f0cfa5')
  if (u.kind === 1) line(x + 8 * face, y + 8, x + 8 * face, y - 15, '#f7f2e2', 2)
  if (u.kind === 2) { ctx.strokeStyle = '#f7f2e2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 4 * face, y, 8, face > 0 ? -1.2 : 1.94, face > 0 ? 1.2 : 4.34); ctx.stroke() }
  if (u.kind === 0 && u.load) disc(x + 6, y - 1, 3, u.cargo ? '#7a5230' : '#d6324a')
  if (u.kind && age > 1) shape([[x - 4, y - (u.kind === 3 ? 14 : 10)], [x, y - (u.kind === 3 ? 20 : 16)], [x + 4, y - (u.kind === 3 ? 14 : 10)]], '#ffd75e')
  const max = sim.mini_max_hp(u.kind, age)
  if (u.hp < max) bar(x, y - 23, 18, u.hp / max, u.side ? '#ff6b5e' : '#6fe07a')
}

// Une flèche part à chaque recharge : `cooldown` vaut 20 au moment du tir.
function drawArrow(from, to, cooldown) {
  if (!to || to.hp <= 0 || cooldown < 14) return
  const t = (21 - cooldown) / 7, x = (from.x + (to.x - from.x) * t) / 16, y = (from.y + (to.y - from.y) * t) / 16
  const a = Math.atan2(to.y - from.y, to.x - from.x)
  line(x, y, x - Math.cos(a) * 11, y - Math.sin(a) * 11, '#fffbe8', 2)
}

function drawGround() {
  ctx.fillStyle = '#86b35f'; ctx.fillRect(0, 0, 960, 600)
  ctx.strokeStyle = '#a9bd74'; ctx.lineWidth = 34; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(140, 450); ctx.bezierCurveTo(330, 420, 330, 250, 480, 300); ctx.bezierCurveTo(630, 350, 630, 180, 820, 150); ctx.stroke()
  ctx.lineCap = 'butt'
  for (let i = 0; i < 90; i++) disc(i * 397 % 960, i * 211 % 600, 2, '#7aa655')
}

function draw(part) {
  drawGround()
  for (let n = 0; n < 12; n++) drawNode(n)
  const sites = buildings(now), burning = now[TICK] > FIRE_TICK
  for (const b of sites) drawBuilding(b, burning && b.kind === 0)
  const all = units(now).sort((a, b) => a.y - b.y)
  for (const u of all) drawUnit(u, part, unit(before, u.i))
  for (const u of all) if (u.kind === 2 && (u.job === STRIKE || u.job === RAZE)) drawArrow(u, u.job === STRIKE ? unit(now, u.target) : building(now, u.target), u.cooldown)
  for (const b of sites) if (b.kind === 0 && b.cooldown) drawArrow(b, unit(now, b.aim), b.cooldown)
  orders = orders.filter(o => (o.life -= .03) > 0)
  for (const o of orders) { ctx.strokeStyle = `rgba(255,255,255,${o.life})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(o.x, o.y, 4 + 12 * o.life, 0, 7); ctx.stroke() }
  if (placing) {
    const ok = sim.mini_fits(game, placing, mouse.x * 16, mouse.y * 16)
    ctx.globalAlpha = .5; disc(mouse.x, mouse.y, RADIUS[placing - 4], ok ? '#6fe07a' : '#ff6b5e'); ctx.globalAlpha = 1
  }
  if (drag) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(drag.x, drag.y, mouse.x - drag.x, mouse.y - drag.y) }
}

function status() {
  const [food, wood, age] = now.subarray(SIDES), tick = now[TICK]
  $('food').textContent = food
  $('wood').textContent = wood
  $('pop').textContent = `${sim.mini_population(game)} / ${sim.mini_housing(game)}`
  $('age').textContent = age
  $('clock').textContent = tick > FIRE_TICK ? `${time(tick)} : les forums brûlent !` : `${time(tick)}, incendie à ${time(FIRE_TICK)}`
  buttons.forEach((b, i) => {
    b.classList.toggle('poor', food < sim.mini_cost(i, 0) || wood < sim.mini_cost(i, 1) || (i === 4 && age > 1))
    b.classList.toggle('on', placing === i && i > 0)
  })
  if (performance.now() < hush) return
  const kinds = [0, 0, 0, 0]
  for (const u of mine()) if (selected.has(u.i)) kinds[u.kind]++
  const list = kinds.map((n, k) => n && count(n, NAMES[k])).filter(Boolean).join(', ')
  $('info').textContent = placing ? `${NAMES[placing]} : cliquez sur la carte, Échap pour annuler.` : list
}

function frame(t) {
  if (running) {
    lag = Math.min(lag + t - last, 250)
    last = t
    while (lag >= 50 && !now[WINNER]) {
      before = now
      sim.mini_step(game)
      now = read().slice()
      lag -= 50
      for (const i of selected) if (now[UNITS + i * UNIT] <= 0) selected.delete(i)
    }
    if (now[WINNER]) finish(now[WINNER])
  }
  draw(running ? lag / 50 : 1)
  status()
  requestAnimationFrame(frame)
}

sim.mini_new(game, 1, 0)
before = now = read().slice()
panel.showModal()
requestAnimationFrame(frame)
