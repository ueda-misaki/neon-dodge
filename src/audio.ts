const melody = [45, 52, 57, 60, 52, 57, 64, 60, 41, 48, 53, 57, 48, 53, 60, 57]

export class Sound {
  private context?: AudioContext
  private output?: GainNode
  private music?: GainNode
  private noteIndex = 0
  private nextNote = 0
  private playing = false
  muted = false

  unlock() {
    if (this.muted) return
    try {
      if (!this.context) {
        this.context = new AudioContext()
        this.output = this.context.createGain()
        this.output.gain.value = 0.65
        this.output.connect(this.context.destination)
        this.music = this.context.createGain()
        this.music.gain.value = this.playing ? 1 : 0
        this.music.connect(this.output)
      }
      void this.context.resume().catch(() => {})
    } catch {
      // Gameplay remains available on browsers without Web Audio.
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (this.output && this.context) {
      this.output.gain.setTargetAtTime(muted ? 0 : 0.65, this.context.currentTime, 0.01)
    }
  }

  setPlaying(playing: boolean) {
    this.playing = playing
    if (this.context && this.music) {
      this.music.gain.setTargetAtTime(playing ? 1 : 0, this.context.currentTime, 0.02)
    }
  }

  reset() {
    this.noteIndex = 0
    this.nextNote = 0
  }

  private tone(bus: GainNode, time: number, frequency: number, duration: number,
    volume: number, type: OscillatorType, endFrequency = frequency) {
    const context = this.context!
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, time)
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, time + duration)
    envelope.gain.setValueAtTime(0.001, time)
    envelope.gain.exponentialRampToValueAtTime(volume, time + 0.009)
    envelope.gain.exponentialRampToValueAtTime(0.001, time + duration)
    oscillator.connect(envelope).connect(bus)
    oscillator.start(time)
    oscillator.stop(time + duration)
  }

  update(fever: boolean) {
    if (!this.context || !this.music || this.context.state !== 'running' || this.muted) return
    const now = this.context.currentTime
    if (this.nextNote < now) this.nextNote = now
    if (this.nextNote > now + 0.045) return
    const note = melody[this.noteIndex % melody.length] + (fever ? 12 : 0)
    const frequency = 440 * 2 ** ((note - 69) / 12)
    this.tone(this.music, this.nextNote, frequency, 0.24, fever ? 0.095 : 0.060, 'sine')
    if (fever || this.noteIndex % 4 === 0) {
      this.tone(this.music, this.nextNote, frequency / 2, 0.30, 0.05, 'triangle')
    }
    this.nextNote += fever ? 0.12 : 0.23
    this.noteIndex++
  }

  effect(effect: 'graze' | 'hit' | 'fever') {
    if (!this.context || !this.output || this.context.state !== 'running' || this.muted) return
    const now = this.context.currentTime
    if (effect === 'graze') this.tone(this.output, now, 1450, 0.055, 0.10, 'sine', 960)
    if (effect === 'hit') this.tone(this.output, now, 130, 0.24, 0.24, 'triangle', 32)
    if (effect === 'fever') {
      for (const [i, frequency] of [440, 554, 659, 880].entries()) {
        this.tone(this.output, now + i * 0.075, frequency, 0.28, 0.13, 'triangle')
      }
    }
  }
}
