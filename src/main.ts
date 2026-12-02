import './style.css'
import { Sound } from './audio'
import { Game, WIDTH, HEIGHT, CORE, FEVER_GRAZES, type GameEvent } from './game'

function element<T extends HTMLElement>(id: string) {
  return document.getElementById(id) as T
}

const canvas = element<HTMLCanvasElement>('field')
const context = canvas.getContext('2d', { alpha: false })
if (!context) throw new Error('Canvas 2D を初期化できませんでした。')
const ctx = context
const arena = element('arena')
const panel = element('panel')
const title = element('panel-title')
const subtitle = element('subtitle')
const summary = element('summary')
const action = element<HTMLButtonElement>('action')
const mute = element<HTMLButtonElement>('mute')
const pause = element<HTMLButtonElement>('pause')
const skin = element<HTMLSelectElement>('skin')
const reaction = element('reaction')
const shake = element<HTMLInputElement>('shake')
const banner = element('banner')
const score = element('score')
const graze = element('graze')
const lives = element('lives')
const livesText = element('lives-text')
const phase = element('phase')
const time = element('time')
const charge = element<HTMLProgressElement>('charge')
const chargeValue = element('charge-value')
const sound = new Sound()
const game = new Game(onGameEvent)
const storageKey = 'neon-dodge-best'
const skinKey = 'neon-dodge-skin'
const shakeKey = 'neon-dodge-shake'
const shakeDuration = 160
const movement = new Set(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's'])
const keys = new Set<string>()
const number = (value: number) => String(Math.floor(value)).padStart(6, '0')

let state: 'start' | 'playing' | 'paused' | 'dying' | 'over' = 'start'
let pointer: number | null = null
let targetX = game.x
let targetY = game.y
let bannerUntil = 0
let lastFrame = performance.now()
let best = 0
let nextHudUpdate = 0
let shakeUntil = 0
let reachedTen = false

const lines = {
  start: ['星煎餅、発進！ 焦がさないでね〜。', '私が焼いたの。ひとっ飛び、いってらっしゃい！'],
  combo: ['10連続！ ちょっと、私よりうまくない？', 'かすり10連！ そのギリギリ、私も好き〜。'],
  fever: ['星屑フィーバー！ 私までキラキラしてきた！', '星屑フィーバーだよ〜！ おこげも星にしちゃえ！'],
  hit: ['あっ、ひと口かじられた！', 'そこはおやつじゃないよ〜！'],
  over: ['おつかれ！ 私の初焼きもこんな感じだったよ〜。', '焼き上がり！ ふふ、もう一枚いっとく？'],
  record: ['新記録！ 私、拍手しすぎて手が熱い！', '最高点ぬり替えた！ お祝いに一枚焼くね〜。'],
}
const nextLine: Partial<Record<keyof typeof lines, number>> = {}
const pendingReactions: string[] = []

function takeLine(event: keyof typeof lines) {
  const index = nextLine[event] ?? 0
  nextLine[event] = (index + 1) % lines[event].length
  return lines[event][index]
}

type GrazeStar = { x: number; y: number; angle: number; speed: number; born: number }
const grazeStars: GrazeStar[] = []
const sesame = [
  [-3, -9, -0.5], [2, -8, 0.4], [-8, -2, 0.8], [8, -2, -0.3],
  [-7, 6, 0.5], [5, 7, -0.6], [8, 5, 0.9], [-9, 8, -0.2],
]


shake.checked = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
try {
  skin.value = localStorage.getItem(skinKey) === 'classic' ? 'classic' : 'senbei'
  const savedShake = localStorage.getItem(shakeKey)
  if (savedShake !== null) shake.checked = savedShake !== 'off'
  const stored = Number(localStorage.getItem(storageKey))
  if (Number.isFinite(stored) && stored > 0) best = Math.floor(stored)
} catch {
  // Storage can be unavailable in private or restricted contexts.
}

function buttonLabel(button: HTMLButtonElement, ja: string, en: string) {
  const translation = document.createElement('small')
  translation.lang = 'en'
  translation.textContent = en
  button.replaceChildren(ja, translation)
}

