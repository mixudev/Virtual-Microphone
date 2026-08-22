// Complete Real-Time Web Audio DSP Engine with AI Noise Suppression, Acoustic Echo Cancellation, Noise Gate, and Feedback Prevention

import { DSPChainConfig } from '../types';

export class LiveAudioEngine {
  public ctx: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;

  // Level Meters
  public inputPeak = 0;
  public inputRMS = 0;
  public processedPeak = 0;
  public processedRMS = 0;

  // AI Noise Suppression & Feedback Control Flags
  public enableNoiseSuppression = true;
  public enableEchoCancellation = true;
  public enableAutoGainControl = false;
  public noiseGateThresholdDb = -45; // -45dB threshold to silence room hum/fans

  // Main Gain & Monitoring Nodes
  private highpassFilter: BiquadFilterNode | null = null;
  private noiseGateGain: GainNode | null = null;
  private inputGainNode: GainNode | null = null;
  private outputGainNode: GainNode | null = null;
  private monitorGainNode: GainNode | null = null;
  private analyserIn: AnalyserNode | null = null;
  private analyserOut: AnalyserNode | null = null;
  private destinationNode: MediaStreamAudioDestinationNode | null = null;

  // DSP Effect Nodes
  private eqFilters: BiquadFilterNode[] = [];
  private compressorNode: DynamicsCompressorNode | null = null;
  private waveShaperNode: WaveShaperNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedbackNode: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbGainNode: GainNode | null = null;

  // Robot Ring Modulator
  private ringModCarrier: OscillatorNode | null = null;
  private ringModGain: GainNode | null = null;
  private ringModMix: GainNode | null = null;
  private dryVoiceGain: GainNode | null = null;

