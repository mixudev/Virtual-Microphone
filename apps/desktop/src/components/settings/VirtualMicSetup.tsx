import React from 'react';
import { Radio, Download, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';
import { Button } from '../common/Button';

export const VirtualMicSetup: React.FC = () => {
  return (
    <div className="flex flex-col gap-4 text-xs select-none">
      <div>
        <h3 className="text-sm font-bold text-gray-100">Virtual Audio Cable & Driver Integration</h3>
        <p className="text-gray-400 text-[11px] mt-0.5">
          Windows requires a loopback driver to present processed audio as a selectable microphone in Discord, Steam, OBS, and games.
        </p>
      </div>

      {/* Driver Status Card */}
      <div className="p-4 bg-emerald-950/20 border border-emerald-500/40 rounded-xl flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-600/20 text-emerald-400">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <div className="font-bold text-sm text-emerald-300">Virtual Audio Routing Ready</div>
            <div className="text-[11px] text-emerald-400/80">Active Endpoint: CABLE Input (VB-Audio Virtual Cable)</div>
          </div>
        </div>

        <span className="font-mono text-xs text-emerald-400 bg-emerald-900/40 px-2.5 py-1 rounded-full border border-emerald-500/40">
          WASAPI Loopback Active
        </span>
      </div>

      {/* How to Configure in Discord & Games */}
      <div className="p-4 bg-background-secondary border border-surface-border rounded-xl flex flex-col gap-3">
        <h4 className="font-bold text-xs text-gray-200 uppercase tracking-wider">How to Setup Games & Discord</h4>

        <div className="flex flex-col gap-2 text-gray-300">
          <div className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-blue-600/30 text-blue-300 font-bold flex items-center justify-center shrink-0 text-xs">1</span>
            <span>Open your game or Discord settings (Voice & Video).</span>
          </div>

          <div className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-blue-600/30 text-blue-300 font-bold flex items-center justify-center shrink-0 text-xs">2</span>
            <span>Set <strong>Input Device (Microphone)</strong> to <strong>"CABLE Output"</strong> (or your selected Virtual Audio device).</span>
          </div>

          <div className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-blue-600/30 text-blue-300 font-bold flex items-center justify-center shrink-0 text-xs">3</span>
            <span>Set <strong>Output Device (Speakers)</strong> to your normal headphones/speakers (do NOT set it to virtual cable).</span>
          </div>

          <div className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-blue-600/30 text-blue-300 font-bold flex items-center justify-center shrink-0 text-xs">4</span>
            <span>Disable "Noise Suppression" in Discord (VoiceLab already handles noise gating with studio quality).</span>
          </div>
        </div>
      </div>

      {/* Driver Download Helper */}
      <div className="p-4 bg-background-secondary border border-surface-border rounded-xl flex items-center justify-between">
        <div>
          <div className="font-semibold text-gray-200">Need VB-Audio Virtual Cable?</div>
          <div className="text-[11px] text-gray-400">Download the standard certified donationware driver directly if not yet installed.</div>
        </div>
        <a
          href="https://vb-audio.com/Cable/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface hover:bg-surface-hover border border-surface-border text-blue-400 rounded-lg text-xs font-semibold"
        >
          <ExternalLink size={13} /> Driver Download
        </a>
      </div>
    </div>
  );
};
