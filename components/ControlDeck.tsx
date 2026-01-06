import React, { useState } from 'react';
import { UniformControl } from '../types';
import { Sliders, Share2, Check } from 'lucide-react';

interface ControlDeckProps {
  controls: UniformControl[];
  code: string;
  onChange: (index: number, value: number[]) => void;
}

const ControlDeck: React.FC<ControlDeckProps> = ({ controls, code, onChange }) => {
  const [copied, setCopied] = useState(false);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (controls.length === 0) return null;

  const handleExport = () => {
    const payload = JSON.stringify({
        timestamp: Date.now(),
        code: code,
        controls: controls
    }, null, 2);
    
    navigator.clipboard.writeText(payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Helper: RGB Array [0-1] to Hex
  const rgbToHex = (r: number, g: number, b: number) => {
    const toHex = (c: number) => {
        const hex = Math.round(c * 255).toString(16);
        return hex.length === 1 ? "0" + hex : hex;
    };
    return "#" + toHex(r) + toHex(g) + toHex(b);
  };

  // Helper: Hex to RGB Array [0-1]
  const hexToRgb = (hex: string) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? [
      parseInt(result[1], 16) / 255,
      parseInt(result[2], 16) / 255,
      parseInt(result[3], 16) / 255
    ] : [0, 0, 0];
  };

  return (
    <div className="absolute top-20 right-4 w-72 bg-black/60 backdrop-blur-xl border border-white/10 rounded-xl p-4 animate-slide-in-right z-20 flex flex-col max-h-[80vh]">
      <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-4">
        <h3 className="text-xs font-bold text-neonGreen uppercase tracking-widest flex items-center gap-2">
            <Sliders size={14} /> Control Deck
        </h3>
        <button 
            onClick={handleExport}
            className="text-gray-400 hover:text-white transition-colors p-1"
            title="Copy Preset JSON"
        >
            {copied ? <Check size={14} className="text-green-400"/> : <Share2 size={14} />}
        </button>
      </div>
      
      <div className="space-y-6 overflow-y-auto custom-scrollbar flex-1 pr-1">
        {controls.map((ctrl, idx) => (
          <div key={idx} className="space-y-2">
             <div className="flex justify-between items-center text-xs text-gray-300 font-mono">
                <span className={`font-bold transition-colors duration-200 ${activeIdx === idx || hoverIdx === idx ? 'text-white' : 'text-gray-200'}`}>{ctrl.name}</span>
                <span className="opacity-50 text-[10px] uppercase">{ctrl.type}</span>
             </div>
             
             {/* FLOAT CONTROL */}
             {ctrl.type === 'float' && (
                <div className="flex items-center gap-2">
                    <input 
                        type="range"
                        min={ctrl.min ?? 0}
                        max={ctrl.max ?? 10}
                        step={0.01}
                        value={ctrl.value[0]}
                        onChange={(e) => onChange(idx, [parseFloat(e.target.value)])}
                        onPointerDown={() => setActiveIdx(idx)}
                        onPointerUp={() => setActiveIdx(null)}
                        onPointerLeave={() => setActiveIdx(null)}
                        onMouseEnter={() => setHoverIdx(idx)}
                        onMouseLeave={() => setHoverIdx(null)}
                        className="flex-1 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-neonGreen hover:accent-green-400"
                    />
                    <span className={`text-[10px] w-8 text-right font-mono transition-all duration-200 ${
                        activeIdx === idx || hoverIdx === idx
                        ? 'text-neonGreen font-bold drop-shadow-[0_0_8px_rgba(57,255,20,0.6)] scale-110' 
                        : 'text-gray-400'
                    }`}>
                        {ctrl.value[0].toFixed(2)}
                    </span>
                </div>
             )}

             {/* VEC2 CONTROL */}
             {ctrl.type === 'vec2' && (
                 <div className="space-y-1">
                    {['x', 'y'].map((axis, axisIdx) => (
                        <div key={axis} className="flex items-center gap-2">
                            <span className="text-[9px] text-gray-500 uppercase w-2">{axis}</span>
                            <input 
                                type="range"
                                min={ctrl.min ?? 0}
                                max={ctrl.max ?? 1} // Default UV range usually
                                step={0.01}
                                value={ctrl.value[axisIdx]}
                                onChange={(e) => {
                                    const newVal = [...ctrl.value];
                                    newVal[axisIdx] = parseFloat(e.target.value);
                                    onChange(idx, newVal);
                                }}
                                onPointerDown={() => setActiveIdx(idx)}
                                onPointerUp={() => setActiveIdx(null)}
                                onPointerLeave={() => setActiveIdx(null)}
                                onMouseEnter={() => setHoverIdx(idx)}
                                onMouseLeave={() => setHoverIdx(null)}
                                className="flex-1 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-400 hover:accent-blue-300"
                            />
                        </div>
                    ))}
                    <div className="text-right">
                        <span className={`text-[10px] font-mono transition-all duration-200 ${
                            activeIdx === idx || hoverIdx === idx
                            ? 'text-blue-400 font-bold drop-shadow-[0_0_8px_rgba(96,165,250,0.6)]' 
                            : 'text-gray-500'
                        }`}>
                            {`[${ctrl.value[0].toFixed(2)}, ${ctrl.value[1].toFixed(2)}]`}
                        </span>
                    </div>
                 </div>
             )}

             {/* COLOR / VEC3 CONTROL */}
             {(ctrl.type === 'color' || ctrl.type === 'vec3') && (
                 <div className="flex gap-2">
                     <div 
                        className="flex-1 h-8 rounded bg-gray-800 border border-white/10 relative overflow-hidden group cursor-pointer"
                        onMouseEnter={() => setHoverIdx(idx)}
                        onMouseLeave={() => setHoverIdx(null)}
                     >
                        <input 
                            type="color"
                            value={rgbToHex(ctrl.value[0], ctrl.value[1], ctrl.value[2])}
                            onChange={(e) => onChange(idx, hexToRgb(e.target.value))}
                            onPointerDown={() => setActiveIdx(idx)} // Limited support for native picker
                            className="absolute -top-2 -left-2 w-[150%] h-[150%] p-0 cursor-pointer border-0 bg-transparent"
                        />
                     </div>
                     <div className={`flex flex-col justify-between text-[8px] font-mono w-12 transition-colors ${activeIdx === idx || hoverIdx === idx ? 'text-white' : 'text-gray-500'}`}>
                         <div>R: {ctrl.value[0].toFixed(2)}</div>
                         <div>G: {ctrl.value[1].toFixed(2)}</div>
                         <div>B: {ctrl.value[2].toFixed(2)}</div>
                     </div>
                 </div>
             )}

          </div>
        ))}
      </div>
      
      {/* Footer Info */}
      <div className="mt-4 pt-2 border-t border-white/5 text-[9px] text-gray-600 text-center font-mono">
         Adjust controls to mutate shader state.
      </div>
    </div>
  );
};

export default ControlDeck;