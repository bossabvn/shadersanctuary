import React, { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Move, RotateCcw } from 'lucide-react';

const FUNCTIONS = [
    'smoothstep', 'mix', 'clamp', 'length', 'dot', 'cross', 
    'sin', 'cos', 'fract', 'pow', 'abs', 'normalize', 
    'step', 'min', 'max', 'floor', 'ceil', 'mod', 
    'reflect', 'distance', 'degrees', 'radians', 'exp', 'log',
    'atan', 'tan', 'sign', 'sqrt', 'faceforward'
];

export const FunctionCloud: React.FC<{ code: string }> = ({ code }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    
    // Transform State
    const [zoom, setZoom] = useState(1);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    
    // Refs for drag calculations to avoid closure staleness in event handlers if attached manually,
    // though here we use React synthetic events which access state fine, using refs for delta is smoother.
    const lastMousePos = useRef({ x: 0, y: 0 });

    // Stable particle data stored in ref to prevent re-renders during animation
    const particles = useRef(FUNCTIONS.map(() => ({
        x: Math.random() * 90 + 5, // Keep somewhat within bounds (5-95%)
        y: Math.random() * 90 + 5,
        vx: (Math.random() - 0.5) * 0.08, // Subtle drift velocity
        vy: (Math.random() - 0.5) * 0.08,
        depth: Math.random() * 0.5 + 0.5 // Scale 0.5 to 1.0
    }))).current;

    useEffect(() => {
        let frameId: number;
        const animate = () => {
            if (containerRef.current) {
                const children = containerRef.current.querySelectorAll('.cloud-word') as NodeListOf<HTMLElement>;
                
                for (let i = 0; i < children.length; i++) {
                    const p = particles[i];
                    p.x += p.vx;
                    p.y += p.vy;
                    
                    // Soft Wrap logic
                    if (p.x < -15) p.x = 115;
                    if (p.x > 115) p.x = -15;
                    if (p.y < -15) p.y = 115;
                    if (p.y > 115) p.y = -15;

                    const el = children[i];
                    // Using left/top + transform for simple composition
                    el.style.left = `${p.x}%`;
                    el.style.top = `${p.y}%`;
                }
            }
            frameId = requestAnimationFrame(animate);
        };
        frameId = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(frameId);
    }, []);

    // Interaction Handlers
    const handleWheel = (e: React.WheelEvent) => {
        // Zoom logic
        const scaleAmount = -e.deltaY * 0.002;
        const newZoom = Math.min(Math.max(zoom + scaleAmount, 0.5), 4);
        setZoom(newZoom);
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        setIsDragging(true);
        lastMousePos.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - lastMousePos.current.x;
        const dy = e.clientY - lastMousePos.current.y;
        
        setPan(p => ({ x: p.x + dx, y: p.y + dy }));
        lastMousePos.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    const resetView = (e: React.MouseEvent) => {
        e.stopPropagation();
        setZoom(1);
        setPan({ x: 0, y: 0 });
    };

    return (
        <div 
            className={`relative w-full h-40 overflow-hidden bg-black/60 backdrop-blur-xl rounded-2xl border border-neonGreen/20 shadow-[0_0_20px_rgba(57,255,20,0.05)] group select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
        >
             {/* Background Grid Effect (Static relative to container) */}
             <div className="absolute inset-0 opacity-10 pointer-events-none z-0" 
                  style={{ 
                      backgroundImage: 'linear-gradient(#39ff14 1px, transparent 1px), linear-gradient(90deg, #39ff14 1px, transparent 1px)', 
                      backgroundSize: '40px 40px',
                      maskImage: 'radial-gradient(circle, black 40%, transparent 100%)' 
                  }} 
             />

             {/* Header UI (Static) */}
             <div className="absolute top-0 left-0 right-0 p-2 flex justify-between items-start z-30 pointer-events-none">
                 <div className="flex items-center gap-2 text-neonGreen font-bold text-[10px] tracking-widest uppercase bg-black/50 px-2 py-1 rounded-br-lg rounded-tl-lg backdrop-blur border border-white/5">
                    <span className="w-1.5 h-1.5 bg-neonGreen rounded-full animate-pulse"></span>
                    Neural Link Active
                </div>
                <div className="text-[9px] text-gray-500 font-mono">
                    SUGGESTIONS
                </div>
             </div>

             {/* Movable World Container */}
             <div 
                className="absolute inset-0 w-full h-full origin-center transition-transform duration-75 ease-out will-change-transform z-10"
                style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
             >
                 {/* Particles Container */}
                 <div ref={containerRef} className="absolute inset-0 w-full h-full">
                     {FUNCTIONS.map((word, i) => {
                         // Check whole word usage using RegEx
                         const isUsed = new RegExp(`\\b${word}\\b`).test(code);
                         
                         return (
                            <div 
                                key={word}
                                className={`cloud-word absolute transition-all duration-500 font-mono text-xs
                                    ${isUsed 
                                        ? 'text-neonGreen drop-shadow-[0_0_8px_rgba(57,255,20,0.8)] opacity-100 font-bold z-20' 
                                        : 'text-gray-500/40 opacity-50 z-10'
                                    }
                                `}
                                style={{
                                    transform: `translate(-50%, -50%) scale(${particles[i].depth})` // Depth scale is independent of Zoom
                                }}
                            >
                                {word}
                            </div>
                         );
                     })}
                 </div>
             </div>
             
             {/* Zoom Controls Overlay */}
             <div className="absolute bottom-2 right-2 flex flex-col gap-1 z-40 pointer-events-auto">
                 <button 
                    onClick={(e) => { e.stopPropagation(); setZoom(z => Math.min(z + 0.2, 4)); }} 
                    className="p-1.5 bg-black/60 hover:bg-neonGreen/20 rounded-md text-gray-400 hover:text-white border border-white/10 transition-colors backdrop-blur-sm"
                    title="Zoom In"
                 >
                    <ZoomIn size={12} />
                 </button>
                 <button 
                    onClick={resetView} 
                    className="p-1.5 bg-black/60 hover:bg-neonGreen/20 rounded-md text-gray-400 hover:text-white border border-white/10 transition-colors backdrop-blur-sm"
                    title="Reset View"
                 >
                    <RotateCcw size={12} />
                 </button>
                 <button 
                    onClick={(e) => { e.stopPropagation(); setZoom(z => Math.max(z - 0.2, 0.5)); }} 
                    className="p-1.5 bg-black/60 hover:bg-neonGreen/20 rounded-md text-gray-400 hover:text-white border border-white/10 transition-colors backdrop-blur-sm"
                    title="Zoom Out"
                 >
                    <ZoomOut size={12} />
                 </button>
             </div>

             {/* Bottom Tip (Static) */}
             <div className="absolute bottom-1 left-2 pointer-events-none z-30">
                 <div className="text-[9px] text-neonGreen/40 font-mono uppercase tracking-wider flex items-center gap-1">
                    <Move size={8} /> Drag to Pan • Scroll to Zoom
                 </div>
             </div>
        </div>
    );
};