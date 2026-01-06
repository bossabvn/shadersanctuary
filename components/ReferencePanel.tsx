import React, { useState, useMemo, useEffect } from 'react';
import { BookOpen, Search, Code, Minimize2 } from 'lucide-react';
import { GLSL_DOCS, GLSLFunction } from '../constants';

export const ReferencePanel = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [isCollapsed, setIsCollapsed] = useState(false);
    
    // Auto-collapse on mobile/small screens initially
    useEffect(() => {
        if (window.innerWidth < 768) {
            setIsCollapsed(true);
        }
    }, []);
    
    const filteredDocs = useMemo(() => {
        if (!searchTerm) return GLSL_DOCS;
        const lower = searchTerm.toLowerCase();
        return GLSL_DOCS.filter(d => 
            d.name.toLowerCase().includes(lower) || 
            d.desc.toLowerCase().includes(lower) ||
            d.category.toLowerCase().includes(lower)
        );
    }, [searchTerm]);

    // Grouping Logic
    const groupedDocs = useMemo(() => {
        const groups: Record<string, GLSLFunction[]> = {};
        filteredDocs.forEach(doc => {
            if (!groups[doc.category]) groups[doc.category] = [];
            groups[doc.category].push(doc);
        });
        return groups;
    }, [filteredDocs]);

    // Sort Categories (Math, Geometric, etc.)
    const sortedCategories = useMemo(() => {
        return Object.keys(groupedDocs).sort();
    }, [groupedDocs]);

    if (isCollapsed) {
        return (
            <div 
                onClick={() => setIsCollapsed(false)}
                className="absolute top-20 right-4 w-10 h-10 bg-black/80 backdrop-blur-xl border border-neonGreen/20 rounded-xl flex items-center justify-center cursor-pointer hover:bg-white/10 hover:border-neonGreen/50 transition-all shadow-[0_0_20px_rgba(0,0,0,0.5)] z-20 group animate-fade-in"
                title="Expand Codex Library"
            >
                <BookOpen size={18} className="text-neonGreen group-hover:scale-110 transition-transform" />
            </div>
        );
    }

    return (
        <div className="absolute top-20 right-4 w-72 bg-black/80 backdrop-blur-xl border border-neonGreen/20 rounded-xl p-0 animate-slide-in-right z-20 flex flex-col max-h-[70vh] shadow-[0_0_30px_rgba(0,0,0,0.5)] overflow-hidden transition-all duration-300">
             
             {/* Header */}
             <div className="p-4 border-b border-white/10 bg-white/5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-neonGreen uppercase tracking-widest flex items-center gap-2">
                        <BookOpen size={14} /> Codex Library
                    </h3>
                    <button 
                        onClick={(e) => { e.stopPropagation(); setIsCollapsed(true); }}
                        className="text-gray-500 hover:text-white transition-colors p-1 hover:bg-white/10 rounded"
                        title="Collapse"
                    >
                        <Minimize2 size={14} />
                    </button>
                </div>
                
                {/* Search Bar */}
                <div className="relative group">
                    <Search size={12} className="absolute left-2.5 top-2.5 text-gray-500 group-focus-within:text-neonGreen transition-colors" />
                    <input 
                        type="text" 
                        placeholder="Search functions..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-black/50 border border-white/10 rounded-lg py-1.5 pl-8 pr-3 text-xs text-gray-300 focus:text-white focus:border-neonGreen/50 focus:outline-none transition-all"
                    />
                </div>
             </div>

             {/* List */}
             <div className="overflow-y-auto custom-scrollbar flex-1 p-2 space-y-4">
                 {filteredDocs.length === 0 ? (
                     <div className="text-center py-8 text-[10px] text-gray-600 font-mono uppercase">
                         No Data Found
                     </div>
                 ) : (
                    sortedCategories.map(category => (
                        <div key={category}>
                            {/* Category Header */}
                            <div className="px-2 mb-1.5 flex items-center gap-2">
                                <span className="w-1 h-1 bg-neonGreen/50 rounded-full"></span>
                                <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{category}</h4>
                                <div className="flex-1 h-[1px] bg-white/5"></div>
                            </div>
                            
                            {/* Items */}
                            <div className="space-y-1">
                                {groupedDocs[category].map((doc, idx) => (
                                    <div key={doc.name + idx} className="group p-2 rounded hover:bg-white/5 border border-transparent hover:border-white/5 transition-all cursor-default">
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="font-mono text-xs font-bold text-gray-200 group-hover:text-neonGreen transition-colors">
                                                {doc.name}
                                            </span>
                                        </div>
                                        <div className="font-mono text-[9px] text-gray-400 mb-1 opacity-80 break-words">
                                            {doc.signature}
                                        </div>
                                        <div className="text-[10px] text-gray-500 leading-tight">
                                            {doc.desc}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))
                 )}
             </div>

             {/* Footer Tip */}
             <div className="p-2 border-t border-white/10 bg-black/40 text-center">
                 <div className="text-[9px] text-gray-600 font-mono flex items-center justify-center gap-1">
                     <Code size={10} /> Type manually to learn
                 </div>
             </div>
        </div>
    );
};