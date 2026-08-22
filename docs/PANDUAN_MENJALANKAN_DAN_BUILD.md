# 🎙️ Panduan Lengkap: Cara Menjalankan & Membangun (Build) VoiceLab Pro

Dokumentasi ini menjelaskan langkah demi langkah cara **menjalankan (running)** dalam mode development serta cara **membangun (building)** aplikasi VoiceLab Pro untuk Windows 10/11.

---

## 📋 Prasyarat Sistem (Prerequisites)

Sebelum menjalankan aplikasi, pastikan komputer Anda telah terpasang:
1. **Node.js**: Versi 18 LTS atau lebih baru (disarankan v20+ / v22+).
2. **Rust & Cargo**: Toolchain Rust stabil (`x86_64-pc-windows-msvc` atau `x86_64-pc-windows-gnu`).
3. **C++ Build Tools / MinGW**:
   - Jika menggunakan MSVC: *Visual Studio 2022 Build Tools* (komponen *Desktop development with C++*).
   - Jika menggunakan GNU: MinGW-w64 GCC (WinLibs UCRT).
4. **Virtual Audio Cable (Opsional untuk routing ke Discord/Game)**:
   - [VB-Audio Virtual Cable](https://vb-audio.com/Cable/) (Gratis).

---

## 🚀 1. Cara Menjalankan Aplikasi (Mode Development)

VoiceLab Pro memiliki 2 mode development:

### Opsi A: Menjalankan UI Frontend di Browser (Sangat Cepat & Praktis)
Mode ini sangat cocok untuk menguji antarmuka, DSP visualizer, mixer fader, soundboard, dan preset suara tanpa perlu kompilasi Rust setiap kali. Di dalamnya sudah terpasang **Zero-Latency High-Fidelity DSP Simulator**.

1. Buka Terminal / PowerShell di folder proyek:
   ```powershell
   cd d:\WEBSITE\PLAYGROUND\VIRTUAL-MIC\apps\desktop
   ```
2. Jalankan server development:
   ```powershell
   npm run dev
   ```
3. Buka browser di alamat:
   ```
   http://localhost:1420
   ```

---

### Opsi B: Menjalankan Native Windows Desktop App (Tauri + Rust)
Mode ini menjalankan UI bersamaan dengan Native Rust Audio Engine & Windows WASAPI Stream.

1. Buka PowerShell:
   ```powershell
   cd d:\WEBSITE\PLAYGROUND\VIRTUAL-MIC\apps\desktop
   ```
2. Jalankan perintah Tauri dev:
   ```powershell
   npx tauri dev
   ```
   *(Tauri akan mengompilasi backend Rust dan membuka jendela aplikasi desktop Windows secara otomatis)*.

---

## 🧪 2. Cara Menjalankan Test Suite Audio DSP (Rust)

Untuk memvalidasi matematika filter EQ Biquad, Noise Gate, Compressor, Granular Pitch Shifter, dan Brickwall Safety Limiter:

1. Buka PowerShell dan arahkan ke crate DSP:
   ```powershell
   cd d:\WEBSITE\PLAYGROUND\VIRTUAL-MIC\crates\voicelab-dsp
   ```
2. Jalankan tes dengan Cargo:
   ```powershell
   cargo test
   ```
3. **Hasil Validasi**:
   ```text
   running 5 tests
   test dsp::tests::test_biquad_stability_and_no_nan    ... ok
   test dsp::tests::test_noise_gate_attenuation          ... ok
   test dsp::tests::test_compressor_gain_reduction       ... ok
   test dsp::tests::test_limiter_brickwall_ceiling       ... ok
   test dsp::tests::test_dsp_chain_full_pipeline         ... ok

   test result: ok. 5 passed; 0 failed; 0 ignored
   ```

---

## 📦 3. Cara Membangun Aplikasi (Build Production)

### Langkah 1: Build Bundle Frontend (HTML/JS/CSS)
Untuk menghasilkan file statis yang dioptimasi dan siap produksi:
```powershell
cd d:\WEBSITE\PLAYGROUND\VIRTUAL-MIC\apps\desktop
npm run build
```
*Hasil build akan tersimpan di folder: `apps/desktop/dist/`.*

---

### Langkah 2: Build Executable Installer (.exe / .msi) untuk Windows
Untuk mengompilasi seluruh native binary, aset audio, dan installer mandiri:

1. Pastikan MSVC C++ Build Tools aktif (atau konfigurasi GNU linker).
2. Jalankan perintah build Tauri:
   ```powershell
   cd d:\WEBSITE\PLAYGROUND\VIRTUAL-MIC\apps\desktop
   npx tauri build
   ```
3. **Lokasi File Output**:
   - File Installer (`.msi` / `.exe`):
     `apps/desktop/src-tauri/target/release/bundle/`
   - File Executable Mandiri (`voicelab-desktop.exe`):
     `apps/desktop/src-tauri/target/release/voicelab-desktop.exe`

---

## 🎮 4. Cara Menggunakan Virtual Microphone di Discord & Game

Setelah aplikasi berjalan:
1. Di **VoiceLab Pro**:
   - Tab **Audio Devices** → Pilih **Microphone** asli Anda.
   - Pilih **Virtual Mic Output** → `CABLE Input (VB-Audio Virtual Cable)`.
   - Nyalakan tombol Power utama di kanan atas ke status **ENGINE ONLINE**.
2. Di **Discord / Game (Valorant, CS2, Steam Voice, OBS)**:
   - Buka **Voice Settings** pada game / Discord.
   - Ubah **Input Device (Microphone)** menjadi: `CABLE Output (VB-Audio Virtual Cable)`.
   - Biarkan **Output Device (Headphones)** tetap mengarah ke Headset fisik Anda.
   - Nonaktifkan fitur *Noise Suppression* bawaan Discord (karena VoiceLab Pro sudah memiliki Studio Noise Gate & Compressor aktif).

---

## 🛠️ Ringkasan Perintah Penting (Cheatsheet)

| Tujuan | Perintah |
| :--- | :--- |
| **Install Dependencies** | `cd apps/desktop; npm install` |
| **Jalankan Frontend Dev** | `cd apps/desktop; npm run dev` |
| **Jalankan Desktop App (Tauri)** | `cd apps/desktop; npx tauri dev` |
| **Jalankan DSP Tests** | `cd crates/voicelab-dsp; cargo test` |
| **Build Frontend** | `cd apps/desktop; npm run build` |
| **Build Installer Windows (.exe)** | `cd apps/desktop; npx tauri build` |
