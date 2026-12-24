class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume = 1;
  private ambientGain: GainNode | null = null;
  private ambientNodes: AudioScheduledSourceNode[] = [];
  private ambientStarted = false;

  private ensureContext(): AudioContext | null {
    try {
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
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private connectOutput(ctx: AudioContext, node: AudioNode, pan = 0) {
    if (!this.masterGain) return;
    const clampedPan = Math.max(-0.95, Math.min(0.95, pan));
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(clampedPan) > 0.02) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clampedPan;
      node.connect(panner);
      panner.connect(this.masterGain);
    } else {
      node.connect(this.masterGain);
    }
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  public suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  public resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public startAmbient() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.ambientStarted) return;
    try {
      const masterAmb = ctx.createGain();
      masterAmb.gain.value = 0;
      masterAmb.connect(this.masterGain);

      // 1. Detuned sub-bass electrical facility drone (beating harmonics)
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 125;
      droneFilter.Q.value = 2.2;
      droneFilter.connect(masterAmb);

      const oscA = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscA.frequency.value = 54;
      oscA.connect(droneFilter);

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.value = 54.75;
      oscB.connect(droneFilter);

      // Slow LFO breathing on lowpass cutoff
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.09;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 48;
      lfo.connect(lfoDepth);
      lfoDepth.connect(droneFilter.frequency);

      // 2. Looping eerie hallway ventilation / cold draft noise
      const sr = ctx.sampleRate;
      const noiseLen = sr * 3;
      const noiseBuf = ctx.createBuffer(1, noiseLen, sr);
      const data = noiseBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < noiseLen; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.035 * white) / 1.035;
        data[i] = lastOut * 2.2;
      }
      const airSrc = ctx.createBufferSource();
      airSrc.buffer = noiseBuf;
      airSrc.loop = true;

      const airBand = ctx.createBiquadFilter();
      airBand.type = 'bandpass';
      airBand.frequency.value = 310;
      airBand.Q.value = 1.6;

      const airGain = ctx.createGain();
      airGain.gain.value = 0.42;

      const airLfo = ctx.createOscillator();
      airLfo.type = 'sine';
      airLfo.frequency.value = 0.065;
      const airLfoGain = ctx.createGain();
      airLfoGain.gain.value = 110;
      airLfo.connect(airLfoGain);
      airLfoGain.connect(airBand.frequency);

      airSrc.connect(airBand);
      airBand.connect(airGain);
      airGain.connect(masterAmb);

      oscA.start();
      oscB.start();
      lfo.start();
      airSrc.start();
      airLfo.start();

      this.ambientNodes = [oscA, oscB, lfo, airSrc, airLfo];
      this.ambientGain = masterAmb;
      this.ambientStarted = true;
    } catch {
      // ignore
    }
  }

  public setAmbientLevel(level: number) {
    if (!this.ctx || !this.ambientGain) return;
    const clamped = Math.max(0, Math.min(0.11, level));
    this.ambientGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.25);
  }

  public tone(
    freq: number,
    duration = 0.2,
    type: OscillatorType = 'sine',
    vol = 0.2,
    slide = 0,
    pan = 0,
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime;
      o.type = type;
      o.frequency.setValueAtTime(Math.max(20, freq), t);
      if (slide) {
        o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + duration);
      }
      g.gain.setValueAtTime(Math.max(0.001, vol), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + duration);
      o.connect(g);
      this.connectOutput(ctx, g, pan);
      o.start(t);
      o.stop(t + duration);
    } catch {
      // ignore
    }
  }

  public noise(duration = 0.25, vol = 0.2, bandpassFreq?: number, q = 1.2, pan = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const sampleRate = ctx.sampleRate;
      const len = Math.max(1, Math.floor(sampleRate * duration));
      const buf = ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 0.7);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = vol;
      if (bandpassFreq) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = bandpassFreq;
        bp.Q.value = q;
        src.connect(bp);
        bp.connect(g);
      } else {
        src.connect(g);
      }
      this.connectOutput(ctx, g, pan);
      src.start();
    } catch {
      // ignore
    }
  }

  // Procedural stick-slip door creak (wooden/metal hinge groan)
  public playDoorCreak(opening = true, intensity = 0.75, pan = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    try {
      const t = ctx.currentTime;
      const dur = 0.55 + Math.random() * 0.45;
      const baseF = opening ? 195 + Math.random() * 45 : 275 + Math.random() * 45;
      const endF = opening ? baseF + 70 : baseF - 85;

      const carrier = ctx.createOscillator();
      carrier.type = 'sawtooth';
      carrier.frequency.setValueAtTime(baseF, t);
      carrier.frequency.linearRampToValueAtTime(endF, t + dur);

      // Stick-slip FM chatter
      const mod = ctx.createOscillator();
      mod.type = 'triangle';
      mod.frequency.setValueAtTime(17 + Math.random() * 10, t);
      mod.frequency.linearRampToValueAtTime(opening ? 27 : 12, t + dur);
      const modGain = ctx.createGain();
      modGain.gain.value = 36;
      mod.connect(modGain);
      modGain.connect(carrier.frequency);

      // Resonant formant body
      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(opening ? 580 : 760, t);
      formant.frequency.linearRampToValueAtTime(opening ? 920 : 480, t + dur);
      formant.Q.value = 5.5;

      const env = ctx.createGain();
      const peak = Math.max(0.015, 0.08 * intensity);
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(peak, t + dur * 0.18);
      env.gain.setValueAtTime(peak * 0.72, t + dur * 0.6);
      env.gain.exponentialRampToValueAtTime(0.001, t + dur);

      carrier.connect(formant);
      formant.connect(env);
      this.connectOutput(ctx, env, pan);

      carrier.start(t);
      mod.start(t);
      carrier.stop(t + dur);
      mod.stop(t + dur);

      // Subtle dry friction scrape
      this.noise(dur * 0.75, peak * 0.35, 1150, 2.2, pan);
    } catch {
      // ignore
    }
  }

  public playDoorSlam(closed: boolean, pan = 0) {
    this.playDoorCreak(!closed, 0.55, pan);
    this.tone(closed ? 92 : 138, 0.28, 'square', 0.22, closed ? -45 : 35, pan);
    this.noise(0.18, 0.14, 240, 1.2, pan);
  }

  public playDoorRattle(pan = 0) {
    this.tone(72, 0.16, 'square', 0.18, -28, pan);
    this.noise(0.14, 0.12, 340, 1.5, pan);
    setTimeout(() => this.playDoorCreak(false, 0.45, pan), 65);
  }

  // Distant spatialized heavy mechanical animatronic footstep
  public playMechanicalFootstep(distance: number, pan = 0) {
    const atten = Math.max(0.12, Math.min(1, 1 / (1 + distance * 0.14)));
    // Heavy steel sole thud
    this.tone(74 - (1 - atten) * 14, 0.13, 'triangle', 0.14 * atten, -40, pan);
    // Brief hydraulic servo actuator whine
    this.tone(310 + Math.random() * 55, 0.075, 'sawtooth', 0.042 * atten, -130, pan);
    // Hollow corridor metallic ankle clank
    this.noise(0.09, 0.075 * atten, 1380 + (1 - atten) * 320, 2.6, pan);
  }

  // Procedural eerie horror ambient events during the night shift
  public playEerieAmbientCue(pan = 0) {
    const pick = Math.random();
    if (pick < 0.28) {
      // Hollow metallic pipe groan
      const f = 128 + Math.random() * 44;
      this.tone(f, 1.65, 'sine', 0.055, -18, pan);
      this.tone(f * 1.49, 1.5, 'triangle', 0.032, -12, pan);
    } else if (pick < 0.54) {
      // Distant creaking door / floorboard in empty hall
      this.playDoorCreak(Math.random() > 0.5, 0.36, pan);
    } else if (pick < 0.78) {
      // Faint off-key daycare music box chime
      const notes = [523.25, 493.88, 392.0, 466.16, 349.23];
      const note = notes[Math.floor(Math.random() * notes.length)];
      this.tone(note, 0.9, 'sine', 0.042, -9, pan);
      setTimeout(() => this.tone(note * 0.94, 0.85, 'sine', 0.026, -12, pan), 360);
    } else {
      // Cold wind / fluorescent electrical ballast buzz
      this.noise(0.95, 0.042, 620 + Math.random() * 450, 2.4, pan);
      this.tone(118, 0.45, 'sawtooth', 0.02, -8, pan);
    }
  }

  public playCutsceneCue(kind: 'transition' | 'phone' | 'sting') {
    if (kind === 'transition') {
      this.noise(0.42, 0.055, 360, 1.4);
      this.tone(86, 0.45, 'sine', 0.06, -24);
    } else if (kind === 'phone') {
      this.tone(440, 0.28, 'sine', 0.13);
      setTimeout(() => this.tone(480, 0.28, 'sine', 0.13), 320);
    } else {
      this.tone(196, 0.85, 'sawtooth', 0.08, -65);
      this.tone(208, 0.85, 'triangle', 0.07, -70);
    }
  }

  public playGunshot() {
    this.noise(0.22, 0.36, 950);
    this.tone(170, 0.16, 'sawtooth', 0.38, -135);
    this.tone(920, 0.06, 'square', 0.15, -620);
  }

  public playReload() {
    this.tone(420, 0.08, 'square', 0.12, 80);
    setTimeout(() => this.tone(560, 0.07, 'triangle', 0.12, -90), 220);
    setTimeout(() => this.tone(680, 0.09, 'square', 0.14, 140), 750);
  }

  public playShotgunBlast() {
    this.noise(0.38, 0.52, 520, 0.9);
    this.noise(0.22, 0.34, 1900, 1.1);
    this.tone(110, 0.28, 'sawtooth', 0.45, -82);
    this.tone(62, 0.32, 'triangle', 0.42, -36);
  }

  public playShotgunReload() {
    this.tone(310, 0.09, 'square', 0.14, -70);
    setTimeout(() => this.noise(0.11, 0.12, 1650, 1.8), 280);
    setTimeout(() => this.tone(480, 0.08, 'triangle', 0.14, 110), 620);
    setTimeout(() => {
      this.noise(0.12, 0.16, 2200, 1.6);
      this.tone(360, 0.09, 'square', 0.14, 130);
    }, 1020);
  }

  public playCameraToggle(on: boolean) {
    this.tone(on ? 320 : 220, 0.12, 'square', 0.08, on ? 120 : -80);
    this.noise(0.1, 0.07, 1800);
  }

  public playCameraSwitch() {
    this.tone(520, 0.05, 'square', 0.05);
    this.noise(0.08, 0.08, 2400);
  }

  public playFootstep(sprint: boolean) {
    this.tone(sprint ? 98 : 82, 0.065, 'sine', sprint ? 0.085 : 0.055, -35);
    this.noise(0.04, 0.025, 420);
  }

  public playJumpscare() {
    this.noise(1.35, 0.65);
    this.tone(880, 1.15, 'sawtooth', 0.45, -760);
    this.tone(68, 1.25, 'square', 0.48, -28);
    setTimeout(() => this.tone(540, 0.7, 'sawtooth', 0.35, -320), 120);
  }

  public playPowerOut() {
    this.tone(140, 1.4, 'sawtooth', 0.24, -105);
    this.noise(0.5, 0.18, 400);
  }

  public playHeartbeat() {
    this.tone(52, 0.14, 'sine', 0.18, -18);
    setTimeout(() => this.tone(48, 0.12, 'sine', 0.13, -15), 180);
  }

  public playSpark() {
    this.noise(0.12, 0.12, 3200);
    this.tone(1100, 0.08, 'sawtooth', 0.08, -700);
  }

  public dispose() {
    try {
      this.ambientNodes.forEach((n) => {
        try {
          n.stop();
        } catch {
          // ignore
        }
      });
      if (this.ctx) this.ctx.close();
    } catch {
      // ignore
    }
    this.ambientNodes = [];
    this.ambientGain = null;
    this.ambientStarted = false;
    this.ctx = null;
  }
}

export const sound = new SoundEngine();
