import { AlarmSoundId, BackdropStyle } from '../types/clock';

const AUDIO_EXTENSIONS = ['mp3', 'ogg', 'wav', 'm4a'] as const;

interface ActiveTrack {
  style: BackdropStyle;
  gainNode?: GainNode;
  timerId: number;
  fadeTimerId?: number;
  customAudio?: HTMLAudioElement;
  stopNodes: Array<{ stop: (when?: number) => void; disconnect: () => void }>;
  disposed: boolean;
}

class SynthAudioEngine {
  private ctx: AudioContext | null = null;
  private activeInterval: number | null = null;
  private activeNodes: AudioNode[] = [];
  private activeAlarmAudio: HTMLAudioElement | null = null;
  private alarmSessionToken = 0;
  private activeTrack: ActiveTrack | null = null;
  private ambientEnabled = true;
  private currentBackdrop: BackdropStyle = 'grid';
  private customAudioCache = new Map<string, string | null>();
  private pendingAudioProbes = new Map<string, Promise<string | null>>();

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => {
        if (this.ambientEnabled && !this.activeTrack) {
          this.startTrack(this.currentBackdrop);
        }
      }).catch(() => {});
    } else if (this.ambientEnabled && !this.activeTrack) {
      this.startTrack(this.currentBackdrop);
    }
  }

  public syncAmbientMusic(enabled: boolean, backdropStyle: BackdropStyle): void {
    const prevEnabled = this.ambientEnabled;
    const prevBackdrop = this.currentBackdrop;
    this.ambientEnabled = enabled;
    this.currentBackdrop = backdropStyle;

    if (!enabled) {
      this.fadeOutActiveTrack(0.6);
      return;
    }

    const ctx = this.getContext();
    if (!ctx) return;

    if (!prevEnabled || !this.activeTrack) {
      if (ctx.state === 'running') {
        this.startTrack(backdropStyle);
      }
      return;
    }

    if (prevBackdrop !== backdropStyle) {
      this.fadeOutActiveTrack(1.6);
      this.startTrack(backdropStyle);
    }
  }

  private probeAudioViaElement(url: string): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof Audio === 'undefined') {
        resolve(false);
        return;
      }
      const audio = new Audio();
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        audio.removeEventListener('loadedmetadata', onOk);
        audio.removeEventListener('canplay', onOk);
        audio.removeEventListener('error', onErr);
        audio.src = '';
        resolve(ok);
      };
      const onOk = () => done(true);
      const onErr = () => done(false);
      const timer = window.setTimeout(() => done(false), 450);
      audio.preload = 'metadata';
      audio.addEventListener('loadedmetadata', onOk, { once: true });
      audio.addEventListener('canplay', onOk, { once: true });
      audio.addEventListener('error', onErr, { once: true });
      audio.src = url;
    });
  }

  private async probeAudioFile(url: string): Promise<boolean> {
    try {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
      if (!res.ok) return false;
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) return false;
      if (
        contentType.startsWith('audio/') ||
        contentType.includes('ogg') ||
        contentType.includes('mpeg') ||
        contentType.includes('mp4') ||
        contentType.includes('wav') ||
        contentType.includes('aac') ||
        contentType.includes('octet-stream')
      ) {
        return true;
      }
      return this.probeAudioViaElement(url);
    } catch {
      return this.probeAudioViaElement(url);
    }
  }

  private resolveCustomAudioUrl(folder: 'music' | 'alarms', id: string): Promise<string | null> {
    const cacheKey = `${folder}:${id}`;
    if (this.customAudioCache.has(cacheKey)) {
      return Promise.resolve(this.customAudioCache.get(cacheKey) ?? null);
    }
    const pending = this.pendingAudioProbes.get(cacheKey);
    if (pending) return pending;

    const promise = (async () => {
      for (const ext of AUDIO_EXTENSIONS) {
        const candidate = `./audio/${folder}/${id}.${ext}`;
        const exists = await this.probeAudioFile(candidate);
        if (exists) {
          this.customAudioCache.set(cacheKey, candidate);
          return candidate;
        }
      }
      this.customAudioCache.set(cacheKey, null);
      return null;
    })().finally(() => {
      this.pendingAudioProbes.delete(cacheKey);
    });

    this.pendingAudioProbes.set(cacheKey, promise);
    return promise;
  }

  private fadeOutActiveTrack(fadeSec: number): void {
    const track = this.activeTrack;
    if (!track) return;
    this.activeTrack = null;
    track.disposed = true;
    window.clearInterval(track.timerId);
    if (track.fadeTimerId !== undefined) {
      window.clearInterval(track.fadeTimerId);
      track.fadeTimerId = undefined;
    }

    if (track.customAudio) {
      const audio = track.customAudio;
      const startVol = audio.volume;
      const steps = Math.max(4, Math.round((fadeSec * 1000) / 50));
      let tick = 0;
      const fadeOutId = window.setInterval(() => {
        tick++;
        const ratio = Math.max(0, 1 - tick / steps);
        try {
          audio.volume = startVol * ratio;
        } catch {
          // ignore
        }
        if (tick >= steps) {
          window.clearInterval(fadeOutId);
          try {
            audio.pause();
            audio.src = '';
          } catch {
            // ignore
          }
        }
      }, 50);
      return;
    }

    const ctx = this.ctx;
    if (!ctx || !track.gainNode) return;
    const now = ctx.currentTime;
    try {
      track.gainNode.gain.cancelScheduledValues(now);
      track.gainNode.gain.setValueAtTime(Math.max(0.0001, track.gainNode.gain.value), now);
      track.gainNode.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
    } catch {
      // ignore gain ramp error
    }

    const gainNode = track.gainNode;
    window.setTimeout(() => {
      track.stopNodes.forEach((n) => {
        try {
          n.stop();
        } catch {
          // ignore already stopped
        }
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      });
      try {
        gainNode.disconnect();
      } catch {
        // ignore
      }
    }, Math.ceil((fadeSec + 0.15) * 1000));
  }

  private startCustomAudioTrack(track: ActiveTrack, url: string): void {
    if (track.disposed) return;
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = 0;
    track.customAudio = audio;

    const targetVol = 0.45;
    const steps = 28; // ~1.4s smooth fade-in
    let tick = 0;

    audio
      .play()
      .then(() => {
        if (track.disposed) {
          audio.pause();
          audio.src = '';
          return;
        }
        track.fadeTimerId = window.setInterval(() => {
          if (track.disposed) {
            if (track.fadeTimerId !== undefined) window.clearInterval(track.fadeTimerId);
            return;
          }
          tick++;
          audio.volume = Math.min(targetVol, (targetVol * tick) / steps);
          if (tick >= steps && track.fadeTimerId !== undefined) {
            window.clearInterval(track.fadeTimerId);
            track.fadeTimerId = undefined;
          }
        }, 50);
      })
      .catch(() => {
        if (!track.disposed) {
          track.customAudio = undefined;
          this.startSynthTrack(track);
        }
      });
  }

  private startTrack(style: BackdropStyle): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;

    const track: ActiveTrack = {
      style,
      timerId: 0,
      stopNodes: [],
      disposed: false,
    };
    this.activeTrack = track;

    const cacheKey = `music:${style}`;
    if (this.customAudioCache.has(cacheKey)) {
      const cachedUrl = this.customAudioCache.get(cacheKey);
      if (cachedUrl) {
        this.startCustomAudioTrack(track, cachedUrl);
      } else {
        this.startSynthTrack(track);
      }
      return;
    }

    this.resolveCustomAudioUrl('music', style).then((url) => {
      if (track.disposed || !this.ambientEnabled || this.currentBackdrop !== style) return;
      if (url) {
        this.startCustomAudioTrack(track, url);
      } else {
        this.startSynthTrack(track);
      }
    });
  }

  private startSynthTrack(track: ActiveTrack): void {
    if (track.disposed) return;
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;

    const style = track.style;
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.14, now + 1.8);
    masterGain.connect(ctx.destination);
    track.gainNode = masterGain;

    const scheduleNote = (
      freq: number,
      startOffset: number,
      dur: number,
      vol: number,
      type: OscillatorType,
      cutoff = 1600,
      detuneCents = 0
    ) => {
      if (track.disposed) return;
      const t0 = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (detuneCents !== 0) osc.detune.setValueAtTime(detuneCents, t0);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.45), t0 + dur);

      const attack = Math.min(0.6, dur * 0.25);
      const release = Math.min(1.1, dur * 0.4);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(vol, t0 + attack);
      env.gain.setValueAtTime(vol, Math.max(t0 + attack, t0 + dur - release));
      env.gain.linearRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(filter);
      filter.connect(env);
      env.connect(masterGain);

      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
      track.stopNodes.push(osc);
    };

    const schedulePadChord = (
      freqs: number[],
      dur: number,
      vol: number,
      type: OscillatorType,
      cutoff: number
    ) => {
      freqs.forEach((f, idx) => {
        scheduleNote(f, 0, dur, vol, type, cutoff, idx % 2 === 0 ? -5 : 5);
      });
    };

    // Optional soft filtered rain noise generator for 'rain' backdrop
    if (style === 'rain') {
      const bufSize = ctx.sampleRate * 3;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const output = noiseBuf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.96300 * b1 + white * 0.2965164;
        b2 = 0.57000 * b2 + white * 1.0526913;
        output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.05;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150, now);
      bp.Q.setValueAtTime(0.7, now);

      const rainGain = ctx.createGain();
      rainGain.gain.setValueAtTime(0.18, now);

      noiseSrc.connect(bp);
      bp.connect(rainGain);
      rainGain.connect(masterGain);
      noiseSrc.start(now);
      track.stopNodes.push(noiseSrc);
    }

    // Long 8-chord harmonic cycles (~32-40s per cycle) + varied generative motifs so nothing feels repetitive
    let step = 0;

    const tickMusic = () => {
      if (track.disposed || ctx.state !== 'running') return;

      if (style === 'grid') {
        // 80s Warm Analog Outrun Progression (8 chords x 4s = 32s cycle)
        const chords = [
          [220.0, 261.63, 329.63, 392.0], // Am7
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [130.81, 196.0, 261.63, 329.63], // C
          [196.0, 246.94, 293.66, 392.0], // G
          [146.83, 220.0, 261.63, 349.23], // Dm7
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [164.81, 246.94, 329.63, 392.0], // Em7
          [164.81, 207.65, 246.94, 329.63], // E
        ];
        const bar = step % chords.length;
        const chord = chords[bar];
        schedulePadChord(chord, 4.3, 0.095, 'sawtooth', 920);
        // Rolling warm synth bass pulses
        for (let b = 0; b < 8; b++) {
          scheduleNote(chord[0] * 0.5, b * 0.5, 0.42, 0.11, 'triangle', 540);
        }
        // Evolving nostalgic lead notes varying every 4 bars
        const melodyOffsets = [0, 1.0, 2.25, 3.0];
        melodyOffsets.forEach((off, idx) => {
          const noteFreq = chord[(idx + step) % chord.length] * (step % 3 === 0 ? 2 : 1);
          if ((step + idx) % 2 === 0) {
            scheduleNote(noteFreq, off, 0.85, 0.055, 'sine', 1800);
          }
        });
      } else if (style === 'warp') {
        // Deep Space Drift (8 chords x 4.5s = 36s cycle)
        const chords = [
          [146.83, 220.0, 329.63],
          [164.81, 246.94, 369.99],
          [130.81, 196.0, 293.66],
          [110.0, 164.81, 246.94],
          [146.83, 220.0, 293.66],
          [196.0, 293.66, 440.0],
          [164.81, 246.94, 329.63],
          [110.0, 164.81, 220.0],
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord, 4.8, 0.11, 'triangle', 1100);
        scheduleNote(chord[0] * 0.5, 0, 4.6, 0.11, 'sine', 420);
        // Sparse cosmic pings
        const pingIdx = (step * 5 + 1) % chord.length;
        scheduleNote(chord[pingIdx] * 2, 1.2 + (step % 3) * 0.7, 1.9, 0.04, 'sine', 2400);
      } else if (style === 'wave') {
        // Dreamy Chillwave Rhodes Lounge (8 chords x 4s = 32s cycle)
        const chords = [
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [164.81, 196.0, 246.94, 293.66], // Em7
          [146.83, 174.61, 220.0, 329.63], // Dm9
          [130.81, 164.81, 196.0, 246.94], // Cmaj7
          [233.08, 293.66, 349.23, 440.0], // Bbmaj7
          [220.0, 261.63, 329.63, 392.0], // Am7
          [196.0, 233.08, 293.66, 349.23], // Gm7
          [130.81, 196.0, 233.08, 293.66], // C9sus
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord, 4.3, 0.10, 'sine', 1400);
        scheduleNote(chord[0] * 0.5, 0, 3.8, 0.12, 'sine', 480);
        chord.forEach((f, idx) => {
          if ((step + idx) % 2 === 1) {
            scheduleNote(f * 2, 0.4 + idx * 0.8, 1.1, 0.035, 'triangle', 1500);
          }
        });
      } else if (style === 'rain') {
        // Noir Cyberpunk Rain (8 chords x 4.5s = 36s cycle)
        const chords = [
          [130.81, 155.56, 196.0, 293.66], // Cm9
          [207.65, 261.63, 311.13, 392.0], // Abmaj7
          [174.61, 207.65, 261.63, 392.0], // Fm9
          [196.0, 261.63, 293.66, 349.23], // G7sus4
          [155.56, 196.0, 233.08, 293.66], // Ebmaj7
          [174.61, 207.65, 261.63, 311.13], // Fm7
          [207.65, 261.63, 311.13, 392.0], // Abmaj7
          [196.0, 246.94, 293.66, 349.23], // G7
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord, 4.8, 0.09, 'triangle', 840);
        // Delicate noir droplet keys
        const drops = [0.6, 1.9, 3.1];
        drops.forEach((d, idx) => {
          const note = chord[(step + idx * 2) % chord.length] * 2;
          scheduleNote(note, d, 1.6, 0.042, 'sine', 1650);
        });
      } else if (style === 'aurora') {
        // Nordic Ethereal Aurora (8 chords x 5s = 40s cycle)
        const chords = [
          [164.81, 246.94, 311.13, 369.99], // Emaj9
          [185.0, 246.94, 329.63, 415.3], // F#/E
          [138.59, 207.65, 246.94, 329.63], // C#m7
          [246.94, 311.13, 369.99, 466.16], // Bmaj7
          [220.0, 277.18, 329.63, 415.3], // Amaj7
          [185.0, 220.0, 277.18, 329.63], // F#m7
          [246.94, 329.63, 369.99, 440.0], // Bsus4
          [164.81, 207.65, 246.94, 369.99], // Eadd9
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord, 5.4, 0.095, 'sine', 1700);
        scheduleNote(chord[0] * 0.5, 0, 5.0, 0.1, 'sine', 380);
        // Glassy crystalline shimmer glints
        const shimmerFreq = chord[(step * 3 + 2) % chord.length] * 2;
        scheduleNote(shimmerFreq, 1.4, 2.4, 0.032, 'sine', 2600);
        if (step % 2 === 0) {
          scheduleNote(chord[3] * 2, 3.2, 2.1, 0.028, 'sine', 2800);
        }
      } else if (style === 'fluid') {
        // Radiant Liquid Glass Prism Lounge (8 lush maj9 chords x 4.5s = 36s cycle)
        const chords = [
          [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
          [196.0, 246.94, 293.66, 369.99, 440.0], // Gmaj9
          [164.81, 207.65, 246.94, 329.63, 392.0], // E7#9ish warm color
          [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
          [130.81, 164.81, 196.0, 246.94, 293.66], // Cmaj9
          [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
          [174.61, 220.0, 261.63, 349.23, 392.0], // F6/9
          [196.0, 246.94, 293.66, 349.23, 440.0], // G13sus
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord.slice(0, 4), 4.9, 0.088, 'sine', 1500);
        scheduleNote(chord[0] * 0.5, 0, 4.4, 0.1, 'sine', 420);
        [0.4, 1.45, 2.5, 3.55].forEach((off, idx) => {
          const note = chord[(step + idx * 2) % chord.length] * 2;
          scheduleNote(note, off, 1.4, 0.032, 'triangle', 1900);
        });
      } else if (style === 'matrix') {
        // Hypnotic Cyber Flow (8 chords x 3.5s = 28s cycle)
        const chords = [
          [164.81, 196.0, 246.94], // Em
          [196.0, 246.94, 293.66], // G
          [146.83, 220.0, 293.66], // D
          [123.47, 185.0, 246.94], // Bm
          [130.81, 196.0, 261.63], // C
          [110.0, 164.81, 220.0], // Am
          [123.47, 196.0, 246.94], // Bsus
          [164.81, 246.94, 329.63], // Em
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord, 3.7, 0.08, 'triangle', 980);
        // Subtle gentle cyber pulse arpeggio
        for (let i = 0; i < 6; i++) {
          const n = chord[(i + step) % chord.length] * (i % 3 === 2 ? 2 : 1);
          scheduleNote(n, i * 0.58, 0.45, 0.045, 'sine', 1350);
        }
      } else if (style === 'highway') {
        // Midnight Outrun Highway Cruise (8 chords x 4s = 32s cycle)
        const chords = [
          [185.0, 220.0, 277.18, 329.63], // F#m7
          [146.83, 220.0, 277.18, 369.99], // Dmaj7
          [220.0, 277.18, 329.63, 440.0], // A
          [164.81, 207.65, 246.94, 329.63], // E
          [123.47, 185.0, 220.0, 293.66], // Bm7
          [185.0, 220.0, 277.18, 329.63], // F#m7
          [146.83, 220.0, 277.18, 329.63], // Dmaj9
          [138.59, 207.65, 246.94, 329.63], // C#m7
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord, 4.3, 0.095, 'sawtooth', 880);
        for (let b = 0; b < 8; b++) {
          scheduleNote(chord[0] * 0.5, b * 0.5, 0.38, 0.115, 'triangle', 520);
        }
        // Cruising melodic phrase alternating every chord
        scheduleNote(chord[2] * 2, 0.5, 1.3, 0.045, 'triangle', 1750);
        scheduleNote(chord[(step + 1) % chord.length] * 2, 2.25, 1.4, 0.04, 'sine', 1750);
      } else if (style === 'tunnel') {
        // Memory Tunnel Synth Drift (8 chords x 4s = 32s cycle)
        const chords = [
          [196.0, 233.08, 293.66, 349.23], // Gm7
          [155.56, 196.0, 233.08, 293.66], // Ebmaj7
          [233.08, 293.66, 349.23, 466.16], // Bb
          [174.61, 220.0, 261.63, 349.23], // F
          [130.81, 196.0, 233.08, 293.66], // Cm9
          [196.0, 233.08, 293.66, 392.0], // Gm
          [155.56, 233.08, 293.66, 392.0], // Eb6
          [146.83, 196.0, 220.0, 293.66], // Dsus4
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord, 4.3, 0.095, 'sawtooth', 780);
        scheduleNote(chord[0] * 0.5, 0, 3.9, 0.11, 'sine', 420);
        [0.4, 1.4, 2.4, 3.2].forEach((off, idx) => {
          scheduleNote(chord[(idx + step) % chord.length] * 2, off, 0.8, 0.038, 'sine', 1600);
        });
      } else if (style === 'fireflies') {
        // Serene Nocturnal Firefly Meadow (8 chords x 4.5s = 36s cycle)
        const chords = [
          [174.61, 261.63, 329.63, 392.0], // Fmaj9
          [164.81, 246.94, 293.66, 392.0], // Em7
          [146.83, 220.0, 261.63, 329.63], // Dm9
          [130.81, 196.0, 246.94, 329.63], // Cmaj7
          [220.0, 261.63, 329.63, 440.0], // Am
          [174.61, 220.0, 293.66, 349.23], // F6
          [196.0, 246.94, 293.66, 349.23], // G7sus
          [130.81, 196.0, 261.63, 329.63], // C
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord, 4.9, 0.088, 'sine', 1200);
        scheduleNote(chord[0] * 0.5, 0, 4.4, 0.095, 'sine', 400);
        // Gentle twinkling firefly celesta notes
        [0.45, 1.55, 2.75, 3.65].forEach((off, idx) => {
          if ((step + idx) % 2 === 0 || idx === 1) {
            const note = chord[(step * 2 + idx) % chord.length] * 2;
            scheduleNote(note, off, 1.45, 0.036, 'sine', 2200);
          }
        });
      } else if (style === 'ribbon') {
        // Silky Flowing Mesh Wave Harmonics (8 chords x 4.5s = 36s cycle)
        const chords = [
          [164.81, 246.94, 329.63, 392.0], // Em7
          [196.0, 293.66, 369.99, 440.0], // Gmaj7
          [146.83, 220.0, 293.66, 369.99], // Dmaj7
          [130.81, 196.0, 246.94, 329.63], // Cmaj7
          [220.0, 261.63, 329.63, 392.0], // Am7
          [196.0, 246.94, 329.63, 369.99], // Em9/G
          [174.61, 261.63, 329.63, 392.0], // Fmaj9
          [146.83, 220.0, 261.63, 329.63], // Dm9
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord, 4.9, 0.088, 'sine', 1480);
        scheduleNote(chord[0] * 0.5, 0, 4.5, 0.095, 'sine', 420);
        // Sweeping legato wave arpeggio
        [0.3, 1.0, 1.75, 2.55, 3.35].forEach((off, idx) => {
          const n = chord[(step + idx) % chord.length] * 2;
          scheduleNote(n, off, 1.35, 0.032, 'triangle', 1750);
        });
      } else if (style === 'bubbles') {
        // Floating Soft Bokeh Bubbles Lounge (8 lush chords x 4.5s = 36s cycle)
        const chords = [
          [174.61, 220.0, 293.66, 392.0], // F6/9
          [196.0, 246.94, 329.63, 440.0], // G6/9
          [130.81, 196.0, 246.94, 329.63], // Cmaj7
          [220.0, 261.63, 329.63, 440.0], // Am
          [146.83, 220.0, 261.63, 329.63], // Dm9
          [164.81, 246.94, 293.66, 392.0], // Em7
          [174.61, 261.63, 329.63, 392.0], // Fmaj9
          [196.0, 261.63, 293.66, 392.0], // G11
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord, 5.0, 0.086, 'sine', 1360);
        scheduleNote(chord[0] * 0.5, 0, 4.5, 0.09, 'sine', 390);
        // Gentle buoyant glassy droplet notes
        [0.45, 1.25, 2.2, 3.1, 3.85].forEach((off, idx) => {
          if ((step + idx) % 2 === 0 || idx === 2) {
            const bubbleFreq = chord[(step * 2 + idx) % chord.length] * 2;
            scheduleNote(bubbleFreq, off, 1.2, 0.034, 'sine', 2400);
          }
        });
      } else if (style === 'prism') {
        // Luminous Crystalline Prism Harmonics (8 chords x 4.5s = 36s cycle)
        const chords = [
          [196.0, 293.66, 369.99, 440.0], // Gmaj9no3
          [220.0, 329.63, 415.3, 493.88], // Amaj9
          [164.81, 246.94, 329.63, 392.0], // Em9
          [146.83, 220.0, 293.66, 369.99], // Dmaj7
          [130.81, 196.0, 293.66, 329.63], // Cadd9
          [246.94, 369.99, 440.0, 587.33], // Bm7sus
          [174.61, 261.63, 329.63, 392.0], // Fmaj9
          [196.0, 246.94, 329.63, 440.0], // G6/9
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord.slice(0, 3), 4.9, 0.085, 'sine', 1650);
        scheduleNote(chord[0] * 0.5, 0, 4.4, 0.095, 'sine', 400);
        // Sparkling refracted glass bell harmonics
        [0.35, 1.4, 2.6, 3.6].forEach((off, idx) => {
          const chime = chord[(step + idx) % chord.length] * (idx % 2 === 0 ? 2 : 3);
          scheduleNote(chime, off, 1.7, 0.028, 'sine', 3000);
        });
      } else {
        // 'void': Deep Minimal Sub-Ambient Breathing (8 chords x 5s = 40s cycle)
        const chords = [
          [130.81, 196.0, 293.66],
          [110.0, 164.81, 246.94],
          [146.83, 220.0, 329.63],
          [130.81, 196.0, 261.63],
        ];
        const chord = chords[step % chords.length];
        schedulePadChord(chord, 5.4, 0.075, 'sine', 620);
      }

      step++;
    };

    const intervalMap: Record<BackdropStyle, number> = {
      grid: 4000,
      warp: 4500,
      wave: 4000,
      rain: 4500,
      aurora: 5000,
      fluid: 4500,
      ribbon: 4500,
      bubbles: 4500,
      matrix: 3500,
      highway: 4000,
      tunnel: 4000,
      fireflies: 4500,
      prism: 4500,
      void: 5000,
    };

    tickMusic();
    track.timerId = window.setInterval(tickMusic, intervalMap[style]);
  }

  public playUiTick(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.04);

    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  private stopAlarmAudioOnly(): void {
    if (this.activeAlarmAudio) {
      try {
        this.activeAlarmAudio.pause();
        this.activeAlarmAudio.src = '';
      } catch {
        // ignore
      }
      this.activeAlarmAudio = null;
    }
  }

  public stopAlarm(): void {
    this.alarmSessionToken++;
    this.stopAlarmAudioOnly();
    if (this.activeInterval !== null) {
      window.clearInterval(this.activeInterval);
      this.activeInterval = null;
    }
    this.activeNodes.forEach((node) => {
      try {
        node.disconnect();
      } catch {
        // ignore disconnected node
      }
    });
    this.activeNodes = [];
  }

  public playSinglePhrase(soundId: AlarmSoundId): void {
    this.stopAlarmAudioOnly();
    const token = ++this.alarmSessionToken;
    const cacheKey = `alarms:${soundId}`;

    if (this.customAudioCache.has(cacheKey)) {
      const cachedUrl = this.customAudioCache.get(cacheKey);
      if (cachedUrl) {
        const audio = new Audio(cachedUrl);
        audio.volume = 0.78;
        this.activeAlarmAudio = audio;
        audio.play().catch(() => {
          if (this.alarmSessionToken === token) this.playSynthPhrase(soundId);
        });
      } else {
        this.playSynthPhrase(soundId);
      }
      return;
    }

    this.resolveCustomAudioUrl('alarms', soundId).then((url) => {
      if (this.alarmSessionToken !== token) return;
      if (url) {
        const audio = new Audio(url);
        audio.volume = 0.78;
        this.activeAlarmAudio = audio;
        audio.play().catch(() => {
          if (this.alarmSessionToken === token) this.playSynthPhrase(soundId);
        });
      } else {
        this.playSynthPhrase(soundId);
      }
    });
  }

  private playSynthPhrase(soundId: AlarmSoundId): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    if (soundId === 'outrun') {
      const freqs = [440, 523.25, 659.25, 783.99, 880];
      freqs.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + i * 0.11);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2200, now + i * 0.11);
        filter.frequency.exponentialRampToValueAtTime(600, now + i * 0.11 + 0.35);

        gain.gain.setValueAtTime(0.001, now + i * 0.11);
        gain.gain.linearRampToValueAtTime(0.11, now + i * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.42);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.45);
        this.activeNodes.push(gain);
      });
    } else if (soundId === 'laser') {
      [0, 0.22, 0.44].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1180, now + offset);
        osc.frequency.exponentialRampToValueAtTime(340, now + offset + 0.17);

        gain.gain.setValueAtTime(0.08, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.19);
        this.activeNodes.push(gain);
      });
    } else if (soundId === 'midnight') {
      const chord = [261.63, 329.63, 392.0, 493.88];
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.065, now + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.4);
        this.activeNodes.push(gain);
      });
    } else if (soundId === 'crystal') {
      const notes = [880, 1318.5, 1760];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        const gain = ctx.createGain();

        const start = now + idx * 0.18;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        mod.type = 'sine';
        mod.frequency.setValueAtTime(freq * 2.5, start);
        modGain.gain.setValueAtTime(240, start);
        modGain.gain.exponentialRampToValueAtTime(10, start + 0.5);

        gain.gain.setValueAtTime(0.12, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.75);

        mod.connect(modGain);
        modGain.connect(osc.frequency);
        osc.connect(gain);
        gain.connect(ctx.destination);

        mod.start(start);
        osc.start(start);
        mod.stop(start + 0.78);
        osc.stop(start + 0.78);
        this.activeNodes.push(gain);
      });
    } else {
      [0, 0.13, 0.26, 0.39].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2048, now + offset);
        gain.gain.setValueAtTime(0.07, now + offset);
        gain.gain.setValueAtTime(0.07, now + offset + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.075);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.08);
        this.activeNodes.push(gain);
      });
    }
  }

  public startLoopingAlarm(soundId: AlarmSoundId): void {
    this.stopAlarm();
    const token = this.alarmSessionToken;
    const startSynthLoop = () => {
      if (this.alarmSessionToken !== token) return;
      this.playSynthPhrase(soundId);
      const intervalMs = soundId === 'midnight' ? 1600 : 1200;
      this.activeInterval = window.setInterval(() => {
        if (this.alarmSessionToken !== token) return;
        this.playSynthPhrase(soundId);
      }, intervalMs);
    };

    const cacheKey = `alarms:${soundId}`;
    if (this.customAudioCache.has(cacheKey)) {
      const cachedUrl = this.customAudioCache.get(cacheKey);
      if (cachedUrl) {
        const audio = new Audio(cachedUrl);
        audio.loop = true;
        audio.volume = 0.85;
        this.activeAlarmAudio = audio;
        audio.play().catch(() => startSynthLoop());
      } else {
        startSynthLoop();
      }
      return;
    }

    this.resolveCustomAudioUrl('alarms', soundId).then((url) => {
      if (this.alarmSessionToken !== token) return;
      if (url) {
        const audio = new Audio(url);
        audio.loop = true;
        audio.volume = 0.85;
        this.activeAlarmAudio = audio;
        audio.play().catch(() => startSynthLoop());
      } else {
        startSynthLoop();
      }
    });
  }
}

export const synthAudio = new SynthAudioEngine();
