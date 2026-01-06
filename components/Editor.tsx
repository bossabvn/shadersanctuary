import React, { useState, useEffect, useRef } from 'react';
import { AIMode } from '../types';
import { Search, X, Repeat, AlertCircle, Bot, Sparkles } from 'lucide-react';
import { GLSL_DOCS, GLSLFunction } from '../constants';

interface EditorProps {
  code: string;
  onChange: (val: string) => void;
  mode: AIMode;
  suggestion?: string;
  explanation?: string;
  onAcceptSuggestion?: () => void;
  error?: string | null;
  isThinking?: boolean;
  className?: string;
  originalCode?: string;
}

const Editor: React.FC<EditorProps> = ({ code, onChange, mode, suggestion, explanation, onAcceptSuggestion, error, isThinking, className, originalCode }) => {
  const [cursorPos, setCursorPos] = useState(0);
  const [caretCoords, setCaretCoords] = useState({ x: 0, y: 0 });
  const [showFind, setShowFind] = useState(false);
  const [findTerm, setFindTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  
  // Tooltip State
  const [hoveredWord, setHoveredWord] = useState<{ x: number, y: number, doc: GLSLFunction } | null>(null);
  
  // State to track if we just accepted a suggestion to handle cursor jump
  const [moveCursorToEnd, setMoveCursorToEnd] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  
  // Font Measurement
  const charMeasureRef = useRef<HTMLSpanElement>(null);
  const charWidth = useRef(0);

  // Parse Error Line
  let errorLineNumber = -1;
  if (error) {
      const match = error.match(/ERROR:\s+\d+:(\d+):/);
      if (match && match[1]) {
          errorLineNumber = parseInt(match[1], 10);
      }
  }

  // Measure font character width on mount
  useEffect(() => {
    if (charMeasureRef.current) {
        const rect = charMeasureRef.current.getBoundingClientRect();
        charWidth.current = rect.width;
    }
  }, []);

  // --- Caret Tracking Logic ---
  const updateCaretCoordinates = () => {
    if (!textareaRef.current || !mirrorRef.current) return;

    const textarea = textareaRef.current;
    const mirror = mirrorRef.current;

    // 1. Sync Styles
    const style = window.getComputedStyle(textarea);
    const properties = [
        'direction', 'boxSizing', 'width', 'height', 'overflowX', 'overflowY',
        'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderStyle',
        'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
        'fontStyle', 'fontVariant', 'fontWeight', 'fontStretch', 'fontSize', 'fontSizeAdjust', 'lineHeight', 'fontFamily',
        'textAlign', 'textTransform', 'textIndent', 'textDecoration',
        'letterSpacing', 'wordSpacing', 'tabSize', 'MozTabSize'
    ];

    properties.forEach(prop => {
        // @ts-ignore
        mirror.style[prop] = style[prop];
    });

    // 2. Set Content up to cursor
    // Note: We use a special char to prevent empty span issues if cursor is at end of line
    const textBeforeCursor = code.substring(0, textarea.selectionStart);
    mirror.textContent = textBeforeCursor;

    // 3. Create marker span
    const span = document.createElement('span');
    span.textContent = '|';
    mirror.appendChild(span);

    // 4. Calculate coordinates relative to textarea content box
    // Because textarea has padding, we subtract scrollLeft/scrollTop to handle scrolling
    const top = span.offsetTop - textarea.scrollTop;
    const left = span.offsetLeft - textarea.scrollLeft;

    setCaretCoords({ x: left, y: top });
  };

  useEffect(() => {
    updateCaretCoordinates();
  }, [code, cursorPos, isThinking]); // Update whenever code/cursor changes

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        setShowFind(prev => !prev);
      }
      if (e.key === 'Escape') {
        setShowFind(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Handle auto-scroll to end when suggestion is accepted
  useEffect(() => {
      if (moveCursorToEnd && textareaRef.current) {
          const len = textareaRef.current.value.length;
          textareaRef.current.selectionStart = len;
          textareaRef.current.selectionEnd = len;
          setCursorPos(len);
          setMoveCursorToEnd(false);
          // Also ensure we scroll to bottom to see the new code
          textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
      }
  }, [code, moveCursorToEnd]);

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (preRef.current) {
        preRef.current.scrollTop = e.currentTarget.scrollTop;
        preRef.current.scrollLeft = e.currentTarget.scrollLeft;
    }
    if (lineNumbersRef.current) {
        lineNumbersRef.current.scrollTop = e.currentTarget.scrollTop;
    }
    // Update caret as we scroll
    updateCaretCoordinates();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Clear All Shortcut (Alt + Backspace)
    if (e.altKey && e.key === 'Backspace') {
        e.preventDefault();
        onChange('');
        return;
    }

    if (e.key === 'Tab') {
        e.preventDefault();
        // Insert 2 spaces
        const target = e.target as HTMLTextAreaElement;
        const start = target.selectionStart;
        const end = target.selectionEnd;

        // If Co-Pilot has a suggestion and we are at the end of the line (heuristic), accept it
        if (mode === AIMode.AUTHOR && suggestion && onAcceptSuggestion) {
             onAcceptSuggestion();
             setMoveCursorToEnd(true);
        } else {
             // Standard indentation
             const newVal = code.substring(0, start) + "  " + code.substring(end);
             onChange(newVal);
             // Move cursor
             setTimeout(() => {
                target.selectionStart = target.selectionEnd = start + 2;
                setCursorPos(start + 2);
             }, 0);
        }
    }
    // Defer update slightly to let input event process
    setTimeout(updateCaretCoordinates, 0);
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const val = e.target.value;
      // Normalize Tabs on Paste: Replace all tabs with 2 spaces to prevent alignment issues
      // This is crucial for Shadertoy code or external sources
      if (val.includes('\t')) {
          const newVal = val.replace(/\t/g, '  ');
          onChange(newVal);
      } else {
          onChange(val);
      }
      setCursorPos(e.target.selectionStart);
  };

  const handleSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
      setCursorPos(e.currentTarget.selectionStart);
      updateCaretCoordinates();
  };
  
  const handleClick = () => {
      if(textareaRef.current) setCursorPos(textareaRef.current.selectionStart);
      updateCaretCoordinates();
  }

  // --- HOVER LOGIC FOR TOOLTIP ---
  const handleMouseMove = (e: React.MouseEvent<HTMLTextAreaElement>) => {
      // Only active in Author Mode
      if (mode !== AIMode.AUTHOR) return;
      
      const el = e.currentTarget;
      const rect = el.getBoundingClientRect();
      
      // Constants based on style
      const PADDING = 16; // 1rem
      const LINE_HEIGHT = 24; // 1.5rem
      
      const mouseX = e.clientX - rect.left + el.scrollLeft - PADDING;
      const mouseY = e.clientY - rect.top + el.scrollTop - PADDING;
      
      if (mouseX < 0 || mouseY < 0) {
          setHoveredWord(null);
          return;
      }

      if (charWidth.current === 0) return;

      const col = Math.floor(mouseX / charWidth.current);
      const row = Math.floor(mouseY / LINE_HEIGHT);
      
      const lines = code.split('\n');
      if (row >= 0 && row < lines.length) {
          const line = lines[row];
          // Identify word at this column position
          const regex = /[a-zA-Z0-9_]+/g;
          let match;
          let found = false;

          while ((match = regex.exec(line)) !== null) {
              const start = match.index;
              const end = match.index + match[0].length;
              
              if (col >= start && col < end) {
                  const word = match[0];
                  const doc = GLSL_DOCS.find(d => d.name === word);
                  
                  if (doc) {
                      setHoveredWord({
                          x: e.clientX,
                          y: e.clientY,
                          doc: doc
                      });
                      found = true;
                  }
                  break;
              }
          }
          if (!found) setHoveredWord(null);
      } else {
          setHoveredWord(null);
      }
  };

  const handleMouseLeave = () => {
      setHoveredWord(null);
  };

  const replaceAll = () => {
    if (!findTerm) return;
    try {
        const escaped = findTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'g');
        onChange(code.replace(regex, replaceTerm));
    } catch (e) {
        console.error("Invalid regex or replace error", e);
    }
  };

  const escapeHtml = (str: string) => {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  };

  // Optimization: Pre-compute original lines set for O(1) lookup during diff
  const originalLinesSet = new Set(originalCode ? originalCode.split('\n') : []);

  // Syntax Highlighting & Diffing
  const processLine = (line: string, index: number) => {
     // Ensure empty lines have height
     let highlighted = escapeHtml(line);
     if (!highlighted) highlighted = ' ';
     
     // 1. Syntax Highlighting
     highlighted = highlighted
        .replace(/\b(float|vec2|vec3|vec4|void|uniform|precision|mediump)\b/g, '<span class="text-purple-400 font-bold">$1</span>')
        .replace(/\b(gl_FragCoord|gl_FragColor|resolution|time)\b/g, '<span class="text-yellow-400">$1</span>')
        .replace(/\b(sin|cos|tan|abs|length|smoothstep|mix|pow|min|max)\b/g, '<span class="text-blue-300">$1</span>')
        .replace(/\/\/.*/g, '<span class="text-gray-500 italic">$&</span>');
     
     // 2. Find Term Highlighting
     if (showFind && findTerm) {
        try {
            const escapedTerm = findTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const termRegex = new RegExp(`(${escapedTerm})`, 'gi');
            highlighted = highlighted.split(/(<[^>]*>)/g).map(part => {
                if (part.startsWith('<')) return part; 
                return part.replace(termRegex, '<span class="bg-yellow-500/50 text-white shadow-[0_0_5px_rgba(234,179,8,0.5)] rounded-sm">$1</span>');
            }).join('');
        } catch (e) { }
     }

     // 3. Error Line Highlighting - SIMPLIFIED: No Borders/Margins to avoid offset
     if (index + 1 === errorLineNumber) {
         return `<div class="bg-red-500/20 h-6 relative shadow-[inset_3px_0_0_0_#ef4444]">${highlighted}</div>`;
     }

     // 4. Diff Highlighting - SIMPLIFIED: No Borders/Margins to avoid offset
     if (originalCode && line.trim() !== '' && !originalLinesSet.has(line)) {
         return `<div class="bg-green-500/10 h-6 relative shadow-[inset_3px_0_0_0_#22c55e]">${highlighted}</div>`;
     }

     // Default Line (ensure height matches leading-6 which is 1.5rem / 24px)
     return `<div class="h-6">${highlighted}</div>`;
  };

  // Shared exact styling to guarantee alignment
  const editorStyle: React.CSSProperties = {
      fontFamily: '"Fira Code", "Menlo", "Monaco", "Courier New", monospace',
      fontSize: '14px',
      lineHeight: '24px',
      tabSize: 2,
      fontVariantLigatures: 'none', // Disable ligatures to ensure character widths match exactly
      whiteSpace: 'pre',
      paddingTop: '1rem', // pt-4 matches 1rem
      paddingLeft: '1rem', // pl-4 matches 1rem
      margin: 0,
      border: 0,
  };

  return (
    <div className={`relative flex text-sm font-mono overflow-hidden ${className}`}>
        
        {/* Helper Span for Measurement */}
        <span ref={charMeasureRef} className="absolute opacity-0 -z-50 font-mono text-sm" style={{ fontVariantLigatures: 'none' }}>M</span>

        {/* Line Numbers */}
        <div 
            ref={lineNumbersRef}
            className="bg-black/40 text-gray-700 text-right pr-3 pl-2 pt-4 select-none overflow-hidden border-r border-white/5 font-mono"
            style={{ width: '3rem', fontFamily: editorStyle.fontFamily, fontSize: editorStyle.fontSize, lineHeight: editorStyle.lineHeight }}
        >
            {code.split('\n').map((_, i) => (
                <div key={i} className={`h-6 ${i + 1 === errorLineNumber ? 'text-red-500 font-bold' : ''}`}>
                    {i + 1}
                </div>
            ))}
        </div>

        {/* Editor Area */}
        <div className="relative flex-1 h-full overflow-hidden">
            
            {/* Syntax Highlighted Layer (Background) */}
            <pre 
                ref={preRef}
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none overflow-hidden bg-transparent text-gray-300"
                style={editorStyle}
            >
                <code 
                    className="block font-mono"
                    dangerouslySetInnerHTML={{ 
                        // JOIN WITH EMPTY STRING because we are using divs for lines.
                        __html: code.split('\n').map((line, i) => processLine(line, i)).join('') 
                    }} 
                />
            </pre>

            {/* Input Layer (Foreground) */}
            <textarea
                ref={textareaRef}
                value={code}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onScroll={handleScroll}
                onSelect={handleSelect}
                onClick={handleClick}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                className="absolute inset-0 w-full h-full bg-transparent text-transparent caret-white resize-none outline-none overflow-auto"
                style={editorStyle}
            />

            {/* Hidden Mirror for Caret/Tooltip Positioning */}
            <div 
                ref={mirrorRef}
                className="absolute top-0 left-0 invisible overflow-hidden pointer-events-none"
                style={{ ...editorStyle, width: 'auto', height: 'auto' }}
            />

            {/* Co-Pilot Suggestion Ghost Text */}
            {mode === AIMode.AUTHOR && suggestion && (
                <div 
                    className="absolute pointer-events-none z-20 flex items-center"
                    style={{ 
                        left: caretCoords.x + 16 + 2, // 16px padding + tiny offset
                        top: caretCoords.y + 16,
                    }}
                >
                    <span className="text-gray-500 italic opacity-60 font-mono leading-6">{suggestion.split('\n')[0]}</span>
                    {explanation && (
                        <div className="ml-3 px-2 py-0.5 bg-neonGreen/10 border border-neonGreen/30 rounded text-[9px] text-neonGreen whitespace-nowrap flex items-center gap-1 animate-fade-in">
                            <Bot size={10} />
                            {explanation}
                            <span className="ml-1 opacity-50 text-[8px] border border-neonGreen/30 px-1 rounded">TAB</span>
                        </div>
                    )}
                </div>
            )}
            
            {/* Thinking Indicator */}
            {isThinking && (
                 <div 
                    className="absolute z-20 pointer-events-none"
                    style={{ 
                        left: caretCoords.x + 16 + 5, 
                        top: caretCoords.y + 16 
                    }}
                >
                    <Sparkles size={14} className="text-neonGreen animate-pulse" />
                </div>
            )}

            {/* Tooltip */}
            {hoveredWord && (
                <div 
                    className="fixed z-50 bg-black/90 border border-white/20 p-2 rounded shadow-xl pointer-events-none backdrop-blur-md max-w-xs animate-fade-in"
                    style={{ 
                        left: hoveredWord.x + 10, 
                        top: hoveredWord.y + 10 
                    }}
                >
                    <div className="text-xs font-bold text-neonGreen mb-0.5">{hoveredWord.doc.name}</div>
                    <div className="text-[10px] text-gray-400 font-mono mb-1">{hoveredWord.doc.signature}</div>
                    <div className="text-[10px] text-gray-300">{hoveredWord.doc.desc}</div>
                </div>
            )}

            {/* Search/Replace Modal */}
            {showFind && (
                <div className="absolute top-2 right-4 z-40 bg-black/80 backdrop-blur-md border border-white/10 p-2 rounded-lg flex flex-col gap-2 shadow-2xl w-64 animate-fade-in">
                    <div className="flex items-center gap-2 bg-black/50 rounded px-2 py-1 border border-white/5">
                        <Search size={12} className="text-gray-500" />
                        <input 
                            type="text" 
                            autoFocus
                            placeholder="Find"
                            value={findTerm}
                            onChange={(e) => setFindTerm(e.target.value)}
                            className="bg-transparent border-none outline-none text-xs text-white placeholder-gray-600 w-full font-mono"
                        />
                    </div>
                    <div className="flex items-center gap-2 bg-black/50 rounded px-2 py-1 border border-white/5">
                        <Repeat size={12} className="text-gray-500" />
                        <input 
                            type="text" 
                            placeholder="Replace"
                            value={replaceTerm}
                            onChange={(e) => setReplaceTerm(e.target.value)}
                            className="bg-transparent border-none outline-none text-xs text-white placeholder-gray-600 w-full font-mono"
                        />
                    </div>
                    <div className="flex justify-end gap-2 mt-1">
                        <button onClick={() => setShowFind(false)} className="px-2 py-1 text-[10px] text-gray-400 hover:text-white">Close</button>
                        <button onClick={replaceAll} className="px-2 py-1 bg-neonGreen/20 hover:bg-neonGreen/30 text-neonGreen border border-neonGreen/30 rounded text-[10px] font-bold">Replace All</button>
                    </div>
                </div>
            )}

        </div>
    </div>
  );
};

export default Editor;