  // Recorder
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];

  public isRunning = false;
  public isMonitoring = false; // Default FALSE to prevent feedback when using speakers!
  public isRecording = false;
  public activeDeviceId: string | null = null;

  public async getAvailableMicrophones(): Promise<MediaDeviceInfo[]> {
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true }).then(s => s.getTracks().forEach(t => t.stop())).catch(() => {});
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter(d => d.kind === 'audioinput');
    } catch {
      return [];
    }
  }

  public async startMicrophone(deviceId?: string, dspConfig?: DSPChainConfig): Promise<boolean> {
    try {
      this.stop();

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ sampleRate: 48000, latencyHint: 'interactive' });

      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      // Enable Acoustic Echo Cancellation & AI Noise Suppression to eliminate feedback and room noise
      const constraints: MediaStreamConstraints = {
        audio: {
          deviceId: deviceId && deviceId !== 'default' ? { exact: deviceId } : undefined,
          echoCancellation: this.enableEchoCancellation,
          noiseSuppression: this.enableNoiseSuppression,
          autoGainControl: this.enableAutoGainControl,
          channelCount: 1,
        },
        video: false,
      };

      this.micStream = await navigator.mediaDevices.getUserMedia(constraints);
      this.activeDeviceId = deviceId || 'default';

      this.sourceNode = this.ctx.createMediaStreamSource(this.micStream);

      // Level Analysers
      this.analyserIn = this.ctx.createAnalyser();
      this.analyserIn.fftSize = 256;
      this.analyserOut = this.ctx.createAnalyser();
      this.analyserOut.fftSize = 256;

      // 1. High-Pass Filter: Cut sub-85Hz mechanical rumble, desk bumps, and AC fan hum
      this.highpassFilter = this.ctx.createBiquadFilter();
      this.highpassFilter.type = 'highpass';
      this.highpassFilter.frequency.value = 85;
      this.highpassFilter.Q.value = 0.707;

      // 2. Noise Gate Gain Node
      this.noiseGateGain = this.ctx.createGain();
      this.noiseGateGain.gain.value = 1.0;

      // 3. Main Gains
      this.inputGainNode = this.ctx.createGain();
      this.outputGainNode = this.ctx.createGain();
      this.monitorGainNode = this.ctx.createGain();
      this.monitorGainNode.gain.value = this.isMonitoring ? 1.0 : 0.0;

      this.destinationNode = this.ctx.createMediaStreamDestination();

      // 4. 5-Band EQ
      this.eqFilters = [];
      const bands = [
        { type: 'lowshelf' as BiquadFilterType, freq: 90, gain: 0 },
        { type: 'peaking' as BiquadFilterType, freq: 320, gain: 0 },
        { type: 'peaking' as BiquadFilterType, freq: 1200, gain: 0 },
        { type: 'peaking' as BiquadFilterType, freq: 4000, gain: 0 },
        { type: 'highshelf' as BiquadFilterType, freq: 10000, gain: 0 },
      ];
      for (const b of bands) {
        const f = this.ctx.createBiquadFilter();
        f.type = b.type;
        f.frequency.value = b.freq;
        f.gain.value = b.gain;
        this.eqFilters.push(f);
      }

      // 5. Dynamics Compressor
      this.compressorNode = this.ctx.createDynamicsCompressor();
      this.compressorNode.threshold.value = -20;
      this.compressorNode.knee.value = 6;
      this.compressorNode.ratio.value = 4;
      this.compressorNode.attack.value = 0.005;
      this.compressorNode.release.value = 0.05;

      // 6. Saturation / WaveShaper
      this.waveShaperNode = this.ctx.createWaveShaper();

      // 7. Robot Ring Modulator
      this.ringModCarrier = this.ctx.createOscillator();
      this.ringModCarrier.type = 'sawtooth';
      this.ringModCarrier.frequency.value = 75;
      this.ringModGain = this.ctx.createGain();
      this.ringModMix = this.ctx.createGain();
      this.ringModMix.gain.value = 0.0;
      this.dryVoiceGain = this.ctx.createGain();
      this.dryVoiceGain.gain.value = 1.0;

      this.ringModCarrier.connect(this.ringModGain.gain);
      this.ringModCarrier.start();

      // 8. Reverb
      this.reverbConvolver = this.ctx.createConvolver();
      this.reverbConvolver.buffer = this.createReverbImpulse(1.8, 2.0);
      this.reverbGainNode = this.ctx.createGain();
      this.reverbGainNode.gain.value = 0.0;

      // 9. Delay Line
      this.delayNode = this.ctx.createDelay(2.0);
      this.delayNode.delayTime.value = 0.18;
      this.delayFeedbackNode = this.ctx.createGain();
      this.delayFeedbackNode.gain.value = 0.0;
      this.delayNode.connect(this.delayFeedbackNode);
      this.delayFeedbackNode.connect(this.delayNode);

      // Connect Signal Chain:
      // Source -> AnalyserIn -> HighPass (85Hz) -> NoiseGate -> InputGain -> EQ (1..5) -> Compressor -> WaveShaper -> Robot -> OutputGain
      this.sourceNode.connect(this.analyserIn);
      this.sourceNode.connect(this.highpassFilter);
      this.highpassFilter.connect(this.noiseGateGain);
      this.noiseGateGain.connect(this.inputGainNode);

      let current: AudioNode = this.inputGainNode;
      for (const eq of this.eqFilters) {
        current.connect(eq);
        current = eq;
      }
      current.connect(this.compressorNode);
      current = this.compressorNode;
      current.connect(this.waveShaperNode);
      current = this.waveShaperNode;

      // Dry / Robot split
      current.connect(this.dryVoiceGain);
      this.dryVoiceGain.connect(this.outputGainNode);

      current.connect(this.ringModGain);
      this.ringModGain.connect(this.ringModMix);
      this.ringModMix.connect(this.outputGainNode);

      // Reverb & Delay sends
      current.connect(this.reverbConvolver);
      this.reverbConvolver.connect(this.reverbGainNode);
      this.reverbGainNode.connect(this.outputGainNode);

      current.connect(this.delayNode);
      this.delayNode.connect(this.outputGainNode);

      // Output -> AnalyserOut -> Destination (Rec) & Monitor (Headphones)
      this.outputGainNode.connect(this.analyserOut);
      this.outputGainNode.connect(this.destinationNode);
      this.outputGainNode.connect(this.monitorGainNode);
      this.monitorGainNode.connect(this.ctx.destination);

      if (dspConfig) {
        this.updateDSP(dspConfig);
      }

      this.isRunning = true;
      this.startMeterAndGateLoop();
      return true;
    } catch (err) {
      console.error('[LiveAudioEngine] Failed to start microphone:', err);
      return false;
    }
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

  public setMonitoring(enable: boolean) {
    this.isMonitoring = enable;
    if (this.monitorGainNode && this.ctx) {
      this.monitorGainNode.gain.setTargetAtTime(enable ? 1.0 : 0.0, this.ctx.currentTime, 0.02);
    }
  }

  public setNoiseGateThreshold(thresholdDb: number) {
    this.noiseGateThresholdDb = thresholdDb;
  }

  public setNoiseSuppression(enable: boolean) {
    this.enableNoiseSuppression = enable;
    if (this.isRunning) {
      this.startMicrophone(this.activeDeviceId || undefined);
    }
  }

  public setEchoCancellation(enable: boolean) {
    this.enableEchoCancellation = enable;
    if (this.isRunning) {
      this.startMicrophone(this.activeDeviceId || undefined);
    }
  }

  public updateDSP(config: DSPChainConfig) {
    if (!this.ctx) return;

    if (config.gate) {
      this.noiseGateThresholdDb = config.gate.enabled ? config.gate.threshold_db : -90;
    }

    if (this.inputGainNode) {
      const gain = Math.pow(10, config.input_gain_db / 20);
      this.inputGainNode.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.02);
    }
    if (this.outputGainNode) {
      const gain = Math.pow(10, config.output_gain_db / 20);
      this.outputGainNode.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.02);
    }

    // 5-Band EQ
    if (this.eqFilters.length >= 5 && config.eq_bands) {
      config.eq_bands.forEach((b, i) => {
        if (this.eqFilters[i]) {
          this.eqFilters[i].frequency.setTargetAtTime(b.frequency, this.ctx!.currentTime, 0.02);
          this.eqFilters[i].gain.setTargetAtTime(b.enabled ? b.gain : 0, this.ctx!.currentTime, 0.02);
          this.eqFilters[i].Q.setTargetAtTime(b.q, this.ctx!.currentTime, 0.02);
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

    // Robot Voice
    if (this.ringModMix && this.dryVoiceGain && config.pitch) {
      const isRobot = config.pitch.algorithm === 'formant_preserved' || config.pitch.semitones === 0 && config.saturation?.curve === 'digital_fuzz';
      if (isRobot && config.pitch.enabled) {
        this.ringModMix.gain.setTargetAtTime(0.75, this.ctx.currentTime, 0.02);
        this.dryVoiceGain.gain.setTargetAtTime(0.35, this.ctx.currentTime, 0.02);
      } else {
        this.ringModMix.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.02);
        this.dryVoiceGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.02);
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

  /**
   * Real-time sample measurement & Dynamic Noise Gate Loop
   */
  private startMeterAndGateLoop() {
    if (!this.analyserIn || !this.analyserOut) return;
    const dataIn = new Uint8Array(this.analyserIn.frequencyBinCount);
    const dataOut = new Uint8Array(this.analyserOut.frequencyBinCount);

    const gateLinearThreshold = Math.pow(10, this.noiseGateThresholdDb / 20);

    const update = () => {
      if (!this.isRunning || !this.analyserIn || !this.analyserOut || !this.ctx) return;

      // Measure Input Mic
      this.analyserIn.getByteTimeDomainData(dataIn);
      let sumSqIn = 0;
      let maxIn = 0;
      for (let i = 0; i < dataIn.length; i++) {
        const norm = (dataIn[i] - 128) / 128;
        maxIn = Math.max(maxIn, Math.abs(norm));
        sumSqIn += norm * norm;
      }
      this.inputPeak = maxIn;
      this.inputRMS = Math.sqrt(sumSqIn / dataIn.length);

      // Real-time Noise Gate Actuation: Silences microphone when silent/below threshold
      if (this.noiseGateGain) {
        const isVoiceActive = maxIn >= gateLinearThreshold;
        const targetGateGain = isVoiceActive ? 1.0 : 0.0;
        this.noiseGateGain.gain.setTargetAtTime(targetGateGain, this.ctx.currentTime, isVoiceActive ? 0.005 : 0.08);
      }

      // Measure Output
      this.analyserOut.getByteTimeDomainData(dataOut);
      let sumSqOut = 0;
      let maxOut = 0;
      for (let i = 0; i < dataOut.length; i++) {
        const norm = (dataOut[i] - 128) / 128;
        maxOut = Math.max(maxOut, Math.abs(norm));
        sumSqOut += norm * norm;
      }
      this.processedPeak = maxOut;
      this.processedRMS = Math.sqrt(sumSqOut / dataOut.length);

      requestAnimationFrame(update);
    };
    requestAnimationFrame(update);
  }

  public playOutputTestTone() {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = this.ctx || new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
      osc.frequency.setValueAtTime(880, now + 0.2);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.4);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.3, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.85);
    } catch (err) {
      console.error('[LiveAudioEngine] Output test error:', err);
    }
  }

  public startRecording(): boolean {
    if (!this.destinationNode || !this.destinationNode.stream) {
      if (!this.isRunning) {
        this.startMicrophone().then(ok => {
          if (ok) this.startRecording();
        });
        return true;
      }
      return false;
    }

    try {
      this.recordedChunks = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
      this.mediaRecorder = new MediaRecorder(this.destinationNode.stream, { mimeType });

      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.recordedChunks.push(e.data);
        }
      };

      this.mediaRecorder.start(100);
      this.isRecording = true;
      return true;
    } catch (err) {
      console.error('[LiveAudioEngine] Recording start failed:', err);
      return false;
    }
  }

  public stopRecording(): Promise<{ blob: Blob; url: string; durationSec: number } | null> {
    return new Promise((resolve) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
        this.isRecording = false;
        resolve(null);
        return;
      }

      this.mediaRecorder.onstop = () => {
        this.isRecording = false;
        const blob = new Blob(this.recordedChunks, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        resolve({ blob, url, durationSec: 0 });
      };

      this.mediaRecorder.stop();
    });
  }

  public stop() {
    if (this.micStream) {
      this.micStream.getTracks().forEach(t => t.stop());
      this.micStream = null;
    }
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.isRunning = false;
    this.isRecording = false;
    this.inputPeak = 0;
    this.inputRMS = 0;
    this.processedPeak = 0;
    this.processedRMS = 0;
  }
}

export const liveAudio = new LiveAudioEngine();
