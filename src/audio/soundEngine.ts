/**
 * Procedural Web Audio API synthesizer for clinical surgical telemetry,
 * compliance lockouts, flatline tones, and atmospheric sub-bass dread.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private flatlineOsc: OscillatorNode | null = null;
  private flatlineGain: GainNode | null = null;
  private heartbeatTimer: number | null = null;
  private approachingHeartbeatTimer: number | null = null;
  private applauseTimer: number | null = null;
  private homeMusicActive: boolean = false;
  private homeMusicMaster: GainNode | null = null;
  private homeMusicNodes: (OscillatorNode | AudioBufferSourceNode)[] = [];
  private homeChimeTimer: number | null = null;
  private ventHumSource: AudioBufferSourceNode | null = null;
  private ventHumGain: GainNode | null = null;
  private checklistChimeNodes: { osc: OscillatorNode; gain: GainNode }[] = [];

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopHeartbeatLoop();
      this.stopApproachingHeartbeat();
      this.stopGalleryApplause();
      this.stopFlatline();
      this.stopDrone();
      this.stopVentilationHum();
      this.stopChecklistChime();
      this.stopSpeech();
      this.stopHomeHorrorMusic();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore if speechSynthesis unavailable
      }
    }
  }

  private pickVoice(preferLower: boolean): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    const english = voices.filter((v) => (v.lang ?? '').toLowerCase().startsWith('en'));
    const pool = english.length ? english : voices;

    if (preferLower) {
      const maleMatch = pool.find((v) =>
        /daniel|alex|david|mark|google uk english male|fred|aaron/i.test(v.name),
      );
      return maleMatch ?? pool[0];
    }

    const aiMatch = pool.find((v) =>
      /samantha|victoria|karen|serena|google us english|aria|jenny|zira/i.test(v.name),
    );
    return aiMatch ?? pool[0];
  }

  public playAegisChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.001, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.032, now + idx * 0.06 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.16);
    });
  }

  public playChecklistChime() {
    this.stopChecklistChime();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Soft two-note clinical completion / confirmation chime
    [783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.0005, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.042, now + idx * 0.09 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.26);
      this.checklistChimeNodes.push({ osc, gain });
    });
  }

  public stopChecklistChime() {
    if (!this.ctx || this.checklistChimeNodes.length === 0) {
      this.checklistChimeNodes = [];
      return;
    }
    const now = this.ctx.currentTime;
    this.checklistChimeNodes.forEach(({ osc, gain }) => {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);
        osc.stop(now + 0.02);
      } catch {
        // Ignore already stopped
      }
    });
    this.checklistChimeNodes = [];
  }

  public playDialogueBlip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // Soft, slightly varied electronic blip for candidate text reveal
    const freq = 460 + Math.random() * 110;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.032);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.026, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  public speakAegis(
    text: string,
    tone: 'calm' | 'warning' | 'cold' = 'calm',
    onStart?: () => void,
    onEnd?: () => void,
    skipChime: boolean = false,
  ) {
    if (this.muted) return;
    if (!skipChime) {
      this.playAegisChime();
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = this.pickVoice(false);
      if (voice) utterance.voice = voice;
      utterance.rate = tone === 'warning' ? 0.98 : 0.92;
      utterance.pitch = tone === 'cold' ? 0.85 : tone === 'warning' ? 0.9 : 0.98;
      utterance.volume = 0.88;
      if (onStart) utterance.onstart = onStart;
      if (onEnd) {
        utterance.onend = onEnd;
        utterance.onerror = onEnd;
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      onEnd?.();
    }
  }

  public speakHale(
    text: string,
    options?: { quiet?: boolean; onEnd?: () => void },
  ) {
    if (this.muted) {
      options?.onEnd?.();
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      options?.onEnd?.();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = this.pickVoice(true);
      if (voice) utterance.voice = voice;
      utterance.rate = options?.quiet ? 0.88 : 0.92;
      utterance.pitch = options?.quiet ? 0.76 : 0.72;
      utterance.volume = options?.quiet ? 0.52 : 0.92;
      if (options?.onEnd) {
        utterance.onend = options.onEnd;
        utterance.onerror = options.onEnd;
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      options?.onEnd?.();
    }
  }

  public speakPatient(text: string) {
    if (this.muted) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = this.pickVoice(false);
      if (voice) utterance.voice = voice;
      utterance.rate = 0.86;
      utterance.pitch = 1.06;
      utterance.volume = 0.78;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech errors
    }
  }

  public playEcgBeep(spo2: number = 98, isPanic: boolean = false, bpm: number = 72) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // Lower SpO2 drops pitch slightly; panic adds shrill harmonic edge
    const baseFreq = isPanic ? 1040 : 620 + Math.max(0, spo2 - 50) * 6;
    osc.type = isPanic ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);

    // Gradually louder as heart rate climbs from 72 BPM toward 170 BPM
    const intensity = Math.max(0, Math.min(1, (bpm - 72) / 98));
    const peakGain = 0.045 + intensity * 0.145;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public startHeartbeatLoop(getBpm: () => number, getSpo2: () => number, isPanicFn: () => boolean) {
    this.stopHeartbeatLoop();
    const tick = () => {
      if (this.muted) return;
      const bpm = getBpm();
      if (bpm <= 0) return;

      const intervalMs = Math.max(290, Math.round((60 / bpm) * 1000));
      this.playEcgBeep(getSpo2(), isPanicFn(), bpm);
      this.heartbeatTimer = window.setTimeout(tick, intervalMs);
    };
    this.heartbeatTimer = window.setTimeout(tick, 200);
  }

  public stopHeartbeatLoop() {
    if (this.heartbeatTimer !== null) {
      window.clearTimeout(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  public startApproachingHeartbeat(bpm: number = 74) {
    this.stopApproachingHeartbeat();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const startTime = performance.now();
    const tick = () => {
      if (this.muted || !this.ctx) return;
      const elapsedSec = Math.min(2.6, (performance.now() - startTime) / 1000);
      const t = elapsedSec / 2.6;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(914, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(210 + t * 2300, now);

      const amp = 0.013 + t * 0.052;
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);

      const intervalMs = Math.round((60 / bpm) * 1000);
      this.approachingHeartbeatTimer = window.setTimeout(tick, intervalMs);
    };

    this.approachingHeartbeatTimer = window.setTimeout(tick, 220);
  }

  public stopApproachingHeartbeat() {
    if (this.approachingHeartbeatTimer !== null) {
      window.clearTimeout(this.approachingHeartbeatTimer);
      this.approachingHeartbeatTimer = null;
    }
  }

  public startFlatline() {
    this.stopHeartbeatLoop();
    this.stopFlatline();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.25);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);

    this.flatlineOsc = osc;
    this.flatlineGain = gain;
  }

  public stopFlatline() {
    if (this.flatlineOsc && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.flatlineGain?.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        this.flatlineOsc.stop(now + 0.3);
      } catch {
        // Ignore already stopped
      }
    }
    this.flatlineOsc = null;
    this.flatlineGain = null;
  }

  public updateDrone(intensity: number) {
    // intensity 0..1
    if (this.muted || intensity <= 0) {
      this.stopDrone();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.droneOsc || !this.droneGain) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(46, ctx.currentTime);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(125, ctx.currentTime);

      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);

      this.droneOsc = osc;
      this.droneGain = gain;
    }

    const targetGain = Math.min(0.065, 0.012 + intensity * 0.05);
    this.droneGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.4);
    this.droneOsc.frequency.setTargetAtTime(46 - intensity * 8, ctx.currentTime, 0.5);
  }

  public stopDrone() {
    if (this.droneOsc && this.ctx) {
      try {
        this.droneOsc.stop(this.ctx.currentTime + 0.15);
      } catch {
        // Ignore
      }
    }
    this.droneOsc = null;
    this.droneGain = null;
  }

  public playToolSuccess(kind: 'scalpel' | 'clamp' | 'cautery' | 'injector' | 'shunt') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (kind === 'scalpel') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.12);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    } else if (kind === 'clamp') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.setValueAtTime(640, now + 0.04);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    } else if (kind === 'cautery') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(185, now + 0.22);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    } else if (kind === 'injector') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.22);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.15);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playComplianceAlarm() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.14].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(offset === 0 ? 310 : 255, now + offset);
      gain.gain.setValueAtTime(0.075, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    });
  }

  public playIntercomClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(740, now + 0.045);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playPneumaticKnockout() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // White noise burst simulating pneumatic hypo-spray hiss + low thud
    const bufferSize = ctx.sampleRate * 0.45;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.12));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // Sub thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(110, now + 0.05);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.55);
    thudGain.gain.setValueAtTime(0.16, now + 0.05);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now + 0.05);
    thud.stop(now + 0.65);
  }

  public startVentilationHum() {
    this.stopVentilationHum();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * 2.4;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(240, now);
    filter.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.35);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);

    this.ventHumSource = src;
    this.ventHumGain = gain;
  }

  public lowerVentilationHum(targetGain: number = 0.012) {
    if (!this.ctx || !this.ventHumGain) return;
    try {
      const now = this.ctx.currentTime;
      this.ventHumGain.gain.setTargetAtTime(targetGain, now, 0.35);
    } catch {
      // Ignore
    }
  }

  public playCorridorImpact() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Short low thud within normal game volume range
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(108, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    thudGain.gain.setValueAtTime(0.165, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.19);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.21);

    // 2. Dry metallic snap synced to exact same frame
    const snapLen = Math.floor(ctx.sampleRate * 0.065);
    const snapBuf = ctx.createBuffer(1, snapLen, ctx.sampleRate);
    const snapData = snapBuf.getChannelData(0);
    for (let i = 0; i < snapLen; i++) {
      snapData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.012));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = snapBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(2.8, now);

    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.135, now);
    snapGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.06);
    noise.connect(filter);
    filter.connect(snapGain);
    snapGain.connect(ctx.destination);
    noise.start(now);

    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(2950, now);
    ping.frequency.exponentialRampToValueAtTime(1450, now + 0.038);
    pingGain.gain.setValueAtTime(0.075, now);
    pingGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.045);
    ping.connect(pingGain);
    pingGain.connect(ctx.destination);
    ping.start(now);
    ping.stop(now + 0.05);
  }

  public stopVentilationHum() {
    if (this.ventHumSource && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.ventHumGain?.gain.setValueAtTime(this.ventHumGain.gain.value, now);
        this.ventHumGain?.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        this.ventHumSource.stop(now + 0.1);
      } catch {
        // Ignore already stopped
      }
    }
    this.ventHumSource = null;
    this.ventHumGain = null;
  }

  public playShoeScrape() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const len = Math.floor(ctx.sampleRate * 0.24);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.linearRampToValueAtTime(640, now + 0.22);
    filter.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.048, now);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.23);

    src.connect(filter);
    filter.connect(gain);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(-0.72, now);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      gain.connect(ctx.destination);
    }

    src.start(now);
  }

  public playSharpPneumaticHiss() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // One crisp, sharp pneumatic hypo-spray hiss at normal game volume
    const len = Math.floor(ctx.sampleRate * 0.28);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.065));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2900, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.24);
    filter.Q.setValueAtTime(1.1, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.145, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public startHomeHorrorMusic(): boolean {
    if (this.muted) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    // If browser still suspended context (no gesture yet), caller can retry on first interaction
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
      if (ctx.state === 'suspended') {
        return false;
      }
    }

    if (this.homeMusicActive) return true;
    this.homeMusicActive = true;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.85, now + 2.2);
    master.connect(ctx.destination);
    this.homeMusicMaster = master;

    // Delay feedback bus for ghostly echoing bell notes
    const delay = ctx.createDelay(1.0);
    delay.delayTime.setValueAtTime(0.48, now);
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.setValueAtTime(0.42, now);
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(1400, now);
    delay.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delay);
    delayFilter.connect(master);

    // 1. Deep detuned sub-bass drone (D1 = 36.71 Hz + detuned beating)
    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(135, now);
    subFilter.Q.setValueAtTime(2.4, now);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.065, now);
    subFilter.connect(subGain);
    subGain.connect(master);

    // Slow LFO sweeping sub filter cutoff for breathing dread
    const filterLfo = ctx.createOscillator();
    const filterLfoGain = ctx.createGain();
    filterLfo.type = 'sine';
    filterLfo.frequency.setValueAtTime(0.075, now);
    filterLfoGain.gain.setValueAtTime(55, now);
    filterLfo.connect(filterLfoGain);
    filterLfoGain.connect(subFilter.frequency);
    filterLfo.start(now);
    this.homeMusicNodes.push(filterLfo);

    [36.71, 37.18].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(subFilter);
      osc.start(now);
      this.homeMusicNodes.push(osc);
    });

    // 2. Dissonant minor-second / tritone eerie bowed pad (D3, Eb3, G#3)
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(540, now);
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.018, now);
    padFilter.connect(padGain);
    padGain.connect(master);

    const padLfo = ctx.createOscillator();
    const padLfoGain = ctx.createGain();
    padLfo.type = 'sine';
    padLfo.frequency.setValueAtTime(0.11, now);
    padLfoGain.gain.setValueAtTime(0.012, now);
    padLfo.connect(padLfoGain);
    padLfoGain.connect(padGain.gain);
    padLfo.start(now);
    this.homeMusicNodes.push(padLfo);

    [146.83, 155.56, 207.65].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(padFilter);
      osc.start(now);
      this.homeMusicNodes.push(osc);
    });

    // 3. Subtle sterile ventilation air hum
    const noiseLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nData[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(320, now);
    airFilter.Q.setValueAtTime(1.2, now);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.014, now);
    noiseSrc.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(master);
    noiseSrc.start(now);
    this.homeMusicNodes.push(noiseSrc);

    // 4. Sparse haunted music-box / metallic chime notes (D minor + tritone)
    const motif = [293.66, 349.23, 277.18, 207.65, 293.66, 311.13, 220.0];
    let step = 0;

    const scheduleNote = () => {
      if (!this.homeMusicActive || this.muted || !this.ctx || !this.homeMusicMaster) return;
      const t = this.ctx.currentTime;
      const freq = motif[step % motif.length];
      step++;

      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2.005, t);

      const overtoneGain = this.ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.18, t);

      noteGain.gain.setValueAtTime(0.0001, t);
      noteGain.gain.exponentialRampToValueAtTime(0.042, t + 0.035);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);

      osc.connect(noteGain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(noteGain);
      noteGain.connect(master);
      noteGain.connect(delay);

      osc.start(t);
      overtone.start(t);
      osc.stop(t + 2.9);
      overtone.stop(t + 2.9);

      const nextMs = 2600 + Math.floor(Math.random() * 1400);
      this.homeChimeTimer = window.setTimeout(scheduleNote, nextMs);
    };

    this.homeChimeTimer = window.setTimeout(scheduleNote, 900);
    return true;
  }

  public stopHomeHorrorMusic() {
    this.homeMusicActive = false;
    if (this.homeChimeTimer !== null) {
      window.clearTimeout(this.homeChimeTimer);
      this.homeChimeTimer = null;
    }

    const ctx = this.ctx;
    const master = this.homeMusicMaster;
    const nodes = this.homeMusicNodes;
    this.homeMusicMaster = null;
    this.homeMusicNodes = [];

    if (ctx && master) {
      try {
        const now = ctx.currentTime;
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        window.setTimeout(() => {
          nodes.forEach((n) => {
            try {
              n.stop();
              n.disconnect();
            } catch {
              // Ignore already stopped
            }
          });
          master.disconnect();
        }, 500);
        return;
      } catch {
        // Fallback cleanup below
      }
    }

    nodes.forEach((n) => {
      try {
        n.stop();
        n.disconnect();
      } catch {
        // Ignore
      }
    });
  }

  public startGalleryApplause() {
    this.stopGalleryApplause();
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Pre-generate short filtered clap impulse buffer
    const clapLen = Math.floor(ctx.sampleRate * 0.075);
    const clapBuf = ctx.createBuffer(1, clapLen, ctx.sampleRate);
    const data = clapBuf.getChannelData(0);
    for (let i = 0; i < clapLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.016));
    }

    const startTime = performance.now();
    const triggerClapBurst = () => {
      if (this.muted || !this.ctx) return;
      const elapsed = (performance.now() - startTime) / 1000;
      if (elapsed > 8.5) return;

      const now = this.ctx.currentTime;
      const count = elapsed < 1.2 ? 3 : 5;
      for (let i = 0; i < count; i++) {
        const offset = Math.random() * 0.14;
        const src = this.ctx.createBufferSource();
        src.buffer = clapBuf;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900 + Math.random() * 900, now + offset);
        filter.Q.setValueAtTime(1.4, now + offset);

        const gain = this.ctx.createGain();
        const envelope = elapsed > 6.5 ? Math.max(0.2, 1 - (elapsed - 6.5) / 2.2) : 1;
        gain.gain.setValueAtTime((0.032 + Math.random() * 0.025) * envelope, now + offset);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now + offset);
      }

      this.applauseTimer = window.setTimeout(
        triggerClapBurst,
        115 + Math.floor(Math.random() * 55),
      );
    };

    triggerClapBurst();
  }

  public stopGalleryApplause() {
    if (this.applauseTimer !== null) {
      window.clearTimeout(this.applauseTimer);
      this.applauseTimer = null;
    }
  }

  public playJumpScareStinger() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Sudden violent sub-bass slam
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.55);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.58);

    // 2. Dissonant shrieking horror brass/string cluster
    [554.37, 587.33, 830.61, 1174.66].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.86, now + 0.65);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0002, now + 0.72);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
    });

    // 3. Sharp white-noise burst transient
    const len = Math.floor(ctx.sampleRate * 0.32);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.08));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  public stopAll() {
    this.stopHeartbeatLoop();
    this.stopApproachingHeartbeat();
    this.stopGalleryApplause();
    this.stopFlatline();
    this.stopDrone();
    this.stopVentilationHum();
    this.stopChecklistChime();
    this.stopSpeech();
    this.stopHomeHorrorMusic();
  }
}

export const soundEngine = new SoundEngine();
