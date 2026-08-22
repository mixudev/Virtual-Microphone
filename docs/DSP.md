# VoiceLab Pro — Digital Signal Processing (DSP) Specification

VoiceLab Pro utilizes a modular, sample-rate independent real-time audio pipeline engineered in Rust for ultra-low latency.

---

## 1. Modular DSP Pipeline Order

```
Raw Microphone Input
        ↓
Pre-Gain Stage (-18 dB to +18 dB)
        ↓
Noise Gate (Attack: 0.1-100ms, Hold: 0-500ms, Release: 10-1000ms, Hysteresis: 2dB)
        ↓
5-Band Parametric EQ (Direct Form II Transposed Biquads)
        ↓
Granular Pitch Shifter & Formant Shaper (-12 to +12 Semitones, Hann Windowing)
        ↓
Dynamics Compressor (Threshold: -40 to 0dB, Ratio: 1:1 to 16:1, Soft Knee)
        ↓
Tube Saturation & Warmth (f(x) = 1.5x - 0.5x³ with Lowpass Damping)
        ↓
Spatial Schroeder Reverb (8 Parallel Comb Filters + 4 Series Allpass Diffusers)
        ↓
Stereo / Mono Delay (10-1000ms with High-Cut Feedback Damping)
        ↓
Post-Gain Stage (-18 dB to +18 dB)
        ↓
True-Peak Brickwall Limiter (Ceiling: -0.5 dB, 0.0% Digital Clipping)
        ↓
Multi-Channel Summing Mixer
```

---

## 2. DSP Modules & Mathematical Formulations

### 5-Band Parametric EQ Biquads
Implemented using Direct Form II Transposed difference equations:
$$y[n] = b_0 x[n] + z_1[n-1]$$
$$z_1[n] = b_1 x[n] - a_1 y[n] + z_2[n-1]$$
$$z_2[n] = b_2 x[n] - a_2 y[n]$$
All coefficients are normalized by $a_0$. Denormal subnormal floating-point numbers are automatically flushed to zero.

### Noise Gate
Features dual-threshold hysteresis. The gate opens when the signal envelope exceeds $T_{\text{open}}$ and closes only when it falls below $T_{\text{open}} - 2\text{ dB}$, preventing chatter on noisy backgrounds.

### Granular Pitch Shifter
Uses dual circular read heads spaced by 180° phase with continuous Hann window cross-fading:
$$w(\theta) = 0.5 \cdot (1 - \cos(2\pi \theta))$$
This eliminates pitch modulation artifacts and phase cancellation while operating with a small buffer (~45ms grain size).

### Brickwall Safety Limiter
The final output stage features an instant peak detector with exponential decay release to ensure the audio signal never exceeds $-0.5\text{ dBFS}$.
