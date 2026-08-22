import React from 'react';
import { HelpCircle, Check, AlertCircle } from 'lucide-react';

export const TroubleshootingGuide: React.FC = () => {
  const issues = [
    {
      q: 'Discord or games cannot hear my processed voice',
      solution: 'Make sure your game or Discord input device is set to "CABLE Output" (or your Virtual Audio Device), and verify that VoiceLab is running with the master engine toggle ON.',
    },
    {
      q: 'Audio crackling or popping noises occur during heavy games',
      solution: 'Go to Settings → Devices and increase the Buffer Size from 64 or 128 to 256 or 512 samples. This provides more headroom for the Windows CPU scheduler during intensive gaming.',
    },
    {
      q: 'Hearing an unwanted echo of my own voice',
      solution: 'In the Mixer tab, toggle off the "Monitor" button on the Microphone channel if you do not want direct feedback in your headphones.',
    },
    {
      q: 'Microphone was unplugged and reconnected',
      solution: 'VoiceLab automatically detects hardware changes and attempts re-initialization. You can also click "Refresh Devices" in the Devices tab to immediately poll Windows audio endpoints.',
    },
  ];

  return (
    <div className="flex flex-col gap-4 text-xs select-none">
      <div>
        <h3 className="text-sm font-bold text-gray-100">Troubleshooting & Audio FAQ</h3>
        <p className="text-gray-400 text-[11px]">Solutions to common audio routing, latency, and device configuration questions</p>
      </div>

      <div className="flex flex-col gap-3">
        {issues.map((item, idx) => (
          <div key={idx} className="p-3.5 bg-background-secondary border border-surface-border rounded-xl flex flex-col gap-1.5">
            <div className="font-semibold text-gray-200 flex items-center gap-2">
              <span className="w-4 h-4 rounded-full bg-blue-600/30 text-blue-400 text-[10px] font-bold flex items-center justify-center">?</span>
              {item.q}
            </div>
            <p className="text-[11px] text-gray-300 pl-6 leading-relaxed">
              {item.solution}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