function showPanel(ja: string, en: string, detail: string, buttonJa: string, buttonEn: string) {
  title.textContent = ja
  subtitle.textContent = en
  summary.textContent = detail
  buttonLabel(action, buttonJa, buttonEn)
  panel.hidden = false
  title.focus({ preventScroll: true })
}

function showPhase() {
  banner.querySelector('strong')!.textContent = game.phase.ja
  banner.querySelector('small')!.textContent = game.phase.en
  bannerUntil = game.time + 1.65
}

function clearInput() {
  keys.clear()
  if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
  pointer = null
  targetX = game.x
  targetY = game.y
}

function onGameEvent(event: GameEvent) {
  if (event === 'graze' || event === 'hit' || event === 'fever') sound.effect(event)
  if (event === 'graze') {
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5 + game.grazes * 0.13) * Math.PI * 2
      grazeStars.push({ x: game.x, y: game.y, angle, speed: 42 + i * 8, born: game.time })
    }
    if (!reachedTen && game.chain === 10) {
      reachedTen = true
      pendingReactions.push(takeLine('combo'))
    }
  }
  if (event === 'fever') pendingReactions.push(takeLine('fever'))
  if (event === 'hit') {
    pendingReactions.push(takeLine('hit'))
    if (shake.checked) shakeUntil = lastFrame + shakeDuration
    if (game.lives === 0) {
      state = 'dying'
      clearInput()
      sound.setPlaying(false)
      pause.disabled = true
    }
  }
  if (event === 'phase') showPhase()
  if (event === 'over') {
    state = 'over'
    const result = Math.floor(game.score)
    const newRecord = result > best
    if (newRecord) {
      best = result
      try {
        localStorage.setItem(storageKey, String(best))
      } catch {
        // Keep the record in memory for this page session.
      }
    }
    pendingReactions.push(takeLine('over'))
    if (newRecord) pendingReactions.push(takeLine('record'))
    showPanel('終了', 'GAME OVER', `得点 ${number(result)} · 最高 ${number(best)}`, '再挑戦', 'RESTART')
  }
}

function play() {
  if (document.hidden) return
  if (state !== 'paused') {
    game.reset()
    grazeStars.length = 0
    reachedTen = false
    reaction.textContent = takeLine('start')
    sound.reset()
    showPhase()
  }
  clearInput()
  state = 'playing'
  shakeUntil = 0
  panel.hidden = true
  pause.disabled = false
  buttonLabel(pause, '休止', 'PAUSE')
  sound.unlock()
  sound.setPlaying(true)
  lastFrame = performance.now()
  updateHud()
  nextHudUpdate = lastFrame + 100
  canvas.focus({ preventScroll: true })
}

function togglePause() {
  if (state === 'paused') {
    play()
  } else if (state === 'playing') {
    state = 'paused'
    clearInput()
    sound.setPlaying(false)
    buttonLabel(pause, '再開', 'RESUME')
    showPanel('休止中', 'PAUSED', 'お茶でもひと口。準備できたら飛ぼ〜。', '再開', 'RESUME')
    updateHud()
  }
}

action.addEventListener('click', play)
pause.addEventListener('click', togglePause)
mute.addEventListener('click', () => {
  sound.setMuted(!sound.muted)
  mute.setAttribute('aria-pressed', String(sound.muted))
  if (!sound.muted) sound.unlock()
})
skin.addEventListener('focus', clearInput)
skin.addEventListener('change', () => {
  try {
    localStorage.setItem(skinKey, skin.value)
  } catch {
    // Keep the setting for this page session.
  }
  draw()
})
shake.addEventListener('change', () => {
  if (!shake.checked) shakeUntil = 0
  try {
    localStorage.setItem(shakeKey, shake.checked ? 'on' : 'off')
  } catch {
    // Keep the setting for this page session.
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') togglePause()
})
window.addEventListener('blur', clearInput)
window.addEventListener('keydown', (event) => {
  if (event.target === skin) return
  const key = event.key.toLowerCase()
  if (key === 'p' && !event.repeat) togglePause()
  if (state === 'playing' && movement.has(key)) {
    event.preventDefault()
    keys.add(key)
  }
})
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()))

