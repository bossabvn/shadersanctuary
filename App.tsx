import React, { useState, useEffect, useRef } from 'react';
import { 
  AIMode, 
  HistoryNode, 
  UniformControl
} from './types';
import { INITIAL_SHADER, MINIMAL_BLACK_SHADER, GLSL_KEYWORDS } from './constants';
import ShaderCanvas from './components/ShaderCanvas';
import Editor from './components/Editor';
import HistoryTree from './components/HistoryTree';
import ControlDeck from './components/ControlDeck';
import { ReferencePanel } from './components/ReferencePanel';
import { generateShaderCode, generateControls, generateCoPilotSuggestion } from './services/geminiService';
import { 
  Play, 
  Pause, 
  Check, 
  X, 
  Activity, 
  Zap, 
  Layers, 
  Cpu,
  RefreshCw,
  Eye,
  Terminal,
  Info,
  GripVertical,
  BrainCircuit,
  Timer,
  Clock,
  MousePointer2
} from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

const LOADING_PHASES = [
  "Parsing Natural Language...",
  "Constructing Abstract Syntax Tree...",
  "Querying Latent Space...",
  "Optimizing Fragment Logic...",
  "Validating GLSL Compliance...",
  "Injecting Uniforms..."
];

const App = () => {
  // --- Global State ---
  // Defaulting to AUTHOR mode to avoid history graph popping up on mobile load
  const [mode, setMode] = useState<AIMode>(AIMode.AUTHOR);
  const [code, setCode] = useState<string>(INITIAL_SHADER);
  const [error, setError] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [pulse, setPulse] = useState(false);

  // --- Neural Feedback State ---
  const [thinkingTime, setThinkingTime] = useState(0);
  const [aiConfidence, setAiConfidence] = useState(0);
  const [loadingPhase, setLoadingPhase] = useState(LOADING_PHASES[0]);
  const [pendingTimeRequest, setPendingTimeRequest] = useState<{ estimatedTime: number, prompt: string } | null>(null);
  const [isCoPilotThinking, setIsCoPilotThinking] = useState(false);

  // --- Layout State ---
  const [editorWidth, setEditorWidth] = useState(40); // Percentage
  const [historyWidth, setHistoryWidth] = useState(320); // Pixels for Iterate Mode
  const [isDragging, setIsDragging] = useState(false);
  const [isResizingHistory, setIsResizingHistory] = useState(false);

  // --- Mobile/Tablet Layout State ---
  const [isMobile, setIsMobile] = useState(false);
  const [mobileTab, setMobileTab] = useState<'editor' | 'canvas'>('canvas');

  // --- Custom Cursor State ---
  const cursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkMobile = () => {
        // 768px breakpoint allows Tablets to retain split-view and scalability
        setIsMobile(window.innerWidth < 768); 
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // --- Cursor Tracking Logic ---
  useEffect(() => {
      const updateCursor = (e: MouseEvent) => {
          if (cursorRef.current) {
              // Direct DOM manipulation for performance (avoiding React render cycle)
              cursorRef.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
          }
      };
      
      if (isLoading) {
          window.addEventListener('mousemove', updateCursor);
          document.body.style.cursor = 'none'; // Hide native cursor
      } else {
          window.removeEventListener('mousemove', updateCursor);
          document.body.style.cursor = ''; // Reset cursor
      }

      return () => {
          window.removeEventListener('mousemove', updateCursor);
          document.body.style.cursor = '';
      };
  }, [isLoading]);


  // --- Mode Specific State ---
  
  // VERIFY: Split screen code
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [verifySplit, setVerifySplit] = useState(50); // percentage
  // For Diffing: The "Base" code to compare against
  const [originalCodeForDiff, setOriginalCodeForDiff] = useState<string>(INITIAL_SHADER);

  // ITERATE: History
  const [history, setHistory] = useState<HistoryNode[]>([
      { id: 'root', timestamp: Date.now(), prompt: 'Initial State', code: INITIAL_SHADER, parentId: null }
  ]);
  const [currentHistoryId, setCurrentHistoryId] = useState<string>('root');

  // BUILD: Controls
  const [controls, setControls] = useState<UniformControl[]>([]);

  // CO-PILOT: Suggestions
  const [suggestion, setSuggestion] = useState<string>("");
  const [suggestionExplanation, setSuggestionExplanation] = useState<string>("");

  // --- Inputs ---
  const [prompt, setPrompt] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // --- Helpers ---
  const getModeState = (m: AIMode) => {
      switch(m) {
          case AIMode.VERIFY: return 0.0;
          case AIMode.ITERATE: return 1.0;
          case AIMode.AUTHOR: return 2.0;
          case AIMode.INTERFACE: return 3.0;
          default: return 0.0;
      }
  };

  // Groups: 0 = Verify/Iterate, 1 = Author, 2 = Interface
  const getModeGroupIndex = (m: AIMode) => {
    if (m === AIMode.VERIFY || m === AIMode.ITERATE) return 0;
    if (m === AIMode.AUTHOR) return 1;
    if (m === AIMode.INTERFACE) return 2;
    return 0;
  };

  const getModeHelp = (m: AIMode) => {
      switch(m) {
          case AIMode.VERIFY: 
            return { title: "VERIFY/ITERATE", desc: "Safe Mode: Diff & Commit." };
          case AIMode.ITERATE: 
            return { title: "VERIFY/ITERATE", desc: "Timeline: Fork evolution paths." };
          case AIMode.AUTHOR: 
            return { title: "AUTHOR", desc: "Neural Autocomplete & Docs." };
          case AIMode.INTERFACE: 
            return { title: "INTERFACE", desc: "Generate UI & Tools." };
          default: return { title: "", desc: "" };
      }
  };

  // --- Resizer Logic (Editor Split) ---
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
        if (!isDragging) return;
        const newWidth = (e.clientX / window.innerWidth) * 100;
        // Constraint: Keep between 20% and 80%
        if (newWidth >= 20 && newWidth <= 80) {
            setEditorWidth(newWidth);
        }
    };

    const handleMouseUp = () => {
        setIsDragging(false);
        document.body.style.cursor = 'default';
        document.body.style.userSelect = 'auto';
    };

    if (isDragging) {
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none'; // Prevent selection while dragging
    }

    return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  // --- Resizer Logic (History Panel) ---
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
        if (!isResizingHistory) return;
        // Assuming History Panel is on the Left of the Right Canvas area
        const canvasLeft = (window.innerWidth * editorWidth) / 100;
        const localX = e.clientX - canvasLeft;
        
        if (localX > 200 && localX < 800) {
             setHistoryWidth(localX);
        }
    };

    const handleMouseUp = () => {
        setIsResizingHistory(false);
        document.body.style.cursor = 'default';
        document.body.style.userSelect = 'auto';
    };

    if (isResizingHistory) {
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = 'ew-resize';
        document.body.style.userSelect = 'none';
    }

    return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizingHistory, editorWidth]);


  // --- State Hydration (Load from URL) ---
  useEffect(() => {
    if (window.location.hash) {
      try {
        const hash = window.location.hash.substring(1);
        const json = atob(hash);
        const state = JSON.parse(json);
        
        if (state.code) setCode(state.code);
        if (state.controls) setControls(state.controls);
        // Force AUTHOR mode on mobile reload to prevent overlay clutter
        if (state.mode && !isMobile) setMode(state.mode as AIMode); 
        
      } catch (e) {
        console.error("Failed to load state from URL", e);
      }
    }
  }, [isMobile]);

  // --- Neural Feedback Loop ---
  useEffect(() => {
    let timerInterval: number;
    let phaseInterval: number;
    let confidenceInterval: number;

    if (isLoading) {
        const startTime = Date.now();
        setThinkingTime(0);
        setAiConfidence(60); // Start at base confidence

        // 1. Timer
        timerInterval = window.setInterval(() => {
            setThinkingTime((Date.now() - startTime) / 1000);
        }, 50);

        // 2. Phase Cycler
        phaseInterval = window.setInterval(() => {
            setLoadingPhase(prev => {
                const idx = Math.floor(Math.random() * LOADING_PHASES.length);
                return LOADING_PHASES[idx];
            });
        }, 800);

        // 3. Confidence Simulation (Jitter)
        confidenceInterval = window.setInterval(() => {
            setAiConfidence(prev => {
                // Random walk between 70 and 99
                const change = (Math.random() - 0.4) * 5;
                return Math.min(Math.max(prev + change, 70), 99);
            });
        }, 200);

    } else {
        // Reset or Snap to 100 on finish
        setAiConfidence(100);
    }

    return () => {
        clearInterval(timerInterval);
        clearInterval(phaseInterval);
        clearInterval(confidenceInterval);
    };
  }, [isLoading]);

  // --- Handlers ---

  const handleModeSwitch = (newMode: AIMode) => {
      // Logic to preserve pending changes between Verify and Iterate
      const isVerifyIterateToggle = 
        (mode === AIMode.VERIFY && newMode === AIMode.ITERATE) ||
        (mode === AIMode.ITERATE && newMode === AIMode.VERIFY);

      if (isVerifyIterateToggle) {
          // If moving from Iterate to Verify, load history diff ONLY if we don't already have a pending verification
          if (mode === AIMode.ITERATE && newMode === AIMode.VERIFY && !pendingCode) {
              const currentNode = history.find(h => h.id === currentHistoryId);
              const parentNode = history.find(h => h.id === currentNode?.parentId);

              if (currentNode && parentNode) {
                  // Set up the diff view
                  setCode(parentNode.code); 
                  setPendingCode(currentNode.code); 
                  setOriginalCodeForDiff(parentNode.code); 
                  addToHistory(`Verifying: ${currentNode.prompt}`, currentNode.code);
              } else {
                  setOriginalCodeForDiff(code);
              }
          }
          // If switching Verify -> Iterate, we implicitly preserve pendingCode/originalCodeForDiff
      } else {
          // Standard switch reset (Clear pending state when leaving the Verify/Iterate loop)
          setPendingCode(null);
          setOriginalCodeForDiff(code);
      }

      setMode(newMode);
      setError(null);
      // Reset Co-Pilot State
      setIsCoPilotThinking(false);
  };

  const handleShaderSuccess = () => {
    // Trigger "The Pulse" visual feedback
    setPulse(true);
    setTimeout(() => setPulse(false), 1000);
  };

  const handleShaderError = (err: string | null) => {
    setError(err);
  };

  const handlePromptSubmit = async (e: React.FormEvent, forceExtended = false) => {
    if (e) e.preventDefault();
    const promptToUse = forceExtended && pendingTimeRequest ? pendingTimeRequest.prompt : prompt;

    if (!promptToUse.trim() || isLoading) return;

    setIsLoading(true);
    setError(null); 
    setPendingTimeRequest(null); // Clear pending state if we are proceeding

    try {
        if (mode === AIMode.INTERFACE) {
            // Build mode: Get code AND controls with Negotiation
            const result = await generateControls(code, promptToUse, forceExtended);
            
            if (result.requiresMoreTime) {
                // AI Requesting Negotiation
                setIsLoading(false);
                setPendingTimeRequest({
                    estimatedTime: result.estimatedTime || 200,
                    prompt: promptToUse
                });
                return;
            }

            if (result.code && result.controls) {
                setCode(result.code);
                setControls(result.controls);
                addToHistory(promptToUse, result.code);
            }
        } else {
            // Other modes: Just get code
            const newCode = await generateShaderCode(code, promptToUse);
            
            if (mode === AIMode.VERIFY) {
                // Verify mode: Don't apply yet, set pending
                setPendingCode(newCode);
                setOriginalCodeForDiff(code); // Update diff base
            } else {
                // Iterate/Co-Pilot: Apply immediately
                setCode(newCode);
                addToHistory(promptToUse, newCode);
            }
        }
    } catch (err: any) {
        console.error("AI Generation Error:", err);
        const errorMessage = err instanceof Error ? err.message : String(err);
        setError(`AI Error: ${errorMessage}`);
    } finally {
        if (!pendingTimeRequest) { // Only stop loading if we aren't pausing for negotiation
           setIsLoading(false);
        }
        if (!pendingTimeRequest && !forceExtended) {
            setPrompt("");
        }
    }
  };

  const handleApproveTime = () => {
      // Re-submit with force=true
      // We pass a fake event as null
      handlePromptSubmit(null as any, true);
  };

  const handleRejectTime = () => {
      setPendingTimeRequest(null);
      setPrompt(""); // Clear prompt as we canceled
  };

  const addToHistory = (p: string, c: string) => {
      const newNode: HistoryNode = {
          id: uuidv4(),
          timestamp: Date.now(),
          prompt: p,
          code: c,
          parentId: currentHistoryId
      };
      setHistory(prev => [newNode, ...prev]);
      setCurrentHistoryId(newNode.id);
  };

  const handleHistorySelect = (node: HistoryNode) => {
      setCode(node.code);
      setCurrentHistoryId(node.id);
      setControls([]); // Clear custom controls when jumping history for safety
      setPendingCode(null);
  };

  const commitVerify = () => {
      if (pendingCode) {
          setCode(pendingCode);
          addToHistory("Verified Change", pendingCode);
          setPendingCode(null);
      }
  };

  const discardVerify = () => {
      setPendingCode(null);
  };

  // Co-Pilot Logic (HYBRID ENGINE)
  useEffect(() => {
    if (mode === AIMode.AUTHOR) {
        // 1. Initial Requirement Anchor
        if (MINIMAL_BLACK_SHADER.startsWith(code) && code !== MINIMAL_BLACK_SHADER) {
            setSuggestion(MINIMAL_BLACK_SHADER.slice(code.length));
            setSuggestionExplanation("Auto-formatting to clean slate standard.");
            return;
        }

        // Reset state on code change (stops thinking about old code)
        setSuggestion("");
        setSuggestionExplanation("");
        setIsCoPilotThinking(false);

        // 2. Hybrid Autocomplete
        const timeout = setTimeout(async () => {
            if (code.trim().length > 0) {
                // A. Local Keyword Check (Instant)
                const words = code.split(/[\s,();]+/); // Split by common delimiters
                const lastWord = words[words.length - 1];
                
                if (lastWord && lastWord.length >= 2) {
                    const match = GLSL_KEYWORDS.find(k => k.startsWith(lastWord) && k !== lastWord);
                    if (match) {
                        setSuggestion(match.slice(lastWord.length));
                        setSuggestionExplanation("Local Keyword Autocomplete");
                        return; // Exit early
                    }
                }

                // B. AI Logic Completion
                setIsCoPilotThinking(true); // START VISUAL THINKING
                const result = await generateCoPilotSuggestion(code, code.length);
                setIsCoPilotThinking(false); // STOP VISUAL THINKING

                if(result) {
                    setSuggestion(result.code);
                    setSuggestionExplanation(result.explanation);
                }
            }
        }, 600); // Increased debounce to 600ms to allow "Thinking" UI to settle
        return () => clearTimeout(timeout);
    } else {
        setSuggestion("");
        setSuggestionExplanation("");
        setIsCoPilotThinking(false);
    }
  }, [code, mode]);

  const acceptSuggestion = () => {
      setCode(prev => prev + suggestion);
      setSuggestion("");
      setSuggestionExplanation("");
  };

  // --- Renders ---

  return (
    <div className="flex h-screen w-screen bg-neutral-900 text-gray-200 overflow-hidden font-sans selection:bg-neonGreen selection:text-black relative">
      
      {/* GLOBAL STYLES FOR ANIMATIONS */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes step-rotate {
            0%, 20% { transform: rotate(0deg); }
            25%, 45% { transform: rotate(90deg); }
            50%, 70% { transform: rotate(180deg); }
            75%, 95% { transform: rotate(270deg); }
            100% { transform: rotate(360deg); }
        }
        .animate-step-rotate {
            animation: step-rotate 1.2s cubic-bezier(0.85, 0, 0.15, 1) infinite;
        }
      `}} />

      {/* CUSTOM CURSOR OVERLAY */}
      {isLoading && (
        <div 
            ref={cursorRef} 
            className="fixed top-0 left-0 pointer-events-none z-[9999] will-change-transform"
            style={{ marginTop: '-12px', marginLeft: '-12px' }} // Center the rotation point
        >
             <div className="animate-step-rotate p-3">
                <MousePointer2 
                    size={24} 
                    className="fill-neonGreen text-black drop-shadow-[0_0_10px_#39ff14]" 
                />
             </div>
        </div>
      )}

      {/* TIME NEGOTIATION MODAL OVERLAY */}
      {pendingTimeRequest && (
          <div className="absolute inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center animate-fade-in">
              <div className="bg-neutral-900 border border-neonGreen shadow-[0_0_30px_rgba(57,255,20,0.2)] rounded-2xl p-6 w-[400px] text-center flex flex-col gap-4 relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-1 bg-neonGreen animate-pulse"></div>
                  
                  <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-full bg-neonGreen/10 flex items-center justify-center text-neonGreen mb-2">
                          <Clock size={24} className="animate-pulse" />
                      </div>
                      <h3 className="text-xl font-bold text-white tracking-wide">Resources Required</h3>
                      <p className="text-sm text-gray-400 leading-relaxed">
                          The neural engine estimates this task is complex and requires deep reasoning.
                      </p>
                  </div>

                  <div className="bg-black/40 rounded-lg p-3 border border-white/5 flex flex-col items-center gap-1">
                      <span className="text-[10px] text-gray-500 uppercase tracking-widest">Estimated Processing Time</span>
                      <span className="text-2xl font-mono text-neonGreen font-bold">~{pendingTimeRequest.estimatedTime}s</span>
                  </div>

                  <div className="flex gap-3 mt-2">
                      <button 
                        onClick={handleRejectTime}
                        className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all font-bold text-sm"
                      >
                          Cancel
                      </button>
                      <button 
                        onClick={handleApproveTime}
                        className="flex-1 py-3 rounded-xl bg-neonGreen hover:bg-neonGreen/90 text-black font-bold text-sm shadow-[0_0_15px_rgba(57,255,20,0.4)] transition-all flex items-center justify-center gap-2"
                      >
                          <Zap size={16} fill="black" />
                          Approve & Build
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* MOBILE VIEW TOGGLE (The "Light Switch") - Only visible on small screens (<768px) */}
      {isMobile && (
          <div className="absolute top-6 left-1/2 -translate-x-1/2 z-[80] animate-fade-in-down">
              <div className="flex bg-black/80 backdrop-blur-md rounded-full p-1 border border-white/10 shadow-2xl relative">
                  {/* Sliding Background Pill */}
                  <div 
                    className={`absolute top-1 bottom-1 w-[calc(50%-4px)] bg-neonGreen/20 border border-neonGreen/50 rounded-full transition-all duration-300 ease-out ${mobileTab === 'editor' ? 'left-1' : 'left-[calc(50%+2px)]'}`}
                  />
                  
                  <button 
                    onClick={() => setMobileTab('editor')}
                    className={`relative z-10 px-6 py-2 rounded-full text-[10px] font-bold tracking-widest flex items-center gap-2 transition-colors ${mobileTab === 'editor' ? 'text-white' : 'text-gray-500 hover:text-gray-300'}`}
                  >
                      <Terminal size={12} /> CODE
                  </button>
                  <button 
                    onClick={() => setMobileTab('canvas')}
                    className={`relative z-10 px-6 py-2 rounded-full text-[10px] font-bold tracking-widest flex items-center gap-2 transition-colors ${mobileTab === 'canvas' ? 'text-white' : 'text-gray-500 hover:text-gray-300'}`}
                  >
                      <Eye size={12} /> VIEW
                  </button>
              </div>
          </div>
      )}

      {/* LEFT: Code Editor (Resizable) */}
      <div 
        className={`h-full flex flex-col border-r border-white/10 relative z-10 ${isMobile && mobileTab !== 'editor' ? 'hidden' : ''}`}
        style={{ width: isMobile ? '100%' : `${editorWidth}%` }}
      >
        
        {/* Header */}
        <div className="h-12 bg-black/40 backdrop-blur flex items-center px-4 justify-between border-b border-white/5 shrink-0">
            <span className="font-mono text-xs text-gray-500 flex items-center gap-2">
                <Terminal size={14} /> shader.frag
            </span>
            <div className="flex gap-2">
               {isPaused ? 
                 <Play size={14} className="cursor-pointer hover:text-white" onClick={() => setIsPaused(false)}/> : 
                 <Pause size={14} className="cursor-pointer hover:text-white" onClick={() => setIsPaused(true)}/>
               }
            </div>
        </div>

        {/* Editor Area */}
        <div className="flex-1 relative bg-black/20 overflow-hidden">
            <Editor 
                code={mode === AIMode.VERIFY && pendingCode ? pendingCode : code} // In verify mode, edit the Proposed code
                onChange={mode === AIMode.VERIFY && pendingCode ? setPendingCode : setCode}
                mode={mode}
                suggestion={suggestion}
                explanation={suggestionExplanation}
                onAcceptSuggestion={acceptSuggestion}
                error={error}
                isThinking={isCoPilotThinking}
                // @ts-ignore
                originalCode={mode === AIMode.VERIFY ? originalCodeForDiff : undefined}
                className="h-full w-full"
            />
            
            {/* Error Console (Safe-Fail Feedback) */}
            {error && (
                <div className="absolute bottom-0 left-0 right-0 bg-red-950/95 border-t border-red-500/50 text-xs font-mono text-red-200 animate-slide-up shadow-2xl backdrop-blur-md z-30 max-h-32 overflow-y-auto">
                    <div className="flex justify-between items-start p-2 bg-red-900/20 border-b border-red-500/10 sticky top-0">
                         <div className="flex items-center gap-2 font-bold text-red-100">
                            <Activity size={14} /> System Alert
                         </div>
                         <button onClick={() => setError(null)} className="hover:text-white p-0.5 rounded hover:bg-red-500/20">
                            <X size={14} />
                         </button>
                    </div>
                    <div className="p-3 whitespace-pre-wrap font-mono opacity-80 leading-relaxed">
                        {error}
                    </div>
                </div>
            )}
        </div>
      </div>

      {/* RESIZER HANDLE */}
      {!isMobile && (
      <div 
        className="w-1 h-full bg-black hover:bg-neonGreen/50 cursor-col-resize z-50 flex items-center justify-center transition-colors group relative -ml-[1px]"
        onMouseDown={() => setIsDragging(true)}
      >
          <div className="h-8 w-1 bg-gray-700 rounded-full group-hover:bg-white transition-colors" />
      </div>
      )}

      {/* RIGHT: Canvas (Flexible) */}
      <div 
        className={`h-full relative bg-black cursor-crosshair ${isMobile && mobileTab !== 'canvas' ? 'hidden' : ''}`}
        style={{ width: isMobile ? '100%' : `${100 - editorWidth}%` }}
      >
        
        {/* The "Pulse" Border Effect */}
        <div className={`absolute inset-0 border-4 pointer-events-none transition-colors duration-1000 z-10 ${pulse ? 'border-neonGreen/50' : 'border-transparent'}`} />
        
        {/* Normal Render (Includes HUD) */}
        <ShaderCanvas 
            code={code} 
            uniforms={{ bState: getModeState(mode) }}
            isPaused={isPaused}
            onError={handleShaderError} 
            onSuccess={handleShaderSuccess}
            customControls={controls}
            className={mode === AIMode.VERIFY && pendingCode ? 'opacity-0' : 'opacity-100'}
        />

        {/* VERIFY MODE: Split Screen */}
        {mode === AIMode.VERIFY && pendingCode && (
             <div className="absolute inset-0 flex z-20 overflow-hidden bg-black">
                {/* Left: Original */}
                <div className="h-full relative border-r-2 border-neonGreen shadow-[0_0_20px_#39ff14]" style={{ width: `${verifySplit}%` }}>
                    <div className="absolute top-4 left-4 z-30 bg-black/50 px-2 py-1 rounded text-xs text-gray-400 font-mono">ORIGINAL</div>
                    <ShaderCanvas 
                        code={code} 
                        uniforms={{ bState: getModeState(mode) }}
                        onError={() => {}} 
                        onSuccess={() => {}} 
                        className="object-cover object-left"
                    />
                </div>
                {/* Right: New (Pending) */}
                <div className="h-full flex-1 relative bg-gray-900">
                    <div className="absolute top-4 right-4 z-30 bg-black/50 px-2 py-1 rounded text-xs text-neonGreen font-mono">PROPOSED</div>
                    <ShaderCanvas 
                        code={pendingCode} 
                        uniforms={{ bState: getModeState(mode) }}
                        onError={handleShaderError} 
                        onSuccess={() => {}}
                        className="object-cover object-left" 
                    />
                </div>
                
                {/* Slider Handle */}
                <input 
                    type="range" 
                    min="0" 
                    max="100" 
                    value={verifySplit} 
                    onChange={(e) => setVerifySplit(parseInt(e.target.value))}
                    className="absolute top-1/2 left-0 w-full z-40 opacity-0 cursor-ew-resize h-full"
                />
             </div>
        )}

        {/* Iterate Mode Overlay (Scalable Timeline) */}
        {mode === AIMode.ITERATE && (
            <div 
                className="absolute top-0 left-0 bottom-0 z-30 flex animate-slide-in-left"
                style={{ width: isMobile ? '100%' : `${historyWidth}px` }}
            >
                <HistoryTree 
                    history={history} 
                    onSelect={handleHistorySelect} 
                    currentId={currentHistoryId}
                    width={isMobile ? '100%' : `${historyWidth}px`}
                    className="h-full w-full"
                />
                
                {/* Resizer for History Panel */}
                {!isMobile && (
                    <div 
                        className="w-1 h-full cursor-ew-resize hover:bg-neonGreen/50 active:bg-neonGreen transition-colors flex items-center justify-center -mr-1 z-40"
                        onMouseDown={() => setIsResizingHistory(true)}
                    >
                        <div className="h-8 w-0.5 bg-gray-600 rounded-full" />
                    </div>
                )}
            </div>
        )}

        {/* Build Mode Overlay */}
        {mode === AIMode.INTERFACE && (
            <ControlDeck 
                controls={controls} 
                code={code}
                onChange={(idx, val) => {
                    const newControls = [...controls];
                    const control = { ...newControls[idx], value: val };
                    newControls[idx] = control;
                    setControls(newControls);

                    // --- Real-time Code Injection Sync ---
                    let glslType = control.type;
                    if (glslType === 'color') glslType = 'vec3';
                    
                    let valStr = '';
                    if (control.type === 'float') valStr = val[0].toFixed(3);
                    else valStr = val.map(v => v.toFixed(3)).join(', ');

                    // Regex to find the uniform declaration line and update comment
                    const regex = new RegExp(`(uniform\\s+${glslType}\\s+${control.name}\\s*;).*`, 'g');
                    
                    if (regex.test(code)) {
                        const newCode = code.replace(regex, `$1 // [GUI] ${valStr}`);
                        if (newCode !== code) {
                            setCode(newCode);
                        }
                    }
                }} 
            />
        )}

        {/* Author Mode Overlay (Reference Sidebar) */}
        {mode === AIMode.AUTHOR && (
            <ReferencePanel />
        )}
      </div>

      {/* BOTTOM CENTER: Neural Command Bar */}
      <div className="absolute bottom-4 md:bottom-8 left-1/2 -translate-x-1/2 w-[96%] md:w-[60%] lg:max-w-[600px] z-50 flex flex-col gap-2 md:gap-3">
         
         {/* Mode Switcher Group */}
         <div className="relative bg-black/80 backdrop-blur-xl border border-white/10 rounded-full p-1 shadow-2xl flex items-center justify-between">
            
            {/* THE CYBERNETIC ARM / TRACKER */}
            <div 
                className="absolute top-0 bottom-0 left-0 w-1/3 pointer-events-none transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] z-0"
                style={{ transform: `translateX(${getModeGroupIndex(mode) * 100}%)` }}
            >
                {/* 1. The Active Tab Glow Highlight */}
                <div className="absolute inset-1 bg-white/10 rounded-full border border-white/10"></div>
                
                {/* 2. The Vertical Arm Extension & Explanation Box */}
                <div className="absolute -top-[5.5rem] left-1/2 -translate-x-1/2 flex flex-col items-center group hidden md:flex">
                    
                    {/* The Contextual Data Box */}
                    <div className="mb-2 w-56 bg-black/80 backdrop-blur-md border border-neonGreen/30 rounded p-2 text-center animate-fade-in-up shadow-[0_0_15px_rgba(57,255,20,0.1)]">
                        <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold text-neonGreen mb-1 tracking-wider uppercase border-b border-white/10 pb-1">
                            <Info size={10} />
                            {getModeHelp(mode).title}
                        </div>
                        <div className="text-[10px] text-gray-400 leading-tight font-mono">
                            {getModeHelp(mode).desc}
                        </div>
                    </div>

                    {/* The Connection Dot */}
                    <div className="w-1.5 h-1.5 rounded-full bg-neonGreen shadow-[0_0_10px_#39ff14] ring-2 ring-black z-10"></div>
                    {/* The Circuit Line */}
                    <div className="w-[1px] h-6 bg-gradient-to-b from-transparent via-neonGreen/80 to-white/20 -mt-1"></div>
                </div>
            </div>

            {/* GROUP 1: VERIFY/ITERATE */}
            <div className="flex-1 relative z-10 flex justify-center py-1 md:py-2">
                 <div className={`
                    flex items-center bg-white/5 rounded-full p-0.5 border transition-colors duration-300
                    ${getModeGroupIndex(mode) === 0 ? 'border-neonGreen/30' : 'border-transparent opacity-60'}
                 `}>
                    <button 
                        onClick={() => handleModeSwitch(AIMode.VERIFY)}
                        className={`
                            px-2 py-1.5 md:px-3 md:py-1.5 rounded-full text-[9px] md:text-[10px] font-bold flex items-center gap-1 transition-all
                            ${mode === AIMode.VERIFY 
                                ? 'bg-neonGreen text-black shadow-[0_0_10px_#39ff14]' 
                                : 'text-gray-400 hover:text-white hover:bg-white/10'}
                        `}
                    >
                        <Eye size={12} /> <span className="hidden sm:inline">Verify</span>
                    </button>
                    <button 
                        onClick={() => handleModeSwitch(AIMode.ITERATE)}
                        className={`
                            px-2 py-1.5 md:px-3 md:py-1.5 rounded-full text-[9px] md:text-[10px] font-bold flex items-center gap-1 transition-all
                            ${mode === AIMode.ITERATE 
                                ? 'bg-neonGreen text-black shadow-[0_0_10px_#39ff14]' 
                                : 'text-gray-400 hover:text-white hover:bg-white/10'}
                        `}
                    >
                        <Layers size={12} /> <span className="hidden sm:inline">Iterate</span>
                    </button>
                 </div>
            </div>

            {/* DIVIDER */}
            <div className="w-[1px] h-4 md:h-6 bg-white/10"></div>

            {/* GROUP 2: AUTHOR */}
            <button
                onClick={() => handleModeSwitch(AIMode.AUTHOR)}
                className={`
                    flex-1 relative z-10 flex items-center justify-center gap-2 px-2 py-2 md:px-4 md:py-3 text-[10px] md:text-xs font-bold transition-all duration-300
                    ${mode === AIMode.AUTHOR ? 'text-white tracking-wide' : 'text-gray-500 hover:text-gray-300'}
                `}
            >
                <Cpu size={14} className={mode === AIMode.AUTHOR ? "text-neonGreen drop-shadow-[0_0_5px_rgba(57,255,20,0.8)]" : ""} /> 
                <span>Author</span>
            </button>

            {/* DIVIDER */}
            <div className="w-[1px] h-4 md:h-6 bg-white/10"></div>

            {/* GROUP 3: INTERFACE */}
            <button
                onClick={() => handleModeSwitch(AIMode.INTERFACE)}
                className={`
                    flex-1 relative z-10 flex items-center justify-center gap-2 px-2 py-2 md:px-4 md:py-3 text-[10px] md:text-xs font-bold transition-all duration-300
                    ${mode === AIMode.INTERFACE ? 'text-white tracking-wide' : 'text-gray-500 hover:text-gray-300'}
                `}
            >
                <Zap size={14} className={mode === AIMode.INTERFACE ? "text-neonGreen drop-shadow-[0_0_5px_rgba(57,255,20,0.8)]" : ""} /> 
                <span>Interface</span>
            </button>
         </div>

         {/* Verification Actions (Specific to Verify Sub-Mode) */}
         {mode === AIMode.VERIFY && pendingCode && (
             <div className="flex gap-2 justify-center animate-fade-in">
                 <button onClick={discardVerify} className="px-4 py-2 bg-red-500/20 hover:bg-red-500/40 text-red-200 border border-red-500/50 rounded-lg flex items-center gap-2 text-sm font-bold backdrop-blur">
                    <X size={16} /> Discard
                 </button>
                 <button onClick={commitVerify} className="px-4 py-2 bg-green-500/20 hover:bg-green-500/40 text-green-200 border border-green-500/50 rounded-lg flex items-center gap-2 text-sm font-bold backdrop-blur">
                    <Check size={16} /> Commit Changes
                 </button>
             </div>
         )}

         {/* Input Field / Processing HUD */}
         {mode !== AIMode.AUTHOR && (
             isLoading ? (
                // NEURAL PROCESSING HUD
                <div className="relative w-full bg-black/80 backdrop-blur-xl border border-neonGreen/40 rounded-2xl h-[48px] md:h-[58px] flex items-center justify-between px-4 md:px-6 shadow-[0_0_20px_rgba(57,255,20,0.1)] overflow-hidden">
                    {/* ... HUD content ... */}
                    <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'linear-gradient(90deg, #39ff14 1px, transparent 1px)', backgroundSize: '20px 100%' }}></div>
                    <div className="absolute inset-0 bg-gradient-to-r from-black via-transparent to-black"></div>

                    <div className="flex items-center gap-3 z-10 w-24">
                        <Timer size={16} className="text-neonGreen animate-spin-slow" />
                        <span className="font-mono text-neonGreen text-sm md:text-lg font-bold tabular-nums">
                            {thinkingTime.toFixed(2)}<span className="text-xs text-neonGreen/60">s</span>
                        </span>
                    </div>

                    <div className="flex-1 flex flex-col items-center justify-center z-10 hidden sm:flex">
                        <span className="text-[10px] text-neonGreen/60 uppercase tracking-[0.2em] animate-pulse mb-1">Neural Processing</span>
                        <span className="text-xs text-white font-mono font-bold animate-fade-in" key={loadingPhase}>{loadingPhase}</span>
                    </div>

                    <div className="flex flex-col items-end z-10 w-24">
                        <div className="flex items-center gap-2 text-neonGreen font-mono text-xs mb-1">
                            <BrainCircuit size={14} />
                            <span>{Math.floor(aiConfidence)}%</span>
                        </div>
                        <div className="w-full h-1 bg-gray-800 rounded-full overflow-hidden">
                            <div 
                                className="h-full bg-neonGreen transition-all duration-300 ease-out shadow-[0_0_10px_#39ff14]" 
                                style={{ width: `${aiConfidence}%` }}
                            />
                        </div>
                    </div>
                </div>
             ) : (
                // STANDARD INPUT
                <form onSubmit={(e) => handlePromptSubmit(e)} className="relative group">
                    <input
                        ref={inputRef}
                        type="text"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        disabled={isLoading}
                        placeholder={
                            mode === AIMode.INTERFACE ? "Describe a tool (e.g., 'Add a hue slider')..." :
                            mode === AIMode.ITERATE ? "What's the next evolution?" :
                            "Enter natural language prompt..."
                        }
                        className="w-full bg-black/60 backdrop-blur-xl border border-white/10 text-white placeholder-gray-500 rounded-2xl py-3 md:py-4 pl-4 md:pl-6 pr-12 md:pr-14 text-xs md:text-base outline-none focus:border-white/30 focus:shadow-[0_0_20px_rgba(255,255,255,0.05)] transition-all"
                    />
                    <button 
                        type="submit" 
                        disabled={isLoading || !prompt.trim()}
                        className="absolute right-2 top-2 bottom-2 aspect-square bg-white/10 hover:bg-white/20 rounded-xl flex items-center justify-center disabled:opacity-50 transition-colors text-white"
                    >
                        <Zap size={18} className={mode === AIMode.INTERFACE ? 'text-neonGreen' : ''} />
                    </button>
                </form>
             )
         )}

         {mode === AIMode.AUTHOR && (
             <div className="bg-black/60 backdrop-blur-xl border border-neonGreen/20 rounded-2xl p-3 md:p-4 flex flex-col gap-2 text-center shadow-[0_0_20px_rgba(57,255,20,0.05)]">
                <div className="flex items-center justify-center gap-2 text-neonGreen font-bold text-xs tracking-widest uppercase">
                    <span className="w-2 h-2 bg-neonGreen rounded-full animate-pulse"></span>
                    Neural Link Active
                </div>
                
                <p className="text-xs text-gray-400 hidden sm:block">
                    The AI listens to your keystrokes. Type <span className="text-white">intuitively</span>.
                </p>

                <div className="flex justify-center gap-4 mt-1 md:mt-2 text-[10px] font-mono text-gray-500">
                     <div className="flex items-center gap-1">
                        <span className="bg-white/10 px-1.5 py-0.5 rounded text-gray-300 border border-white/5">TAB</span>
                        <span>Accept</span>
                     </div>
                     <div className="w-[1px] h-4 bg-white/10"></div>
                     <div className="flex items-center gap-1">
                        <span className="bg-white/10 px-1.5 py-0.5 rounded text-gray-300 border border-white/5">ALT + BKSP</span>
                        <span>Clear</span>
                     </div>
                </div>
             </div>
         )}
      </div>

    </div>
  );
};

export default App;