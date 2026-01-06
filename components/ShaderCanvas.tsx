import React, { useRef, useEffect, useState } from 'react';
import { VERTEX_SHADER, VERTEX_SHADER_ES3 } from '../constants';
import { UniformControl } from '../types';
import { Video, Activity, StopCircle, Aperture, Download } from 'lucide-react';

interface ShaderCanvasProps {
  code: string;
  uniforms?: Record<string, any>;
  customControls?: UniformControl[];
  onError: (error: string | null) => void;
  onSuccess: () => void;
  isPaused?: boolean;
  className?: string;
}

const ShaderCanvas: React.FC<ShaderCanvasProps> = ({ 
  code, 
  uniforms = {}, 
  customControls = [],
  onError, 
  onSuccess,
  isPaused = false,
  className 
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  const programRef = useRef<WebGLProgram | null>(null);
  const glRef = useRef<WebGLRenderingContext | WebGL2RenderingContext | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  
  // --- New Features State ---
  const [fps, setFps] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // --- Helpers ---
  const dummyTextureRef = useRef<WebGLTexture | null>(null); // Safe fallback
  const mouseRef = useRef<{x: number, y: number, z: number, w: number}>({ x: 0, y: 0, z: 0, w: 0 });

  // Track previous valid code
  const [activeCode, setActiveCode] = useState(code);

  const createTexture = (gl: WebGLRenderingContext | WebGL2RenderingContext) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      // Default to safest settings for initialization
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tex;
  };

  const createDummyTexture = (gl: WebGLRenderingContext | WebGL2RenderingContext) => {
      if (dummyTextureRef.current) return dummyTextureRef.current;
      const tex = createTexture(gl);
      if (tex) {
          // 1x1 Transparent Black Pixel
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
          dummyTextureRef.current = tex;
      }
      return tex;
  };

  // --- Recording Logic ---
  const toggleRecording = () => {
      if (isRecording) {
          mediaRecorderRef.current?.stop();
          setIsRecording(false);
      } else {
          if (!canvasRef.current) return;
          const stream = canvasRef.current.captureStream(60);
          const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
          
          recordedChunksRef.current = [];
          recorder.ondataavailable = (e) => {
              if (e.data.size > 0) recordedChunksRef.current.push(e.data);
          };
          recorder.onstop = () => {
              const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `shader-recording-${Date.now()}.webm`;
              a.click();
              URL.revokeObjectURL(url);
          };
          
          recorder.start();
          mediaRecorderRef.current = recorder;
          setIsRecording(true);
      }
  };

  const takeScreenshot = () => {
      if (!canvasRef.current) return;
      const dataUrl = canvasRef.current.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `shader-snap-${Date.now()}.png`;
      a.click();
  };

  const handleSaveShader = () => {
    try {
        const blob = new Blob([code], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `shader-${Date.now()}.glsl`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } catch (e) {
        console.error("Failed to download file", e);
    }
  };

  const compileShader = (gl: WebGLRenderingContext | WebGL2RenderingContext, type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(info || "Shader compile error");
    }
    return shader;
  };

  const initProgram = (gl: WebGLRenderingContext | WebGL2RenderingContext, fragSource: string) => {
    try {
      const isES3 = /^\s*#version\s+300\s+es/.test(fragSource);
      const isWebgl2 = gl instanceof WebGL2RenderingContext;
      
      if (isES3 && !isWebgl2) {
          throw new Error("Shader requires WebGL 2.0 (#version 300 es), but browser only supports WebGL 1.0.");
      }

      const vsSource = isES3 ? VERTEX_SHADER_ES3 : VERTEX_SHADER;
      const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSource);
      if (!vs || !fs) return null;

      const program = gl.createProgram();
      if (!program) return null;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || "Program link error");
      }

      return program;
    } catch (e: any) {
      onError(e.message);
      return null;
    }
  };

  // --- Initialization & Buffers ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    if (!glRef.current) {
        // Try WebGL 2 first
        glRef.current = (canvas.getContext('webgl2', { preserveDrawingBuffer: true }) || 
                         canvas.getContext('webgl', { preserveDrawingBuffer: true })) as (WebGLRenderingContext | WebGL2RenderingContext);
    }
    const gl = glRef.current;
    if(!gl) return;

    // --- CRITICAL FIX: Initialize Vertex Buffer ---
    // Without this, gl.drawArrays has no geometry to draw!
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    const positions = [
        -1.0, -1.0,
         1.0, -1.0,
        -1.0,  1.0,
        -1.0,  1.0,
         1.0, -1.0,
         1.0,  1.0,
    ];
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    // Create safe fallback texture
    createDummyTexture(gl);

  }, []);

  // --- Shader Compilation Effect ---
  useEffect(() => {
    const gl = glRef.current;
    if(!gl) return;

    if (!code.trim()) {
        if (programRef.current) gl.deleteProgram(programRef.current);
        programRef.current = null;
        setActiveCode("");
        onSuccess();
        onError(null);
        return;
    }

    const newProgram = initProgram(gl, code);
    if (newProgram) {
      if (programRef.current) gl.deleteProgram(programRef.current);
      programRef.current = newProgram;
      setActiveCode(code);
      onSuccess();
      onError(null);
    } 
  }, [code]);

  // Mouse Handling
  useEffect(() => {
      const c = canvasRef.current;
      if(!c) return;

      const onMove = (e: MouseEvent) => {
          const rect = c.getBoundingClientRect();
          mouseRef.current.x = e.clientX - rect.left;
          mouseRef.current.y = c.height - (e.clientY - rect.top); // Flip Y
      };
      const onDown = (e: MouseEvent) => {
          mouseRef.current.z = 1;
          mouseRef.current.w = 1;
      };
      const onUp = () => {
          mouseRef.current.z = 0;
          mouseRef.current.w = 0;
      };

      c.addEventListener('mousemove', onMove);
      c.addEventListener('mousedown', onDown);
      window.addEventListener('mouseup', onUp);
      return () => {
          c.removeEventListener('mousemove', onMove);
          c.removeEventListener('mousedown', onDown);
          window.removeEventListener('mouseup', onUp);
      }
  }, []);

  // Animation Loop
  let frameCount = 0;
  let lastTime = Date.now();

  const render = (time: number) => {
    const gl = glRef.current;
    const program = programRef.current;
    
    // FPS Calculation
    frameCount++;
    const now = Date.now();
    if (now - lastTime >= 1000) {
        setFps(frameCount);
        frameCount = 0;
        lastTime = now;
    }
    
    if (gl) {
        if (!program) {
             gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
             gl.clearColor(0, 0, 0, 1);
             gl.clear(gl.COLOR_BUFFER_BIT);
        } else if (!isPaused) {
            gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
            gl.clearColor(0, 0, 0, 1);
            gl.clear(gl.COLOR_BUFFER_BIT);
            
            gl.useProgram(program);
            
            // Re-bind Buffer to be safe
            const positionLocation = gl.getAttribLocation(program, "position");
            gl.enableVertexAttribArray(positionLocation);
            gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

            // --- UNIFORMS ---
            const timeVal = (Date.now() - startTimeRef.current) / 1000.0;
            const tLoc = gl.getUniformLocation(program, "time");
            const itLoc = gl.getUniformLocation(program, "iTime");
            if (tLoc) gl.uniform1f(tLoc, timeVal);
            if (itLoc) gl.uniform1f(itLoc, timeVal);

            const rLoc = gl.getUniformLocation(program, "resolution");
            const irLoc = gl.getUniformLocation(program, "iResolution");
            if (rLoc) gl.uniform2f(rLoc, gl.canvas.width, gl.canvas.height);
            if (irLoc) gl.uniform3f(irLoc, gl.canvas.width, gl.canvas.height, 1.0);

            const mLoc = gl.getUniformLocation(program, "iMouse");
            if (mLoc) gl.uniform4f(mLoc, mouseRef.current.x, mouseRef.current.y, mouseRef.current.z, mouseRef.current.w);

            // --- TEXTURE BINDING STRATEGY (FALLBACK ONLY) ---
            // Bind Dummy Texture to iChannel0-3 to prevent black screen or crash if shader expects them
            const dummy = dummyTextureRef.current;
            if (dummy) {
                for (let i = 0; i < 4; i++) {
                    gl.activeTexture(gl.TEXTURE0 + i);
                    gl.bindTexture(gl.TEXTURE_2D, dummy);
                    const loc = gl.getUniformLocation(program, `iChannel${i}`);
                    if (loc) gl.uniform1i(loc, i);
                }
            }

            // Explicit Uniforms
            Object.keys(uniforms).forEach(key => {
                const loc = gl.getUniformLocation(program, key);
                if(loc) {
                    const val = uniforms[key];
                    if(typeof val === 'number') {
                        gl.uniform1f(loc, val);
                    } else if (Array.isArray(val) && val.length === 2) {
                        gl.uniform2f(loc, val[0], val[1]);
                    }
                }
            });

            // Custom Controls
            customControls.forEach(ctrl => {
                const loc = gl.getUniformLocation(program, ctrl.name);
                if(loc && ctrl.value && Array.isArray(ctrl.value)) {
                    if (ctrl.type === 'float') {
                        gl.uniform1f(loc, ctrl.value[0]);
                    } else if (ctrl.type === 'vec2') {
                        gl.uniform2f(loc, ctrl.value[0], ctrl.value[1]);
                    } else if (ctrl.type === 'vec3' || ctrl.type === 'color') {
                        gl.uniform3f(loc, ctrl.value[0], ctrl.value[1], ctrl.value[2]);
                    }
                }
            });
            
            gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
    }
    requestRef.current = requestAnimationFrame(render);
  };

  useEffect(() => {
    requestRef.current = requestAnimationFrame(render);
    return () => {
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [customControls, isPaused, uniforms]);

  // Resize handler
  useEffect(() => {
    const handleResize = () => {
        if (canvasRef.current) {
            const displayWidth = canvasRef.current.clientWidth;
            const displayHeight = canvasRef.current.clientHeight;
            
            if (canvasRef.current.width !== displayWidth || canvasRef.current.height !== displayHeight) {
                canvasRef.current.width = displayWidth;
                canvasRef.current.height = displayHeight;
            }
        }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className={`relative w-full h-full ${className}`}>
        
        {/* ANIMATION STYLES */}
        <style dangerouslySetInnerHTML={{__html: `
            @keyframes glitch-bloom {
              0% { transform: translate(0); text-shadow: 0 0 0 transparent; }
              20% { transform: translate(-2px, 1px) skewX(-10deg); text-shadow: 2px 0 10px rgba(0, 255, 213, 0.5); }
              40% { transform: translate(2px, -1px) skewX(10deg); text-shadow: -2px 0 20px rgba(0, 255, 213, 1.0); color: #00ffd5; }
              60% { transform: translate(-1px, 2px) skewY(5deg); text-shadow: 0 0 15px rgba(0, 255, 213, 0.8); }
              80% { transform: translate(1px, -1px) skewY(-5deg); text-shadow: 0 0 5px rgba(0, 255, 213, 0.5); }
              100% { transform: translate(0); text-shadow: 0 0 2px rgba(0, 255, 213, 0.3); color: #00ffd5; }
            }
            .animate-glitch {
                animation: glitch-bloom 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94) both infinite;
            }
        `}} />

        <canvas 
            ref={canvasRef} 
            className="w-full h-full block"
        />

        {/* --- SYSTEM HUD --- */}
        <div className="absolute top-4 right-4 z-20 flex items-start gap-4 pointer-events-none">
            
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-lg px-3 py-2 flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                    <Activity size={14} className="text-neonGreen" />
                    <span className="text-xs font-mono font-bold text-white">{fps} <span className="text-gray-500 text-[10px]">FPS</span></span>
                </div>
                <div className="w-[1px] h-4 bg-white/10"></div>
                
                {/* BRAND LOGO with GLITCH SURGE */}
                 <div className="group flex items-center text-white/90 tracking-tighter opacity-80 hover:opacity-100 hover:text-[#00ffd5] transition-all duration-75 cursor-default">
                    <span 
                        className="font-serif text-lg font-bold inline-block group-hover:animate-glitch" 
                        style={{ transform: 'scaleX(-1)' }}
                    >
                        B
                    </span>
                    <span 
                        className="font-serif text-lg font-bold -ml-0.5 group-hover:animate-glitch"
                        style={{ animationDelay: '0.05s' }}
                    >
                        B
                    </span>
                </div>
            </div>

            <div className="pointer-events-auto bg-black/60 backdrop-blur-md border border-white/10 rounded-lg p-1 flex items-center gap-1 shadow-lg">
                <button 
                    onClick={takeScreenshot}
                    className="p-2 rounded-md hover:bg-white/10 text-gray-400 hover:text-white transition-all"
                    title="Export Screenshot (PNG)"
                >
                    <Aperture size={16} />
                </button>
                
                {/* DOWNLOAD .GLSL BUTTON - Streamlined & Integrated */}
                <button 
                    onClick={handleSaveShader}
                    className="p-2 rounded-md hover:bg-neonGreen/10 hover:text-neonGreen hover:shadow-[0_0_10px_rgba(57,255,20,0.2)] text-gray-400 transition-all"
                    title="Save Source (.glsl)"
                >
                    <Download size={16} />
                </button>

                <button 
                    onClick={toggleRecording}
                    className={`p-2 rounded-md transition-all ${isRecording ? 'bg-red-500/20 text-red-500 animate-pulse' : 'hover:bg-white/10 text-gray-400 hover:text-white'}`}
                    title={isRecording ? "Stop Recording" : "Start Recording (WebM)"}
                >
                    {isRecording ? <StopCircle size={16} /> : <Video size={16} />}
                </button>

            </div>
        </div>

        {isRecording && (
            <div className="absolute top-4 left-4 z-20 flex items-center gap-2 px-3 py-1 bg-red-500/20 border border-red-500/50 rounded-full backdrop-blur pointer-events-none">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                <span className="text-[10px] font-bold text-red-200 uppercase tracking-widest">REC</span>
            </div>
        )}
    </div>
  );
};

export default ShaderCanvas;