function aim(event: PointerEvent) {
  const rect = canvas.getBoundingClientRect()
  targetX = (event.clientX - rect.left) * WIDTH / rect.width
  const y = event.clientY - rect.top
  const fadeDistance = Math.min(88, rect.height / 2)
  const offset = event.pointerType === 'mouse' ? 0 :
    Math.max(0, Math.min(44, (rect.height - y) * Math.min(44 / fadeDistance, 1)))
  targetY = (y - offset) * HEIGHT / rect.height
}

canvas.addEventListener('pointerdown', (event) => {
  if (state !== 'playing' || pointer !== null || event.button !== 0) return
  pointer = event.pointerId
  canvas.setPointerCapture(pointer)
  aim(event)
})
canvas.addEventListener('pointermove', (event) => {
  if (pointer === event.pointerId) aim(event)
})
function releasePointer(event: PointerEvent) {
  if (pointer === event.pointerId) pointer = null
}
canvas.addEventListener('pointerup', releasePointer)
canvas.addEventListener('pointercancel', releasePointer)
canvas.addEventListener('lostpointercapture', releasePointer)

function resize() {
  const rect = canvas.getBoundingClientRect()
  const density = Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.max(1, Math.round(rect.width * density))
  const height = Math.max(1, Math.round(rect.height * density))
  if (canvas.width === width && canvas.height === height) return false
  canvas.width = width
  canvas.height = height
  ctx.setTransform(width / WIDTH, 0, 0, height / HEIGHT, 0, 0)
  draw()
  return true
}

function watchDensity() {
  const query = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
  query.addEventListener('change', () => {
    watchDensity()
    resize()
  }, { once: true })
}

new ResizeObserver(resize).observe(canvas)
watchDensity()

function dot(x: number, y: number, radius: number, fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, 2 * Math.PI)
  ctx.fill()
}

