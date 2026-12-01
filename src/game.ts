export const WIDTH = 360
export const HEIGHT = 500
export const CORE = 4
export const BULLET_CAP = 240
export const FEVER_GRAZES = 12
const GRAZE_RADIUS = 25
const DEATH_DURATION = 0.5
const DEATH_SPEED = 0.35

export const phases = [
  { start: 0, ja: '光雨', en: 'RAIN', color: '#ff63ab', interval: 0.40 },
  { start: 22, ja: '螺旋', en: 'SPIRAL', color: '#b39aff', interval: 0.24 },
  { start: 45, ja: '扇波', en: 'FAN WAVE', color: '#5fe9fa', interval: 0.63 },
  { start: 68, ja: '交差', en: 'CROSS', color: '#ff987d', interval: 0.43 },
  { start: 78, ja: '渦', en: 'VORTEX', color: '#dc83ff', interval: 0.10 },
  { start: 90, ja: '極光', en: 'OVERTURE', color: '#ffc17e', interval: 0.31 },
]

type Bullet = {
  x: number; y: number; vx: number; vy: number; radius: number; color: string
  touching: boolean; spent: boolean; removed: boolean
}
export type GameEvent = 'graze' | 'hit' | 'fever' | 'phase' | 'over'
export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))

export class Game {
  readonly bullets: Bullet[] = []
  readonly pool = Array.from({ length: BULLET_CAP }, (): Bullet => ({
    x: 0, y: 0, vx: 0, vy: 0, radius: 0, color: '', touching: false, spent: false, removed: false,
  }))

  x = WIDTH / 2
  y = HEIGHT - 64
  time = 0
  score = 0
  lives = 3
  grazes = 0
  chain = 0
  charge = 0
  fever = 0
  invincible = 0
  flash = 0
  grazePulse = 0
  phaseIndex = 0
  private cooldown = 0.45
  private volley = 0
  private deathElapsed = 0

  constructor(private emit: (event: GameEvent) => void) {}

  get phase() { return phases[this.phaseIndex] }
  get multiplier() { return 1 + Math.min(4, Math.floor(this.chain / 4)) }
  get feverBonus() { return this.fever > 0 ? 3 : 1 }

  reset() {
    while (this.bullets.length) this.recycle(this.bullets.length - 1)
    this.x = WIDTH / 2
    this.y = HEIGHT - 64
    this.time = this.score = this.grazes = this.chain = this.charge = this.fever = 0
    this.invincible = this.flash = this.grazePulse = this.phaseIndex = this.volley = 0
    this.lives = 3
    this.cooldown = 0.45
    this.deathElapsed = 0
  }

  private spawn(x: number, y: number, angle: number, speed: number, radius = 4) {
    const bullet = this.pool.pop()
    if (!bullet) return
    bullet.x = x
    bullet.y = y
    bullet.vx = Math.cos(angle) * speed
    bullet.vy = Math.sin(angle) * speed
    bullet.radius = radius
    bullet.color = this.phase.color
    bullet.touching = bullet.spent = bullet.removed = false
    this.bullets.push(bullet)
  }

  private recycle(index: number) {
    const bullet = this.bullets[index]
    const last = this.bullets.pop()!
    if (index < this.bullets.length) this.bullets[index] = last
    this.pool.push(bullet)
  }

  private pattern(difficulty: number) {
    const speed = 104 + 78 * difficulty
    const down = Math.PI / 2
    const overture = this.phaseIndex === phases.length - 1
    const pattern = overture ? Math.floor(this.volley / 12) % this.phaseIndex : this.phaseIndex
    const wave = Math.sin(this.volley * 0.39)

    switch (pattern) {
      case 0:
        for (let lane = 0; lane < 3; lane++) {
          const x = lane * 120 + 12 + Math.random() * 96
          this.spawn(x, -8, down + wave * 0.14, speed + Math.random() * 25)
        }
        break
      case 1: {
        const angle = this.volley * 0.30
        for (let arm = 0; arm < 4; arm++) {
          this.spawn(WIDTH / 2 + wave * 24, 72, angle + arm * Math.PI / 2, speed)
        }
        break
      }
      case 2:
        for (let ray = -4; ray <= 4; ray++) {
          this.spawn(WIDTH / 2 + wave * 91, 38, down + wave * 0.32 + ray * 0.16, speed, 4.5)
        }
        break
      case 3: {
        const y = 22 + (this.volley % 6) * 40
        for (let row = 0; row < 3; row++) {
          this.spawn(-8, y + row * 23, 0.46, speed)
          this.spawn(WIDTH + 8, y + (2 - row) * 23, Math.PI - 0.46, speed)
        }
        break
      }
      case 4: {
        const turn = overture ? this.volley % 12 : this.volley
        const angle = turn * (0.16 + 0.0006 * turn)
        for (let arm = 0; arm < 2; arm++) {
          this.spawn(WIDTH / 2, HEIGHT * 0.32, angle + arm * Math.PI, speed)
        }
        break
      }
    }
    this.volley++
  }

  private graze(at: number, feverUntil: number) {
    const inFever = at < feverUntil
    this.grazes++
    this.chain++
    this.score += 35 * this.multiplier * (inFever ? 3 : 1)
    this.grazePulse = 0.24
    this.emit('graze')
    if (!inFever && ++this.charge === FEVER_GRAZES) {
      this.charge = 0
      this.fever = 10
      this.emit('fever')
      return at + 10
    }
    return feverUntil
  }

