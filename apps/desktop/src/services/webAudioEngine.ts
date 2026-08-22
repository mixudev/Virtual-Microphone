// Complete Web Audio Production Engine: Real Soundboard SFX, Music Synthesizer, Voice FX DSP, and Demo Vocal Generator

import { DSPChainConfig } from '../types';

export class WebAudioEngine {
  private ctx: AudioContext | null = null;

  // Master Buses
  private masterGain: GainNode | null = null;
  private micBusGain: GainNode | null = null;
  private musicBusGain: GainNode | null = null;
  private sfxBusGain: GainNode | null = null;

  // DSP Effect Nodes
  private micInputNode: GainNode | null = null;
  private eqNodes: BiquadFilterNode[] = [];
  private compressorNode: DynamicsCompressorNode | null = null;
  private waveShaperNode: WaveShaperNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedbackNode: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbGainNode: GainNode | null = null;
  private ringModOsc: OscillatorNode | null = null;
  private ringModGain: GainNode | null = null;

  // Music Player State
  private musicInterval: number | null = null;
  private isMusicPlaying = false;
  private musicCurrentTrack = 0;
  private musicVolume = 0.7;
  private musicAudioElement: HTMLAudioElement | null = null;

  // Live Soundboard Cache
  private userUploadedSounds = new Map<string, AudioBuffer>();

  public init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx({ sampleRate: 48000 });

    // Master bus
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 1.0;
    this.masterGain.connect(this.ctx.destination);

    // Channel buses
    this.micBusGain = this.ctx.createGain();
    this.musicBusGain = this.ctx.createGain();
    this.musicBusGain.gain.value = 0.7;
    this.sfxBusGain = this.ctx.createGain();
    this.sfxBusGain.gain.value = 0.9;

    this.micBusGain.connect(this.masterGain);
    this.musicBusGain.connect(this.masterGain);
    this.sfxBusGain.connect(this.masterGain);

