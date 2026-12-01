export const WIDTH = 360
export const HEIGHT = 500
export const CORE = 4
export const BULLET_CAP = 240
export const FEVER_GRAZES = 12
const GRAZE_RADIUS = 25

export const phases = [
  { start: 0, ja: '光雨', en: 'RAIN', color: '#ff63ab', interval: 0.40 },
  { start: 22, ja: '螺旋', en: 'SPIRAL', color: '#b39aff', interval: 0.24 },
  { start: 45, ja: '扇波', en: 'FAN WAVE', color: '#5fe9fa', interval: 0.63 },
  { start: 68, ja: '交差', en: 'CROSS', color: '#ff987d', interval: 0.43 },
  { start: 90, ja: '極光', en: 'OVERTURE', color: '#ffc17e', interval: 0.31 },
]

type Bullet = {
  x: number; y: number; vx: number; vy: number; radius: number; color: string
  near: boolean; spent: boolean
}
export type GameEvent = 'graze' | 'hit' | 'fever' | 'phase' | 'over'
export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))

export class Game {
  readonly bullets: Bullet[] = []
  readonly pool = Array.from({ length: BULLET_CAP }, (): Bullet => ({
    x: 0, y: 0, vx: 0, vy: 0, radius: 0, color: '', near: false, spent: false,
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
    bullet.near = bullet.spent = false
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
    const pattern = this.phaseIndex < 4 ? this.phaseIndex : Math.floor(this.volley / 12) % 4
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
    }
    this.volley++
  }

  private graze() {
    this.grazes++
    this.chain++
    this.score += 35 * this.multiplier * this.feverBonus
    this.grazePulse = 0.24
    this.emit('graze')
    if (this.fever === 0 && ++this.charge === FEVER_GRAZES) {
      this.charge = 0
      this.fever = 10
      this.emit('fever')
    }
  }

  step(dt: number, targetX = this.x, targetY = this.y) {
    if (this.lives === 0) return
    const previousX = this.x
    const previousY = this.y
    this.x = clamp(targetX, 11, WIDTH - 11)
    this.y = clamp(targetY, 14, HEIGHT - 14)
    this.time += dt
    this.invincible = Math.max(0, this.invincible - dt)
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

    const travelTime = dt - 0.24 * feverTime
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i]
      const startX = bullet.x - previousX
      const startY = bullet.y - previousY
      bullet.x += bullet.vx * travelTime
      bullet.y += bullet.vy * travelTime
      const endX = bullet.x - this.x
      const endY = bullet.y - this.y
      const dx = endX - startX
      const dy = endY - startY
      const lengthSquared = dx * dx + dy * dy
      // Check the closest point along relative motion to catch fast drags and shots.
      const closest = lengthSquared ? clamp(-(startX * dx + startY * dy) / lengthSquared, 0, 1) : 0
      const distanceSquared = (startX + dx * closest) ** 2 + (startY + dy * closest) ** 2
      if (distanceSquared <= (CORE + bullet.radius) ** 2) {
        bullet.spent = true
        if (this.invincible === 0) {
          this.recycle(i)
          this.lives--
          this.chain = 0
          this.invincible = 1.4
          this.flash = 0.25
          this.emit('hit')
          if (this.lives === 0) {
            this.emit('over')
            return
          }
          continue
        }
      }

      const outside = bullet.x < -35 || bullet.x > WIDTH + 35 ||
        bullet.y < -35 || bullet.y > HEIGHT + 35
      if (!bullet.spent && this.invincible === 0) {
        bullet.near ||= distanceSquared <= (GRAZE_RADIUS + bullet.radius) ** 2
        if (bullet.near && (outside || endX ** 2 + endY ** 2 > (GRAZE_RADIUS + bullet.radius) ** 2)) {
          bullet.spent = true
          this.graze()
        }
      } else {
        bullet.near = false
      }
      if (outside) this.recycle(i)
    }
  }
}
