export class TeardownAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private motorOsc: OscillatorNode | null = null;
  private motorHarmonic: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private ambientOsc: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private enabled = false;
  private volume = 0.65;

  public setEnabled(next: boolean) {
    this.enabled = next;
    if (!next) {
      this.silenceContinuous();
      return;
    }
    const ctx = this.ensureContext();
    if (ctx) {
      this.ensureAmbient(ctx);
    }
  }

  public setVolume(value: number) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.05);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getVolume(): number {
    return this.volume;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureAmbient(ctx: AudioContext) {
    if (!this.masterGain) return;
    if (!this.ambientOsc || !this.ambientGain) {
      this.ambientOsc = ctx.createOscillator();
      this.ambientOsc.type = 'sine';
      this.ambientOsc.frequency.value = 62;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 140;
      this.ambientGain = ctx.createGain();
      this.ambientGain.gain.value = 0;
      this.ambientOsc.connect(filter);
      filter.connect(this.ambientGain);
      this.ambientGain.connect(this.masterGain);
      this.ambientOsc.start();
    }
    this.ambientGain.gain.setTargetAtTime(0.014, ctx.currentTime, 0.35);
  }

  public updateMotor(throttlePercent: number) {
    if (!this.enabled) {
      this.silenceContinuous();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.ensureAmbient(ctx);

    if (!this.motorOsc || !this.motorHarmonic || !this.motorGain) {
      this.motorOsc = ctx.createOscillator();
      this.motorOsc.type = 'triangle';
      this.motorHarmonic = ctx.createOscillator();
      this.motorHarmonic.type = 'sine';
      const harmonicMix = ctx.createGain();
      harmonicMix.gain.value = 0.25;

      this.motorGain = ctx.createGain();
      this.motorGain.gain.value = 0;

      this.motorOsc.connect(this.motorGain);
      this.motorHarmonic.connect(harmonicMix);
      harmonicMix.connect(this.motorGain);
      this.motorGain.connect(this.masterGain);
      this.motorOsc.start();
      this.motorHarmonic.start();
    }

    const ratio = Math.max(0, Math.min(1, throttlePercent / 100));
    const baseFreq = 115 + ratio * 680;
    const gainLevel = ratio < 0.02 ? 0 : 0.015 + ratio * 0.045;
    this.motorOsc.frequency.setTargetAtTime(baseFreq, ctx.currentTime, 0.06);
    this.motorHarmonic.frequency.setTargetAtTime(baseFreq * 2.02, ctx.currentTime, 0.06);
    this.motorGain.gain.setTargetAtTime(gainLevel, ctx.currentTime, 0.06);
  }

  public playClick(pitch = 620) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.55, ctx.currentTime + 0.055);
    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.065);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.075);
  }

  public playSeparateTick(stepIndex = 0) {
    const pitch = 380 + (stepIndex % 10) * 42;
    this.playClick(pitch);
  }

  public playServoChirp() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(340, ctx.currentTime + 0.035);
    gain.gain.setValueAtTime(0.012, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.048);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.055);
  }

  public playSuspensionThump() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(42, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  }

  private silenceContinuous() {
    if (this.motorGain && this.ctx) {
      this.motorGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  public dispose() {
    try {
      this.motorOsc?.stop();
      this.motorHarmonic?.stop();
      this.ambientOsc?.stop();
    } catch {
      // ignore if already stopped
    }
    this.motorOsc = null;
    this.motorHarmonic = null;
    this.motorGain = null;
    this.ambientOsc = null;
    this.ambientGain = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