function starPath(x: number, y: number, radius: number, rotation = 0) {
  ctx.beginPath()
  for (let point = 0; point < 10; point++) {
    const angle = rotation - Math.PI / 2 + point * Math.PI / 5
    const length = point % 2 ? radius * 0.55 : radius
    const px = x + Math.cos(angle) * length
    const py = y + Math.sin(angle) * length
    if (point === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

function drawSenbei(x: number, y: number) {
  ctx.save()
  ctx.translate(x, y)
  starPath(0, 0, 14)
  const glaze = ctx.createLinearGradient(-7, -12, 7, 10)
  glaze.addColorStop(0, '#ffe0a0')
  glaze.addColorStop(0.45, '#d9a441')
  glaze.addColorStop(1, '#955329')
  ctx.fillStyle = glaze
  ctx.fill()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#6d3d2c'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.clip()
  ctx.strokeStyle = '#fff0bf'
  ctx.lineWidth = 1.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-9, -3)
  ctx.lineTo(-5, -3)
  ctx.lineTo(-2, -8)
  ctx.stroke()
  for (const [index, [sx, sy, angle]] of sesame.entries()) {
    ctx.fillStyle = index % 3 === 0 ? '#fbe8bc' : '#623627'
    ctx.beginPath()
    ctx.ellipse(sx, sy, 1, 0.48, angle, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawGrazeStars() {
  const lifetime = 0.38
  while (grazeStars.length && game.time - grazeStars[0].born >= lifetime) grazeStars.shift()
  ctx.fillStyle = '#f6cb65'
  for (const star of grazeStars) {
    const age = game.time - star.born
    const opacity = 1 - age / lifetime
    ctx.globalAlpha = opacity
    starPath(star.x + Math.cos(star.angle) * star.speed * age,
      star.y + Math.sin(star.angle) * star.speed * age, 1.5 + opacity * 2, star.angle + age * 6)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function draw() {
  const fever = game.fever > 0
  ctx.fillStyle = fever ? '#1c0a27' : '#080813'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.save()
  const remaining = Math.max(0, shakeUntil - lastFrame)
  if (remaining > 0) {
    const amplitude = 3 * remaining / shakeDuration
    const elapsed = shakeDuration - remaining
    ctx.translate(amplitude * Math.sin(elapsed * 0.11), amplitude * Math.sin(elapsed * 0.17))
  }
  ctx.strokeStyle = fever ? '#452052' : '#18172d'
  ctx.lineWidth = 0.65
  ctx.beginPath()
  for (let x = 0; x <= WIDTH; x += 24) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x, HEIGHT)
  }
  for (let y = (game.time * 18) % 24; y < HEIGHT; y += 24) {
    ctx.moveTo(0, y)
    ctx.lineTo(WIDTH, y)
  }
  ctx.stroke()

  for (const bullet of game.bullets) {
    ctx.globalAlpha = 0.21
    dot(bullet.x, bullet.y, bullet.radius + 3, bullet.color)
    ctx.globalAlpha = 1
    dot(bullet.x, bullet.y, bullet.radius, bullet.color)
    dot(bullet.x, bullet.y, bullet.radius * 0.42, '#fff1fb')
  }
  drawGrazeStars()
  if (game.lives > 0) {
    const color = fever ? '#f89aff' : '#61f6ec'
    ctx.globalAlpha = game.invincible > 0 && Math.floor(game.invincible * 14) % 2 ? 0.4 : 1
    const classic = skin.value === 'classic'
    if (classic) {
      ctx.strokeStyle = color
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(game.x, game.y - 13)
      ctx.lineTo(game.x + 10, game.y + 9)
      ctx.lineTo(game.x, game.y + 6)
      ctx.lineTo(game.x - 10, game.y + 9)
      ctx.closePath()
      ctx.stroke()
    } else {
      drawSenbei(game.x, game.y)
      ctx.globalAlpha = 1
      dot(game.x, game.y, CORE + 1.25, '#3a2f2a')
    }
    ctx.strokeStyle = color
    ctx.shadowColor = color
    ctx.shadowBlur = 9
    dot(game.x, game.y, CORE, '#f0fffc')
    ctx.shadowBlur = 0
    if (game.grazePulse > 0) {
      ctx.globalAlpha = game.grazePulse * 2
      ctx.beginPath()
      ctx.arc(game.x, game.y, 27 - game.grazePulse * 55, 0, 2 * Math.PI)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
  ctx.restore()
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255, 59, 111, ${game.flash * 1.2})`
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
  }
}

function updateHud() {
  score.textContent = number(game.score)
  graze.textContent = `${game.grazes} ×${game.multiplier}`
  lives.textContent = '●'.repeat(game.lives) + '○'.repeat(3 - game.lives)
  livesText.textContent = `残り${game.lives}機`
  phase.textContent = `${game.phase.ja} · ${game.phase.en}`
  const seconds = Math.floor(game.time)
  time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  const fever = game.fever > 0
  charge.max = fever ? 10 : FEVER_GRAZES
  charge.value = fever ? game.fever : game.charge
  chargeValue.textContent = fever ? `×3 · ${game.fever.toFixed(1)}s` : `${game.charge} / ${FEVER_GRAZES}`
  arena.classList.toggle('fever', fever)
  banner.hidden = state !== 'playing' || game.time >= bannerUntil
}

function frame(now: number) {
  const elapsed = Math.max(0, (now - lastFrame) / 1000)
  const dt = Math.min(0.05, elapsed)
  lastFrame = now
  if (state === 'playing') {
    if (pointer === null && keys.size) {
      const dx = Number(keys.has('arrowright') || keys.has('d')) - Number(keys.has('arrowleft') || keys.has('a'))
      const dy = Number(keys.has('arrowdown') || keys.has('s')) - Number(keys.has('arrowup') || keys.has('w'))
      const distance = 260 * dt / (Math.hypot(dx, dy) || 1)
      targetX = game.x + dx * distance
      targetY = game.y + dy * distance
    }
    game.step(dt, targetX, targetY)
    if (state === 'playing') sound.update(game.fever > 0)
    if (now >= nextHudUpdate || state !== 'playing') {
      updateHud()
      nextHudUpdate = now + 100
    }
    draw()
  } else if (state === 'dying') {
    game.step(elapsed)
    if (now >= nextHudUpdate || state !== 'dying') {
      updateHud()
      nextHudUpdate = now + 100
    }
    draw()
  }
  if (pendingReactions.length) {
    reaction.textContent = pendingReactions.join(' ')
    pendingReactions.length = 0
  }
  requestAnimationFrame(frame)
}

if (!resize()) draw()
action.disabled = false
window.dispatchEvent(new Event('neon-ready'))
requestAnimationFrame(frame)