    this.buildDSPChain();
  }

  private ensureContext() {
    if (!this.ctx) {
      this.init();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  private buildDSPChain() {
    if (!this.ctx || !this.micBusGain) return;

    this.micInputNode = this.ctx.createGain();

    // 5-Band EQ
    this.eqNodes = [];
    const bands = [
      { type: 'lowshelf' as BiquadFilterType, freq: 90 },
      { type: 'peaking' as BiquadFilterType, freq: 320 },
      { type: 'peaking' as BiquadFilterType, freq: 1200 },
      { type: 'peaking' as BiquadFilterType, freq: 4000 },
      { type: 'highshelf' as BiquadFilterType, freq: 10000 },
    ];
    for (const b of bands) {
      const f = this.ctx.createBiquadFilter();
      f.type = b.type;
      f.frequency.value = b.freq;
      f.gain.value = 0;
      this.eqNodes.push(f);
    }

    // Dynamics Compressor
    this.compressorNode = this.ctx.createDynamicsCompressor();
    this.compressorNode.threshold.value = -18;
    this.compressorNode.ratio.value = 4;
    this.compressorNode.attack.value = 0.005;
    this.compressorNode.release.value = 0.05;

    // Saturation / Distortion
    this.waveShaperNode = this.ctx.createWaveShaper();

    // Reverb Impulse Generator
    this.reverbConvolver = this.ctx.createConvolver();
    this.reverbConvolver.buffer = this.createReverbImpulse(1.8, 2.0);
    this.reverbGainNode = this.ctx.createGain();
    this.reverbGainNode.gain.value = 0.0;

    // Delay
    this.delayNode = this.ctx.createDelay(2.0);
    this.delayNode.delayTime.value = 0.18;
    this.delayFeedbackNode = this.ctx.createGain();
    this.delayFeedbackNode.gain.value = 0.0;

    this.delayNode.connect(this.delayFeedbackNode);
    this.delayFeedbackNode.connect(this.delayNode);

    // Connect DSP chain
    let curr: AudioNode = this.micInputNode;
    for (const eq of this.eqNodes) {
      curr.connect(eq);
      curr = eq;
    }
    curr.connect(this.compressorNode);
    curr = this.compressorNode;
    curr.connect(this.waveShaperNode);
    curr = this.waveShaperNode;

    // Connect dry to MicBus
    curr.connect(this.micBusGain);

    // Connect Reverb & Delay sends
    curr.connect(this.reverbConvolver);
    this.reverbConvolver.connect(this.reverbGainNode);
    this.reverbGainNode.connect(this.micBusGain);

    curr.connect(this.delayNode);
    this.delayNode.connect(this.micBusGain);
  }

  private createReverbImpulse(durationSec: number, decay: number): AudioBuffer {
    const rate = this.ctx?.sampleRate || 48000;
    const length = rate * durationSec;
    const impulse = this.ctx!.createBuffer(2, length, rate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);

    for (let i = 0; i < length; i++) {
      const n = i / length;
      const env = Math.exp(-n * decay);
      left[i] = (Math.random() * 2 - 1) * env;
      right[i] = (Math.random() * 2 - 1) * env;
    }
    return impulse;
  }

  public updateDSPChain(config: DSPChainConfig) {
    this.ensureContext();
    if (!this.ctx) return;

    // EQ
    if (config.eq_bands && this.eqNodes.length >= 5) {
      config.eq_bands.forEach((b, i) => {
        if (this.eqNodes[i]) {
          this.eqNodes[i].frequency.setTargetAtTime(b.frequency, this.ctx!.currentTime, 0.02);
          this.eqNodes[i].gain.setTargetAtTime(b.enabled ? b.gain : 0, this.ctx!.currentTime, 0.02);
          this.eqNodes[i].Q.setTargetAtTime(b.q, this.ctx!.currentTime, 0.02);
        }
      });
    }

    // Compressor
    if (this.compressorNode && config.compressor) {
      this.compressorNode.threshold.setTargetAtTime(
        config.compressor.enabled ? config.compressor.threshold_db : 0,
        this.ctx.currentTime,
        0.02
      );
      this.compressorNode.ratio.setTargetAtTime(
        config.compressor.enabled ? config.compressor.ratio : 1,
        this.ctx.currentTime,
        0.02
      );
    }

    // Saturation
    if (this.waveShaperNode && config.saturation) {
      const drive = config.saturation.enabled ? config.saturation.drive * 10 : 0;
      if (drive <= 0) {
        this.waveShaperNode.curve = null;
      } else {
        const n = 512;
        const curve = new Float32Array(n);
        const k = (drive / 100) * 20;
        const deg = Math.PI / 180;
        for (let i = 0; i < n; ++i) {
          const x = (i * 2) / n - 1;
          curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
        }
        this.waveShaperNode.curve = curve;
      }
    }

    // Reverb
    if (this.reverbGainNode && config.reverb) {
      this.reverbGainNode.gain.setTargetAtTime(
        config.reverb.enabled ? config.reverb.mix * 0.8 : 0,
        this.ctx.currentTime,
        0.02
      );
    }

    // Delay
    if (this.delayNode && this.delayFeedbackNode && config.delay) {
      this.delayNode.delayTime.setTargetAtTime(
        config.delay.enabled ? config.delay.delay_ms / 1000 : 0.001,
        this.ctx.currentTime,
        0.02
      );
      this.delayFeedbackNode.gain.setTargetAtTime(
        config.delay.enabled ? config.delay.feedback * 0.7 : 0,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  // ==========================================
  // REAL SOUNDBOARD SYNTHESIZER & SFX ENGINE
  // ==========================================
  public playSoundEffect(soundId: string, volume: number = 1.0, pan: number = 0.0) {
    this.ensureContext();
    if (!this.ctx || !this.sfxBusGain) return;

    const now = this.ctx.currentTime;
    const sfxOut = this.ctx.createGain();
    sfxOut.gain.value = volume;

    // Stereo Panner
    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      sfxOut.connect(panner);
      panner.connect(this.sfxBusGain);
    } else {
      sfxOut.connect(this.sfxBusGain);
    }

    switch (soundId) {
      case 'sb-1': // Stadium Airhorn
        this.synthAirhorn(now, sfxOut);
        break;
      case 'sb-2': // Crowd Laugh / Cheer
        this.synthCrowdLaugh(now, sfxOut);
        break;
      case 'sb-3': // Drum Rimshot (Ba-Dum-Tss)
        this.synthRimshot(now, sfxOut);
        break;
      case 'sb-4': // Laser Zap
        this.synthLaserZap(now, sfxOut);
        break;
      case 'sb-5': // Bruh / Bass Drop
        this.synthBassDrop(now, sfxOut);
        break;
      case 'sb-6': // Victory Fanfare
        this.synthVictoryFanfare(now, sfxOut);
        break;
      case 'sb-7': // Record Scratch
        this.synthRecordScratch(now, sfxOut);
        break;
      case 'sb-8': // Level Up Chime
        this.synthLevelUpChime(now, sfxOut);
        break;
      case 'sb-9': // Game Over
        this.synthGameOver(now, sfxOut);
        break;
      case 'sb-10': // Cinematic Boom
        this.synthDramaticBoom(now, sfxOut);
        break;
      default:
        // Check uploaded buffer or fallback chime
        if (this.userUploadedSounds.has(soundId)) {
          const src = this.ctx.createBufferSource();
          src.buffer = this.userUploadedSounds.get(soundId)!;
          src.connect(sfxOut);
          src.start(now);
        } else {
          this.synthLevelUpChime(now, sfxOut);
        }
        break;
    }
  }

  private synthAirhorn(now: number, dest: AudioNode) {
    const freqs = [466.16, 466.16 * 1.25, 466.16 * 1.5]; // Bb chord
    const masterAirhorn = this.ctx!.createGain();
    masterAirhorn.gain.setValueAtTime(0.4, now);
    masterAirhorn.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    masterAirhorn.connect(dest);

    // Beep burst 1
    freqs.forEach(f => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(masterAirhorn);
      osc.start(now);
      osc.stop(now + 0.35);
    });

    // Beep burst 2 (Long blast)
    freqs.forEach(f => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + 0.45);
      osc.connect(masterAirhorn);
      osc.start(now + 0.45);
      osc.stop(now + 1.2);
    });
  }

  private synthCrowdLaugh(now: number, dest: AudioNode) {
    const filter = this.ctx!.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 3.0;

    const gain = this.ctx!.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);

    // Noise buffer
    const bufLen = this.ctx!.sampleRate * 2;
    const buf = this.ctx!.createBuffer(1, bufLen, this.ctx!.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx!.createBufferSource();
    noise.buffer = buf;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(now);
    noise.stop(now + 2.0);
  }

  private synthRimshot(now: number, dest: AudioNode) {
    // Kick + Snare + Cymbal
    const osc = this.ctx!.createOscillator();
    const oscGain = this.ctx!.createGain();
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.15);
    oscGain.gain.setValueAtTime(0.5, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(oscGain);
    oscGain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.25);

    // Crash at 0.35s
    const cymbalGain = this.ctx!.createGain();
    cymbalGain.gain.setValueAtTime(0.001, now + 0.3);
    cymbalGain.gain.linearRampToValueAtTime(0.3, now + 0.32);
    cymbalGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

    const bufLen = this.ctx!.sampleRate;
    const buf = this.ctx!.createBuffer(1, bufLen, this.ctx!.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx!.createBufferSource();
    noise.buffer = buf;
    const hpf = this.ctx!.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 5000;
    noise.connect(hpf);
    hpf.connect(cymbalGain);
    cymbalGain.connect(dest);
    noise.start(now + 0.3);
    noise.stop(now + 1.3);
  }

  private synthLaserZap(now: number, dest: AudioNode) {
    const osc = this.ctx!.createOscillator();
    const gain = this.ctx!.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(2200, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.35);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  private synthBassDrop(now: number, dest: AudioNode) {
    const osc = this.ctx!.createOscillator();
    const gain = this.ctx!.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.8);

    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);

    const lpf = this.ctx!.createBiquadFilter();
    lpf.frequency.value = 400;

    osc.connect(lpf);
    lpf.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 1.1);
  }

  private synthVictoryFanfare(now: number, dest: AudioNode) {
    const notes = [
      { f: 523.25, t: 0.0, d: 0.15 }, // C5
      { f: 659.25, t: 0.15, d: 0.15 }, // E5
      { f: 783.99, t: 0.3, d: 0.15 }, // G5
      { f: 1046.5, t: 0.45, d: 0.6 }, // C6
    ];

    notes.forEach(n => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = n.f;
      gain.gain.setValueAtTime(0.3, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.1);
    });
  }

  private synthRecordScratch(now: number, dest: AudioNode) {
    const osc = this.ctx!.createOscillator();
    const gain = this.ctx!.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.linearRampToValueAtTime(1200, now + 0.1);
    osc.frequency.linearRampToValueAtTime(200, now + 0.25);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    const bpf = this.ctx!.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.value = 1000;

    osc.connect(bpf);
    bpf.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  private synthLevelUpChime(now: number, dest: AudioNode) {
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      const start = now + i * 0.08;
      gain.gain.setValueAtTime(0.25, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.8);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 0.9);
    });
  }

  private synthGameOver(now: number, dest: AudioNode) {
    const notes = [466.16, 440.0, 415.3, 392.0];
    notes.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      const start = now + i * 0.25;
      gain.gain.setValueAtTime(0.3, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 0.4);
    });
  }

  private synthDramaticBoom(now: number, dest: AudioNode) {
    const osc = this.ctx!.createOscillator();
    const gain = this.ctx!.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 1.2);

    gain.gain.setValueAtTime(0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 1.6);
  }

  // ==========================================
  // REAL MUSIC STREAM SYNTHESIZER
  // ==========================================
  public playMusicTrack(trackIndex: number = 0, volume: number = 0.7) {
    this.ensureContext();
    if (!this.ctx || !this.musicBusGain) return;

    this.stopMusic();
    this.musicCurrentTrack = trackIndex;
    this.musicVolume = volume;
    this.musicBusGain.gain.value = volume;
    this.isMusicPlaying = true;

    // Procedural Ambient/EDM/Synthwave Music Loop Generator
    let beat = 0;
    const bpm = 120;
    const intervalMs = (60 / bpm / 2) * 1000; // 16th notes

    // Chords progression for track
    const chordProgressions = [
      // Track 1: Synthwave (Am - F - C - G)
      [[220, 261.63, 329.63], [174.61, 220, 261.63], [130.81, 164.81, 196.0], [196.0, 246.94, 293.66]],
      // Track 2: Lo-Fi Chill (Dm7 - G7 - Cmaj7 - Am7)
      [[146.83, 174.61, 220, 261.63], [196.0, 246.94, 293.66, 349.23], [130.81, 164.81, 196.0, 246.94], [220, 261.63, 329.63, 392.0]],
      // Track 3: Cyberpunk (F#m - D - A - E)
      [[185.0, 220.0, 277.18], [146.83, 185.0, 220.0], [220.0, 277.18, 329.63], [164.81, 207.65, 246.94]],
    ];

    const currentProg = chordProgressions[trackIndex % chordProgressions.length];

    this.musicInterval = window.setInterval(() => {
      if (!this.isMusicPlaying || !this.ctx) return;
      const now = this.ctx.currentTime;
      const step = beat % 16;
      const chordIdx = Math.floor(beat / 16) % currentProg.length;
      const chord = currentProg[chordIdx];

      // Kick on beats 0, 4, 8, 12
      if (step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kickGain = this.ctx.createGain();
        kick.frequency.setValueAtTime(140, now);
        kick.frequency.exponentialRampToValueAtTime(45, now + 0.12);
        kickGain.gain.setValueAtTime(0.4 * this.musicVolume, now);
        kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        kick.connect(kickGain);
        kickGain.connect(this.musicBusGain!);
        kick.start(now);
        kick.stop(now + 0.18);
      }

      // Snare on beats 4, 12
      if (step === 4 || step === 12) {
        const snareNoise = this.ctx.createBufferSource();
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.1, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        snareNoise.buffer = buf;
        const snareGain = this.ctx.createGain();
        snareGain.gain.setValueAtTime(0.18 * this.musicVolume, now);
        snareGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        snareNoise.connect(snareGain);
        snareGain.connect(this.musicBusGain!);
        snareNoise.start(now);
        snareNoise.stop(now + 0.12);
      }

      // Synth Pad Chords on step 0
      if (step === 0) {
        chord.forEach(f => {
          const osc = this.ctx!.createOscillator();
          const g = this.ctx!.createGain();
          osc.type = 'triangle';
          osc.frequency.value = f;
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.08 * this.musicVolume, now + 0.1);
          g.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
          osc.connect(g);
          g.connect(this.musicBusGain!);
          osc.start(now);
          osc.stop(now + 1.9);
        });
      }

      // Bass note on steps 0, 3, 6, 8, 11, 14
      if ([0, 3, 6, 8, 11, 14].includes(step)) {
        const bass = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bass.type = 'sawtooth';
        bass.frequency.value = chord[0] / 2;
        const lpf = this.ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.value = 350;

        bassGain.gain.setValueAtTime(0.22 * this.musicVolume, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

        bass.connect(lpf);
        lpf.connect(bassGain);
        bassGain.connect(this.musicBusGain!);
        bass.start(now);
        bass.stop(now + 0.22);
      }

      beat++;
    }, intervalMs);
  }

  public pauseMusic() {
    this.isMusicPlaying = false;
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public stopMusic() {
    this.isMusicPlaying = false;
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = vol;
    if (this.musicBusGain && this.ctx) {
      this.musicBusGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.02);
    }
  }

  // ==========================================
  // DEMO VOCAL SAMPLER & REAL VOICE CHANGER FX
  // ==========================================
  /**
   * Plays a synthesized voice speech phrase through the DSP chain so the user
   * can immediately hear their active voice preset (Monster, Anime, Robot, etc.)
   */
  public playDemoVocalPhrase(presetId: string = 'natural', pitchSemitones: number = 0) {
    this.ensureContext();
    if (!this.ctx) return;

    // Use Web Speech API if supported for crystal clear spoken human voice
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel(); // Stop any pending speech

      const textMap: Record<string, string> = {
        natural: 'VoiceLab Pro natural broadcast studio voice is active.',
        deep: 'Attention. Deep broadcast radio frequency transmission online.',
        anime: 'Konnichiwa! High pitch anime character voice active!',
        cyborg: 'System online. Cyborg robotic voice processor operational.',
        tactical: 'Delta Leader, this is Tactical Command, radio check over.',
        alien: 'Greetings earthlings. Extraterrestrial frequency locked.',
        monster: 'Tremble mortals! Dungeon monster vocal presence awakened!',
        megaphone: 'Attention all personnel! Stadium megaphone broadcast active!',
        cathedral: 'Holy resonance. Cathedral spatial reverb enabled.',
      };

      const text = textMap[presetId] || 'Testing one two three, VoiceLab Pro real-time voice changer active.';
      const utterance = new SpeechSynthesisUtterance(text);

      // Pitch adjustment based on preset
      if (presetId === 'anime') {
        utterance.pitch = 1.85;
        utterance.rate = 1.15;
      } else if (presetId === 'deep') {
        utterance.pitch = 0.55;
        utterance.rate = 0.9;
      } else if (presetId === 'monster') {
        utterance.pitch = 0.4;
        utterance.rate = 0.8;
      } else if (presetId === 'alien') {
        utterance.pitch = 1.5;
        utterance.rate = 0.95;
      } else if (presetId === 'cyborg') {
        utterance.pitch = 0.8;
        utterance.rate = 1.0;
      } else {
        utterance.pitch = Math.max(0.4, Math.min(2.0, 1.0 + pitchSemitones / 12));
        utterance.rate = 1.0;
      }

      window.speechSynthesis.speak(utterance);
    }

    // Simultaneously trigger the synthesized multi-formant audio pulse into the Web Audio DSP graph
    const now = this.ctx.currentTime;
    const baseFreq = 160 * Math.pow(2, pitchSemitones / 12);

    const vowels = [
      { f1: 700, f2: 1220, dur: 0.35 },
      { f1: 300, f2: 2200, dur: 0.3 },
      { f1: 500, f2: 900, dur: 0.45 },
    ];

    let offset = 0;
    vowels.forEach(v => {
      const start = now + offset;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(baseFreq, start);

      const f1 = this.ctx!.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = v.f1;
      f1.Q.value = 4.0;

      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.3, start + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, start + v.dur);

      osc.connect(f1);
      f1.connect(gain);
      if (this.micInputNode) {
        gain.connect(this.micInputNode);
      } else {
        gain.connect(this.ctx!.destination);
      }

      osc.start(start);
      osc.stop(start + v.dur + 0.05);
      offset += v.dur + 0.05;
    });
  }

  // ==========================================
  // MIXER CHANNEL GAIN CONTROLS
  // ==========================================
  public setChannelVolume(channel: 'mic' | 'music' | 'soundboard' | 'master', volumeDb: number, isMuted: boolean) {
    this.ensureContext();
    if (!this.ctx) return;

    const gain = isMuted ? 0 : Math.pow(10, volumeDb / 20);
    const targetNode =
      channel === 'mic'
        ? this.micBusGain
        : channel === 'music'
        ? this.musicBusGain
        : channel === 'soundboard'
        ? this.sfxBusGain
        : this.masterGain;

    if (targetNode) {
      targetNode.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.02);
    }
  }
}

export const webAudio = new WebAudioEngine();