  step(dt: number, targetX = this.x, targetY = this.y) {
    if (this.lives === 0) {
      if (this.deathElapsed >= DEATH_DURATION) return
      const elapsed = Math.min(dt, DEATH_DURATION - this.deathElapsed)
      const slowed = elapsed * DEATH_SPEED
      this.deathElapsed += elapsed
      this.flash = Math.max(0, this.flash - slowed)
      const bulletTime = slowed - Math.min(slowed, this.fever) * 0.24
      this.fever = Math.max(0, this.fever - slowed)
      for (const bullet of this.bullets) {
        bullet.x += bullet.vx * bulletTime
        bullet.y += bullet.vy * bulletTime
      }
      if (DEATH_DURATION - this.deathElapsed < 1e-9) {
        this.deathElapsed = DEATH_DURATION
        this.emit('over')
      }
      return
    }
    const previousX = this.x
    const previousY = this.y
    this.x = clamp(targetX, 11, WIDTH - 11)
    this.y = clamp(targetY, 14, HEIGHT - 14)
    this.time += dt
    let invincibleUntil = this.invincible
    let feverUntil = this.fever
    this.flash = Math.max(0, this.flash - dt)
    this.grazePulse = Math.max(0, this.grazePulse - dt)
    const feverTime = Math.min(dt, this.fever)
    this.fever = Math.max(0, this.fever - dt)
    this.score += 20 * this.multiplier * (dt + 2 * feverTime)

    if (this.time >= (phases[this.phaseIndex + 1]?.start ?? Infinity)) {
      this.phaseIndex++
      this.volley = 0
      this.emit('phase')
    }

    const difficulty = Math.min(1, this.time / 90)
    this.cooldown -= dt
    if (this.cooldown <= 0) {
      this.pattern(difficulty)
      this.cooldown += this.phase.interval / (1 + 0.30 * difficulty)
    }

    const contacts: { bullet: Bullet; at: number; hit: boolean }[] = []
    const sweep = (from: number, to: number, speed: number) => {
      const startFraction = dt ? from / dt : 0
      const endFraction = dt ? to / dt : 1
      const shipDx = this.x - previousX
      const shipDy = this.y - previousY
      const travelTime = (to - from) * speed

      for (const bullet of this.bullets) {
        const x = bullet.x - previousX - shipDx * startFraction
        const y = bullet.y - previousY - shipDy * startFraction
        const dx = bullet.vx * travelTime - shipDx * (endFraction - startFraction)
        const dy = bullet.vy * travelTime - shipDy * (endFraction - startFraction)
        bullet.x += bullet.vx * travelTime
        bullet.y += bullet.vy * travelTime

        const coreSquared = (CORE + bullet.radius) ** 2
        const endSquared = (x + dx) ** 2 + (y + dy) ** 2
        if (!bullet.touching) {
          const entry = crossing(x, y, dx, dy, coreSquared, false)
          if (entry !== undefined) contacts.push({ bullet, at: from + entry * (to - from), hit: true })
        }
        bullet.touching = endSquared <= coreSquared

        const grazeSquared = (GRAZE_RADIUS + bullet.radius) ** 2
        if (!bullet.spent && endSquared > grazeSquared) {
          const exit = crossing(x, y, dx, dy, grazeSquared, true)
          if (exit !== undefined) contacts.push({ bullet, at: from + exit * (to - from), hit: false })
        }
      }
    }
    if (feverTime > 0) sweep(0, feverTime, 0.76)
    if (feverTime < dt || dt === 0) sweep(feverTime, dt, 1)

    // A hit wins ties, so simultaneous contacts cannot award a graze after damage.
    contacts.sort((a, b) => a.at - b.at || Number(b.hit) - Number(a.hit))
    for (const { bullet, at, hit } of contacts) {
      if (bullet.removed) continue
      if (hit) {
        bullet.spent = true
        if (at < invincibleUntil) continue
        bullet.removed = true
        this.lives--
        this.chain = 0
        invincibleUntil = at + 1.4
        this.flash = 0.25
        this.emit('hit')
        if (this.lives === 0) break
      } else if (!bullet.spent && at >= invincibleUntil) {
        bullet.spent = true
        feverUntil = this.graze(at, feverUntil)
      }
    }
    this.invincible = Math.max(0, invincibleUntil - dt)
    this.fever = Math.max(0, feverUntil - dt)
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i]
      if (bullet.removed || bullet.x < -35 || bullet.x > WIDTH + 35 ||
        bullet.y < -35 || bullet.y > HEIGHT + 35) this.recycle(i)
    }
  }
}

function crossing(x: number, y: number, dx: number, dy: number, radiusSquared: number, exiting: boolean) {
  const distance = x * x + y * y - radiusSquared
  if (!exiting && distance <= 0) return 0
  const length = dx * dx + dy * dy
  if (length === 0) return
  const projection = x * dx + y * dy
  const discriminant = projection * projection - length * distance
  if (discriminant < 0) return
  const fraction = (-projection + (exiting ? 1 : -1) * Math.sqrt(discriminant)) / length
  if (fraction >= 0 && fraction <= 1) return fraction
}
