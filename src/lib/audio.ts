/**
 * Fully offline ambient sound engine built on the Web Audio API.
 * Every texture is synthesized in real time — no external audio files.
 */

export type AmbientId = 'rain' | 'brown' | 'white' | 'wind';

export const AMBIENT_IDS: AmbientId[] = ['rain', 'brown', 'white', 'wind'];

function makeNoiseBuffer(ctx: AudioContext, kind: 'white' | 'pink' | 'brown'): AudioBuffer {
  const length = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  let lastBrown = 0;
  let b0 = 0,
    b1 = 0,
    b2 = 0;

  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (kind === 'white') {
      data[i] = white * 0.6;
    } else if (kind === 'brown') {
      lastBrown = (lastBrown + 0.02 * white) / 1.02;
      data[i] = lastBrown * 3.5;
    } else {
      // pink noise (Paul Kellet approximation)
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.25;
    }
  }
  return buffer;
}

interface AmbientVoice {
  nodes: AudioNode[];
  sources: AudioScheduledSourceNode[];
  gain: GainNode;
  lfo?: AudioScheduledSourceNode[];
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private voices = new Map<AmbientId, AmbientVoice>();
  private masterMuted = false;

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.masterMuted ? 0 : 1;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  unlock() {
    this.ensureCtx();
  }

  setMasterMuted(muted: boolean) {
    this.masterMuted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
    }
  }

  private stopVoice(id: AmbientId) {
    const voice = this.voices.get(id);
    if (!voice || !this.ctx) return;
    const t = this.ctx.currentTime;
    voice.gain.gain.setTargetAtTime(0, t, 0.1);
    const srcs = [...voice.sources, ...(voice.lfo ?? [])];
    setTimeout(() => {
      srcs.forEach((s) => {
        try {
          s.stop();
        } catch {
          /* already stopped */
        }
      });
      voice.nodes.forEach((n) => n.disconnect());
      voice.gain.disconnect();
    }, 400);
    this.voices.delete(id);
  }

  setAmbient(id: AmbientId, on: boolean, volume: number) {
    if (on) {
      this.startVoice(id, volume);
    } else {
      this.stopVoice(id);
    }
  }

  setVolume(id: AmbientId, volume: number) {
    const voice = this.voices.get(id);
    if (voice && this.ctx) {
      voice.gain.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.08);
    }
  }

  private startVoice(id: AmbientId, volume: number) {
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return;
    if (this.voices.has(id)) {
      this.setVolume(id, volume);
      return;
    }

    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.master);

    const nodes: AudioNode[] = [];
    const sources: AudioScheduledSourceNode[] = [];
    const lfos: AudioScheduledSourceNode[] = [];

    if (id === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 'pink');
      src.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 400;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 5000;
      // droplet modulation: slow LFO wobbling the lowpass
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.18;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 900;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);
      src.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      src.start();
      lfo.start();
      sources.push(src);
      lfos.push(lfo);
      nodes.push(hp, lp, lfoGain);
    } else if (id === 'brown') {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 'brown');
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 700;
      src.connect(lp);
      lp.connect(gain);
      src.start();
      sources.push(src);
      nodes.push(lp);
    } else if (id === 'white') {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 'white');
      src.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 250;
      src.connect(hp);
      hp.connect(gain);
      src.start();
      sources.push(src);
      nodes.push(hp);
    } else if (id === 'wind') {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 'pink');
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 500;
      bp.Q.value = 1.4;
      // sweeping wind: two slow LFOs over frequency and gain
      const sweep = ctx.createOscillator();
      sweep.frequency.value = 0.07;
      const sweepGain = ctx.createGain();
      sweepGain.gain.value = 350;
      sweep.connect(sweepGain);
      sweepGain.connect(bp.frequency);
      const gust = ctx.createOscillator();
      gust.frequency.value = 0.11;
      const gustGain = ctx.createGain();
      gustGain.gain.value = 0.35;
      const gustAmp = ctx.createGain();
      gustAmp.gain.value = 0.65;
      gust.connect(gustGain);
      gustGain.connect(gustAmp.gain);
      src.connect(bp);
      bp.connect(gustAmp);
      gustAmp.connect(gain);
      src.start();
      sweep.start();
      gust.start();
      sources.push(src);
      lfos.push(sweep, gust);
      nodes.push(bp, sweepGain, gustGain, gustAmp);
    }

    gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.15);
    this.voices.set(id, { nodes, sources, gain, lfo: lfos });
  }

  /** Gentle synthesized singing-bowl chime (used for session transitions). */
  playChime(volume = 0.6) {
    const ctx = this.ensureCtx();
    if (!ctx || !this.master || this.masterMuted) return;
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = volume;
    out.connect(this.master);

    // fundamental + soft harmonics for a warm bell
    const partials: Array<{ freq: number; level: number; decay: number }> = [
      { freq: 523.25, level: 1, decay: 2.6 }, // C5
      { freq: 1046.5, level: 0.35, decay: 1.8 }, // C6
      { freq: 1318.5, level: 0.18, decay: 1.2 }, // E6
    ];

    partials.forEach(({ freq, level, decay }) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * 0.3, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + decay + 0.1);
    });

    setTimeout(() => out.disconnect(), 3200);
  }
}

export const audioEngine = new AudioEngine();
